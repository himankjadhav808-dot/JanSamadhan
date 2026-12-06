import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Globe,
  Trash2,
  LoaderCircle,
  CheckCircle,
  LogOut,
  ShieldAlert,
} from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../lib/api';
import { AVATAR_PRESETS, findPresetByDataUri } from '../utils/avatars';

// ── Reusable section card ────────────────────────────────────────────────────
function Card({ children, className = '' }) {
  return (
    <div className={`bg-white border border-gray-200 rounded-2xl p-6 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

// ── Section heading ──────────────────────────────────────────────────────────
function SectionHeading({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2 mb-5">
      <Icon className="h-5 w-5 text-cyan-600" />
      <h2 className="text-base font-bold text-gray-900">{title}</h2>
    </div>
  );
}

// ── Password input with eye toggle ──────────────────────────────────────────
function PasswordField({ label, value, onChange, autoComplete, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="mb-1 block text-xs font-bold text-gray-700 tracking-wider uppercase">
        {label}
      </label>
      <div className="relative">
        <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
        <input
          type={show ? 'text' : 'password'}
          required
          minLength={8}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="w-full rounded-lg bg-gray-50 border border-gray-300 text-gray-900 placeholder-gray-400 py-3 pl-10 pr-10 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}

// ── Inline feedback banner ───────────────────────────────────────────────────
function Feedback({ type, message }) {
  if (!message) return null;
  const styles =
    type === 'success'
      ? 'bg-green-50 border-green-200 text-green-700'
      : 'bg-red-50 border-red-200 text-red-700';
  return (
    <div className={`mt-3 rounded-lg border px-4 py-3 text-sm flex items-center gap-2 ${styles}`}>
      {type === 'success' && <CheckCircle className="h-4 w-4 shrink-0" />}
      {message}
    </div>
  );
}

// ============================================================================
export default function Settings() {
  const { user, updateUser, logout } = useAuth();
  const { lang, changeLanguage, t } = useLanguage();
  const navigate = useNavigate();

  // ── Profile state ──────────────────────────────────────────────────────────
  // Avatar: one of the DiceBear preset data URIs, a Google profile picture
  // (https), or '' for the "Reset to Initials" badge.
  const [name, setName]         = useState(user?.name || '');
  const [avatar, setAvatar]     = useState(user?.avatarUrl || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState(null); // { type, message }

  const activePreset = findPresetByDataUri(avatar);
  const userInitial  = (name || user?.name || 'U').trim().charAt(0).toUpperCase();

  // ── Password state ─────────────────────────────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState(null);
  const [googleVerifying, setGoogleVerifying] = useState(false);

  // Holds the fresh Google ID token between the popup callback and the API call.
  // Using a ref avoids a stale-closure issue inside the useGoogleLogin callback.
  const pendingGoogleToken = useRef(null);

  // submitWithGoogleToken is defined with useCallback so useGoogleLogin's
  // onSuccess closure always sees the latest newPassword / confirmPassword values.
  const submitWithGoogleToken = useCallback(
    async (googleAccessToken) => {
      setPasswordFeedback(null);
      setPasswordSaving(true);
      try {
        const { data } = await api.post('/users/reset-password-google', {
          googleAccessToken,
          newPassword,
          confirmPassword,
        });
        updateUser({ ...user, hasLocalPassword: true });
        setPasswordFeedback({
          type: 'success',
          message:
            data.message ||
            'Password updated successfully. You can now sign in with Google or email & password.',
        });
        setNewPassword('');
        setConfirmPassword('');
      } catch (err) {
        setPasswordFeedback({
          type: 'error',
          message:
            err.response?.data?.message || err.message || 'Failed to set password.',
        });
      } finally {
        setPasswordSaving(false);
        setGoogleVerifying(false);
        pendingGoogleToken.current = null;
      }
    },
    [newPassword, confirmPassword, user, updateUser],
  );

  // useGoogleLogin triggers the Google OAuth popup and returns an access_token
  // once the user confirms. We pass it to our backend which verifies it via
  // Google's userinfo endpoint.
  const triggerGoogleVerify = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      pendingGoogleToken.current = tokenResponse.access_token;
      await submitWithGoogleToken(tokenResponse.access_token);
    },
    onError: () => {
      setGoogleVerifying(false);
      setPasswordFeedback({
        type: 'error',
        message: 'Google sign-in was cancelled or failed. Please try again.',
      });
    },
    flow: 'implicit',
    prompt: 'select_account',
  });

  // ── Danger zone state ──────────────────────────────────────────────────────
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState(null);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileFeedback(null);
    setProfileSaving(true);
    try {
      const { data } = await api.put('/users/profile', {
        name,
        avatarUrl: avatar,   // preset data URI, or '' for initials badge
      });
      updateUser(data.user);
      setProfileFeedback({ type: 'success', message: 'Profile updated successfully.' });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to update profile.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'error', message: 'New passwords do not match.' });
      return;
    }
    setPasswordSaving(true);
    try {
      await api.put('/users/change-password', { currentPassword, newPassword });
      setPasswordFeedback({ type: 'success', message: 'Password changed successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to change password.',
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteFeedback(null);
    setDeleting(true);
    try {
      await api.delete('/users/account');
      localStorage.clear();
      sessionStorage.clear();
      window.location.href = '/login';
    } catch (err) {
      setDeleteFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to delete account.',
      });
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to log out?')) {
      logout();
      navigate('/login');
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-8">
      <h1 className="text-2xl font-bold text-gray-900">{t.settings}</h1>

      {/* ── Profile ──────────────────────────────────────────────────────── */}
      <Card>
        <SectionHeading icon={User} title={t.profile} />
        <form onSubmit={handleProfileSave} className="space-y-5" lang={lang}>

          {/* ── Choose Your Avatar (Bitmoji-style presets) ───────────────── */}
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-700">
              {t.avatar} — Choose Your Avatar
            </p>

            {/* Current avatar preview */}
            <div className="mb-4 flex items-center gap-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full bg-brand-100">
                {avatar ? (
                  <img src={avatar} alt="Current avatar" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-brand-700">
                    {userInitial}
                  </div>
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-gray-800">
                  {activePreset ? activePreset.label
                    : avatar ? 'Google profile photo'
                    : 'Initials badge'}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  Pick an illustrated avatar below — no photo uploads.
                </p>
              </div>
            </div>

            {/* Preset grid */}
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {AVATAR_PRESETS.map((preset) => {
                const isActive = activePreset?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAvatar(preset.dataUri)}
                    title={preset.label}
                    aria-label={`Choose avatar: ${preset.label}`}
                    className={`relative aspect-square overflow-hidden rounded-full border-2 transition ${
                      isActive
                        ? 'border-cyan-500 ring-2 ring-cyan-200'
                        : 'border-gray-200 hover:border-cyan-300'
                    }`}
                  >
                    <img src={preset.dataUri} alt={preset.label} className="h-full w-full object-cover" />
                    {isActive && (
                      <span className="absolute bottom-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-cyan-600 text-white shadow">
                        <CheckCircle className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Reset to Initials tile */}
              <button
                type="button"
                onClick={() => setAvatar('')}
                title="Reset to Initials"
                aria-label="Reset to initials badge"
                className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-full border-2 bg-gradient-to-br from-slate-100 to-slate-200 transition ${
                  avatar === ''
                    ? 'border-cyan-500 ring-2 ring-cyan-200'
                    : 'border-gray-200 hover:border-cyan-300'
                }`}
              >
                <span className="text-xl font-bold text-brand-700">{userInitial}</span>
                {avatar === '' && (
                  <span className="absolute bottom-0.5 right-0.5 flex items-center justify-center rounded-full bg-cyan-600 text-white shadow">
                    <CheckCircle className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700 tracking-wider uppercase">
              {t.fullName}
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg bg-gray-50 border border-gray-300 text-gray-900 placeholder-gray-400 py-3 pl-10 pr-4 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                placeholder={t.placeholderFullName}
              />
            </div>
          </div>

          {/* Email — read only */}
          <div>
            <label className="mb-1 block text-xs font-bold text-gray-700 tracking-wider uppercase">
              {t.email}
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                readOnly
                value={user?.email || ''}
                className="w-full rounded-lg bg-gray-100 border border-gray-200 text-gray-500 py-3 pl-10 pr-4 text-sm outline-none cursor-not-allowed"
              />
            </div>
            <p className="mt-1 text-xs text-gray-400">Email cannot be changed.</p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={profileSaving}
              className="flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 transition disabled:opacity-70"
            >
              {profileSaving && <LoaderCircle className="h-4 w-4 animate-spin" />}
              {t.saveChanges}
            </button>
          </div>
          <Feedback {...(profileFeedback || {})} message={profileFeedback?.message} />
        </form>
      </Card>

      {/* ── Preferences ──────────────────────────────────────────────────── */}
      <Card>
        <SectionHeading icon={Globe} title={t.preferences} />
        <div>
          <label className="mb-1 block text-xs font-bold text-gray-700 tracking-wider uppercase">
            {t.languageLabel}
          </label>
          <select
            value={lang}
            onChange={(e) => changeLanguage(e.target.value)}
            className="w-full max-w-xs rounded-lg bg-gray-50 border border-gray-300 text-gray-900 py-3 px-4 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>
      </Card>

      {/* ── Security ─────────────────────────────────────────────────────── */}
      <Card>
        <SectionHeading icon={Lock} title={t.security} />
        {/* ── Branch A: Google account — set/reset password via Google re-auth ── */}
        {user?.googleId ? (
          <div className="space-y-4">
            {/* Status badge */}
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <svg className="h-3.5 w-3.5" viewBox="0 0 48 48" fill="none">
                  <path fill="#4285F4" d="M44.5 20H24v8.5h11.7C34.2 33.3 29.6 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 2.9l6.1-6.1C34.3 6.5 29.4 4.5 24 4.5 12.7 4.5 3.5 13.7 3.5 25S12.7 45.5 24 45.5c10.7 0 20-8 20-20.5 0-1.4-.1-2.7-.5-5z"/>
                </svg>
                {t.googleSignInBadge}
              </span>
              {user?.hasLocalPassword && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle className="h-3 w-3" />
                  Local password set
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500">
              Verify your Google account to {user?.hasLocalPassword ? 'reset' : 'set'} your
              JanSamadhan login password — no old password required.
            </p>

            {/* Password fields */}
            <div className="space-y-4">
              <PasswordField
                label={t.newPassword}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder={t.placeholderNewPassword}
              />
              <PasswordField
                label={t.confirmPassword}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                placeholder={t.placeholderConfirmPassword}
              />
            </div>

            {/* Single action button — validates locally, then opens Google popup */}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={passwordSaving || googleVerifying}
                onClick={() => {
                  setPasswordFeedback(null);
                  if (newPassword.length < 8) {
                    setPasswordFeedback({ type: 'error', message: 'Password must be at least 8 characters.' });
                    return;
                  }
                  if (newPassword !== confirmPassword) {
                    setPasswordFeedback({ type: 'error', message: 'Passwords do not match.' });
                    return;
                  }
                  setGoogleVerifying(true);
                  triggerGoogleVerify();
                }}
                className="inline-flex items-center gap-2.5 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {(passwordSaving || googleVerifying) ? (
                  <LoaderCircle className="h-4 w-4 animate-spin text-blue-600" />
                ) : (
                  <svg className="h-4 w-4" viewBox="0 0 48 48" fill="none">
                    <path fill="#4285F4" d="M44.5 20H24v8.5h11.7C34.2 33.3 29.6 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 2.9l6.1-6.1C34.3 6.5 29.4 4.5 24 4.5 12.7 4.5 3.5 13.7 3.5 25S12.7 45.5 24 45.5c10.7 0 20-8 20-20.5 0-1.4-.1-2.7-.5-5z"/>
                  </svg>
                )}
                {googleVerifying
                  ? 'Verifying with Google…'
                  : passwordSaving
                    ? 'Saving…'
                    : `Verify with Google & ${user?.hasLocalPassword ? 'Reset' : 'Set'} Password`}
              </button>
            </div>

            <Feedback {...(passwordFeedback || {})} message={passwordFeedback?.message} />
          </div>
        ) : (
          /* ── Branch B: account already has a local password ──────────── */
          <form onSubmit={handlePasswordChange} className="space-y-4" lang={lang}>
            <PasswordField
              label={t.currentPassword}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              placeholder={t.placeholderCurrentPassword}
            />
            <PasswordField
              label={t.newPassword}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              placeholder={t.placeholderNewPassword}
            />
            <PasswordField
              label={t.confirmPassword}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              placeholder={t.placeholderConfirmPassword}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={passwordSaving}
                className="flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 transition disabled:opacity-70"
              >
                {passwordSaving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {t.changePassword}
              </button>
            </div>
            <Feedback {...(passwordFeedback || {})} message={passwordFeedback?.message} />
          </form>
        )}
      </Card>

      {/* ── Account Session / Logout ──────────────────────────────────────── */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center gap-3 text-red-600">
          <div className="p-2 bg-red-50 rounded-xl">
            <ShieldAlert className="w-5 h-5"/>
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Account Session</h3>
            <p className="text-xs text-slate-500 font-medium">Manage your active session on this device</p>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex justify-between items-center flex-wrap gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-700">Log Out of JanSamadhan</p>
            <p className="text-[11px] text-slate-400">You will need to sign in again to submit or track reports.</p>
          </div>
          <button
            onClick={handleLogout}
            className="px-5 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-2xl transition-all flex items-center gap-2 border border-red-200/60 active:scale-95"
          >
            <LogOut className="w-4 h-4"/>
            Log Out
          </button>
        </div>
      </div>

      {/* ── Danger Zone ──────────────────────────────────────────────────── */}
      <div className="bg-red-50 border border-red-200 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <Trash2 className="h-5 w-5 text-red-600" />
          <h2 className="text-base font-bold text-red-700">{t.dangerZone}</h2>
        </div>
        <p className="text-sm text-red-600 mb-4">
          Permanently deletes your account and all associated data. This cannot be undone.
        </p>
        <button
          type="button"
          onClick={() => { setShowDeleteModal(true); setDeleteConfirmText(''); setDeleteFeedback(null); }}
          className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition"
        >
          {t.deleteAccount}
        </button>
      </div>

      {/* ── Delete confirmation modal ─────────────────────────────────────── */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={(e) => { if (e.target === e.currentTarget) setShowDeleteModal(false); }}
        >
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-gray-200 p-6">
            <div className="flex items-center gap-2 mb-3">
              <Trash2 className="h-5 w-5 text-red-600" />
              <h3 className="text-lg font-bold text-gray-900">{t.deleteAccount}</h3>
            </div>
            <p className="text-sm text-gray-600 mb-5">
              This will permanently delete your account and cannot be reversed. To continue, type{' '}
              <span className="font-mono font-bold text-red-600">DELETE</span> below.
            </p>

            <label className="mb-1 block text-xs font-bold text-gray-700 tracking-wider uppercase">
              {t.confirmDelete}
            </label>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              className="w-full rounded-lg bg-gray-50 border border-gray-300 text-gray-900 placeholder-gray-400 py-2.5 px-4 text-sm font-mono outline-none focus:bg-white focus:ring-2 focus:ring-red-500 focus:border-red-500 mb-4"
              placeholder="DELETE"
              autoComplete="off"
            />

            {deleteFeedback && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {deleteFeedback.message}
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText !== 'DELETE' || deleting}
                onClick={handleDeleteAccount}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting && <LoaderCircle className="h-4 w-4 animate-spin" />}
                Permanently Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
