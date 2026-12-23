import React, { useState } from 'react';
import {
  LinBrandText,
  LinInvertedButton,
  LinOutlinedButton,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import { useLinStore } from '../../store/useLinStore';

export const YtmLoginScreen: React.FC = () => {
  const {
    showLoginScreen,
    session,
    googleClientId,
    setGoogleClientId,
    isAuthenticating,
    loginError,
    closeLoginScreen,
    signInWithGoogle,
    signInDemo,
    signInWithCookies,
    syncYtmAccount,
    signOut,
    preferences,
    showToast,
  } = useLinStore();

  const [clientIdInput, setClientIdInput] = useState(googleClientId);
  const [showClientSetup, setShowClientSetup] = useState(!googleClientId);
  const [showAdvancedCookies, setShowAdvancedCookies] = useState(false);
  const [cookieText, setCookieText] = useState(session?.mode === 'cookie' ? session.cookies : '');
  const [localError, setLocalError] = useState<string | null>(null);

  if (!showLoginScreen) return null;

  const cap = preferences.capitalizeLabels;
  const isGoogleConnected = session?.mode === 'google_oauth' && Boolean(session.verified);
  const isCookieConnected = session?.mode === 'cookie' && Boolean(session.verified);
  const isConnected = isGoogleConnected || isCookieConnected;
  const displayError = localError || loginError;
  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5173';

  const handleGoogleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLocalError(null);
    const candidateId = clientIdInput.trim() || googleClientId.trim();
    if (!candidateId) {
      setShowClientSetup(true);
      setLocalError('paste your Google OAuth Web Client ID once below to sign in.');
      return;
    }
    setGoogleClientId(candidateId);
    await signInWithGoogle(candidateId);
  };

  const handleCookieSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cookieText.trim()) {
      setLocalError('paste your Cookie header from music.youtube.com containing SAPISID.');
      return;
    }
    setLocalError(null);
    await signInWithCookies(cookieText.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto"
      onClick={closeLoginScreen}
    >
      <div
        className="w-full max-w-lg p-6 space-y-5 my-auto"
        style={{
          backgroundColor: 'var(--lin-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/icons/ic_launcher.png" alt="LIN" className="w-9 h-9 object-cover" />
            <LinBrandText
              sizeClass="text-xl"
              capitalizeLabels={cap}
              subtitle="google & youtube music login"
            />
          </div>
          <button
            type="button"
            onClick={closeLoginScreen}
            aria-label="Close login modal"
            className="p-1.5 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <LinIcon name="Close" size={18} />
          </button>
        </div>

        {/* Account Status Banner */}
        <div
          className="p-3.5 text-xs space-y-2"
          style={{
            backgroundColor: 'var(--lin-queue-item-bg)',
            border: `1px solid ${isConnected ? 'var(--lin-accent)' : 'var(--lin-glass-border)'}`,
          }}
        >
          <div className="flex items-center gap-3">
            {session?.avatarUrl && (
              <img
                src={session.avatarUrl}
                alt={session.accountName}
                className="w-10 h-10 object-cover shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div
                className="font-semibold"
                style={{ color: isConnected ? 'var(--lin-accent)' : LIN_BRAND_ORANGE }}
              >
                {isGoogleConnected
                  ? `Connected via Google · ${session?.accountName}`
                  : isCookieConnected
                    ? `Connected via YTM Cookies · ${session?.accountName}`
                    : 'Not signed in · Live Guest YouTube Music Mode'}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
                {isConnected
                  ? `${session?.email || session?.accountHandle} · auto-syncing Liked Songs, Playlists & Subscriptions`
                  : 'Sign in with Google once to fetch your Liked Songs, Playlists & Subscriptions automatically without copying cookies.'}
              </div>
            </div>
          </div>

          {isConnected && (
            <div className="flex flex-wrap gap-2 pt-1">
              <LinOutlinedButton
                compact
                capitalizeLabels={cap}
                disabled={isAuthenticating}
                onClick={() => void syncYtmAccount()}
              >
                {isAuthenticating ? 'syncing...' : 'sync library now'}
              </LinOutlinedButton>
              <LinOutlinedButton
                compact
                capitalizeLabels={cap}
                style={{ color: 'var(--lin-danger)' }}
                onClick={signOut}
              >
                sign out
              </LinOutlinedButton>
            </div>
          )}
        </div>

        {/* Primary Option 1: Official Google OAuth Sign-In */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-[0.12em]" style={{ color: LIN_BRAND_ORANGE }}>
              {formatLinLabel('sign in with google (automatic sync)', cap)}
            </span>
            <button
              type="button"
              onClick={() => setShowClientSetup((s) => !s)}
              className="text-[11px] underline cursor-pointer"
              style={{ color: 'var(--lin-text-secondary)' }}
            >
              {showClientSetup ? 'hide oauth setup' : 'oauth client id settings'}
            </button>
          </div>

          <LinInvertedButton
            className="w-full py-2.5"
            disabled={isAuthenticating}
            capitalizeLabels={cap}
            onClick={() => void handleGoogleLogin()}
          >
            <LinIcon name="Artist" size={14} />
            {isAuthenticating ? 'connecting to google...' : 'continue with google'}
          </LinInvertedButton>

          {showClientSetup && (
            <form
              onSubmit={(e) => void handleGoogleLogin(e)}
              className="p-3.5 space-y-2.5 text-xs"
              style={{
                backgroundColor: 'var(--lin-queue-item-bg)',
                border: '1px solid var(--lin-glass-border)',
              }}
            >
              <div className="font-medium" style={{ color: 'var(--lin-text-primary)' }}>
                {formatLinLabel('one-time google oauth client id (saved locally)', cap)}
              </div>
              <ol
                className="list-decimal list-inside space-y-1 text-[11px]"
                style={{ color: 'var(--lin-text-secondary)' }}
              >
                <li>
                  In{' '}
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                    style={{ color: LIN_BRAND_ORANGE }}
                  >
                    Google Cloud Console → Credentials
                  </a>
                  , enable <strong>YouTube Data API v3</strong> & create an{' '}
                  <strong>OAuth 2.0 Client ID (Web application)</strong>.
                </li>
                <li>
                  Add{' '}
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(originUrl);
                      showToast(`copied ${originUrl}`);
                    }}
                    className="px-1.5 py-0.5 font-mono underline cursor-pointer"
                    style={{
                      backgroundColor: 'var(--lin-bg)',
                      border: '1px solid var(--lin-glass-border)',
                    }}
                  >
                    {originUrl}
                  </button>{' '}
                  as an <strong>Authorized JavaScript origin</strong> (and Redirect URI).
                </li>
                <li>
                  In{' '}
                  <a
                    href="https://console.cloud.google.com/auth/audience"
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                    style={{ color: LIN_BRAND_ORANGE }}
                  >
                    Google Auth Platform → Audience
                  </a>
                  , under <strong>Test users</strong> click <strong>+ Add users</strong> and add
                  your Gmail address (prevents <code>403 access_denied</code> while in Testing
                  mode).
                </li>
                <li>
                  Paste your Client ID below once (or set <code>VITE_GOOGLE_CLIENT_ID</code> in Vercel Env Vars). From then on, click <strong>Continue with Google</strong> anytime with zero copying!
                </li>
              </ol>

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={clientIdInput}
                  onChange={(e) => setClientIdInput(e.target.value)}
                  placeholder="1234567890-abc....apps.googleusercontent.com"
                  className="flex-1 px-3 py-2 text-xs font-mono outline-none"
                  style={{
                    backgroundColor: 'var(--lin-bg)',
                    border: '1px solid var(--lin-glass-border)',
                    color: 'var(--lin-text-primary)',
                  }}
                />
                <LinOutlinedButton type="submit" compact capitalizeLabels={cap}>
                  save & login
                </LinOutlinedButton>
              </div>
            </form>
          )}
        </div>

        {displayError && (
          <div
            className="p-2.5 text-xs"
            style={{
              border: '1px solid var(--lin-danger)',
              color: 'var(--lin-danger)',
            }}
          >
            {displayError}
          </div>
        )}

        {/* Option 2: Guest Discovery */}
        <div
          className="pt-3 flex flex-wrap items-center justify-between gap-2"
          style={{ borderTop: '1px solid var(--lin-glass-border)' }}
        >
          <span className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
            {formatLinLabel('or browse & play millions of songs without signing in:', cap)}
          </span>
          <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => signInDemo()}>
            use guest mode
          </LinOutlinedButton>
        </div>

        {/* Option 3: Advanced YTM Cookie Import (for Private YTM-only history/home cookies) */}
        <div style={{ borderTop: '1px solid var(--lin-glass-border)' }} className="pt-2">
          <button
            type="button"
            onClick={() => setShowAdvancedCookies((s) => !s)}
            className="text-[11px] flex items-center gap-1.5 cursor-pointer hover:underline"
            style={{ color: 'var(--lin-text-secondary)' }}
          >
            <span>{showAdvancedCookies ? '▾' : '▸'}</span>
            {formatLinLabel('advanced: optional youtube music cookie import (saved locally)', cap)}
          </button>

          {showAdvancedCookies && (
            <form onSubmit={(e) => void handleCookieSubmit(e)} className="mt-3 space-y-2.5">
              <p className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
                Browser security prevents websites from reading your <code>music.youtube.com</code>{' '}
                session cookies automatically across origins. Paste them once if you specifically
                want YTM&apos;s private algorithmic Home shelves — they persist automatically until
                you sign out.
              </p>
              <textarea
                rows={3}
                value={cookieText}
                onChange={(e) => setCookieText(e.target.value)}
                placeholder="Cookie: SAPISID=...; SID=...; __Secure-3PAPISID=...;"
                className="w-full px-3 py-2 text-xs font-mono outline-none resize-none"
                style={{
                  backgroundColor: 'var(--lin-queue-item-bg)',
                  border: '1px solid var(--lin-glass-border)',
                  color: 'var(--lin-text-primary)',
                }}
              />
              <LinOutlinedButton
                type="submit"
                compact
                disabled={isAuthenticating}
                capitalizeLabels={cap}
              >
                {isAuthenticating ? 'verifying...' : 'verify & save cookies'}
              </LinOutlinedButton>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
