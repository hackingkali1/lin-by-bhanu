import { toProxyImage } from '../innertube/innerTubeService';
import type {
  AccountSession,
  ArtistSummary,
  PlaylistDetail,
  PlaylistPrivacy,
  PlaylistSummary,
  Track,
} from '../model/types';

/* eslint-disable @typescript-eslint/no-explicit-any */

const YOUTUBE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/youtube',
].join(' ');

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    prompt?: '' | 'none' | 'consent' | 'select_account';
    callback: (resp: GoogleTokenResponse) => void;
    error_callback?: (err: { type: string; message?: string }) => void;
  }) => {
    requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
  };
  revoke?: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

let gsiLoadPromise: Promise<boolean> | null = null;

export function ensureGoogleGsiLoaded(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.google?.accounts?.oauth2) return Promise.resolve(true);
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.oauth2));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
    setTimeout(() => {
      if (!window.google?.accounts?.oauth2) resolve(false);
    }, 6000);
  });
  return gsiLoadPromise;
}

/**
 * Checks if current URL hash carries a Google OAuth implicit access_token
 * (used when OAuth runs via fallback popup or redirect).
 */
export function extractOAuthTokenFromHash(hashStr: string): {
  accessToken: string;
  expiresInSec: number;
  state: string;
} | null {
  if (!hashStr || !hashStr.includes('access_token=')) return null;
  const params = new URLSearchParams(hashStr.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  if (!accessToken) return null;
  const expiresInSec = parseInt(params.get('expires_in') || '3600', 10) || 3600;
  const state = params.get('state') || '';
  return { accessToken, expiresInSec, state };
}

function requestViaOAuthPopupFallback(
  clientId: string,
  interactive: boolean
): Promise<{ accessToken: string; expiresInSec: number }> {
  return new Promise((resolve, reject) => {
    const state = `lin_oauth_${Math.random().toString(36).slice(2, 10)}`;
    const redirectUri = window.location.origin + '/';
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'token');
    url.searchParams.set('scope', YOUTUBE_SCOPES);
    url.searchParams.set('state', state);
    if (interactive) {
      url.searchParams.set('prompt', 'select_account');
    }

    const width = 500;
    const height = 640;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const popup = window.open(
      url.toString(),
      'lin_google_oauth',
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );

    if (!popup) {
      reject(new Error('Popup blocked by browser. Allow popups for this site and try again.'));
      return;
    }

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMsg);
      clearInterval(pollTimer);
    };

    const onMsg = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const data = ev.data as { type?: string; accessToken?: string; expiresInSec?: number; state?: string; error?: string };
      if (data?.type === 'LIN_GOOGLE_OAUTH_CALLBACK' && data.state === state) {
        settled = true;
        cleanup();
        if (data.accessToken) {
          resolve({ accessToken: data.accessToken, expiresInSec: data.expiresInSec || 3600 });
        } else {
          reject(new Error(data.error || 'Google sign-in failed'));
        }
      }
    };

    window.addEventListener('message', onMsg);

    const pollTimer = window.setInterval(() => {
      if (settled) return;
      try {
        if (popup.closed) {
          settled = true;
          cleanup();
          reject(new Error('Google sign-in window was closed.'));
          return;
        }
        if (popup.location.origin === window.location.origin && popup.location.hash) {
          const parsed = extractOAuthTokenFromHash(popup.location.hash);
          if (parsed && parsed.state === state) {
            settled = true;
            cleanup();
            popup.close();
            resolve({ accessToken: parsed.accessToken, expiresInSec: parsed.expiresInSec });
          }
        }
      } catch {
        // Cross-origin while still on accounts.google.com — ignore until redirect back
      }
    }, 250);
  });
}

export async function requestGoogleOAuthToken(
  clientId: string,
  interactive = true
): Promise<{ accessToken: string; expiresInSec: number }> {
  const cleanId = clientId.trim();
  if (!cleanId) {
    throw new Error('Missing Google OAuth Client ID.');
  }

  const gsiReady = await ensureGoogleGsiLoaded();
  if (gsiReady && window.google?.accounts?.oauth2) {
    return new Promise((resolve, reject) => {
      try {
        const client = window.google!.accounts!.oauth2!.initTokenClient({
          client_id: cleanId,
          scope: YOUTUBE_SCOPES,
          prompt: interactive ? 'select_account' : '',
          callback: (resp) => {
            if (resp.access_token) {
              resolve({
                accessToken: resp.access_token,
                expiresInSec: Number(resp.expires_in) || 3600,
              });
            } else {
              reject(new Error(resp.error_description || resp.error || 'Google OAuth denied'));
            }
          },
          error_callback: (err) => {
            reject(new Error(err.message || err.type || 'Google Sign-In cancelled'));
          },
        });
        client.requestAccessToken();
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to start Google Sign-In'));
      }
    });
  }

  return requestViaOAuthPopupFallback(cleanId, interactive);
}

export function parseIso8601DurationMs(iso?: string | null): number {
  if (!iso) return 210_000;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 210_000;
  const hrs = parseInt(m[1] || '0', 10);
  const mins = parseInt(m[2] || '0', 10);
  const secs = parseInt(m[3] || '0', 10);
  const total = (hrs * 3600 + mins * 60 + secs) * 1000;
  return total > 0 ? total : 210_000;
}

function cleanChannelArtistName(channelTitle?: string | null): string {
  if (!channelTitle) return 'YouTube Music';
  return channelTitle.replace(/\s*-\s*Topic$/i, '').trim();
}

function pickBestYtThumb(thumbnails: any): string | null {
  const raw =
    thumbnails?.maxres?.url ||
    thumbnails?.high?.url ||
    thumbnails?.medium?.url ||
    thumbnails?.default?.url;
  return toProxyImage(raw);
}

async function fetchGoogleApi(url: string, accessToken: string): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function syncGoogleYouTubeAccount(
  accessToken: string,
  expiresInSec = 3600
): Promise<{
  session: AccountSession;
  likedTracks: Track[];
  playlists: PlaylistSummary[];
  artists: ArtistSummary[];
} | null> {
  const [userInfo, channelRes, likedRes, playlistsRes, subsRes] = await Promise.all([
    fetchGoogleApi('https://www.googleapis.com/oauth2/v3/userinfo', accessToken),
    fetchGoogleApi('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', accessToken),
    fetchGoogleApi(
      'https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&myRating=like&maxResults=50',
      accessToken
    ),
    fetchGoogleApi(
      'https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails,status&mine=true&maxResults=50',
      accessToken
    ),
    fetchGoogleApi(
      'https://www.googleapis.com/youtube/v3/subscriptions?part=snippet&mine=true&maxResults=50',
      accessToken
    ),
  ]);

  if (!userInfo && !channelRes) {
    return null;
  }

  const chSnippet = channelRes?.items?.[0]?.snippet;
  const accountName = userInfo?.name || chSnippet?.title || 'Google Account';
  const accountHandle =
    chSnippet?.customUrl || userInfo?.email || '@google_account';
  const avatarUrl = toProxyImage(userInfo?.picture || chSnippet?.thumbnails?.high?.url);

  const session: AccountSession = {
    cookies: '',
    sapisid: '',
    visitorData: '',
    dataSyncId: '',
    accountName,
    accountHandle,
    email: userInfo?.email ?? null,
    avatarUrl,
    accessToken,
    tokenExpiresAtMs: Date.now() + expiresInSec * 1000,
    createdAtEpochMs: Date.now(),
    mode: 'google_oauth',
    verified: true,
  };

  const likedTracks: Track[] = (likedRes?.items ?? []).map((item: any): Track => ({
    videoId: item.id,
    title: item.snippet?.title || 'Untitled Track',
    artists: [
      {
        id: item.snippet?.channelId || 'UC_yt',
        name: cleanChannelArtistName(item.snippet?.channelTitle),
      },
    ],
    album: null,
    durationMs: parseIso8601DurationMs(item.contentDetails?.duration),
    thumbnailUrl: pickBestYtThumb(item.snippet?.thumbnails),
    inLibrary: true,
    isLiked: true,
    isExplicit: false,
    tags: ['ytm', 'liked'],
  }));

  const playlists: PlaylistSummary[] = (playlistsRes?.items ?? []).map((pl: any): PlaylistSummary => {
    const privRaw = (pl.status?.privacyStatus || 'private').toUpperCase();
    const privacyStatus: PlaylistPrivacy =
      privRaw === 'PUBLIC' || privRaw === 'UNLISTED' ? privRaw : 'PRIVATE';
    const count = Number(pl.contentDetails?.itemCount ?? 0);
    return {
      id: pl.id,
      browseId: `VL${pl.id}`,
      title: pl.snippet?.title || 'YouTube Playlist',
      subtitle: `${count} tracks · Google Account`,
      description: pl.snippet?.description || null,
      thumbnailUrl: pickBestYtThumb(pl.snippet?.thumbnails),
      trackCount: count,
      isEditable: false,
      tags: ['ytm'],
      autoDownload: false,
      privacyStatus,
    };
  });

  const artists: ArtistSummary[] = (subsRes?.items ?? []).map((sub: any): ArtistSummary => ({
    browseId: sub.snippet?.resourceId?.channelId || sub.id,
    name: cleanChannelArtistName(sub.snippet?.title),
    subscriberCount: 'Subscribed',
    thumbnailUrl: pickBestYtThumb(sub.snippet?.thumbnails),
    isSubscribed: true,
  }));

  return {
    session,
    likedTracks,
    playlists,
    artists,
  };
}

export async function fetchGooglePlaylistTracks(
  browseId: string,
  accessToken: string
): Promise<PlaylistDetail | null> {
  const plId = browseId.replace(/^VL/, '');
  const [metaRes, itemsRes] = await Promise.all([
    fetchGoogleApi(
      `https://www.googleapis.com/youtube/v3/playlists?part=snippet,status&id=${encodeURIComponent(plId)}`,
      accessToken
    ),
    fetchGoogleApi(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(plId)}&maxResults=50`,
      accessToken
    ),
  ]);

  const items: any[] = itemsRes?.items ?? [];
  if (items.length === 0 && !metaRes?.items?.[0]) return null;

  const videoIds = items
    .map((it) => it.contentDetails?.videoId || it.snippet?.resourceId?.videoId)
    .filter(Boolean);

  const durationMap = new Map<string, number>();
  if (videoIds.length > 0) {
    const vidDetails = await fetchGoogleApi(
      `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(videoIds.slice(0, 50).join(','))}`,
      accessToken
    );
    (vidDetails?.items ?? []).forEach((v: any) => {
      durationMap.set(v.id, parseIso8601DurationMs(v.contentDetails?.duration));
    });
  }

  const tracks: Track[] = items
    .map((it): Track | null => {
      const vid = it.contentDetails?.videoId || it.snippet?.resourceId?.videoId;
      if (!vid) return null;
      const title = it.snippet?.title || 'Untitled Track';
      if (title === 'Deleted video' || title === 'Private video') return null;
      return {
        videoId: vid,
        title,
        artists: [
          {
            id: it.snippet?.videoOwnerChannelId || 'UC_yt',
            name: cleanChannelArtistName(
              it.snippet?.videoOwnerChannelTitle || it.snippet?.channelTitle
            ),
          },
        ],
        album: null,
        durationMs: durationMap.get(vid) ?? 210_000,
        thumbnailUrl: pickBestYtThumb(it.snippet?.thumbnails),
        inLibrary: true,
        isLiked: false,
        isExplicit: false,
        tags: ['ytm'],
      };
    })
    .filter((t): t is Track => Boolean(t));

  const meta = metaRes?.items?.[0];
  const privRaw = (meta?.status?.privacyStatus || 'private').toUpperCase();
  const privacyStatus: PlaylistPrivacy =
    privRaw === 'PUBLIC' || privRaw === 'UNLISTED' ? privRaw : 'PRIVATE';

  return {
    id: plId,
    browseId: `VL${plId}`,
    title: meta?.snippet?.title || 'YouTube Playlist',
    description: meta?.snippet?.description || null,
    author: meta?.snippet?.channelTitle || 'Your YouTube Account',
    thumbnailUrl: pickBestYtThumb(meta?.snippet?.thumbnails) || tracks[0]?.thumbnailUrl || null,
    tracks,
    continuation: null,
    isEditable: false,
    inLibrary: true,
    privacyStatus,
    radioEndpointPlaylistId: null,
    shuffleEndpointPlaylistId: null,
    tags: ['ytm'],
    autoDownload: false,
  };
}

export async function rateGoogleYouTubeVideo(
  videoId: string,
  like: boolean,
  accessToken: string
): Promise<boolean> {
  if (!videoId || videoId.startsWith('demo_') || videoId.startsWith('local_')) return false;
  try {
    const rating = like ? 'like' : 'none';
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos/rate?id=${encodeURIComponent(videoId)}&rating=${rating}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}
