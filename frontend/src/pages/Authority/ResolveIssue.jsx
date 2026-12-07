import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Camera, RotateCcw, X, LoaderCircle } from 'lucide-react';
import api from '../../lib/api';
import { toLatLng } from '../../lib/issues';
import Loader from '../../components/Loader';

function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported on this device'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });
}

export default function ResolveIssue() {
  const { id } = useParams();
  const navigate = useNavigate();

  // ── Issue data ────────────────────────────────────────────────────────────
  const [issue, setIssue]     = useState(null);
  const [loading, setLoading] = useState(true);

  // ── Camera / photo state ──────────────────────────────────────────────────
  const [afterPreview, setAfterPreview] = useState('');
  const [afterUrl, setAfterUrl]         = useState('');
  const [imageSize, setImageSize]       = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [videoReady, setVideoReady]     = useState(false);
  const [cameraError, setCameraError]   = useState('');

  // ── Submission state ──────────────────────────────────────────────────────
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');

  // ── Camera refs ───────────────────────────────────────────────────────────
  const videoRef  = useRef(null);
  const streamRef = useRef(null);

  // ── Load issue ────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true); setError('');
      try {
        const { data } = await api.get(`/issues/${id}`);
        if (!cancelled) setIssue(data.issue);
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.message || 'Could not load this issue');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [id]);

  // ── Camera lifecycle ──────────────────────────────────────────────────────
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setVideoReady(false);
    setCameraActive(false);
  }, []);

  // Stop camera when page unmounts
  useEffect(() => () => stopCamera(), [stopCamera]);

  // Attach stream once <video> is in the DOM
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not supported on this device or browser.');
      return;
    }
    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      setVideoReady(false);
      setCameraActive(true);
    } catch (err) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('Camera permission was blocked. Enable camera access in your browser settings and try again.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera detected on this device. A live photo is required to submit a resolution.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError('Camera is in use by another app. Close it and try again.');
      } else {
        setCameraError(`Could not start the camera: ${err?.message || 'unknown error'}.`);
      }
      setCameraActive(false);
    }
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera is still starting up — please wait a moment and try again.');
      return;
    }

    const MAX_SIDE = 1600;
    let { videoWidth: width, videoHeight: height } = video;
    if (width > MAX_SIDE || height > MAX_SIDE) {
      const ratio = Math.min(MAX_SIDE / width, MAX_SIDE / height);
      width  = Math.round(width  * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width  = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(video, 0, 0, width, height);

    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.8));
    if (!blob) { setCameraError('Could not capture the photo. Please try again.'); return; }

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('read failed'));
      reader.readAsDataURL(blob);
    }).catch(() => null);

    stopCamera();

    if (!dataUrl) { setCameraError('Could not process the photo. Please retake.'); return; }

    const fmt = (n) => n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / (1024 * 1024)).toFixed(1)} MB`;
    setImageSize(fmt(blob.size));
    setAfterPreview(dataUrl);
    setAfterUrl(dataUrl);
  };

  const handleRetake = async () => {
    setAfterPreview('');
    setAfterUrl('');
    setImageSize('');
    await startCamera();
  };

  const handleRemovePhoto = () => {
    setAfterPreview('');
    setAfterUrl('');
    setImageSize('');
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!afterUrl) {
      setError('A live camera photo is required. Tap "Open Camera" and capture the site on-site.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const position = await getCurrentPosition();
      const { data } = await api.post(`/issues/${id}/resolve`, {
        resolutionImageUrl: afterUrl,
        longitude: position.coords.longitude,
        latitude: position.coords.latitude,
        locationAccuracyMeters: position.coords.accuracy,
      });
      setSuccess(data.message || 'Resolution submitted');
      setTimeout(() => navigate('/authority/dashboard'), 1200);
    } catch (err) {
      if (err.code === 1 || err.code === 2 || err.code === 3) {
        setError('Location access is required. Enable GPS and try again while standing at the issue site.');
      } else {
        setError(err.response?.data?.message || err.message || 'Could not submit resolution');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  if (loading) return <Loader text="Loading issue…" />;

  if (!issue) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-8 text-sm text-red-700">
        {error || 'Issue not found'}
      </div>
    );
  }

  const coords = toLatLng(issue);

  return (
    <section className="mx-auto max-w-5xl">
      <div className="mb-5">
        <Link to="/authority/dashboard" className="text-sm font-medium text-brand-600 hover:text-brand-700">
          ← Back to queue
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">Submit resolution</h1>
        <p className="mt-1 text-sm text-slate-500">
          {issue.title} · {issue.category}
          {coords ? ` · ${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}` : ''}
        </p>
      </div>

      <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>
          <span className="font-semibold">Device location must match original issue coordinates.</span> You
          must be within 100 meters of the reported site. Off-site submissions will be rejected.
        </p>
      </div>

      {error   && <div className="mb-4 rounded-xl border border-red-200   bg-red-50   px-3 py-2 text-sm text-red-700">{error}</div>}
      {success && <div className="mb-4 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">{success}</div>}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          {/* ── Before photo ─────────────────────────────────────────────── */}
          <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <figcaption className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">
              Before photo
            </figcaption>
            {issue.originalImageUrl ? (
              <img src={issue.originalImageUrl} alt="Original issue" className="h-72 w-full object-cover" />
            ) : (
              <div className="flex h-72 items-center justify-center text-sm text-slate-400">No photo</div>
            )}
          </figure>

          {/* ── After photo — live camera only ───────────────────────────── */}
          <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
            <span className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">
              After photo{' '}
              <span className="text-[11px] font-normal text-slate-400">— live camera capture only</span>
            </span>

            {/* Camera error */}
            {cameraError && (
              <div className="mx-3 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {cameraError}
              </div>
            )}

            {afterPreview ? (
              /* Captured preview */
              <div className="relative flex-1">
                <img src={afterPreview} alt="Resolution preview" className="h-72 w-full object-cover" />
                <div className="absolute bottom-2 right-2 flex gap-2">
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-700 shadow-md transition hover:bg-white active:scale-95"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-brand-600" />
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="flex items-center justify-center rounded-xl bg-black/50 p-1.5 text-white transition hover:bg-black/70"
                    aria-label="Remove photo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : cameraActive ? (
              /* Live stream */
              <div className="flex flex-col bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-52 w-full object-cover"
                  onLoadedMetadata={() => setVideoReady(true)}
                  onCanPlay={() => setVideoReady(true)}
                  onError={() => { setCameraError('Preview failed. Close and reopen the camera.'); stopCamera(); }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <span className="text-[11px] font-medium text-slate-300">● Live — frame the repaired area</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={capturePhoto}
                      disabled={!videoReady}
                      className="flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Capture
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="rounded-xl border border-slate-600 px-2.5 py-1.5 text-xs font-bold text-slate-300 transition hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Idle prompt */
              <div className="flex h-72 flex-col items-center justify-center gap-2 px-4 text-center">
                <Camera className="h-10 w-10 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">Live camera photo required</p>
                <p className="max-w-xs text-xs text-slate-400">
                  File uploads are not accepted. Take a real-time photo at the site.
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="mt-2 flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow transition hover:bg-brand-700 active:scale-95"
                >
                  <Camera className="h-4 w-4" />
                  Open Camera
                </button>
              </div>
            )}
          </div>
        </div>

        {imageSize && (
          <p className="text-[11px] font-medium text-slate-500">{imageSize}</p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link
            to="/authority/dashboard"
            className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting || !afterUrl || (issue.status !== 'Live' && issue.status !== 'Escalated')}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {submitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
            Submit Resolution
          </button>
        </div>
      </form>
    </section>
  );
}
