import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, MapPin, Clock, AlertTriangle,
  CheckCircle, XCircle, LoaderCircle, Zap,
  ArrowUp, ArrowDown, Camera, RotateCcw, X,
  ShieldCheck, ShieldAlert, ChevronDown, ChevronUp, Share2,
} from 'lucide-react';
import api from '../lib/api';
import Loader from '../components/Loader';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { formatTimestamp } from '../utils/formatDate';
import { withUserVote, applyOptimisticVote } from '../lib/issues';

const STATUS_CONFIG = {
  Live:               { pill: 'bg-blue-50 text-blue-600 border border-blue-200',   dot: 'bg-blue-500',   label: 'Live',    pulse: true  },
  Pending_Validation: { pill: 'bg-amber-50 text-amber-700 border border-amber-200', dot: 'bg-amber-500',  label: 'Pending', pulse: false },
  Solved:             { pill: 'bg-green-50 text-green-700 border border-green-200', dot: 'bg-green-500',  label: 'Solved',  pulse: false },
};

function normalizeRole(role) {
  const compact = String(role || '')
    .toLowerCase()
    .replace(/[\s_-]/g, '');
  if (compact === 'subadmin') return 'sub-admin';
  if (compact === 'superadmin' || compact === 'admin') return 'super-admin';
  return 'citizen';
}

function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported on this device'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    });
  });
}

export default function IssueDetail() {
  const { id }           = useParams();
  const { user }         = useAuth();
  const { lang, t }      = useLanguage();
  const navigate         = useNavigate();
  const [searchParams] = useSearchParams();

  const [issue, setIssue]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [validating, setValidating]         = useState(null);
  const [validateError, setValidateError]   = useState('');
  const [validateSuccess, setValidateSuccess] = useState('');
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [repairImageUrl, setRepairImageUrl] = useState('');
  const [previewUrl, setPreviewUrl]         = useState('');
  const [imageSize, setImageSize]           = useState('');   // compressed-size hint
  const [remarks, setRemarks]               = useState('');
  const [isSubmitting, setIsSubmitting]     = useState(false);
  const [resolveError, setResolveError]     = useState('');
  const [copiedShare, setCopiedShare]       = useState(false);

  // ── Camera refs (resolve modal) ────────────────────────────────────────────
  const videoRef    = useRef(null);
  const streamRef   = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [videoReady, setVideoReady]     = useState(false);
  const [cameraError, setCameraError]   = useState('');

  // ── Audit trail state ──────────────────────────────────────────────────────
  const [auditOpen, setAuditOpen]     = useState(false);
  const [auditData, setAuditData]     = useState(null);   // { auditLogs, integrity, blockCount }
  const [auditLoading, setAuditLoading] = useState(false);

  const role = normalizeRole(user?.role);
  const isAuthority = role === 'sub-admin' || role === 'super-admin';

  useEffect(() => {
    const action = searchParams.get('action');
    if (action === 'resolve' && isAuthority) {
      setShowResolveModal(true);
    }
  }, [searchParams, isAuthority]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true); setError('');
      try {
        const { data } = await api.get(`/issues/${id}`);
        if (!cancelled) setIssue(withUserVote(data.issue, user?._id));
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.message || 'Could not load this issue.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [id, user?._id]);

  // ── Vote ──────────────────────────────────────────────────────────────────
  const handleVote = async (voteType) => {
    if (!user) { navigate('/login'); return; }
    const prev = { ...issue };
    setIssue((cur) => applyOptimisticVote(cur, voteType, user._id));
    try {
      const { data } = await api.put(`/issues/${id}/vote`, { voteType });
      setIssue(withUserVote(data.issue, user._id));
    } catch {
      setIssue(prev);
    }
  };

  // ── Camera capture (resolve modal — no file uploads) ─────────────────────
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setVideoReady(false);
    setCameraActive(false);
  }, []);

  // Stop camera if the modal closes or component unmounts
  useEffect(() => () => stopCamera(), [stopCamera]);

  // Attach stream once <video> mounts inside the modal
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  const startResolveCamera = async () => {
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
        setCameraError('Camera permission was blocked. Enable it in browser settings and try again.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera detected. A live photo is required to submit verification.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError('Camera is in use by another app. Close it and try again.');
      } else {
        setCameraError(`Could not start the camera: ${err?.message || 'unknown error'}.`);
      }
      setCameraActive(false);
    }
  };

  const captureRepairPhoto = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera is still starting up — wait a moment and try again.');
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
    setPreviewUrl(dataUrl);
    setRepairImageUrl(dataUrl);
  };

  const handleRetakeRepair = async () => {
    setPreviewUrl('');
    setRepairImageUrl('');
    setImageSize('');
    await startResolveCamera();
  };

  const handleShare = async () => {
    const issueIdVal = issue?._id || issue?.id;
    const base       = (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/$/, '');
    const shareUrl   = `${base}/issues/${issueIdVal}`;
    const shareData  = {
      title: `JanSamadhan Issue #${String(issueIdVal).slice(-6).toUpperCase()}`,
      text:  issue?.title ? `"${issue.title}" — reported on JanSamadhan` : 'Civic issue reported on JanSamadhan',
      url:   shareUrl,
    };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch { /* user cancelled */ }
    } else {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  const closeResolveModal = () => {
    stopCamera();
    setShowResolveModal(false);
    setResolveError('');
    setCameraError('');
    setRepairImageUrl('');
    setPreviewUrl('');
    setImageSize('');
    setRemarks('');
  };

  const handleResolveSubmit = async (event) => {
    event.preventDefault();
    if (!repairImageUrl) {
      setResolveError('A live camera photo is required. Tap "Open Camera" and capture the site on-site.');
      return;
    }

    setIsSubmitting(true);
    setResolveError('');
    try {
      const position = await getCurrentPosition();
      const { data } = await api.post(`/issues/${id}/resolve`, {
        resolutionImageUrl: repairImageUrl,
        longitude: position.coords.longitude,
        latitude: position.coords.latitude,
        locationAccuracyMeters: position.coords.accuracy,
        remarks,
      });
      setIssue(withUserVote(data.issue, user?._id));
      closeResolveModal();
    } catch (err) {
      if (err.code === 1 || err.code === 2 || err.code === 3) {
        setResolveError('Location access is required. Enable GPS at the issue site and try again.');
      } else {
        setResolveError(err.response?.data?.message || err.message || 'Failed to submit repair verification');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Validation ────────────────────────────────────────────────────────────
  const handleValidate = async (status) => {
    if (validating) return;
    setValidating(status); setValidateError(''); setValidateSuccess('');
    try {
      const { data } = await api.put(`/issues/${id}/validate`, { status });
      setIssue(withUserVote(data.issue, user?._id));
      setValidateSuccess(
        status === 'approved'
          ? '✅ Fix approved — issue marked as Solved. Thank you!'
          : '⚠️ Fix rejected — issue is back Live for resubmission.'
      );
    } catch (err) {
      setValidateError(err.response?.data?.message || 'Validation failed — please try again.');
    } finally {
      setValidating(null);
    }
  };

  // ── Fetch audit chain (lazy — only when panel is opened) ──────────────────
  const handleAuditToggle = async () => {
    const nextOpen = !auditOpen;
    setAuditOpen(nextOpen);
    if (nextOpen && !auditData) {
      setAuditLoading(true);
      try {
        const { data } = await api.get(`/issues/${id}/audit`);
        setAuditData(data);
      } catch {
        setAuditData({ error: 'Could not load audit trail.' });
      } finally {
        setAuditLoading(false);
      }
    }
  };

  if (loading) return <Loader text="Loading issue…" />;

  if (error || !issue) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-red-50 px-4 py-10 text-center text-sm text-red-700">
        {error || 'Issue not found.'}
      </div>
    );
  }

  const statusCfg     = STATUS_CONFIG[issue.status] || STATUS_CONFIG.Live;
  const resolutionImg = issue.resolution?.resolutionImageUrl;
  const showAfter     = (issue.status === 'Solved' || issue.status === 'Pending_Validation') && resolutionImg;

  // Validation is restricted to the exact citizen who reported this issue
  const reporterObjectId = issue.reporterId?._id ?? issue.reporterId;
  const isReporter    = role === 'citizen' &&
                        Boolean(user?._id) &&
                        String(user._id) === String(reporterObjectId);
  const canValidate   = isReporter && issue.status === 'Pending_Validation';
  // Different citizen sees a read-only note instead of Approve/Reject
  const showAwaitingNote = !isReporter &&
                           role === 'citizen' &&
                           issue.status === 'Pending_Validation';
  const locationText  = issue.locationName || (
    issue.location?.coordinates
      ? `${issue.location.coordinates[1].toFixed(5)}°N, ${issue.location.coordinates[0].toFixed(5)}°E`
      : null
  );

  return (
    <div className="mx-auto max-w-2xl space-y-4">

      {/* Back nav */}
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
      </div>

      {/* ── Main card ─────────────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-sm font-bold text-blue-700">
              {issue.reporterId?.avatarUrl ? (
                <img src={issue.reporterId.avatarUrl} alt="avatar" className="h-full w-full object-cover" />
              ) : (
                (issue.reporterId?.name || 'Citizen')
                  .replace(/^Citizen\s*#?/i, '')
                  .trim()
                  .charAt(0)
                  .toUpperCase() || 'C'
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                {issue.reporterId?.name || `Citizen #${issue.reporterId?.publicId || 'JS-0000'}`}
              </p>
              <p className="text-[11px] text-slate-400">
                {formatTimestamp(issue.createdAt, lang)} · Public Report
              </p>
            </div>
          </div>
          <span className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusCfg.pill}`}>
            <span className="relative flex h-1.5 w-1.5">
              {statusCfg.pulse && (
                <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${statusCfg.dot} opacity-75`} />
              )}
              <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${statusCfg.dot}`} />
            </span>
            {statusCfg.label}
          </span>
        </div>

        {/* Title & meta */}
        <div className="px-5 pt-3">
          <h1 className="text-lg font-bold text-slate-900">{issue.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-600">
              {issue.category}
            </span>
            {locationText && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />{locationText}
              </span>
            )}
            {issue.slaDeadline && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                SLA: {new Date(issue.slaDeadline).toLocaleDateString()}
              </span>
            )}
            {(issue.severityLevel === 'Critical' || issue.severityLevel === 'High') && (
              <span className={`flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold ${
                issue.severityLevel === 'Critical'
                  ? 'border-red-300 bg-red-100 text-red-700'
                  : 'border-orange-300 bg-orange-100 text-orange-700'
              }`}>
                <AlertTriangle className="h-3 w-3" />
                {issue.severityLevel.toUpperCase()}
              </span>
            )}
            {issue.clusterCount > 1 && (
              <span className="flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 font-bold text-purple-700">
                <Zap className="h-3 w-3" />
                {issue.clusterCount} Reports Merged
              </span>
            )}
            {/* Solved Late badge — shown when resolved after SLA deadline */}
            {issue.status === 'Solved' && (
              issue.resolvedLate ||
              (issue.resolvedAt && issue.slaDeadline && new Date(issue.resolvedAt) > new Date(issue.slaDeadline))
            ) && (
              <span className="flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                ⏱ Solved Late
              </span>
            )}
          </div>
        </div>

        {/* Description */}
        {issue.description && (
          <p className="px-5 pt-3 text-sm leading-relaxed text-slate-700">{issue.description}</p>
        )}

        {/* English summary (AI translation) */}
        {issue.englishSummary && issue.englishSummary !== issue.description && (
          <div className="mx-5 mt-3 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-700">
            <span className="font-semibold">English summary: </span>{issue.englishSummary}
          </div>
        )}

        {/* Images */}
        {showAfter ? (
          <div className="mt-4 grid grid-cols-2 gap-2 px-5">
            <figure className="overflow-hidden rounded-xl">
              <img src={issue.originalImageUrl} alt="Before" className="h-48 w-full object-cover" />
              <figcaption className="pt-1 text-center text-[10px] font-bold uppercase text-slate-400">Before</figcaption>
            </figure>
            <figure className="overflow-hidden rounded-xl">
              <img src={resolutionImg} alt="After" className="h-48 w-full object-cover" />
              <figcaption className={`pt-1 text-center text-[10px] font-bold uppercase ${
                issue.status === 'Solved' ? 'text-green-600' : 'text-amber-600'
              }`}>
                {issue.status === 'Solved' ? 'After' : 'Proposed Fix'}
              </figcaption>
            </figure>
          </div>
        ) : issue.originalImageUrl ? (
          <div className="mt-4 px-5">
            <img src={issue.originalImageUrl} alt={issue.title} className="max-h-72 w-full rounded-xl object-cover" />
          </div>
        ) : null}

        {/* Resolution authority info */}
        {issue.resolution?.authorityId && (
          <div className="mx-5 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
            {/* Left — submitter identity */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium">Fix submitted by</span>

              {/* Anonymous public ID */}
              <span className="font-bold text-slate-900">
                #{
                  issue.resolution.authorityId.publicId
                  || `JS-${String(issue.resolution.authorityId._id || issue.resolution.authorityId).slice(-4).toUpperCase()}`
                }
              </span>

              {/* Role badge — department first, then civic title */}
              {(() => {
                const auth       = issue.resolution.authorityId;
                const dept       = auth.department || null;
                const role       = (auth.role || '').toLowerCase();
                if (dept) {
                  return (
                    <span className="inline-flex items-center rounded-full border border-blue-200/60 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      {dept} Dept.
                    </span>
                  );
                }
                if (role.includes('super') || role === 'admin') {
                  return (
                    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/60 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                      <span>✓</span> Civic Authority
                    </span>
                  );
                }
                if (role.includes('sub')) {
                  return (
                    <span className="inline-flex items-center rounded-full border border-sky-200/60 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                      Municipal Official
                    </span>
                  );
                }
                return (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                    Citizen
                  </span>
                );
              })()}
            </div>

            {/* Right — distance from site */}
            {issue.resolution.distanceFromIssueMeters !== undefined && (
              <span className="font-medium text-slate-400">
                {issue.resolution.distanceFromIssueMeters}m from site
              </span>
            )}
          </div>
        )}

        {/* Vote bar */}
        <div className="flex items-center gap-3 border-t border-slate-100 px-5 py-3 mt-4">
          <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1">
            <button
              type="button"
              disabled={!user}
              onClick={() => handleVote('upvote')}
              aria-label="Upvote"
              className={`rounded p-1.5 transition ${
                issue.userVote === 'upvote' ? 'text-green-600' : 'text-slate-400 hover:text-green-600'
              } disabled:opacity-40`}
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
            </button>
            <span className={`min-w-[24px] text-center text-sm font-bold ${
              (issue.netScore ?? 0) > 0 ? 'text-green-600'
              : (issue.netScore ?? 0) < 0 ? 'text-red-500'
              : 'text-slate-700'
            }`}>
              {issue.netScore ?? 0}
            </span>
            <button
              type="button"
              disabled={!user}
              onClick={() => handleVote('downvote')}
              aria-label="Downvote"
              className={`rounded p-1.5 transition ${
                issue.userVote === 'downvote' ? 'text-red-500' : 'text-slate-400 hover:text-red-500'
              } disabled:opacity-40`}
            >
              <ArrowDown className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
          {!user && (
            <Link to="/login" className="text-xs font-semibold text-blue-600 hover:underline">
              Sign in to vote
            </Link>
          )}

          {/* Share button */}
          <button
            type="button"
            onClick={handleShare}
            className={`ml-auto flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              copiedShare
                ? 'border-green-200 bg-green-50 text-green-700'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" />
            {copiedShare ? 'Link copied!' : 'Share'}
          </button>
        </div>

        {/* Validation bar */}
        {canValidate && (
          <div className="mx-5 mb-4 space-y-1.5">
            {validateSuccess ? (
              <div className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-xs font-medium text-green-800">
                {validateSuccess}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5">
                <span className="text-xs font-semibold text-amber-800">Is this fix complete?</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!!validating}
                    onClick={() => handleValidate('approved')}
                    className="flex items-center gap-1 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-green-700 disabled:opacity-60"
                  >
                    {validating === 'approved'
                      ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      : <CheckCircle className="h-3.5 w-3.5" />}
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={!!validating}
                    onClick={() => handleValidate('rejected')}
                    className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                  >
                    {validating === 'rejected'
                      ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      : <XCircle className="h-3.5 w-3.5" />}
                    Reject
                  </button>
                </div>
              </div>
            )}
            {validateError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
                {validateError}
              </p>
            )}
          </div>
        )}

        {/* Read-only note for citizens who are NOT the reporter */}
        {showAwaitingNote && (
          <div className="mx-5 mb-4 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2">
            <p className="text-xs font-medium text-amber-700">
              ⏳ Awaiting reporter validation
            </p>
          </div>
        )}
      </div>

      {isAuthority && (issue.status === 'Live' || issue.status === 'Escalated') && (
        <div className={`space-y-4 rounded-3xl border p-5 shadow-sm sm:p-6 ${
          issue.status === 'Escalated'
            ? 'border-amber-300/80 bg-amber-50'
            : 'border-emerald-200/80 bg-emerald-50'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`rounded-2xl p-2.5 text-white shadow-sm ${
                issue.status === 'Escalated' ? 'bg-amber-500' : 'bg-emerald-600'
              }`}>
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className={`text-base font-bold ${
                  issue.status === 'Escalated' ? 'text-amber-900' : 'text-emerald-900'
                }`}>
                  {issue.status === 'Escalated'
                    ? '⚠️ Escalated — SLA Breached'
                    : 'Department Resolution Control'}
                </h3>
                <p className={`text-xs font-medium ${
                  issue.status === 'Escalated' ? 'text-amber-700' : 'text-emerald-700'
                }`}>
                  {issue.status === 'Escalated'
                    ? 'This issue exceeded its SLA deadline. Resolve it immediately — it will be marked Solved Late.'
                    : 'As an authorized official, you can submit proof of repair. GPS must match the original site (within 100m).'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setResolveError('');
                setShowResolveModal(true);
              }}
              className={`flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all active:scale-95 ${
                issue.status === 'Escalated'
                  ? 'bg-amber-500 hover:bg-amber-600'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <CheckCircle className="h-4 w-4" />
              Resolve Issue
            </button>
          </div>
        </div>
      )}

      {showResolveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Submit Repair Verification</h3>
              <button type="button" onClick={closeResolveModal} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleResolveSubmit} className="space-y-4">
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                Device location must match the original issue coordinates. Off-site submissions are rejected.
              </p>

              {resolveError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {resolveError}
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Repair Verification Photo{' '}
                  <span className="text-[10px] font-normal text-slate-400">— live camera only</span>
                </label>

                {/* Camera error */}
                {cameraError && (
                  <p className="mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {cameraError}
                  </p>
                )}

                {previewUrl ? (
                  /* ── Captured preview ──────────────────────────────────── */
                  <div className="relative overflow-hidden rounded-xl border border-slate-200">
                    <img
                      src={previewUrl}
                      alt="Repair preview"
                      className="h-36 w-full object-cover"
                    />
                    <div className="absolute bottom-1.5 right-1.5 flex gap-1.5">
                      <button
                        type="button"
                        onClick={handleRetakeRepair}
                        className="flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-md transition hover:bg-white active:scale-95"
                      >
                        <RotateCcw className="h-3 w-3 text-emerald-600" />
                        Retake
                      </button>
                    </div>
                    {imageSize && (
                      <p className="mt-1 text-[11px] font-medium text-slate-500">{imageSize}</p>
                    )}
                  </div>
                ) : cameraActive ? (
                  /* ── Live stream ───────────────────────────────────────── */
                  <div className="overflow-hidden rounded-xl border border-slate-300 bg-black">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="h-36 w-full object-cover"
                      onLoadedMetadata={() => setVideoReady(true)}
                      onCanPlay={() => setVideoReady(true)}
                      onError={() => { setCameraError('Preview failed — close and reopen camera.'); stopCamera(); }}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-1.5 bg-black px-2.5 py-2">
                      <span className="text-[10px] font-medium text-slate-300">● Live — frame the repaired area</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={captureRepairPhoto}
                          disabled={!videoReady}
                          className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Camera className="h-3 w-3" />
                          Capture
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="rounded-lg border border-slate-600 px-2 py-1 text-[11px] font-bold text-slate-300 transition hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* ── Idle: open camera ─────────────────────────────────── */
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center">
                    <Camera className="mb-1 h-6 w-6 text-slate-300" />
                    <p className="text-xs font-medium text-slate-600">Live on-site photo required</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">File uploads are not accepted.</p>
                    <button
                      type="button"
                      onClick={startResolveCamera}
                      className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 active:scale-95"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Open Camera
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Resolution Remarks</label>
                <textarea
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  placeholder="Enter action details or completion notes..."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                  rows={3}
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeResolveModal}
                  className="w-full rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit for Validation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── AUDIT TRAIL PANEL ─────────────────────────────────────────────── */}
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
        {/* Collapsible header */}
        <button
          type="button"
          onClick={handleAuditToggle}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2">
            {auditData && !auditData.error
              ? auditData.integrity?.valid
                ? <ShieldCheck className="h-4 w-4 text-green-600" />
                : <ShieldAlert className="h-4 w-4 text-red-600" />
              : <ShieldCheck className="h-4 w-4 text-slate-400" />
            }
            <div>
              <p className="text-sm font-bold text-slate-900">Audit Trail</p>
              <p className="text-[11px] text-slate-400">
                Cryptographic hash-chain · tamper-evident lifecycle ledger
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {auditData && !auditData.error && (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                auditData.integrity?.valid
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}>
                {auditData.integrity?.valid ? '✓ Intact' : '✗ Tampered'}
              </span>
            )}
            {auditOpen
              ? <ChevronUp className="h-4 w-4 text-slate-400" />
              : <ChevronDown className="h-4 w-4 text-slate-400" />
            }
          </div>
        </button>

        {/* Chain content */}
        {auditOpen && (
          <div className="border-t border-slate-100 px-5 pb-5 pt-4">
            {auditLoading && (
              <div className="flex items-center gap-2 py-6 text-xs text-slate-400">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Verifying chain integrity…
              </div>
            )}

            {auditData?.error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {auditData.error}
              </p>
            )}

            {auditData && !auditData.error && !auditLoading && (
              <>
                {/* Integrity banner */}
                <div className={`mb-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                  auditData.integrity?.valid
                    ? 'border-green-200 bg-green-50 text-green-800'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}>
                  {auditData.integrity?.valid
                    ? <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                    : <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  }
                  <div>
                    <p className="font-bold">
                      {auditData.integrity?.valid
                        ? 'Chain integrity verified — all blocks intact'
                        : `Chain integrity FAILED at block ${auditData.integrity?.brokenAt}`
                      }
                    </p>
                    {auditData.integrity?.reason && (
                      <p className="mt-0.5 font-mono text-[10px] opacity-80">
                        {auditData.integrity.reason}
                      </p>
                    )}
                  </div>
                </div>

                {/* Block list */}
                {auditData.auditLogs.length === 0 ? (
                  <p className="text-xs italic text-slate-400">No audit entries yet.</p>
                ) : (
                  <ol className="relative border-l border-slate-200 space-y-0">
                    {auditData.auditLogs.map((block, i) => {
                      const ACTION_CFG = {
                        ISSUE_CREATED:        { label: 'Issue Created',        color: 'bg-blue-500'   },
                        RESOLUTION_SUBMITTED: { label: 'Fix Submitted',        color: 'bg-amber-500'  },
                        RESOLUTION_APPROVED:  { label: 'Fix Approved',         color: 'bg-green-500'  },
                        RESOLUTION_REJECTED:  { label: 'Fix Rejected',         color: 'bg-red-500'    },
                      };
                      const cfg = ACTION_CFG[block.action] || { label: block.action, color: 'bg-slate-400' };
                      const isLast = i === auditData.auditLogs.length - 1;

                      return (
                        <li key={i} className={`ml-4 ${isLast ? 'pb-0' : 'pb-5'}`}>
                          {/* Timeline dot */}
                          <span className={`absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white ${cfg.color}`} />

                          <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                            {/* Action + block number */}
                            <div className="flex items-center justify-between gap-2">
                              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${cfg.color}`}>
                                {cfg.label}
                              </span>
                              <span className="text-[10px] text-slate-400">Block #{i}</span>
                            </div>

                            {/* Timestamp */}
                            <p className="mt-1 text-[11px] text-slate-500">
                              {new Date(block.timestamp).toLocaleString()}
                            </p>

                            {/* Role */}
                            <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                              Actor role: <span className="text-slate-600">{block.actorRole}</span>
                            </p>

                            {/* Hash chain (truncated for readability) */}
                            <div className="mt-1.5 space-y-0.5">
                              <p className="font-mono text-[9px] text-slate-300">
                                prev: {block.previousHash === 'GENESIS'
                                  ? <span className="text-indigo-400">GENESIS</span>
                                  : block.previousHash.slice(0, 16) + '…'
                                }
                              </p>
                              <p className="font-mono text-[9px] text-slate-400">
                                hash: {block.currentHash.slice(0, 16)}…
                              </p>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
