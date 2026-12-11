/**
 * Settings Page - Editorial Design
 * User preferences and account management
 */

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppPageShell from '../components/AppPageShell';

interface Settings {
  userName: string;
  email: string;
}

const SettingsPage = () => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<Settings>(() => {
    const savedSettings = localStorage.getItem('vnotes_settings');
    if (!savedSettings) {
      return { userName: '', email: '' };
    }
    try {
      const parsed = JSON.parse(savedSettings) as Partial<Settings>;
      return {
        userName: parsed.userName ?? '',
        email: parsed.email ?? '',
      };
    } catch (error) {
      console.error('Error parsing settings:', error);
      return { userName: '', email: '' };
    }
  });
  const [isSaved, setIsSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const handleSave = () => {
    try {
      setErrorMessage(null);
      localStorage.setItem('vnotes_settings', JSON.stringify(settings));
      setIsSaved(true);
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => setIsSaved(false), 2000);
    } catch (error) {
      console.error('Error saving settings:', error);
      setErrorMessage('Failed to save settings. Please try again.');
    }
  };

  const handleLogout = () => {
    try {
      setErrorMessage(null);
      localStorage.clear();
      navigate('/');
    } catch (error) {
      console.error('Error during logout:', error);
      setErrorMessage('Failed to logout. Please try again.');
    }
  };

  return (
    <AppPageShell>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface-0">
        <div className="p-xl max-w-4xl mx-auto w-full">
          {/* Header */}
          <div className="mb-2xl">
            <h1 className="text-4xl font-display font-bold text-neutral-50">Settings</h1>
            <p className="text-neutral-400 mt-sm text-base">Manage your profile and preferences</p>
          </div>

          {/* Settings Form */}
          <div className="card card-elevated p-lg space-y-lg mb-xl">
            {/* User Name */}
            <div>
              <label
                htmlFor="userName"
                className="block font-semibold text-sm text-neutral-200 mb-sm"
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
                className="w-full px-md py-sm border border-neutral-700 rounded-lg bg-neutral-800 text-neutral-50 placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-accent-500 focus:border-transparent transition-smooth"
              />
            </div>

            {/* Email */}
            <div>
              <label htmlFor="email" className="block font-semibold text-sm text-neutral-200 mb-sm">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={settings.email}
                onChange={handleInputChange}
                placeholder="Enter your email"
                className="w-full px-md py-sm border border-neutral-700 rounded-lg bg-neutral-800 text-neutral-50 placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-accent-500 focus:border-transparent transition-smooth"
              />
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div
                role="alert"
                className="p-md bg-error bg-opacity-10 border border-error border-opacity-30 text-error rounded-lg text-sm font-medium"
              >
                {errorMessage}
              </div>
            )}

            {/* Save Message */}
            {isSaved && (
              <div
                role="status"
                className="p-md bg-accent-600 bg-opacity-10 border border-accent-600 border-opacity-30 text-accent-400 rounded-lg text-sm font-medium flex items-center gap-md slide-down"
              >
                <span aria-hidden="true" className="material-symbols-outlined">
                  check_circle
                </span>
                Settings saved successfully
              </div>
            )}

            {/* Buttons */}
            <div className="flex gap-md pt-md border-t border-neutral-700">
              <button
                type="button"
                onClick={handleSave}
                className="flex flex-1 items-center justify-center gap-3 rounded-lg bg-primary-accent px-6 py-3 text-sm font-semibold text-slate-900 transition-colors hover:brightness-110"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-base">
                  save
                </span>
                Save Settings
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 px-lg py-md border border-neutral-700 text-neutral-300 rounded-lg font-semibold text-sm hover:bg-neutral-800 hover-lift transition-smooth flex items-center justify-center gap-md"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-base">
                  logout
                </span>
                Logout
              </button>
            </div>
          </div>

          {/* Info Box */}
          <div className="card p-lg border border-neutral-700">
            <h2 className="font-semibold text-neutral-100 text-sm mb-md flex items-center gap-md">
              <span aria-hidden="true" className="material-symbols-outlined text-base">
                info
              </span>
              About Your Settings
            </h2>
            <ul className="space-y-sm text-neutral-400 text-sm">
              <li className="flex gap-md">
                <span aria-hidden="true" className="text-accent-400 flex-shrink-0">
                  &bull;
                </span>
                <span>Your settings are saved locally in your browser</span>
              </li>
              <li className="flex gap-md">
                <span aria-hidden="true" className="text-accent-400 flex-shrink-0">
                  &bull;
                </span>
                <span>Logging out will clear all your data from this device</span>
              </li>
              <li className="flex gap-md">
                <span aria-hidden="true" className="text-accent-400 flex-shrink-0">
                  &bull;
                </span>
                <span>Settings are not synced across devices</span>
              </li>
            </ul>
          </div>
        </div>
      </main>
    </AppPageShell>
  );
};

export default SettingsPage;
