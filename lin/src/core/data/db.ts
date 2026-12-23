import { openDB, type IDBPDatabase } from 'idb';
import { DEFAULT_USER_PREFERENCES } from '../model/constants';
import type {
  AccountSession,
  AlbumSummary,
  ArtistSummary,
  DownloadRecord,
  ItemTagRecord,
  LinBackupPayload,
  LyricsResult,
  PlaySessionRecord,
  PlaylistSummary,
  QueueSnapshot,
  Track,
  UserPreferences,
} from '../model/types';

const DB_NAME = 'lin_music_db';
const DB_VERSION = 1;
const PREFS_KEY = 'lin_user_prefs_v1';
const AUTH_KEY = 'lin_ytm_session_v1';
const GOOGLE_CLIENT_ID_KEY = 'lin_google_client_id_v1';

export interface PersistedStateBundle {
  tracks: Track[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  playlists: PlaylistSummary[];
  playlistTrackIds: Record<string, string[]>;
  itemTags: ItemTagRecord[];
  downloads: Record<string, DownloadRecord>;
  searchHistory: string[];
  speedDialPins: string[];
  playSessions: PlaySessionRecord[];
  lyricsCache: Record<string, LyricsResult>;
  persistedQueue: QueueSnapshot | null;
}

async function getDb(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const stores = [
        'tracks',
        'albums',
        'artists',
        'playlists',
        'playlist_tracks',
        'item_tags',
        'downloads',
        'search_history',
        'speed_dial_pins',
        'play_sessions',
        'lyrics_cache',
        'persisted_queue',
        'audio_blobs',
      ];
      for (const name of stores) {
        if (!db.objectStoreNames.contains(name)) {
          if (name === 'play_sessions') {
            db.createObjectStore(name, { keyPath: 'id', autoIncrement: true });
          } else {
            db.createObjectStore(name);
          }
        }
      }
    },
  });
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    return { ...DEFAULT_USER_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota issues in restricted browsers
  }
}

export function loadAuthSession(): AccountSession | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AccountSession;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AccountSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(AUTH_KEY);
    } else {
      localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore
  }
}

export function loadGoogleClientId(): string {
  try {
    const saved = localStorage.getItem(GOOGLE_CLIENT_ID_KEY)?.trim();
    if (saved) return saved;
  } catch {
    // Ignore
  }
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
}

export function saveGoogleClientId(clientId: string): void {
  try {
    const clean = clientId.trim();
    if (!clean) {
      localStorage.removeItem(GOOGLE_CLIENT_ID_KEY);
    } else {
      localStorage.setItem(GOOGLE_CLIENT_ID_KEY, clean);
    }
  } catch {
    // Ignore
  }
}

export async function loadPersistedBundle(): Promise<Partial<PersistedStateBundle> | null> {
  try {
    const db = await getDb();
    const state = await db.get('persisted_queue', 'bundle_v1');
    const sessions = (await db.getAll('play_sessions')) as PlaySessionRecord[];
    if (!state && sessions.length === 0) return null;
    return {
      ...(state || {}),
      playSessions: sessions,
    };
  } catch {
    return null;
  }
}

export async function savePersistedBundle(bundle: Omit<PersistedStateBundle, 'playSessions'>): Promise<void> {
  try {
    const db = await getDb();
    await db.put('persisted_queue', bundle, 'bundle_v1');
  } catch {
    // Ignore IndexedDB unavailability
  }
}

export async function appendPlaySession(session: Omit<PlaySessionRecord, 'id'>): Promise<void> {
  try {
    const db = await getDb();
    await db.add('play_sessions', session);
  } catch {
    // Ignore
  }
}

export async function saveAudioBlob(videoId: string, blob: Blob): Promise<void> {
  try {
    const db = await getDb();
    await db.put('audio_blobs', blob, videoId);
  } catch {
    // Ignore
  }
}

export async function loadAudioBlob(videoId: string): Promise<Blob | null> {
  try {
    const db = await getDb();
    return (await db.get('audio_blobs', videoId)) ?? null;
  } catch {
    return null;
  }
}

export async function deleteAudioBlob(videoId: string): Promise<void> {
  try {
    const db = await getDb();
    await db.delete('audio_blobs', videoId);
  } catch {
    // Ignore
  }
}

export async function clearAllAudioBlobs(): Promise<void> {
  try {
    const db = await getDb();
    await db.clear('audio_blobs');
  } catch {
    // Ignore
  }
}

export function buildBackupPayloadJson(
  preferences: UserPreferences,
  itemTags: ItemTagRecord[]
): string {
  const payload: LinBackupPayload = {
    version: 1,
    exportedAtEpochMs: Date.now(),
    preferences,
    itemTags,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupPayloadJson(raw: string): LinBackupPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<LinBackupPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.preferences) return null;
    return {
      version: parsed.version ?? 1,
      exportedAtEpochMs: parsed.exportedAtEpochMs ?? Date.now(),
      preferences: { ...DEFAULT_USER_PREFERENCES, ...parsed.preferences },
      itemTags: Array.isArray(parsed.itemTags) ? parsed.itemTags : [],
    };
  } catch {
    return null;
  }
}
