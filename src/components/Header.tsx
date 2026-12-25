import { Download, Images, LogOut, ShieldCheck, WifiOff } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AccountProfile } from '../lib/api';

interface HeaderProps {
  user: User | null;
  profile: AccountProfile | null;
  isOffline: boolean;
  canInstall: boolean;
  galleryCount: number;
  onInstall: () => void;
  onOpenGallery: () => void;
  onOpenAdmin: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  signingIn: boolean;
}

export function Header({
  user,
  profile,
  isOffline,
  canInstall,
  galleryCount,
  onInstall,
  onOpenGallery,
  onOpenAdmin,
  onSignIn,
  onSignOut,
  signingIn,
}: HeaderProps) {
  return (
    <header className="studio-header">
      <div className="studio-header-inner">
        <a href="./" className="brand-lockup" aria-label="Ink & Paper Coloring Studio home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 36 36" fill="none">
              <rect x="2" y="2" width="32" height="32" rx="7" fill="#FFFFFF" stroke="#141413" strokeWidth="2" />
              <circle cx="12" cy="12" r="4" stroke="#C84B31" strokeWidth="2.2" />
              <path d="M9 26L25 10" stroke="#141413" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M9 29H27" stroke="#141413" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span className="brand-copy">
            <span className="brand-title">Ink &amp; Paper</span>
            <span className="brand-subtitle">Coloring Page Studio</span>
          </span>
        </a>

        <div className="header-actions">
          {isOffline && (
            <span className="status-pill status-pill--offline" role="status">
              <WifiOff size={13} />
              <span>Offline</span>
            </span>
          )}

          {canInstall && (
            <button
              type="button"
              id="install-pwa-btn"
              className="btn btn-ghost btn-sm"
              onClick={onInstall}
            >
              <Download size={15} />
              <span>Install App</span>
            </button>
          )}

          {user && (
            <button
              type="button"
              id="open-gallery-btn"
              className="btn btn-ghost btn-sm"
              onClick={onOpenGallery}
            >
              <Images size={15} />
              <span>Saved</span>
              {galleryCount > 0 && <span className="count-badge">{galleryCount}</span>}
            </button>
          )}

          {profile?.isAdmin && (
            <button
              type="button"
              id="open-admin-btn"
              className="btn btn-ghost btn-sm"
              onClick={onOpenAdmin}
            >
              <ShieldCheck size={15} />
              <span>Access List</span>
            </button>
          )}

          {user ? (
            <div className="account-cluster">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Account avatar'}
                  className="account-avatar"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="account-avatar account-avatar--fallback">
                  {(user.email || 'U')[0].toUpperCase()}
                </span>
              )}
              <button
                type="button"
                id="sign-out-btn"
                className="btn btn-outline btn-sm"
                onClick={onSignOut}
                title={`Signed in as ${user.email}`}
              >
                <LogOut size={14} />
                <span className="hide-xs">Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              id="header-signin-btn"
              className="btn btn-ink btn-sm"
              onClick={onSignIn}
              disabled={signingIn}
            >
              {signingIn ? 'Signing in…' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
