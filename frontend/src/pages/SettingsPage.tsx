/**
 * Settings Page
 * Profile management, workspace preferences, password updates, data export, and account deletion.
 */

import { FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppPageShell from '../components/AppPageShell';
import { useAuth } from '../contexts/authContextStore';
import { useTheme } from '../hooks/useTheme';
import { useToast } from '../contexts/toastContextStore';
import { apiService } from '../services/api';
import { isAnalyticsBlocked, setAnalyticsOptOut } from '../hooks/useAnalytics';

interface Settings {
  userName: string;
  email: string;
}

const SettingsPage = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, updateUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [settings, setSettings] = useState<Settings>(() => {
    const savedSettings = localStorage.getItem('vnotes_settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings) as Partial<Settings>;
        return {
          userName: parsed.userName ?? user?.name ?? '',
          email: parsed.email ?? user?.email ?? '',
        };
      } catch {
        // Fallback to auth user
      }
    }
    return { userName: user?.name ?? '', email: user?.email ?? '' };
  });

  const [defaultLanguage, setDefaultLanguage] = useState(
    () => user?.preferences?.defaultLanguage ?? 'en'
  );
  const [autoTranscribe, setAutoTranscribe] = useState(
    () => user?.preferences?.autoTranscribe ?? false
  );
  const [defaultPlaybackSpeed, setDefaultPlaybackSpeed] = useState(
    () => user?.preferences?.defaultPlaybackSpeed ?? 1.0
  );
  const [analyticsOptOut, setAnalyticsOptOutState] = useState(() => isAnalyticsBlocked());

  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Data export & Account deletion state
  const [exportingData, setExportingData] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isAuthenticated || typeof apiService?.getUserProfile !== 'function') return;
    let cancelled = false;
    apiService
      .getUserProfile()
      .then((profile) => {
        if (cancelled || !profile) return;
        setSettings((prev) => ({
          userName: localStorage.getItem('vnotes_settings')
            ? prev.userName
            : (profile.name ?? prev.userName),
          email: localStorage.getItem('vnotes_settings')
            ? prev.email
            : (profile.email ?? prev.email),
        }));
        if (profile.preferences?.defaultLanguage) {
          setDefaultLanguage(profile.preferences.defaultLanguage);
        }
        if (typeof profile.preferences?.autoTranscribe === 'boolean') {
          setAutoTranscribe(profile.preferences.autoTranscribe);
        }
        if (typeof profile.preferences?.defaultPlaybackSpeed === 'number') {
          setDefaultPlaybackSpeed(profile.preferences.defaultPlaybackSpeed);
        }
      })
      .catch(() => {
        // Keep local settings if profile endpoint is mocked/unavailable
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setSettings((prev) => ({
      ...prev,
      [name]: value,
    }));
    setIsSaved(false);
    setErrorMessage(null);
  };

  const handleSave = async () => {
    try {
      setErrorMessage(null);
      setIsSaving(true);
      localStorage.setItem('vnotes_settings', JSON.stringify(settings));
      setAnalyticsOptOut(analyticsOptOut);

      if (isAuthenticated && typeof apiService?.updateUserProfile === 'function') {
        try {
          const updated = await apiService.updateUserProfile({
            name: settings.userName.trim() || undefined,
            preferences: {
              theme,
              defaultLanguage,
              autoTranscribe,
              defaultPlaybackSpeed,
            },
          });
          if (updated) {
            updateUser?.(updated);
          }
        } catch {
          // Local persistence succeeded even if offline/mocked
        }
      }

      setIsSaved(true);
      showToast({ type: 'success', title: 'Settings saved' });
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => setIsSaved(false), 2500);
    } catch (error) {
      console.error('Error saving settings:', error);
      setErrorMessage('Failed to save settings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast({ type: 'error', title: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showToast({ type: 'error', title: 'New passwords do not match.' });
      return;
    }

    setChangingPassword(true);
    try {
      await apiService.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showToast({ type: 'success', title: 'Password updated successfully' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Password update failed',
        description: err instanceof Error ? err.message : 'Please check your current password.',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleExportAccountData = async () => {
    setExportingData(true);
    try {
      const blob = await apiService.exportUserData();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vnotes-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast({ type: 'success', title: 'Account data exported' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setExportingData(false);
    }
  };

  const handleConfirmDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText !== 'DELETE') return;
    setDeletingAccount(true);
    try {
      await apiService.deleteUserAccount();
      localStorage.removeItem('vnotes_settings');
      logout();
      showToast({ type: 'info', title: 'Account permanently deleted' });
      navigate('/', { replace: true });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Account deletion failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleLogout = () => {
    try {
      setErrorMessage(null);
      localStorage.removeItem('vnotes_settings');
      logout();
      navigate('/');
    } catch (error) {
      console.error('Error during logout:', error);
      setErrorMessage('Failed to logout. Please try again.');
    }
  };

  return (
    <AppPageShell>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[var(--surface-page)] text-[var(--ink-primary)]">
        <div className="p-xl max-w-4xl mx-auto w-full space-y-8">
          {/* Header */}
          <div>
            <h1 className="text-4xl font-display font-bold">Settings</h1>
            <p className="text-[var(--ink-secondary)] mt-sm text-base">
              Manage your profile, transcription preferences, security, and account data.
            </p>
          </div>

          {/* Profile & Workspace Preferences */}
          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 space-y-6">
            <h2 className="font-display text-lg font-bold">Profile &amp; Workspace Preferences</h2>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="userName"
                  className="block font-semibold text-sm text-[var(--ink-secondary)] mb-2"
                >
                  User Name
                </label>
                <input
                  id="userName"
                  name="userName"
                  type="text"
                  value={settings.userName}
                  onChange={handleInputChange}
                  placeholder="Enter your name"
                  className="w-full px-3.5 py-2.5 border border-[var(--border-hairline)] rounded-lg bg-[var(--surface-page)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block font-semibold text-sm text-[var(--ink-secondary)] mb-2"
                >
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={settings.email}
                  onChange={handleInputChange}
                  placeholder="Enter your email"
                  className="w-full px-3.5 py-2.5 border border-[var(--border-hairline)] rounded-lg bg-[var(--surface-page)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="default-language"
                  className="block font-semibold text-sm text-[var(--ink-secondary)] mb-2"
                >
                  Default Transcription Language
                </label>
                <select
                  id="default-language"
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[var(--border-hairline)] rounded-lg bg-[var(--surface-page)] text-[var(--ink-primary)]"
                >
                  <option value="en">English (en)</option>
                  <option value="es">Spanish (es)</option>
                  <option value="fr">French (fr)</option>
                  <option value="de">German (de)</option>
                  <option value="ja">Japanese (ja)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="default-speed"
                  className="block font-semibold text-sm text-[var(--ink-secondary)] mb-2"
                >
                  Default Playback Speed
                </label>
                <select
                  id="default-speed"
                  value={String(defaultPlaybackSpeed)}
                  onChange={(e) => setDefaultPlaybackSpeed(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-[var(--border-hairline)] rounded-lg bg-[var(--surface-page)] text-[var(--ink-primary)]"
                >
                  <option value="0.75">0.75x</option>
                  <option value="1">1.00x (Normal)</option>
                  <option value="1.25">1.25x</option>
                  <option value="1.5">1.50x</option>
                  <option value="2">2.00x</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-sm font-medium">Theme Mode</span>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Current appearance: {theme === 'dark' ? 'Dark' : 'Light'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3.5 py-1.5 text-xs font-semibold hover:border-primary/50"
                >
                  Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
                </button>
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-sm font-medium">Auto-transcribe new uploads</span>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Automatically queue transcription after recording or upload.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoTranscribe}
                  onChange={(e) => setAutoTranscribe(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-sm font-medium">Opt out of privacy-friendly analytics</span>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Respects browser Do Not Track headers automatically.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analyticsOptOut}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setAnalyticsOptOutState(next);
                    setAnalyticsOptOut(next);
                  }}
                  className="h-4 w-4 accent-primary"
                />
              </label>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 bg-error/10 border border-error/30 text-error rounded-lg text-sm font-medium"
              >
                {errorMessage}
              </div>
            )}

            {isSaved && (
              <div
                role="status"
                className="p-3 bg-success/10 border border-success/30 text-success rounded-lg text-sm font-medium flex items-center gap-2"
              >
                <span aria-hidden="true" className="material-symbols-outlined">
                  check_circle
                </span>
                Settings saved successfully
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-4 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--accent-surface)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-on-surface)] transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-base">
                  save
                </span>
                {isSaving ? 'Saving...' : 'Save Settings'}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 px-6 py-2.5 border border-[var(--border-hairline)] text-[var(--ink-primary)] rounded-lg font-semibold text-sm hover:bg-[var(--surface-subtle)] flex items-center justify-center gap-2"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-base">
                  logout
                </span>
                Logout
              </button>
            </div>
          </section>

          {/* Change Password */}
          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6">
            <h2 className="font-display text-lg font-bold">Password &amp; Security</h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Update your account password or set a password if you previously signed in with
              Google.
            </p>
            <form
              onSubmit={handlePasswordChange}
              className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3"
            >
              <div>
                <label
                  htmlFor="current-password"
                  className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Current password
                </label>
                <input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Optional for OAuth accounts"
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Confirm new password
                </label>
                <input
                  id="confirm-new-password"
                  type="password"
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="submit"
                  disabled={changingPassword || !newPassword}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-4 py-2 text-xs font-semibold hover:border-primary/50 disabled:opacity-60"
                >
                  {changingPassword ? 'Updating password...' : 'Update Password'}
                </button>
              </div>
            </form>
          </section>

          {/* Data Export & Account Deletion */}
          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Data Ownership &amp; Account</h2>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div>
                <p className="text-sm font-semibold">Export My Account Data</p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Download a complete JSON archive of your profile, folders, recordings, and
                  transcripts.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportAccountData}
                disabled={exportingData}
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-4 py-2 text-xs font-semibold hover:border-primary/50 disabled:opacity-60"
              >
                {exportingData ? 'Preparing export...' : 'Download JSON Archive'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-error">Delete Account</p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Permanently remove your account, folders, share links, and all uploaded media.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="rounded-lg border border-error/40 bg-error/10 px-4 py-2 text-xs font-semibold text-error hover:bg-error/20"
              >
                Delete Account
              </button>
            </div>
          </section>
        </div>

        {showDeleteModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          >
            <form
              onSubmit={handleConfirmDeleteAccount}
              className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 shadow-2xl space-y-4"
            >
              <h2 id="delete-account-title" className="font-display text-lg font-bold text-error">
                Confirm Permanent Account Deletion
              </h2>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                This action cannot be undone. All your voice recordings, transcripts, summaries, and
                folders will be erased. Type <strong className="font-mono">DELETE</strong> below to
                confirm.
              </p>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE to confirm"
                aria-label="Confirmation text"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-page)] px-3 py-2 font-mono text-sm"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeleteConfirmText('');
                  }}
                  className="rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleteConfirmText !== 'DELETE' || deletingAccount}
                  className="rounded-lg bg-error px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {deletingAccount ? 'Deleting...' : 'Permanently Delete'}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </AppPageShell>
  );
};

export default SettingsPage;
