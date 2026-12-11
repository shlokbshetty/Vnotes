/**
 * SideNavBar — VNotes navigation sidebar
 * Fixed 264px on desktop; collapses to drawer below 1440px.
 */

import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/authContextStore';
import { useToast } from '../contexts/toastContextStore';
import { apiService } from '../services/api';
import { Folder } from '../types';
import ThemeToggle from './ThemeToggle';

const DESKTOP_BREAKPOINT = '(min-width: 1440px)';

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

interface SideNavBarProps {
  onOpenFeedback?: () => void;
}

export default function SideNavBar({ onOpenFeedback }: SideNavBarProps) {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();

  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawerOpen = drawerPath === location.pathname;
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(DESKTOP_BREAKPOINT).matches : true
  );

  const [folders, setFolders] = useState<Folder[]>([]);
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_BREAKPOINT);
    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
      if (event.matches) {
        setDrawerPath(null);
      }
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || typeof apiService?.getFolders !== 'function') return;
    let cancelled = false;
    apiService
      .getFolders()
      .then((list) => {
        if (!cancelled && Array.isArray(list)) {
          setFolders(list);
        }
      })
      .catch(() => {
        // Ignore silent sidebar folder fetch errors in offline/test environments
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, location.pathname]);

  const activeView = searchParams.get('view');
  const activeFolderId = searchParams.get('folder');

  const isRouteActive = (path: string) => {
    if (path === '/library') {
      return location.pathname === '/library' && !activeView && !activeFolderId;
    }
    return location.pathname === path;
  };

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    setCreatingFolder(true);
    try {
      const created = await apiService.createFolder(trimmed);
      setFolders((prev) => [...prev, created]);
      setNewFolderName('');
      setShowNewFolderForm(false);
      showToast({ type: 'success', title: `Folder "${created.name}" created` });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not create folder',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleDeleteFolder = async (folder: Folder) => {
    try {
      await apiService.deleteFolder(folder.id);
      setFolders((prev) => prev.filter((item) => item.id !== folder.id));
      showToast({ type: 'info', title: `Removed folder "${folder.name}"` });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not remove folder',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  const planTier = user?.plan || 'free';
  const planBadgeText = planTier.toUpperCase();
  const planLabelText =
    planTier === 'enterprise' ? 'Enterprise Plan' : planTier === 'pro' ? 'Pro Plan' : 'Free Plan';

  const sidebar = (
    <aside
      data-testid="side-nav-bar"
      className={`
        flex flex-col h-screen shrink-0 w-64 overflow-y-auto
        bg-[var(--surface-elevated)] text-[var(--ink-primary)]
        border-r border-[var(--border-hairline)]
        px-4 py-6
        ${isDesktop ? 'relative' : 'fixed left-0 top-0 z-50 shadow-xl'}
        ${!isDesktop ? (drawerOpen ? 'translate-x-0' : '-translate-x-full') : ''}
        transition-transform duration-200 ease-out
      `}
    >
      {/* Brand */}
      <div className="mb-8 px-2 flex items-center gap-3">
        <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-on-primary">
          <span
            className="material-symbols-outlined text-[20px] font-bold"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            graphic_eq
          </span>
        </div>
        <span className="text-headline-md font-headline-md font-bold text-primary">VNotes</span>
        <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded border border-primary/20 font-label-mono">
          {planBadgeText}
        </span>
      </div>

      {/* New Recording Button */}
      <Link
        to="/record"
        className="mb-7 flex items-center justify-center gap-3 py-3 bg-primary-container text-on-primary-container rounded-lg font-bold transition-transform active:scale-95 text-center text-body-md hover:brightness-110"
      >
        <span className="material-symbols-outlined">mic</span>
        <span className="text-label-mono font-label-mono">New Recording</span>
      </Link>

      {/* Primary navigation */}
      <nav className="flex-1 space-y-1" aria-label="Main navigation">
        <div className="px-2 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-outline">
            Workspace
          </span>
        </div>

        <Link
          to="/dashboard"
          data-testid="nav-link-dashboard"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2 transition-all duration-200 group
            ${
              isRouteActive('/dashboard')
                ? 'bg-primary-container text-on-primary-container font-bold bg-primary-accent'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
            }
          `}
        >
          <span className="material-symbols-outlined">dashboard</span>
          <span className="text-label-mono font-label-mono">Dashboard</span>
        </Link>

        <Link
          to="/library"
          data-testid="nav-link-library"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2 transition-all duration-200 group
            ${
              isRouteActive('/library')
                ? 'bg-primary-container text-on-primary-container font-bold bg-primary-accent'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
            }
          `}
        >
          <span className="material-symbols-outlined">description</span>
          <span className="text-label-mono font-label-mono">Library</span>
        </Link>

        <Link
          to="/"
          data-testid="nav-link-recordings"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2 transition-all duration-200 group
            ${
              isRouteActive('/') || isRouteActive('/record')
                ? 'bg-primary-container text-on-primary-container font-bold bg-primary-accent'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
            }
          `}
        >
          <span className="material-symbols-outlined">mic</span>
          <span className="text-label-mono font-label-mono">Recordings</span>
        </Link>

        <Link
          to="/library?view=favorites"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2 transition-all duration-200 group
            ${
              location.pathname === '/library' && activeView === 'favorites'
                ? 'bg-primary-container text-on-primary-container font-bold bg-primary-accent'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
            }
          `}
        >
          <span className="material-symbols-outlined">grade</span>
          <span className="text-label-mono font-label-mono">Favorites</span>
        </Link>

        <Link
          to="/library?view=archive"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2 transition-all duration-200 group
            ${
              location.pathname === '/library' && activeView === 'archive'
                ? 'bg-primary-container text-on-primary-container font-bold bg-primary-accent'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
            }
          `}
        >
          <span className="material-symbols-outlined">archive</span>
          <span className="text-label-mono font-label-mono">Archive</span>
        </Link>

        {/* Folders section */}
        <div className="pt-4">
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-outline">
              Folders
            </span>
            <button
              type="button"
              onClick={() => setShowNewFolderForm((prev) => !prev)}
              aria-label="Create folder"
              title="New folder"
              className="rounded p-0.5 text-on-surface-variant hover:text-primary"
            >
              <span className="material-symbols-outlined text-base">
                {showNewFolderForm ? 'close' : 'add'}
              </span>
            </button>
          </div>

          {showNewFolderForm && (
            <form onSubmit={handleCreateFolder} className="mb-2 flex items-center gap-1 px-1">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name..."
                aria-label="New folder name"
                className="min-w-0 flex-1 rounded border border-[var(--border-hairline)] bg-surface px-2 py-1 text-xs text-on-surface outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={creatingFolder || !newFolderName.trim()}
                className="rounded bg-primary px-2 py-1 text-[11px] font-semibold text-on-primary disabled:opacity-50"
              >
                Add
              </button>
            </form>
          )}

          {folders.length > 0 ? (
            <div className="space-y-0.5 max-h-36 overflow-y-auto">
              {folders.map((folder) => {
                const active = location.pathname === '/library' && activeFolderId === folder.id;
                return (
                  <div
                    key={folder.id}
                    className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-xs group ${
                      active
                        ? 'bg-primary-container text-on-primary-container font-bold'
                        : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-variant'
                    }`}
                  >
                    <Link
                      to={`/library?folder=${encodeURIComponent(folder.id)}`}
                      className="flex min-w-0 flex-1 items-center gap-2 truncate"
                    >
                      <span className="material-symbols-outlined text-sm">folder</span>
                      <span className="truncate">{folder.name}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteFolder(folder)}
                      aria-label={`Delete folder ${folder.name}`}
                      className="opacity-0 group-hover:opacity-100 p-0.5 text-on-surface-variant hover:text-error"
                    >
                      <span className="material-symbols-outlined text-xs">close</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="px-3 py-1 text-[11px] text-on-surface-variant/60">No folders yet</p>
          )}
        </div>
      </nav>

      {/* Footer navigation & User Info */}
      <div
        className="mt-auto pt-4 space-y-1 border-t border-black/15 dark:border-white/10"
        data-testid="side-nav-footer"
      >
        <Link
          to="/pricing"
          data-testid="nav-link-pricing"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-200 group
            ${isRouteActive('/pricing') ? 'bg-primary-container text-on-primary-container font-bold bg-primary-accent' : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'}
          `}
        >
          <span className="material-symbols-outlined group-hover:text-on-surface">payments</span>
          <span className="text-label-mono font-label-mono">Pricing</span>
        </Link>

        <Link
          to="/settings"
          data-testid="nav-link-settings"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-200 group
            ${isRouteActive('/settings') ? 'bg-primary-container text-on-primary-container font-bold bg-primary-accent' : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'}
          `}
        >
          <span className="material-symbols-outlined group-hover:text-on-surface">settings</span>
          <span className="text-label-mono font-label-mono">Settings</span>
        </Link>

        <Link
          to="/help"
          data-testid="nav-link-help"
          className={`
            flex items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-200 group
            ${isRouteActive('/help') ? 'bg-primary-container text-on-primary-container font-bold bg-primary-accent' : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'}
          `}
        >
          <span className="material-symbols-outlined group-hover:text-on-surface">help</span>
          <span className="text-label-mono font-label-mono">Help</span>
        </Link>

        {onOpenFeedback && (
          <button
            type="button"
            onClick={onOpenFeedback}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-on-surface-variant transition-colors duration-200 hover:bg-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined">feedback</span>
            <span className="text-label-mono font-label-mono">Feedback</span>
          </button>
        )}

        <div
          data-testid="theme-toggle-row"
          className="px-3 py-2 flex items-center justify-between text-on-surface-variant hover:text-on-surface"
        >
          <span className="text-label-mono font-label-mono uppercase tracking-widest text-[10px]">
            Appearance
          </span>
          <ThemeToggle />
        </div>

        {/* User Card */}
        {user && (
          <div
            className="mt-3 px-3 py-3 flex items-center gap-3 rounded-lg bg-[var(--surface-subtle)] border border-black/15 dark:border-white/10"
            data-testid="user-profile-section"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border-hairline)] bg-primary-container text-xs font-semibold text-on-primary-container">
              {user.profile_picture_url ? (
                <img
                  src={user.profile_picture_url}
                  alt={user.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{getInitials(user.name || user.email)}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-body-md font-bold text-[var(--ink-primary)] leading-normal">
                {user.name}
              </p>
              <p className="truncate text-[10px] text-[var(--ink-muted)] font-label-mono leading-none mb-1">
                {user.email}
              </p>
              <p className="truncate text-[10px] text-[var(--accent-ink)] font-label-mono uppercase tracking-tighter">
                {planLabelText}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-fg)] transition-colors"
            >
              <span className="material-symbols-outlined text-lg">logout</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );

  if (isDesktop) {
    return sidebar;
  }

  return (
    <>
      <button
        type="button"
        data-testid="side-nav-menu-button"
        className="fixed left-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-sm"
        aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={drawerOpen}
        onClick={() =>
          setDrawerPath((current) => (current === location.pathname ? null : location.pathname))
        }
      >
        <span className="material-symbols-outlined">{drawerOpen ? 'close' : 'menu'}</span>
      </button>

      {drawerOpen && (
        <button
          type="button"
          data-testid="side-nav-backdrop"
          className="fixed inset-0 z-40 bg-black/50"
          aria-label="Close navigation menu"
          onClick={() => setDrawerPath(null)}
        />
      )}

      {sidebar}
    </>
  );
}
