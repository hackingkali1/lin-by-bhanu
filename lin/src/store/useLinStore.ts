import { create } from 'zustand';
import {
  buildAlbumDetail,
  buildArtistDetail,
  buildCommunitySections,
  buildPlaylistDetail,
  DEMO_ALBUMS,
  DEMO_ARTISTS,
  DEMO_MIX_PLAYLISTS,
  DEMO_PLAYLISTS,
  DEMO_TRACKS,
  INITIAL_PLAYLIST_TRACK_IDS,
} from '../core/data/catalog';
import {
  extractOAuthTokenFromHash,
  fetchGooglePlaylistTracks,
  rateGoogleYouTubeVideo,
  requestGoogleOAuthToken,
  syncGoogleYouTubeAccount,
} from '../core/auth/googleOAuthService';
import {
  appendPlaySession,
  buildBackupPayloadJson,
  clearAllAudioBlobs,
  deleteAudioBlob,
  loadAuthSession,
  loadGoogleClientId,
  loadPersistedBundle,
  loadPreferences,
  parseBackupPayloadJson,
  saveAudioBlob,
  saveAuthSession,
  saveGoogleClientId,
  savePersistedBundle,
  savePreferences,
} from '../core/data/db';
import { generateCoverDataUrl } from '../core/data/artworkGen';
import { extractArtworkPalette } from '../core/designsystem/AlbumColorExtractor';
import { applyThemeCssVars, LIN_DARK_COLORS, LIN_LIGHT_COLORS } from '../core/designsystem/theme';
import {
  buildDemoMixForTrack,
  fetchLiveAlbumDetail,
  fetchLiveArtistDetail,
  fetchLivePlaylistDetail,
  fetchLiveRadioMix,
  fetchLiveYtmHome,
  fetchSponsorBlockSegments,
  searchLiveYtm,
  verifyAndSyncYtmAccount,
} from '../core/innertube/innerTubeService';
import {
  candidateToLyricsResult,
  fetchLyricsForTrack,
  searchLrcLib,
  translateLyricLines,
} from '../core/lyrics/lyricsRepository';
import { romanizeIfSupported } from '../core/lyrics/lyricsTextProcessor';
import { parseAutoEqProfile } from '../core/model/autoEqParser';
import { resolveEqProfile } from '../core/model/constants';
import { calculateListeningStats, shuffleTracks } from '../core/model/libraryUtils';
import {
  DOWNLOAD_SOURCE_MANUAL,
  DOWNLOAD_SOURCE_PLAYLIST_SYNC,
  DOWNLOAD_SOURCE_RECENTLY_PLAYED,
  DOWNLOAD_SOURCE_SMART,
  type AccountSession,
  type AlbumDetail,
  type AlbumSummary,
  type ArtistDetail,
  type ArtistRef,
  type ArtistSummary,
  type DetailRoute,
  type DownloadRecord,
  type EditablePlaylistContext,
  type EqualizerProfile,
  type HomeItem,
  type HomeSection,
  type ItemTagRecord,
  type LibrarySubTab,
  type LinToastMessage,
  type ListeningStatsSummary,
  type LyricsResult,
  type LyricsSearchCandidate,
  type MainTab,
  type MixChip,
  type PlaySessionRecord,
  type PlaylistDetail,
  type PlaylistPrivacy,
  type PlaylistSummary,
  type QueueSnapshot,
  type SearchFilter,
  type SearchResultPage,
  type SleepTimerState,
  type SongsSubFilter,
  type SpeedDialEntry,
  type StatsRange,
  type StreamInfo,
  type TagEditorTarget,
  type Track,
  type TrackArtworkPalette,
  type UserPreferences,
} from '../core/model/types';
import { audioEngine, synthesizeTrackWavBlob } from '../core/playback/audioEngine';
import {
  createEmptyQueue,
  cycleRepeatMode,
  queueAddAllToEnd,
  queueAddToEnd,
  queueClearUpcoming,
  queueMoveItem,
  queuePlayNext,
  queuePlayNextAll,
  queueRemoveAt,
  replaceQueueWithContext,
  toggleQueueShuffle,
} from '../core/playback/queueEngine';

const GUEST_SESSION: AccountSession = {
  cookies: '',
  sapisid: '',
  visitorData: '',
  dataSyncId: '',
  accountName: 'YouTube Music Guest',
  accountHandle: '@live_catalog',
  avatarUrl: null,
  createdAtEpochMs: Date.now(),
  mode: 'guest',
  verified: false,
};

interface LinStoreState {
  // Lifecycle & auth
  isBooting: boolean;
  session: AccountSession | null;
  googleClientId: string;
  showLoginScreen: boolean;
  isAuthenticating: boolean;
  loginError: string | null;
  preferences: UserPreferences;
  isOfflineActual: boolean;

  // Navigation & overlays
  activeTab: MainTab;
  detailStack: DetailRoute[];
  librarySubTab: LibrarySubTab;
  songsSubFilter: SongsSubFilter;
  isSearchOpen: boolean;
  isPlayerExpanded: boolean;
  showDrivingMode: boolean;
  showSleepTimerSheet: boolean;
  actionSheetTrack: Track | null;
  actionSheetPlaylistContext: EditablePlaylistContext | null;
  addToPlaylistTrack: Track | null;
  artistPickerArtists: ArtistRef[] | null;
  tagEditorTarget: TagEditorTarget | null;
  activeTagFilter: string | null;
  toast: LinToastMessage | null;

  // Catalog & user data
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
  communityExtraLoadCount: number;
  liveHomeSections: HomeSection[];
  liveQuickPicks: Track[];
  liveHomeContinuation: string | null;
  isLoadingHome: boolean;
  albumDetailCache: Record<string, AlbumDetail>;
  artistDetailCache: Record<string, ArtistDetail>;
  playlistDetailCache: Record<string, PlaylistDetail>;
  isLoadingDetail: boolean;

  // Search state
  searchQuery: string;
  searchFilter: SearchFilter;
  searchResults: SearchResultPage;
  isSearchingLive: boolean;

  // Playback & DSP state
  queueSnapshot: QueueSnapshot;
  unshuffledSeed: Track[];
  isPlaying: boolean;
  isBuffering: boolean;
  positionMs: number;
  durationMs: number;
  activeStreamInfo: StreamInfo | null;
  artworkPalette: TrackArtworkPalette;
  mixChips: MixChip[];
  sleepTimerState: SleepTimerState;
  activeOutputDevice: { key: string; name: string };
  availableOutputDevices: Array<{ key: string; name: string }>;

  // Lyrics state
  lyricsResult: LyricsResult | null;
  lyricsLoading: boolean;
  lyricsSearchResults: LyricsSearchCandidate[];
  lyricsSearching: boolean;
  translatedLyricsLines: string[] | null;
  translatingLyrics: boolean;

  // Stats
  statsRange: StatsRange;

  // Actions
  initApp: () => Promise<void>;
  loadLiveHome: (append?: boolean) => Promise<void>;
  syncYtmAccount: () => Promise<void>;
  ensureDetailLoaded: (route: DetailRoute) => Promise<void>;
  setGoogleClientId: (clientId: string) => void;
  dismissSplash: () => void;
  openLoginScreen: () => void;
  closeLoginScreen: () => void;
  signInDemo: () => void;
  signInWithGoogle: (
    clientIdOverride?: string,
    tokenOverride?: { accessToken: string; expiresInSec: number }
  ) => Promise<boolean>;
  signInWithCookies: (cookies: string) => Promise<boolean>;
  signOut: () => void;

  selectTab: (tab: MainTab) => void;
  setLibrarySubTab: (sub: LibrarySubTab) => void;
  setSongsSubFilter: (f: SongsSubFilter) => void;
  openDetail: (route: DetailRoute) => void;
  popDetail: () => boolean;
  setSearchOpen: (open: boolean) => void;
  setPlayerExpanded: (expanded: boolean) => void;
  openDrivingMode: () => void;
  closeDrivingMode: () => void;

  // Sheets & Toast
  openTrackActions: (track: Track, ctx?: EditablePlaylistContext | null) => void;
  dismissTrackActions: () => void;
  openAddToPlaylist: (track: Track) => void;
  dismissAddToPlaylist: () => void;
  openArtistPicker: (artists: ArtistRef[]) => void;
  dismissArtistPicker: () => void;
  openSleepTimerSheet: () => void;
  dismissSleepTimerSheet: () => void;
  openTagEditor: (target: TagEditorTarget) => void;
  dismissTagEditor: () => void;
  setActiveTagFilter: (tag: string | null) => void;
  showToast: (text: string, actionLabel?: string, onAction?: () => void) => void;
  dismissToast: () => void;

  // Playback actions
  playContext: (tracks: Track[], startIndex: number, sourceLabel: string) => Promise<void>;
  shuffleContext: (tracks: Track[], sourceLabel: string) => Promise<void>;
  togglePlayPause: () => void;
  skipNext: () => void;
  skipPrevious: () => void;
  seekTo: (ms: number) => void;
  toggleQueueShuffleAction: () => void;
  cycleRepeat: () => void;
  playNext: (track: Track) => void;
  addToQueue: (track: Track) => void;
  playPlaylistNext: (pl: PlaylistSummary) => void;
  addPlaylistToQueue: (pl: PlaylistSummary) => void;
  batchPlayNext: (tracks: Track[], label?: string) => void;
  batchAddToQueue: (tracks: Track[], label?: string) => void;
  jumpToQueueIndex: (idx: number) => void;
  moveQueueItem: (from: number, to: number) => void;
  removeQueueItem: (idx: number) => void;
  clearUpcomingQueue: () => void;
  saveQueueAsPlaylist: (name: string) => void;
  startMixForTrack: (track: Track) => void;
  startMixForPlaylist: (playlistId: string, title: string) => void;
  selectMixChip: (chip: MixChip) => void;

  // Sleep Timer
  startSleepCountdown: (minutes: number, fadeOut: boolean) => void;
  startSleepEndOfTrack: (fadeOut: boolean) => void;
  extendSleepTimer: (extraMinutes: number) => void;
  cancelSleepTimer: () => void;

  // Library / Metadata / Playlists
  toggleLike: (track: Track) => void;
  toggleLibrary: (track: Track) => void;
  toggleAlbumLibrary: (browseId: string) => void;
  toggleArtistSubscribe: (browseId: string) => void;
  toggleSpeedDialPin: (item: HomeItem) => void;
  createPlaylist: (
    title: string,
    desc: string,
    privacy: PlaylistPrivacy,
    initialTrack?: Track | null
  ) => string;
  updatePlaylistMeta: (browseId: string, title: string, desc: string) => void;
  deletePlaylist: (browseId: string) => void;
  clonePlaylistToOwned: (detail: PlaylistDetail) => string;
  togglePlaylistMember: (playlist: PlaylistSummary, track: Track, add: boolean) => void;
  batchAddToPlaylist: (playlist: PlaylistSummary, tracks: Track[]) => void;
  addTrackToPlaylistId: (browseId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, track: Track) => void;
  moveTrackInPlaylist: (browseId: string, fromIdx: number, toIdx: number) => void;
  removePlaylistDuplicates: (browseId: string, indices: number[]) => void;
  togglePlaylistAutoDownload: (playlistId: string, enabled: boolean) => void;

  // Tags
  addTag: (target: TagEditorTarget, rawTag: string) => void;
  removeTag: (target: TagEditorTarget, tag: string) => void;

  // Downloads & Offline
  toggleDownload: (track: Track) => Promise<void>;
  batchDownload: (tracks: Track[]) => Promise<void>;
  batchDeleteDownloads: (videoIds: string[]) => Promise<void>;
  downloadAlbum: (album: AlbumDetail) => Promise<void>;
  downloadPlaylist: (playlist: PlaylistDetail) => Promise<void>;
  syncSmartDownloadsNow: () => Promise<void>;
  syncRecentlyPlayedDownloadsNow: () => Promise<void>;
  deleteAllDownloads: () => Promise<void>;
  clearStreamCache: () => Promise<void>;
  importLocalAudioFiles: (files: FileList) => Promise<void>;

  // Search
  onSearchQueryChanged: (q: string) => void;
  selectSearchFilter: (f: SearchFilter) => void;
  submitSearch: (q: string) => void;
  removeSearchHistoryQuery: (q: string) => void;

  // Lyrics
  ensureLyricsLoaded: (track: Track) => Promise<void>;
  adjustLyricsOffset: (deltaMs: number) => void;
  searchLyricsManual: (query: string) => Promise<void>;
  applyLyricsCandidate: (candidate: LyricsSearchCandidate) => void;
  toggleLyricsDisplayMode: (field: 'lyricsShowOriginal' | 'lyricsShowRomanized' | 'lyricsShowTranslation') => Promise<void>;

  // Home & Navigation helpers
  loadMoreHome: () => void;
  refreshHome: () => void;
  goToAlbum: (track: Track) => void;
  goToArtist: (track: Track) => void;

  // Preferences, Theme, EQ
  updatePref: <K extends keyof UserPreferences>(key: K, val: UserPreferences[K]) => void;
  toggleTheme: () => void;
  toggleOfflineMode: () => void;
  setActiveEqProfile: (id: string) => void;
  updateCustomEqLive: (gains: number[], preampDb: number) => void;
  saveCustomEqProfile: (name: string, gains: number[], preampDb: number) => void;
  importAutoEqProfile: (name: string, rawText: string) => boolean;
  deleteCustomEqProfile: (id: string) => void;
  assignBluetoothEq: (deviceKey: string, deviceName: string, profileId: string) => void;
  removeBluetoothEqAssignment: (deviceKey: string) => void;
  selectOutputDevice: (deviceKey: string, deviceName: string) => void;
  refreshOutputDevices: () => Promise<void>;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => boolean;
  selectStatsRange: (range: StatsRange) => void;
}

let sleepTimerInterval: number | null = null;
let lastQualifiedVideoId: string | null = null;
let lastRecordedSessionAt = 0;
let liveSearchTimer: number | null = null;
let latestSearchToken = 0;

function mergeTracksPreserveFlags(existing: Track[], incoming: Track[]): Track[] {
  const byId = new Map<string, Track>();
  for (const t of existing) byId.set(t.videoId, t);
  for (const inc of incoming) {
    const prev = byId.get(inc.videoId);
    if (!prev) {
      byId.set(inc.videoId, inc);
    } else {
      byId.set(inc.videoId, {
        ...prev,
        thumbnailUrl: inc.thumbnailUrl || prev.thumbnailUrl,
        album: inc.album || prev.album,
        durationMs: inc.durationMs || prev.durationMs,
        isLiked: prev.isLiked || inc.isLiked,
        inLibrary: prev.inLibrary || inc.inLibrary,
        tags: Array.from(new Set([...prev.tags, ...inc.tags])),
      });
    }
  }
  // Put newly synced / live items alongside existing ones while keeping library/liked accessible
  return Array.from(byId.values());
}

function mergeAlbumsPreserveFlags(
  existing: AlbumSummary[],
  incoming: AlbumSummary[]
): AlbumSummary[] {
  const byId = new Map<string, AlbumSummary>();
  for (const a of existing) byId.set(a.browseId, a);
  for (const inc of incoming) {
    const prev = byId.get(inc.browseId);
    if (!prev) byId.set(inc.browseId, inc);
    else {
      byId.set(inc.browseId, {
        ...prev,
        thumbnailUrl: inc.thumbnailUrl || prev.thumbnailUrl,
        inLibrary: Boolean(prev.inLibrary || inc.inLibrary),
      });
    }
  }
  return Array.from(byId.values());
}

function mergeArtistsPreserveFlags(
  existing: ArtistSummary[],
  incoming: ArtistSummary[]
): ArtistSummary[] {
  const byId = new Map<string, ArtistSummary>();
  for (const a of existing) byId.set(a.browseId, a);
  for (const inc of incoming) {
    const prev = byId.get(inc.browseId);
    if (!prev) byId.set(inc.browseId, inc);
    else {
      byId.set(inc.browseId, {
        ...prev,
        thumbnailUrl: inc.thumbnailUrl || prev.thumbnailUrl,
        isSubscribed: Boolean(prev.isSubscribed || inc.isSubscribed),
      });
    }
  }
  return Array.from(byId.values());
}

function mergePlaylistsPreserveFlags(
  existing: PlaylistSummary[],
  incoming: PlaylistSummary[]
): PlaylistSummary[] {
  const byId = new Map<string, PlaylistSummary>();
  for (const p of existing) byId.set(p.id, p);
  for (const inc of incoming) {
    const prev = byId.get(inc.id);
    if (!prev) byId.set(inc.id, inc);
    else {
      byId.set(inc.id, {
        ...prev,
        thumbnailUrl: inc.thumbnailUrl || prev.thumbnailUrl,
        trackCount: inc.trackCount ?? prev.trackCount,
      });
    }
  }
  return Array.from(byId.values());
}

async function fetchDownloadBlobForTrack(
  track: Track,
  quality: UserPreferences['audioQuality']
): Promise<{ blob: Blob; isFullStream: boolean }> {
  if (!track.videoId.startsWith('demo_') && !track.videoId.startsWith('local_')) {
    try {
      const qCheck = quality === 'LOW' ? 'LOW' : quality;
      const metaRes = await fetch(
        `/api/stream?videoId=${encodeURIComponent(track.videoId)}&quality=${encodeURIComponent(qCheck)}&meta=1`
      );
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as { totalBytes?: number };
        if (meta.totalBytes && meta.totalBytes <= 1_040_000) {
          const res = await fetch(
            `/api/stream?videoId=${encodeURIComponent(track.videoId)}&quality=${encodeURIComponent(qCheck)}`
          );
          if (res.ok) {
            const blob = await res.blob();
            if (blob.size === meta.totalBytes) {
              return { blob, isFullStream: true };
            }
          }
        }
      }
    } catch {
      // Fallback below
    }
    // Check LOW quality (< ~2.5min songs fit under 1MB)
    try {
      const lowMetaRes = await fetch(
        `/api/stream?videoId=${encodeURIComponent(track.videoId)}&quality=LOW&meta=1`
      );
      if (lowMetaRes.ok) {
        const lowMeta = (await lowMetaRes.json()) as { totalBytes?: number };
        if (lowMeta.totalBytes && lowMeta.totalBytes <= 1_040_000) {
          const res = await fetch(
            `/api/stream?videoId=${encodeURIComponent(track.videoId)}&quality=LOW`
          );
          if (res.ok) {
            const blob = await res.blob();
            if (blob.size === lowMeta.totalBytes) {
              return { blob, isFullStream: true };
            }
          }
        }
      }
    } catch {
      // Unavailable under 1MB un-tokenized limit
    }
  }
  return { blob: synthesizeTrackWavBlob(track), isFullStream: track.videoId.startsWith('demo_') };
}

function speedDialKeyForItem(item: HomeItem): string {
  switch (item.kind) {
    case 'song':
      return `song:${item.track.videoId}`;
    case 'album':
      return `album:${item.album.browseId}`;
    case 'playlist':
      return `playlist:${item.playlist.browseId}`;
    case 'artist':
      return `artist:${item.artist.browseId}`;
  }
}

export function getHomeSpeedDialEntries(state: LinStoreState): SpeedDialEntry[] {
  const entries: SpeedDialEntry[] = [];
  const used = new Set<string>();

  const pinLookup: HomeItem[] = [
    ...state.tracks.map((track): HomeItem => ({ kind: 'song', track })),
    ...state.albums.map((album): HomeItem => ({ kind: 'album', album })),
    ...state.playlists.map((playlist): HomeItem => ({ kind: 'playlist', playlist })),
    ...state.artists.map((artist): HomeItem => ({ kind: 'artist', artist })),
  ];

  for (const key of state.speedDialPins) {
    const found = pinLookup.find((it) => speedDialKeyForItem(it) === key);
    if (found && !used.has(key)) {
      used.add(key);
      entries.push({ key, item: found, isPinned: true });
    }
  }

  for (const t of [...state.liveQuickPicks, ...state.tracks]) {
    if (entries.length >= 18) break;
    const key = `song:${t.videoId}`;
    if (!used.has(key)) {
      used.add(key);
      entries.push({ key, item: { kind: 'song', track: t }, isPinned: false });
    }
  }
  for (const a of state.albums) {
    if (entries.length >= 18) break;
    const key = `album:${a.browseId}`;
    if (!used.has(key)) {
      used.add(key);
      entries.push({ key, item: { kind: 'album', album: a }, isPinned: false });
    }
  }
  return entries;
}

export function getHomeSections(state: LinStoreState): {
  speedDial: SpeedDialEntry[];
  quickPicks: Track[];
  userPlaylists: PlaylistSummary[];
  youtubeMixes: PlaylistSummary[];
  communitySections: HomeSection[];
} {
  const speedDial = getHomeSpeedDialEntries(state);
  const liveOrLocalTracks =
    state.liveQuickPicks.length > 0 ? state.liveQuickPicks : state.tracks;
  const quickPicks = liveOrLocalTracks.slice(0, 16);
  const userPlaylists = state.playlists;
  const youtubeMixes = DEMO_MIX_PLAYLISTS;
  const fallbackSections = buildCommunitySections(state.albums, state.tracks, state.artists);
  const baseSections =
    state.liveHomeSections.length > 0
      ? [...state.liveHomeSections, ...fallbackSections]
      : fallbackSections;
  const extra: HomeSection[] = [];
  for (let i = 0; i < state.communityExtraLoadCount; i++) {
    extra.push({
      title: i % 2 === 0 ? 'forgotten favorites' : 'new release picks',
      isQuickPicks: false,
      items: state.tracks
        .slice()
        .reverse()
        .slice(0, 8)
        .map((track) => ({ kind: 'song', track })),
    });
  }
  return {
    speedDial,
    quickPicks,
    userPlaylists,
    youtubeMixes,
    communitySections: [...baseSections, ...extra],
  };
}

export function computeStatsSummary(state: LinStoreState): ListeningStatsSummary {
  const tracksById: Record<string, Track> = {};
  state.tracks.forEach((t) => {
    tracksById[t.videoId] = t;
  });
  return calculateListeningStats(state.playSessions, tracksById, state.statsRange);
}

export function getTrackDetailHelpers(state: LinStoreState, route: DetailRoute) {
  if (route.type === 'Album') {
    if (state.albumDetailCache[route.browseId]) {
      const cached = state.albumDetailCache[route.browseId];
      const alMeta = state.albums.find((a) => a.browseId === route.browseId);
      return alMeta ? { ...cached, inLibrary: Boolean(alMeta.inLibrary) } : cached;
    }
    return buildAlbumDetail(route.browseId, state.tracks, state.albums);
  }
  if (route.type === 'Artist') {
    if (state.artistDetailCache[route.browseId]) {
      const cached = state.artistDetailCache[route.browseId];
      const arMeta = state.artists.find((a) => a.browseId === route.browseId);
      return arMeta ? { ...cached, isSubscribed: Boolean(arMeta.isSubscribed) } : cached;
    }
    return buildArtistDetail(route.browseId, state.tracks, state.albums, state.artists);
  }
  if (route.type === 'Playlist') {
    const editableLocal = buildPlaylistDetail(
      route.browseId,
      state.playlists,
      state.playlistTrackIds,
      state.tracks
    );
    if (editableLocal && (editableLocal.tracks.length > 0 || editableLocal.isEditable)) {
      return editableLocal;
    }
    const norm = route.browseId.replace(/^VL/, '');
    const cached =
      state.playlistDetailCache[route.browseId] ||
      state.playlistDetailCache[`VL${norm}`] ||
      state.playlistDetailCache[norm];
    if (cached) return cached;
    return editableLocal;
  }
  return null;
}

function buildSearchResults(
  state: Pick<LinStoreState, 'tracks' | 'albums' | 'artists' | 'playlists' | 'downloads' | 'preferences'>,
  query: string,
  filter: SearchFilter
): SearchResultPage {
  const q = query.trim().toLowerCase();
  const offlineOnly = state.preferences.offlineMode || filter === 'LIBRARY';
  const trackPool = state.preferences.offlineMode
    ? state.tracks.filter((t) => state.downloads[t.videoId]?.state === 2)
    : filter === 'LIBRARY'
      ? state.tracks.filter((t) => t.inLibrary)
      : state.tracks;

  const matchStr = (s?: string | null) => (!q ? true : (s || '').toLowerCase().includes(q));

  const tracks = trackPool.filter(
    (t) =>
      matchStr(t.title) ||
      t.artists.some((a) => matchStr(a.name)) ||
      matchStr(t.album?.title) ||
      t.tags.some((tg) => matchStr(tg))
  );
  const albums = offlineOnly
    ? []
    : state.albums.filter((a) => {
        const matchesType = filter === 'EPS' ? a.isEpOrSingle : true;
        return (
          matchesType &&
          (matchStr(a.title) || a.artists.some((ar) => matchStr(ar.name)))
        );
      });
  const artists = offlineOnly
    ? []
    : state.artists.filter((a) => matchStr(a.name));
  const playlists = offlineOnly
    ? []
    : [...state.playlists, ...DEMO_MIX_PLAYLISTS].filter((p) => matchStr(p.title));

  return {
    tracks: filter === 'ALL' || filter === 'SONGS' || filter === 'LIBRARY' ? tracks : [],
    albums: filter === 'ALL' || filter === 'ALBUMS' || filter === 'EPS' ? albums : [],
    artists: filter === 'ALL' || filter === 'ARTISTS' ? artists : [],
    playlists: filter === 'ALL' || filter === 'PLAYLISTS' ? playlists : [],
    continuation: null,
  };
}

function persistSnapshot(state: LinStoreState): void {
  void savePersistedBundle({
    tracks: state.tracks,
    albums: state.albums,
    artists: state.artists,
    playlists: state.playlists,
    playlistTrackIds: state.playlistTrackIds,
    itemTags: state.itemTags,
    downloads: state.downloads,
    searchHistory: state.searchHistory,
    speedDialPins: state.speedDialPins,
    lyricsCache: state.lyricsCache,
    persistedQueue: state.queueSnapshot,
  });
}

function syncEqualizerToEngine(prefs: UserPreferences): void {
  const profile = resolveEqProfile(prefs.activeEqProfileId, prefs.customEqProfiles);
  audioEngine.applyEqualizer(prefs.eqEnabled, profile, prefs.normalizeVolume);
  audioEngine.applyPlaybackRate(prefs.playbackSpeed, prefs.playbackPitch);
  audioEngine.setMicroFadeEnabled(prefs.microFadeOnPause);
}

export const useLinStore = create<LinStoreState>((set, get) => ({
  isBooting: true,
  session: GUEST_SESSION,
  googleClientId: loadGoogleClientId(),
  showLoginScreen: false,
  isAuthenticating: false,
  loginError: null,
  preferences: loadPreferences(),
  isOfflineActual: typeof navigator !== 'undefined' ? !navigator.onLine : false,

  activeTab: 'Home',
  detailStack: [],
  librarySubTab: 'SONGS',
  songsSubFilter: 'LIBRARY',
  isSearchOpen: false,
  isPlayerExpanded: false,
  showDrivingMode: false,
  showSleepTimerSheet: false,
  actionSheetTrack: null,
  actionSheetPlaylistContext: null,
  addToPlaylistTrack: null,
  artistPickerArtists: null,
  tagEditorTarget: null,
  activeTagFilter: null,
  toast: null,

  tracks: DEMO_TRACKS,
  albums: DEMO_ALBUMS,
  artists: DEMO_ARTISTS,
  playlists: DEMO_PLAYLISTS,
  playlistTrackIds: INITIAL_PLAYLIST_TRACK_IDS,
  itemTags: [],
  downloads: {
    demo_t1: {
      videoId: 'demo_t1',
      state: 2,
      progressPercent: 100,
      bytesDownloaded: 3_420_000,
      totalBytes: 3_420_000,
      sourceFlags: DOWNLOAD_SOURCE_MANUAL,
      updatedAtMs: Date.now() - 3600_000,
    },
    demo_t4: {
      videoId: 'demo_t4',
      state: 2,
      progressPercent: 100,
      bytesDownloaded: 3_980_000,
      totalBytes: 3_980_000,
      sourceFlags: DOWNLOAD_SOURCE_SMART | DOWNLOAD_SOURCE_PLAYLIST_SYNC,
      updatedAtMs: Date.now() - 7200_000,
    },
  },
  searchHistory: ['seoyeon', 'synth', 'subzero'],
  speedDialPins: ['song:demo_t1', 'album:MPREb_seoul'],
  playSessions: [
    { id: 1, videoId: 'demo_t1', listenedMs: 420_000, playedAtMs: Date.now() - 3_600_000 },
    { id: 2, videoId: 'demo_t4', listenedMs: 680_000, playedAtMs: Date.now() - 10_800_000 },
    { id: 3, videoId: 'demo_t2', listenedMs: 390_000, playedAtMs: Date.now() - 86_400_000 },
    { id: 4, videoId: 'demo_t9', listenedMs: 310_000, playedAtMs: Date.now() - 172_800_000 },
  ],
  lyricsCache: {},
  communityExtraLoadCount: 0,
  liveHomeSections: [],
  liveQuickPicks: [],
  liveHomeContinuation: null,
  isLoadingHome: false,
  albumDetailCache: {},
  artistDetailCache: {},
  playlistDetailCache: {},
  isLoadingDetail: false,

  searchQuery: '',
  searchFilter: 'ALL',
  searchResults: { tracks: DEMO_TRACKS, albums: DEMO_ALBUMS, artists: DEMO_ARTISTS, playlists: DEMO_PLAYLISTS },
  isSearchingLive: false,

  queueSnapshot: createEmptyQueue(),
  unshuffledSeed: [],
  isPlaying: false,
  isBuffering: false,
  positionMs: 0,
  durationMs: 0,
  activeStreamInfo: null,
  artworkPalette: {
    colors: ['#00FF00', '#F9721F', '#183828'],
    brightestAccent: '#00FF00',
  },
  mixChips: [],
  sleepTimerState: { kind: 'off' },
  activeOutputDevice: { key: 'default', name: 'Browser Audio Output' },
  availableOutputDevices: [{ key: 'default', name: 'Browser Audio Output' }],

  lyricsResult: null,
  lyricsLoading: false,
  lyricsSearchResults: [],
  lyricsSearching: false,
  translatedLyricsLines: null,
  translatingLyrics: false,

  statsRange: 'SEVEN_DAYS',

  initApp: async () => {
    const prefs = loadPreferences();
    const savedSession = loadAuthSession() ?? GUEST_SESSION;
    const bundle = await loadPersistedBundle();

    const colors = prefs.isDarkTheme ? LIN_DARK_COLORS : LIN_LIGHT_COLORS;
    applyThemeCssVars(prefs.isDarkTheme, colors.defaultAccent);

    const tracks = bundle?.tracks?.length ? bundle.tracks : get().tracks;
    const albums = bundle?.albums?.length ? bundle.albums : get().albums;
    const artists = bundle?.artists?.length ? bundle.artists : get().artists;
    const playlists = bundle?.playlists?.length ? bundle.playlists : get().playlists;
    const playlistTrackIds = bundle?.playlistTrackIds ?? get().playlistTrackIds;
    const itemTags = bundle?.itemTags ?? get().itemTags;
    const downloads = bundle?.downloads ?? get().downloads;
    const searchHistory = bundle?.searchHistory ?? get().searchHistory;
    const speedDialPins = bundle?.speedDialPins ?? get().speedDialPins;
    const playSessions = bundle?.playSessions?.length ? bundle.playSessions : get().playSessions;
    const lyricsCache = bundle?.lyricsCache ?? {};
    const queueSnapshot = bundle?.persistedQueue ?? createEmptyQueue();

    set({
      preferences: prefs,
      session: savedSession,
      tracks,
      albums,
      artists,
      playlists,
      playlistTrackIds,
      itemTags,
      downloads,
      searchHistory,
      speedDialPins,
      playSessions,
      lyricsCache,
      queueSnapshot,
    });

    // Bind audio callbacks
    audioEngine.setCallbacks({
      onStreamError: (_track, reason) => {
        get().showToast(reason || 'stream unavailable for this track');
      },
      onTimeUpdate: (posMs, durMs) => {
        const cur = get().queueSnapshot.items[get().queueSnapshot.currentIndex];
        set({ positionMs: posMs, durationMs: durMs });
        if (cur && posMs > 5000 && (lastQualifiedVideoId !== cur.videoId || Date.now() - lastRecordedSessionAt > 30000)) {
          lastQualifiedVideoId = cur.videoId;
          lastRecordedSessionAt = Date.now();
          const rec: PlaySessionRecord = {
            videoId: cur.videoId,
            listenedMs: 15000,
            playedAtMs: Date.now(),
          };
          set((s) => ({
            playSessions: [...s.playSessions, rec],
            tracks: s.tracks.map((t) =>
              t.videoId === cur.videoId
                ? { ...t, inHistory: true, historyTimestampMs: Date.now(), playCount: (t.playCount ?? 0) + 1 }
                : t
            ),
          }));
          void appendPlaySession(rec);
        }
      },
      onEnded: () => {
        const st = get();
        if (st.sleepTimerState.kind === 'end_of_track') {
          set({ sleepTimerState: { kind: 'off' }, isPlaying: false });
          audioEngine.setSleepFadeMultiplier(1);
          st.showToast('sleep timer paused playback');
          return;
        }
        if (st.queueSnapshot.repeatMode === 'ONE') {
          audioEngine.seekTo(0);
          void audioEngine.play();
          return;
        }
        st.skipNext();
      },
      onPlayStateChange: (isPlaying) => set({ isPlaying }),
      onBufferingChange: (isBuffering) => set({ isBuffering }),
    });

    audioEngine.bindMediaSessionActions({
      onPlay: () => void audioEngine.play(),
      onPause: () => audioEngine.pause(),
      onNext: () => get().skipNext(),
      onPrevious: () => get().skipPrevious(),
      onSeek: (ms) => get().seekTo(ms),
    });

    if (queueSnapshot.items.length > 0 && queueSnapshot.currentIndex >= 0) {
      const current = queueSnapshot.items[queueSnapshot.currentIndex];
      if (current) {
        void audioEngine.loadAndPlay(current, {
          autoPlay: false,
          speed: prefs.playbackSpeed,
          pitch: prefs.playbackPitch,
          quality: prefs.audioQuality,
        });
        const pal = await extractArtworkPalette(current.thumbnailUrl, colors.defaultAccent);
        const isRem = !current.videoId.startsWith('demo_') && !current.videoId.startsWith('local_');
        set({
          artworkPalette: pal,
          durationMs: current.durationMs,
          activeStreamInfo: {
            videoId: current.videoId,
            url: current.localBlobUrl || (isRem ? `yt://watch?v=${current.videoId}` : 'local://pcm-synth'),
            mimeType: current.isLocalFile ? 'audio/mpeg' : isRem ? 'audio/mp4' : 'audio/wav',
            bitrate: prefs.audioQuality === 'LOW' ? 64_000 : prefs.audioQuality === 'NORMAL' ? 128_000 : 256_000,
            loudnessDb: -1.4,
            expiresAtEpochMs: Date.now() + 3_600_000,
            codecLabel: current.isLocalFile ? 'LOCAL' : isRem ? 'YT STREAM' : 'SYNTH',
            clientSource: current.isLocalFile ? 'DEVICE' : isRem ? 'YOUTUBE_PLAYER' : 'WEB_AUDIO',
            userAgent: 'LIN-Web/1.0',
          },
        });
        applyThemeCssVars(prefs.isDarkTheme, pal.brightestAccent);
      }
    }

    audioEngine.warmup();
    syncEqualizerToEngine(prefs);
    void get().refreshOutputDevices();

    window.addEventListener('online', () => set({ isOfflineActual: false }));
    window.addEventListener('offline', () => set({ isOfflineActual: true }));

    setTimeout(() => {
      set({ isBooting: false });
    }, 550);

    // Handle OAuth fallback callback hash if returned to redirect_uri
    if (typeof window !== 'undefined' && window.location.hash) {
      const oauthParsed = extractOAuthTokenFromHash(window.location.hash);
      if (oauthParsed) {
        if (window.opener && window.opener !== window) {
          window.opener.postMessage(
            {
              type: 'LIN_GOOGLE_OAUTH_CALLBACK',
              accessToken: oauthParsed.accessToken,
              expiresInSec: oauthParsed.expiresInSec,
              state: oauthParsed.state,
            },
            window.location.origin
          );
          window.close();
          return;
        }
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        void get().signInWithGoogle(undefined, {
          accessToken: oauthParsed.accessToken,
          expiresInSec: oauthParsed.expiresInSec,
        });
      }
    }

    if (!prefs.offlineMode) {
      void get().loadLiveHome(false);
      if (
        (savedSession.mode === 'cookie' && savedSession.cookies) ||
        (savedSession.mode === 'google_oauth' && savedSession.accessToken)
      ) {
        void get().syncYtmAccount();
      }
    }
  },

  loadLiveHome: async (append = false) => {
    const st = get();
    if (st.preferences.offlineMode || st.isLoadingHome) return;
    set({ isLoadingHome: true });
    try {
      const res = await fetchLiveYtmHome(
        st.session,
        st.preferences.contentRegion,
        append ? st.liveHomeContinuation : null
      );
      if (res.sections.length > 0 || res.quickPicks.length > 0) {
        const discoveredAlbums: AlbumSummary[] = [];
        const discoveredArtists: ArtistSummary[] = [];
        const discoveredPlaylists: PlaylistSummary[] = [];
        const discoveredTracks: Track[] = [...res.quickPicks];
        res.sections.forEach((sec) => {
          sec.items.forEach((item) => {
            if (item.kind === 'song') discoveredTracks.push(item.track);
            else if (item.kind === 'album') discoveredAlbums.push(item.album);
            else if (item.kind === 'artist') discoveredArtists.push(item.artist);
            else discoveredPlaylists.push(item.playlist);
          });
        });

        set((prev) => ({
          isLoadingHome: false,
          liveHomeSections: append
            ? [...prev.liveHomeSections, ...res.sections]
            : res.sections,
          liveQuickPicks: append
            ? mergeTracksPreserveFlags(prev.liveQuickPicks, res.quickPicks)
            : res.quickPicks,
          liveHomeContinuation: res.continuation,
          tracks: mergeTracksPreserveFlags(prev.tracks, discoveredTracks),
          albums: mergeAlbumsPreserveFlags(prev.albums, discoveredAlbums),
          artists: mergeArtistsPreserveFlags(prev.artists, discoveredArtists),
        }));
        persistSnapshot(get());
      } else {
        set({ isLoadingHome: false });
      }
    } catch {
      set({ isLoadingHome: false });
    }
  },

  syncYtmAccount: async () => {
    const st = get();
    if (!st.session) return;

    if (st.session.mode === 'google_oauth') {
      set({ isAuthenticating: true });
      try {
        let token = st.session.accessToken || '';
        const expired =
          !st.session.tokenExpiresAtMs ||
          Date.now() > st.session.tokenExpiresAtMs - 60_000;
        if (!token || expired) {
          if (!st.googleClientId) {
            set({ isAuthenticating: false });
            return;
          }
          const refreshed = await requestGoogleOAuthToken(st.googleClientId, false);
          token = refreshed.accessToken;
          const synced = await syncGoogleYouTubeAccount(token, refreshed.expiresInSec);
          if (!synced) {
            set({ isAuthenticating: false });
            return;
          }
          saveAuthSession(synced.session);
          set((prev) => ({
            isAuthenticating: false,
            session: synced.session,
            tracks: mergeTracksPreserveFlags(prev.tracks, synced.likedTracks),
            artists: mergeArtistsPreserveFlags(prev.artists, synced.artists),
            playlists: mergePlaylistsPreserveFlags(prev.playlists, synced.playlists),
          }));
          persistSnapshot(get());
          return;
        }
        const synced = await syncGoogleYouTubeAccount(token);
        if (synced) {
          const keptExp = {
            ...synced.session,
            tokenExpiresAtMs: st.session.tokenExpiresAtMs,
          };
          saveAuthSession(keptExp);
          set((prev) => ({
            isAuthenticating: false,
            session: keptExp,
            tracks: mergeTracksPreserveFlags(prev.tracks, synced.likedTracks),
            artists: mergeArtistsPreserveFlags(prev.artists, synced.artists),
            playlists: mergePlaylistsPreserveFlags(prev.playlists, synced.playlists),
          }));
          persistSnapshot(get());
          return;
        }
      } catch {
        set({ isAuthenticating: false });
        return;
      }
      set({ isAuthenticating: false });
      return;
    }

    if (st.session.mode !== 'cookie' || !st.session.cookies) return;
    set({ isAuthenticating: true });
    try {
      const synced = await verifyAndSyncYtmAccount(
        st.session.cookies,
        st.preferences.contentRegion
      );
      if (!synced) {
        set({ isAuthenticating: false });
        return;
      }
      saveAuthSession(synced.session);
      set((prev) => ({
        isAuthenticating: false,
        session: synced.session,
        tracks: mergeTracksPreserveFlags(prev.tracks, [
          ...synced.likedTracks,
          ...synced.libraryTracks,
        ]),
        albums: mergeAlbumsPreserveFlags(prev.albums, synced.albums),
        artists: mergeArtistsPreserveFlags(prev.artists, synced.artists),
        playlists: mergePlaylistsPreserveFlags(prev.playlists, synced.playlists),
      }));
      persistSnapshot(get());
      await get().loadLiveHome(false);
    } catch {
      set({ isAuthenticating: false });
    }
  },

  ensureDetailLoaded: async (route) => {
    const st = get();
    if (st.preferences.offlineMode) return;
    if (route.type === 'Album') {
      if (
        st.albumDetailCache[route.browseId] ||
        route.browseId.startsWith('MPREb_obsidian') ||
        route.browseId.startsWith('MPREb_seoul') ||
        route.browseId.startsWith('MPREb_shibuya') ||
        route.browseId.startsWith('MPREb_subzero') ||
        route.browseId.startsWith('MPREb_amber') ||
        route.browseId.startsWith('MPREb_quiet')
      ) {
        return;
      }
      set({ isLoadingDetail: true });
      const detail = await fetchLiveAlbumDetail(
        route.browseId,
        st.session,
        st.preferences.contentRegion
      );
      if (detail) {
        set((prev) => ({
          isLoadingDetail: false,
          albumDetailCache: { ...prev.albumDetailCache, [route.browseId]: detail },
          tracks: mergeTracksPreserveFlags(prev.tracks, detail.tracks),
        }));
      } else {
        set({ isLoadingDetail: false });
      }
    } else if (route.type === 'Artist') {
      if (st.artistDetailCache[route.browseId] || route.browseId.startsWith('UC_demo_')) return;
      set({ isLoadingDetail: true });
      const detail = await fetchLiveArtistDetail(
        route.browseId,
        st.session,
        st.preferences.contentRegion
      );
      if (detail) {
        set((prev) => ({
          isLoadingDetail: false,
          artistDetailCache: { ...prev.artistDetailCache, [route.browseId]: detail },
          tracks: mergeTracksPreserveFlags(prev.tracks, detail.topSongs),
          albums: mergeAlbumsPreserveFlags(prev.albums, [
            ...detail.albums,
            ...detail.singlesAndEps,
          ]),
          artists: mergeArtistsPreserveFlags(prev.artists, detail.relatedArtists),
        }));
      } else {
        set({ isLoadingDetail: false });
      }
    } else if (route.type === 'Playlist') {
      const localEd = st.playlists.find(
        (p) => p.browseId === route.browseId || p.id === route.browseId.replace(/^VL/, '')
      );
      if (localEd?.isEditable) return;
      const norm = route.browseId.replace(/^VL/, '');
      if (
        st.playlistDetailCache[route.browseId] ||
        st.playlistDetailCache[norm] ||
        norm === 'LM' ||
        norm.startsWith('PL_lin_') ||
        norm.startsWith('RDAM')
      ) {
        return;
      }
      set({ isLoadingDetail: true });
      let detail =
        st.session?.mode === 'google_oauth' && st.session.accessToken
          ? await fetchGooglePlaylistTracks(route.browseId, st.session.accessToken)
          : null;
      if (!detail) {
        detail = await fetchLivePlaylistDetail(
          route.browseId,
          st.session,
          st.preferences.contentRegion
        );
      }
      if (detail) {
        set((prev) => ({
          isLoadingDetail: false,
          playlistDetailCache: {
            ...prev.playlistDetailCache,
            [route.browseId]: detail,
            [norm]: detail,
          },
          tracks: mergeTracksPreserveFlags(prev.tracks, detail.tracks),
        }));
      } else {
        set({ isLoadingDetail: false });
      }
    }
  },

  setGoogleClientId: (clientId) => {
    const clean = clientId.trim();
    saveGoogleClientId(clean);
    set({ googleClientId: clean, loginError: null });
  },
  dismissSplash: () => set({ isBooting: false }),
  openLoginScreen: () => set({ showLoginScreen: true, loginError: null }),
  closeLoginScreen: () => set({ showLoginScreen: false, loginError: null }),
  signInDemo: () => {
    saveAuthSession(GUEST_SESSION);
    set({ session: GUEST_SESSION, showLoginScreen: false, loginError: null });
    void get().loadLiveHome(false);
    get().showToast('using live guest youtube music discovery');
  },
  signInWithGoogle: async (clientIdOverride, tokenOverride) => {
    const cid = (clientIdOverride ?? get().googleClientId).trim();
    if (clientIdOverride) {
      saveGoogleClientId(cid);
      set({ googleClientId: cid });
    }
    if (!cid && !tokenOverride) {
      set({
        loginError:
          'enter your Google OAuth Web Client ID once (or set VITE_GOOGLE_CLIENT_ID in .env / Vercel) to enable 1-click Google Sign-In.',
      });
      return false;
    }

    set({ isAuthenticating: true, loginError: null });
    try {
      const tokenResult =
        tokenOverride ?? (await requestGoogleOAuthToken(cid, true));
      const synced = await syncGoogleYouTubeAccount(
        tokenResult.accessToken,
        tokenResult.expiresInSec
      );
      if (!synced) {
        set({
          isAuthenticating: false,
          loginError:
            'Google signed in, but failed to fetch YouTube Data API v3 profile/library. Make sure YouTube Data API v3 is enabled in your Google Cloud project.',
        });
        return false;
      }

      saveAuthSession(synced.session);
      set((prev) => ({
        isAuthenticating: false,
        loginError: null,
        session: synced.session,
        showLoginScreen: false,
        tracks: mergeTracksPreserveFlags(prev.tracks, synced.likedTracks),
        artists: mergeArtistsPreserveFlags(prev.artists, synced.artists),
        playlists: mergePlaylistsPreserveFlags(prev.playlists, synced.playlists),
      }));
      persistSnapshot(get());
      void get().loadLiveHome(false);
      get().showToast(`signed in with google · ${synced.session.accountName}`);
      return true;
    } catch (err) {
      set({
        isAuthenticating: false,
        loginError:
          err instanceof Error ? err.message : 'Google Sign-In failed or was cancelled.',
      });
      return false;
    }
  },
  signInWithCookies: async (cookies) => {
    set({ isAuthenticating: true, loginError: null });
    const synced = await verifyAndSyncYtmAccount(cookies, get().preferences.contentRegion);
    if (!synced) {
      set({
        isAuthenticating: false,
        loginError:
          'verification failed — make sure you pasted the full Cookie header from music.youtube.com including SAPISID (or __Secure-3PAPISID).',
      });
      return false;
    }
    saveAuthSession(synced.session);
    set((prev) => ({
      isAuthenticating: false,
      loginError: null,
      session: synced.session,
      showLoginScreen: false,
      tracks: mergeTracksPreserveFlags(prev.tracks, [
        ...synced.likedTracks,
        ...synced.libraryTracks,
      ]),
      albums: mergeAlbumsPreserveFlags(prev.albums, synced.albums),
      artists: mergeArtistsPreserveFlags(prev.artists, synced.artists),
      playlists: mergePlaylistsPreserveFlags(prev.playlists, synced.playlists),
    }));
    persistSnapshot(get());
    void get().loadLiveHome(false);
    get().showToast(`connected to youtube music as ${synced.session.accountName}`);
    return true;
  },
  signOut: () => {
    const prevSess = get().session;
    if (prevSess?.mode === 'google_oauth' && prevSess.accessToken) {
      try {
        window.google?.accounts?.oauth2?.revoke?.(prevSess.accessToken);
      } catch {
        // Ignore
      }
    }
    saveAuthSession(GUEST_SESSION);
    set({ session: GUEST_SESSION, showLoginScreen: false, loginError: null });
    void get().loadLiveHome(false);
    get().showToast('signed out of google / youtube account');
  },

  selectTab: (tab) => set({ activeTab: tab, detailStack: [] }),
  setLibrarySubTab: (librarySubTab) => set({ librarySubTab }),
  setSongsSubFilter: (songsSubFilter) => set({ songsSubFilter }),
  openDetail: (route) => {
    set((s) => ({
      detailStack: [...s.detailStack, route],
      isSearchOpen: false,
      isPlayerExpanded: false,
    }));
    void get().ensureDetailLoaded(route);
  },
  popDetail: () => {
    const stack = get().detailStack;
    if (stack.length === 0) return false;
    set({ detailStack: stack.slice(0, -1) });
    return true;
  },
  setSearchOpen: (isSearchOpen) => {
    const st = get();
    set({
      isSearchOpen,
      searchResults: buildSearchResults(st, st.searchQuery, st.searchFilter),
    });
  },
  setPlayerExpanded: (isPlayerExpanded) => {
    set({ isPlayerExpanded });
    if (isPlayerExpanded) {
      const cur = get().queueSnapshot.items[get().queueSnapshot.currentIndex];
      if (cur) void get().ensureLyricsLoaded(cur);
    }
  },
  openDrivingMode: () => set({ showDrivingMode: true }),
  closeDrivingMode: () => set({ showDrivingMode: false }),

  openTrackActions: (track, ctx = null) =>
    set({ actionSheetTrack: track, actionSheetPlaylistContext: ctx }),
  dismissTrackActions: () => set({ actionSheetTrack: null, actionSheetPlaylistContext: null }),
  openAddToPlaylist: (track) => set({ addToPlaylistTrack: track, actionSheetTrack: null }),
  dismissAddToPlaylist: () => set({ addToPlaylistTrack: null }),
  openArtistPicker: (artists) => set({ artistPickerArtists: artists, actionSheetTrack: null }),
  dismissArtistPicker: () => set({ artistPickerArtists: null }),
  openSleepTimerSheet: () => set({ showSleepTimerSheet: true }),
  dismissSleepTimerSheet: () => set({ showSleepTimerSheet: false }),
  openTagEditor: (target) => set({ tagEditorTarget: target, actionSheetTrack: null }),
  dismissTagEditor: () => set({ tagEditorTarget: null }),
  setActiveTagFilter: (activeTagFilter) => set({ activeTagFilter }),

  showToast: (text, actionLabel, onAction) => {
    const id = Date.now() + Math.random();
    set({ toast: { id, text, actionLabel, onAction } });
    setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3800);
  },
  dismissToast: () => set({ toast: null }),

  playContext: async (tracks, startIndex, sourceLabel) => {
    if (tracks.length === 0) return;
    const nextQueue = replaceQueueWithContext(get().queueSnapshot, tracks, startIndex, sourceLabel);
    const current = nextQueue.items[nextQueue.currentIndex];
    set({ queueSnapshot: nextQueue, unshuffledSeed: [...tracks] });
    persistSnapshot(get());
    if (!current) return;

    const prefs = get().preferences;
    const isRemote = !current.videoId.startsWith('demo_') && !current.videoId.startsWith('local_');

    set((s) => ({
      tracks: mergeTracksPreserveFlags(s.tracks, [current]),
      durationMs: current.durationMs,
      positionMs: 0,
      translatedLyricsLines: null,
      activeStreamInfo: {
        videoId: current.videoId,
        url: current.localBlobUrl || (isRemote ? `yt://watch?v=${current.videoId}` : 'local://pcm-synth'),
        mimeType: current.isLocalFile ? 'audio/mpeg' : isRemote ? 'audio/mp4' : 'audio/wav',
        bitrate: prefs.audioQuality === 'LOW' ? 64_000 : prefs.audioQuality === 'NORMAL' ? 128_000 : 256_000,
        loudnessDb: -1.2,
        expiresAtEpochMs: Date.now() + 3_600_000,
        codecLabel: current.isLocalFile ? 'LOCAL' : isRemote ? 'YT STREAM' : 'SYNTH',
        clientSource: current.isLocalFile ? 'DEVICE' : isRemote ? 'YOUTUBE_PLAYER' : 'WEB_AUDIO',
        userAgent: 'LIN-Web/1.0',
      },
    }));

    // Trigger loadAndPlay immediately without awaiting network requests so browser autoplay gesture stays intact
    void audioEngine.loadAndPlay(current, {
      autoPlay: true,
      speed: prefs.playbackSpeed,
      pitch: prefs.playbackPitch,
      quality: prefs.audioQuality,
    });
    syncEqualizerToEngine(prefs);

    if (prefs.sponsorBlockEnabled) {
      void fetchSponsorBlockSegments(current.videoId).then((segs) => {
        const activeCur = get().queueSnapshot.items[get().queueSnapshot.currentIndex];
        if (activeCur?.videoId === current.videoId) {
          audioEngine.setSkipSegments(segs);
        }
      });
    }

    const colors = prefs.isDarkTheme ? LIN_DARK_COLORS : LIN_LIGHT_COLORS;
    const pal = await extractArtworkPalette(current.thumbnailUrl, colors.defaultAccent);
    applyThemeCssVars(prefs.isDarkTheme, pal.brightestAccent);
    set({ artworkPalette: pal });
    void get().ensureLyricsLoaded(current);
  },

  shuffleContext: async (tracks, sourceLabel) => {
    if (tracks.length === 0) return;
    const playCounts: Record<string, number> = {};
    get().tracks.forEach((t) => {
      playCounts[t.videoId] = t.playCount ?? 0;
    });
    const shuffled = shuffleTracks(tracks, null, get().preferences.shuffleMode, playCounts);
    await get().playContext(shuffled, 0, `${sourceLabel} · shuffle`);
    set((s) => ({
      queueSnapshot: { ...s.queueSnapshot, shuffleEnabled: true },
      unshuffledSeed: [...tracks],
    }));
  },

  togglePlayPause: () => {
    const { isPlaying, queueSnapshot } = get();
    if (queueSnapshot.items.length === 0) {
      void get().playContext(get().tracks, 0, 'quick picks');
      return;
    }
    if (isPlaying) audioEngine.pause();
    else void audioEngine.play();
  },

  skipNext: () => {
    const { queueSnapshot, tracks, preferences } = get();
    if (queueSnapshot.items.length === 0) return;
    let nextIdx = queueSnapshot.currentIndex + 1;
    if (nextIdx >= queueSnapshot.items.length) {
      if (queueSnapshot.repeatMode === 'ALL') {
        nextIdx = 0;
      } else if (preferences.autoMix && !preferences.offlineMode) {
        // Automix continuation
        const current = queueSnapshot.items[queueSnapshot.currentIndex];
        const candidates = tracks.filter(
          (t) => !queueSnapshot.items.some((q) => q.videoId === t.videoId)
        );
        const pick = candidates[0] ?? tracks[Math.floor(Math.random() * tracks.length)];
        if (pick && pick.videoId !== current?.videoId) {
          const extended = [...queueSnapshot.items, pick];
          void get().playContext(extended, extended.length - 1, queueSnapshot.sourceLabel);
          return;
        }
        return;
      } else {
        audioEngine.pause();
        return;
      }
    }
    void get().jumpToQueueIndex(nextIdx);
  },

  skipPrevious: () => {
    const { queueSnapshot, positionMs } = get();
    if (queueSnapshot.items.length === 0) return;
    if (positionMs > 3500) {
      get().seekTo(0);
      return;
    }
    let prevIdx = queueSnapshot.currentIndex - 1;
    if (prevIdx < 0) {
      prevIdx = queueSnapshot.repeatMode === 'ALL' ? queueSnapshot.items.length - 1 : 0;
    }
    void get().jumpToQueueIndex(prevIdx);
  },

  seekTo: (ms) => {
    audioEngine.seekTo(ms);
    set({ positionMs: ms });
  },

  toggleQueueShuffleAction: () => {
    const playCounts: Record<string, number> = {};
    get().tracks.forEach((t) => {
      playCounts[t.videoId] = t.playCount ?? 0;
    });
    const { next, newSeed } = toggleQueueShuffle(
      get().queueSnapshot,
      get().preferences.shuffleMode,
      playCounts,
      get().unshuffledSeed
    );
    set({ queueSnapshot: next, unshuffledSeed: newSeed });
    persistSnapshot(get());
  },

  cycleRepeat: () => {
    set((s) => ({
      queueSnapshot: {
        ...s.queueSnapshot,
        repeatMode: cycleRepeatMode(s.queueSnapshot.repeatMode),
      },
    }));
    persistSnapshot(get());
  },

  playNext: (track) => {
    const prev = get().queueSnapshot;
    const { next, undo } = queuePlayNext(prev, track);
    const shouldPlayNow = prev.items.length === 0;
    set({ queueSnapshot: next });
    persistSnapshot(get());
    if (shouldPlayNow) {
      void get().playContext(next.items, 0, 'queue');
    }
    get().showToast(undo.description, 'undo', () => {
      set((s) => ({
        queueSnapshot: {
          ...s.queueSnapshot,
          items: undo.previousItems,
          currentIndex: undo.previousIndex,
        },
      }));
    });
  },

  addToQueue: (track) => {
    const prev = get().queueSnapshot;
    const { next, undo } = queueAddToEnd(prev, track);
    set({ queueSnapshot: next });
    persistSnapshot(get());
    if (prev.items.length === 0) {
      void get().playContext(next.items, 0, 'queue');
    }
    get().showToast(undo.description, 'undo', () => {
      set((s) => ({
        queueSnapshot: {
          ...s.queueSnapshot,
          items: undo.previousItems,
          currentIndex: undo.previousIndex,
        },
      }));
    });
  },

  playPlaylistNext: (pl) => {
    const detail = buildPlaylistDetail(pl.browseId, get().playlists, get().playlistTrackIds, get().tracks);
    if (!detail || detail.tracks.length === 0) return;
    get().batchPlayNext(detail.tracks, pl.title);
  },

  addPlaylistToQueue: (pl) => {
    const detail = buildPlaylistDetail(pl.browseId, get().playlists, get().playlistTrackIds, get().tracks);
    if (!detail || detail.tracks.length === 0) return;
    get().batchAddToQueue(detail.tracks, pl.title);
  },

  batchPlayNext: (tracks, label = `${tracks.length} tracks`) => {
    if (tracks.length === 0) return;
    const { next, undo } = queuePlayNextAll(get().queueSnapshot, tracks, label);
    set({ queueSnapshot: next });
    persistSnapshot(get());
    get().showToast(undo.description, 'undo', () => {
      set((s) => ({
        queueSnapshot: {
          ...s.queueSnapshot,
          items: undo.previousItems,
          currentIndex: undo.previousIndex,
        },
      }));
    });
  },

  batchAddToQueue: (tracks, label = `${tracks.length} tracks`) => {
    if (tracks.length === 0) return;
    const { next, undo } = queueAddAllToEnd(get().queueSnapshot, tracks, label);
    set({ queueSnapshot: next });
    persistSnapshot(get());
    get().showToast(undo.description, 'undo', () => {
      set((s) => ({
        queueSnapshot: {
          ...s.queueSnapshot,
          items: undo.previousItems,
          currentIndex: undo.previousIndex,
        },
      }));
    });
  },

  jumpToQueueIndex: (idx) => {
    const q = get().queueSnapshot;
    if (idx < 0 || idx >= q.items.length) return;
    void get().playContext(q.items, idx, q.sourceLabel);
  },

  moveQueueItem: (from, to) => {
    set((s) => ({ queueSnapshot: queueMoveItem(s.queueSnapshot, from, to) }));
    persistSnapshot(get());
  },

  removeQueueItem: (idx) => {
    const res = queueRemoveAt(get().queueSnapshot, idx);
    if (!res) return;
    set({ queueSnapshot: res.next });
    persistSnapshot(get());
    get().showToast(res.undo.description, 'undo', () => {
      set((s) => ({
        queueSnapshot: {
          ...s.queueSnapshot,
          items: res.undo.previousItems,
          currentIndex: res.undo.previousIndex,
        },
      }));
    });
  },

  clearUpcomingQueue: () => {
    const { next, undo } = queueClearUpcoming(get().queueSnapshot);
    set({ queueSnapshot: next });
    persistSnapshot(get());
    get().showToast(undo.description, 'undo', () => {
      set((s) => ({
        queueSnapshot: {
          ...s.queueSnapshot,
          items: undo.previousItems,
          currentIndex: undo.previousIndex,
        },
      }));
    });
  },

  saveQueueAsPlaylist: (name) => {
    const items = get().queueSnapshot.items;
    if (items.length === 0) return;
    const newId = `PL_queue_${Date.now()}`;
    const newPl: PlaylistSummary = {
      id: newId,
      browseId: `VL${newId}`,
      title: name.trim() || 'LIN Queue',
      subtitle: 'Saved from LIN queue',
      description: 'Saved from LIN queue',
      thumbnailUrl: items[0]?.thumbnailUrl,
      trackCount: items.length,
      isEditable: true,
      tags: [],
      autoDownload: false,
      privacyStatus: 'PRIVATE',
    };
    set((s) => ({
      playlists: [newPl, ...s.playlists],
      playlistTrackIds: { ...s.playlistTrackIds, [newId]: items.map((t) => t.videoId) },
    }));
    persistSnapshot(get());
    get().showToast(`saved queue to "${newPl.title}"`);
  },

  startMixForTrack: (track) => {
    if (get().preferences.offlineMode) {
      get().showToast('mix unavailable in offline mode');
      return;
    }
    if (!track.videoId.startsWith('demo_') && !track.videoId.startsWith('local_')) {
      void (async () => {
        const liveMix = await fetchLiveRadioMix(
          track.videoId,
          null,
          null,
          get().session,
          get().preferences.contentRegion
        );
        if (liveMix && liveMix.tracks.length > 0) {
          set((s) => ({
            mixChips: liveMix.chips,
            tracks: mergeTracksPreserveFlags(s.tracks, liveMix.tracks),
          }));
          void get().playContext(liveMix.tracks, 0, liveMix.label);
          get().showToast(`started radio mix — ${track.title}`);
          return;
        }
        const fallback = buildDemoMixForTrack(track, get().tracks);
        set({ mixChips: fallback.chips });
        void get().playContext(fallback.tracks, 0, fallback.label);
      })();
      return;
    }
    const mix = buildDemoMixForTrack(track, get().tracks);
    set({ mixChips: mix.chips });
    void get().playContext(mix.tracks, 0, mix.label);
    get().showToast(`started mix from ${track.title}`);
  },

  startMixForPlaylist: (playlistId, title) => {
    const cur = get().queueSnapshot.items[get().queueSnapshot.currentIndex];
    if (!get().preferences.offlineMode && (playlistId.startsWith('RD') || playlistId.startsWith('OL'))) {
      void (async () => {
        const liveMix = await fetchLiveRadioMix(
          cur?.videoId || '',
          playlistId,
          null,
          get().session,
          get().preferences.contentRegion
        );
        if (liveMix && liveMix.tracks.length > 0) {
          set((s) => ({
            mixChips: liveMix.chips,
            tracks: mergeTracksPreserveFlags(s.tracks, liveMix.tracks),
          }));
          void get().playContext(liveMix.tracks, 0, `mix · ${title}`);
          return;
        }
      })();
    }
    const detail = buildPlaylistDetail(playlistId, get().playlists, get().playlistTrackIds, get().tracks);
    const seed = detail?.tracks[0] ?? get().tracks[0];
    if (!seed) return;
    const mix = buildDemoMixForTrack(seed, get().tracks);
    set({ mixChips: mix.chips });
    void get().playContext(mix.tracks, 0, `mix · ${title}`);
  },

  selectMixChip: (chip) => {
    const chips = get().mixChips.map((c) => ({
      ...c,
      isSelected: c.title === chip.title,
    }));
    set({ mixChips: chips });
    const cur = get().queueSnapshot.items[get().queueSnapshot.currentIndex];
    if (cur && !cur.videoId.startsWith('demo_') && !get().preferences.offlineMode) {
      void (async () => {
        const live = await fetchLiveRadioMix(
          cur.videoId,
          chip.playlistId,
          chip.params ?? null,
          get().session,
          get().preferences.contentRegion
        );
        if (live && live.tracks.length > 0) {
          set((s) => ({ tracks: mergeTracksPreserveFlags(s.tracks, live.tracks) }));
          void get().playContext(live.tracks, 0, `mix · ${chip.title}`);
          return;
        }
      })();
      return;
    }
    const reordered = [...get().tracks].sort(() => Math.random() - 0.5).slice(0, 8);
    void get().playContext(reordered, 0, `mix · ${chip.title}`);
  },

  startSleepCountdown: (minutes, fadeOutEnabled) => {
    if (sleepTimerInterval) clearInterval(sleepTimerInterval);
    const endTimeEpochMs = Date.now() + minutes * 60_000;
    audioEngine.setSleepFadeMultiplier(1);
    set({
      sleepTimerState: {
        kind: 'countdown',
        remainingMs: minutes * 60_000,
        endTimeEpochMs,
        fadeOutEnabled,
      },
      showSleepTimerSheet: false,
    });
    sleepTimerInterval = window.setInterval(() => {
      const st = get().sleepTimerState;
      if (st.kind !== 'countdown') {
        if (sleepTimerInterval) clearInterval(sleepTimerInterval);
        return;
      }
      const rem = st.endTimeEpochMs - Date.now();
      if (rem <= 0) {
        if (sleepTimerInterval) clearInterval(sleepTimerInterval);
        audioEngine.pause();
        audioEngine.setSleepFadeMultiplier(1);
        set({ sleepTimerState: { kind: 'off' } });
        get().showToast('sleep timer paused playback');
        return;
      }
      if (st.fadeOutEnabled && rem <= 10_000) {
        audioEngine.setSleepFadeMultiplier(Math.max(0.05, rem / 10_000));
      }
      set({
        sleepTimerState: { ...st, remainingMs: rem },
      });
    }, 500);
    get().showToast(`sleep timer set for ${minutes}m`);
  },

  startSleepEndOfTrack: (fadeOutEnabled) => {
    if (sleepTimerInterval) clearInterval(sleepTimerInterval);
    set({
      sleepTimerState: { kind: 'end_of_track', fadeOutEnabled },
      showSleepTimerSheet: false,
    });
    get().showToast('will pause after current track');
  },

  extendSleepTimer: (extraMinutes) => {
    const st = get().sleepTimerState;
    if (st.kind !== 'countdown') return;
    const newEnd = st.endTimeEpochMs + extraMinutes * 60_000;
    set({
      sleepTimerState: { ...st, endTimeEpochMs: newEnd, remainingMs: newEnd - Date.now() },
    });
    get().showToast(`extended sleep timer +${extraMinutes}m`);
  },

  cancelSleepTimer: () => {
    if (sleepTimerInterval) clearInterval(sleepTimerInterval);
    audioEngine.setSleepFadeMultiplier(1);
    set({ sleepTimerState: { kind: 'off' } });
    get().showToast('sleep timer cancelled');
  },

  toggleLike: (track) => {
    const nextLiked = !track.isLiked;
    set((s) => ({
      tracks: s.tracks.map((t) => (t.videoId === track.videoId ? { ...t, isLiked: nextLiked } : t)),
      queueSnapshot: {
        ...s.queueSnapshot,
        items: s.queueSnapshot.items.map((t) =>
          t.videoId === track.videoId ? { ...t, isLiked: nextLiked } : t
        ),
      },
      actionSheetTrack:
        s.actionSheetTrack?.videoId === track.videoId
          ? { ...s.actionSheetTrack, isLiked: nextLiked }
          : s.actionSheetTrack,
    }));
    persistSnapshot(get());
    const sess = get().session;
    if (sess?.mode === 'google_oauth' && sess.accessToken) {
      void rateGoogleYouTubeVideo(track.videoId, nextLiked, sess.accessToken);
    }
    get().showToast(nextLiked ? `liked — ${track.title}` : `removed like — ${track.title}`);
  },

  toggleLibrary: (track) => {
    const nextLib = !track.inLibrary;
    set((s) => ({
      tracks: s.tracks.map((t) => (t.videoId === track.videoId ? { ...t, inLibrary: nextLib } : t)),
      queueSnapshot: {
        ...s.queueSnapshot,
        items: s.queueSnapshot.items.map((t) =>
          t.videoId === track.videoId ? { ...t, inLibrary: nextLib } : t
        ),
      },
      actionSheetTrack:
        s.actionSheetTrack?.videoId === track.videoId
          ? { ...s.actionSheetTrack, inLibrary: nextLib }
          : s.actionSheetTrack,
    }));
    persistSnapshot(get());
    get().showToast(nextLib ? `added to library — ${track.title}` : `deleted from library — ${track.title}`);
  },

  toggleAlbumLibrary: (browseId) => {
    let added = false;
    set((s) => ({
      albums: s.albums.map((a) => {
        if (a.browseId !== browseId) return a;
        added = !a.inLibrary;
        return { ...a, inLibrary: added };
      }),
    }));
    persistSnapshot(get());
    get().showToast(added ? 'saved to your library' : 'removed from library');
  },

  toggleArtistSubscribe: (browseId) => {
    let sub = false;
    set((s) => ({
      artists: s.artists.map((a) => {
        if (a.browseId !== browseId) return a;
        sub = !a.isSubscribed;
        return { ...a, isSubscribed: sub };
      }),
    }));
    persistSnapshot(get());
    get().showToast(sub ? 'subscribed' : 'unsubscribed');
  },

  toggleSpeedDialPin: (item) => {
    const key = speedDialKeyForItem(item);
    const pins = get().speedDialPins;
    const exists = pins.includes(key);
    const nextPins = exists ? pins.filter((k) => k !== key) : [key, ...pins];
    set({ speedDialPins: nextPins });
    persistSnapshot(get());
    get().showToast(exists ? 'unpinned from speed dial' : 'pinned to speed dial');
  },

  createPlaylist: (title, desc, privacy, initialTrack = null) => {
    const id = `PL_${Date.now()}`;
    const browseId = `VL${id}`;
    const pl: PlaylistSummary = {
      id,
      browseId,
      title: title.trim() || 'Untitled Playlist',
      subtitle: initialTrack ? '1 track' : '0 tracks',
      description: desc.trim() || null,
      thumbnailUrl:
        initialTrack?.thumbnailUrl ??
        generateCoverDataUrl(id, '#F9721F', '#FFFFFF', title || 'PLAYLIST', 'grid'),
      trackCount: initialTrack ? 1 : 0,
      isEditable: true,
      tags: [],
      autoDownload: false,
      privacyStatus: privacy,
    };
    set((s) => ({
      playlists: [pl, ...s.playlists],
      playlistTrackIds: {
        ...s.playlistTrackIds,
        [id]: initialTrack ? [initialTrack.videoId] : [],
      },
      addToPlaylistTrack: null,
    }));
    persistSnapshot(get());
    get().showToast(`created playlist — ${pl.title}`);
    return browseId;
  },

  updatePlaylistMeta: (browseId, title, desc) => {
    const norm = browseId.replace(/^VL/, '');
    set((s) => ({
      playlists: s.playlists.map((p) =>
        p.id === norm || p.browseId === browseId
          ? { ...p, title: title.trim() || p.title, description: desc.trim() || null }
          : p
      ),
    }));
    persistSnapshot(get());
    get().showToast('updated playlist');
  },

  deletePlaylist: (browseId) => {
    const norm = browseId.replace(/^VL/, '');
    set((s) => {
      const nextMap = { ...s.playlistTrackIds };
      delete nextMap[norm];
      return {
        playlists: s.playlists.filter((p) => p.id !== norm && p.browseId !== browseId),
        playlistTrackIds: nextMap,
        detailStack: s.detailStack.slice(0, -1),
      };
    });
    persistSnapshot(get());
    get().showToast('playlist deleted');
  },

  clonePlaylistToOwned: (detail) => {
    const id = `PL_copy_${Date.now()}`;
    const browseId = `VL${id}`;
    const newPl: PlaylistSummary = {
      id,
      browseId,
      title: `${detail.title} (Copy)`,
      subtitle: `${detail.tracks.length} tracks`,
      description: detail.description ?? null,
      thumbnailUrl: detail.thumbnailUrl,
      trackCount: detail.tracks.length,
      isEditable: true,
      tags: detail.tags,
      autoDownload: false,
      privacyStatus: 'PRIVATE',
    };
    set((s) => ({
      playlists: [newPl, ...s.playlists],
      playlistTrackIds: {
        ...s.playlistTrackIds,
        [id]: detail.tracks.map((t) => t.videoId),
      },
    }));
    persistSnapshot(get());
    get().showToast('copied to your playlists');
    return browseId;
  },

  togglePlaylistMember: (playlist, track, add) => {
    const norm = playlist.id.replace(/^VL/, '');
    set((s) => {
      const current = s.playlistTrackIds[norm] ?? [];
      const nextList = add
        ? [...current, track.videoId]
        : current.filter((id) => id !== track.videoId);
      return {
        playlistTrackIds: { ...s.playlistTrackIds, [norm]: nextList },
        playlists: s.playlists.map((p) =>
          p.id === norm ? { ...p, trackCount: nextList.length } : p
        ),
      };
    });
    persistSnapshot(get());
    get().showToast(add ? `added to ${playlist.title}` : `removed from ${playlist.title}`);
  },

  batchAddToPlaylist: (playlist, tracks) => {
    const norm = playlist.id.replace(/^VL/, '');
    set((s) => {
      const current = s.playlistTrackIds[norm] ?? [];
      const nextList = [...current, ...tracks.map((t) => t.videoId)];
      return {
        playlistTrackIds: { ...s.playlistTrackIds, [norm]: nextList },
        playlists: s.playlists.map((p) =>
          p.id === norm ? { ...p, trackCount: nextList.length } : p
        ),
      };
    });
    persistSnapshot(get());
    get().showToast(`added ${tracks.length} track(s) to ${playlist.title}`);
  },

  addTrackToPlaylistId: (browseId, track) => {
    const norm = browseId.replace(/^VL/, '');
    set((s) => {
      const cur = s.playlistTrackIds[norm] ?? [];
      const nextList = [...cur, track.videoId];
      return {
        playlistTrackIds: { ...s.playlistTrackIds, [norm]: nextList },
        playlists: s.playlists.map((p) =>
          p.id === norm ? { ...p, trackCount: nextList.length } : p
        ),
      };
    });
    persistSnapshot(get());
    get().showToast(`added ${track.title}`);
  },

  removeTrackFromPlaylist: (playlistId, track) => {
    const norm = playlistId.replace(/^VL/, '');
    const prevIds = [...(get().playlistTrackIds[norm] ?? [])];
    set((s) => {
      const idx = prevIds.indexOf(track.videoId);
      if (idx === -1) return s;
      const copy = [...prevIds];
      copy.splice(idx, 1);
      return {
        playlistTrackIds: { ...s.playlistTrackIds, [norm]: copy },
        playlists: s.playlists.map((p) => (p.id === norm ? { ...p, trackCount: copy.length } : p)),
      };
    });
    persistSnapshot(get());
    get().showToast(`removed ${track.title}`, 'undo', () => {
      set((s) => ({
        playlistTrackIds: { ...s.playlistTrackIds, [norm]: prevIds },
        playlists: s.playlists.map((p) => (p.id === norm ? { ...p, trackCount: prevIds.length } : p)),
      }));
      persistSnapshot(get());
    });
  },

  moveTrackInPlaylist: (browseId, fromIdx, toIdx) => {
    const norm = browseId.replace(/^VL/, '');
    set((s) => {
      const list = [...(s.playlistTrackIds[norm] ?? [])];
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length) return s;
      const [item] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, item);
      return { playlistTrackIds: { ...s.playlistTrackIds, [norm]: list } };
    });
    persistSnapshot(get());
  },

  removePlaylistDuplicates: (browseId, indices) => {
    const norm = browseId.replace(/^VL/, '');
    const dropSet = new Set(indices);
    set((s) => {
      const list = (s.playlistTrackIds[norm] ?? []).filter((_, idx) => !dropSet.has(idx));
      return {
        playlistTrackIds: { ...s.playlistTrackIds, [norm]: list },
        playlists: s.playlists.map((p) => (p.id === norm ? { ...p, trackCount: list.length } : p)),
      };
    });
    persistSnapshot(get());
    get().showToast(`removed ${indices.length} duplicate(s)`);
  },

  togglePlaylistAutoDownload: (playlistId, enabled) => {
    const norm = playlistId.replace(/^VL/, '');
    set((s) => ({
      playlists: s.playlists.map((p) =>
        p.id === norm ? { ...p, autoDownload: enabled } : p
      ),
    }));
    if (enabled) {
      const ids = get().playlistTrackIds[norm] ?? [];
      const tracks = ids
        .map((id) => get().tracks.find((t) => t.videoId === id))
        .filter((t): t is Track => Boolean(t));
      void get().batchDownload(tracks);
    }
    persistSnapshot(get());
    get().showToast(enabled ? 'auto-downloading playlist tracks offline' : 'auto-download disabled');
  },

  addTag: (target, rawTag) => {
    const clean = rawTag.replace(/^#+/, '').trim().toLowerCase();
    if (!clean) return;
    set((s) => {
      const exists = s.itemTags.some(
        (it) => it.itemId === target.itemId && it.itemType === target.itemType && it.tag === clean
      );
      if (exists) return s;
      const nextItemTags: ItemTagRecord[] = [
        ...s.itemTags,
        { itemId: target.itemId, itemType: target.itemType, tag: clean },
      ];
      return {
        itemTags: nextItemTags,
        tracks:
          target.itemType === 'track'
            ? s.tracks.map((t) =>
                t.videoId === target.itemId && !t.tags.includes(clean)
                  ? { ...t, tags: [...t.tags, clean] }
                  : t
              )
            : s.tracks,
        albums:
          target.itemType === 'album'
            ? s.albums.map((a) =>
                a.browseId === target.itemId && !a.tags.includes(clean)
                  ? { ...a, tags: [...a.tags, clean] }
                  : a
              )
            : s.albums,
        playlists:
          target.itemType === 'playlist'
            ? s.playlists.map((p) =>
                p.id === target.itemId && !p.tags.includes(clean)
                  ? { ...p, tags: [...p.tags, clean] }
                  : p
              )
            : s.playlists,
      };
    });
    persistSnapshot(get());
  },

  removeTag: (target, tag) => {
    set((s) => ({
      itemTags: s.itemTags.filter(
        (it) => !(it.itemId === target.itemId && it.itemType === target.itemType && it.tag === tag)
      ),
      tracks:
        target.itemType === 'track'
          ? s.tracks.map((t) =>
              t.videoId === target.itemId ? { ...t, tags: t.tags.filter((x) => x !== tag) } : t
            )
          : s.tracks,
      albums:
        target.itemType === 'album'
          ? s.albums.map((a) =>
              a.browseId === target.itemId ? { ...a, tags: a.tags.filter((x) => x !== tag) } : a
            )
          : s.albums,
      playlists:
        target.itemType === 'playlist'
          ? s.playlists.map((p) =>
              p.id === target.itemId ? { ...p, tags: p.tags.filter((x) => x !== tag) } : p
            )
          : s.playlists,
    }));
    persistSnapshot(get());
  },

  toggleDownload: async (track) => {
    const existing = get().downloads[track.videoId];
    if (existing?.state === 2) {
      await deleteAudioBlob(track.videoId);
      set((s) => {
        const next = { ...s.downloads };
        delete next[track.videoId];
        return { downloads: next };
      });
      persistSnapshot(get());
      get().showToast(`removed download — ${track.title}`);
      return;
    }

    get().showToast(`downloading — ${track.title}`);
    const res = await fetchDownloadBlobForTrack(track, get().preferences.audioQuality);
    if (!res.isFullStream) {
      get().showToast('youtube limits offline caching >1MB without local import; playing online');
      return;
    }
    await saveAudioBlob(track.videoId, res.blob);
    set((s) => ({
      tracks: mergeTracksPreserveFlags(s.tracks, [track]),
      downloads: {
        ...s.downloads,
        [track.videoId]: {
          videoId: track.videoId,
          state: 2,
          progressPercent: 100,
          bytesDownloaded: res.blob.size,
          totalBytes: res.blob.size,
          sourceFlags: DOWNLOAD_SOURCE_MANUAL,
          updatedAtMs: Date.now(),
        },
      },
    }));
    persistSnapshot(get());
    get().showToast(`downloaded offline — ${track.title}`);
  },

  batchDownload: async (tracks) => {
    if (tracks.length === 0) return;
    get().showToast(`downloading ${tracks.length} tracks...`);
    const added: Record<string, DownloadRecord> = {};
    for (const t of tracks) {
      if (get().downloads[t.videoId]?.state === 2) continue;
      const res = await fetchDownloadBlobForTrack(t, get().preferences.audioQuality);
      if (!res.isFullStream) continue;
      await saveAudioBlob(t.videoId, res.blob);
      added[t.videoId] = {
        videoId: t.videoId,
        state: 2,
        progressPercent: 100,
        bytesDownloaded: res.blob.size,
        totalBytes: res.blob.size,
        sourceFlags: DOWNLOAD_SOURCE_MANUAL,
        updatedAtMs: Date.now(),
      };
    }
    set((s) => ({
      tracks: mergeTracksPreserveFlags(s.tracks, tracks),
      downloads: { ...s.downloads, ...added },
    }));
    persistSnapshot(get());
    const savedCount = Object.keys(added).length;
    get().showToast(
      savedCount > 0
        ? `downloaded ${savedCount} track(s) offline`
        : 'youtube limits offline caching >1MB without local file import'
    );
  },

  batchDeleteDownloads: async (videoIds) => {
    for (const id of videoIds) {
      await deleteAudioBlob(id);
    }
    set((s) => {
      const next = { ...s.downloads };
      videoIds.forEach((id) => delete next[id]);
      return { downloads: next };
    });
    persistSnapshot(get());
    get().showToast(`removed ${videoIds.length} downloads`);
  },

  downloadAlbum: async (album) => {
    await get().batchDownload(album.tracks);
  },

  downloadPlaylist: async (playlist) => {
    await get().batchDownload(playlist.tracks);
  },

  syncSmartDownloadsNow: async () => {
    const cap = get().preferences.smartDownloadsLimit;
    const candidates = [...get().tracks]
      .sort((a, b) => Number(b.isLiked) - Number(a.isLiked) || (b.playCount ?? 0) - (a.playCount ?? 0))
      .slice(0, cap);
    const added: Record<string, DownloadRecord> = {};
    for (const t of candidates.slice(0, 6)) {
      const existing = get().downloads[t.videoId];
      if (!existing) {
        const blob = synthesizeTrackWavBlob(t);
        await saveAudioBlob(t.videoId, blob);
        added[t.videoId] = {
          videoId: t.videoId,
          state: 2,
          progressPercent: 100,
          bytesDownloaded: blob.size,
          totalBytes: blob.size,
          sourceFlags: DOWNLOAD_SOURCE_SMART,
          updatedAtMs: Date.now(),
        };
      } else {
        added[t.videoId] = { ...existing, sourceFlags: existing.sourceFlags | DOWNLOAD_SOURCE_SMART };
      }
    }
    set((s) => ({ downloads: { ...s.downloads, ...added } }));
    persistSnapshot(get());
    get().showToast('syncing smart downloads');
  },

  syncRecentlyPlayedDownloadsNow: async () => {
    const cap = get().preferences.recentlyPlayedDownloadsLimit;
    const candidates = get()
      .tracks.filter((t) => t.inHistory)
      .sort((a, b) => (b.historyTimestampMs ?? 0) - (a.historyTimestampMs ?? 0))
      .slice(0, cap);
    const added: Record<string, DownloadRecord> = {};
    for (const t of candidates) {
      const existing = get().downloads[t.videoId];
      if (!existing) {
        const blob = synthesizeTrackWavBlob(t);
        await saveAudioBlob(t.videoId, blob);
        added[t.videoId] = {
          videoId: t.videoId,
          state: 2,
          progressPercent: 100,
          bytesDownloaded: blob.size,
          totalBytes: blob.size,
          sourceFlags: DOWNLOAD_SOURCE_RECENTLY_PLAYED,
          updatedAtMs: Date.now(),
        };
      } else {
        added[t.videoId] = {
          ...existing,
          sourceFlags: existing.sourceFlags | DOWNLOAD_SOURCE_RECENTLY_PLAYED,
        };
      }
    }
    set((s) => ({ downloads: { ...s.downloads, ...added } }));
    persistSnapshot(get());
    get().showToast('syncing recently played downloads');
  },

  deleteAllDownloads: async () => {
    await clearAllAudioBlobs();
    set({ downloads: {} });
    persistSnapshot(get());
    get().showToast('removed all downloads');
  },

  clearStreamCache: async () => {
    get().showToast('cleared stream cache');
  },

  importLocalAudioFiles: async (files) => {
    const newTracks: Track[] = [];
    const newDownloads: Record<string, DownloadRecord> = {};
    for (const file of Array.from(files)) {
      const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      const blobUrl = URL.createObjectURL(file);
      await saveAudioBlob(id, file);
      const track: Track = {
        videoId: id,
        title: cleanTitle,
        artists: [{ id: 'local_artist', name: 'Local File' }],
        album: { id: 'local_album', title: 'Device Storage' },
        durationMs: 180_000,
        thumbnailUrl: generateCoverDataUrl(id, '#F9721F', '#FFFFFF', cleanTitle, 'mono'),
        inLibrary: true,
        isLiked: false,
        isExplicit: false,
        tags: ['local'],
        isLocalFile: true,
        localBlobUrl: blobUrl,
      };
      newTracks.push(track);
      newDownloads[id] = {
        videoId: id,
        state: 2,
        progressPercent: 100,
        bytesDownloaded: file.size,
        totalBytes: file.size,
        sourceFlags: DOWNLOAD_SOURCE_MANUAL,
        updatedAtMs: Date.now(),
      };
    }
    set((s) => ({
      tracks: [...newTracks, ...s.tracks],
      downloads: { ...s.downloads, ...newDownloads },
    }));
    persistSnapshot(get());
    get().showToast(`imported ${newTracks.length} local audio file(s)`);
  },

  onSearchQueryChanged: (q) => {
    const st = get();
    set({
      searchQuery: q,
      searchResults: buildSearchResults(st, q, st.searchFilter),
    });

    if (liveSearchTimer) window.clearTimeout(liveSearchTimer);
    const trimmed = q.trim();
    if (!trimmed || st.preferences.offlineMode || st.searchFilter === 'LIBRARY') {
      set({ isSearchingLive: false });
      return;
    }

    const token = ++latestSearchToken;
    set({ isSearchingLive: true });
    liveSearchTimer = window.setTimeout(async () => {
      const live = await searchLiveYtm(
        trimmed,
        get().searchFilter,
        get().session,
        get().preferences.contentRegion
      );
      if (token !== latestSearchToken) return;
      const cur = get();
      const local = buildSearchResults(cur, cur.searchQuery, cur.searchFilter);
      const mergeTracks = [...live.tracks];
      local.tracks.forEach((lt) => {
        if (!mergeTracks.some((x) => x.videoId === lt.videoId)) mergeTracks.push(lt);
      });
      const mergeAlbums = [...live.albums];
      local.albums.forEach((la) => {
        if (!mergeAlbums.some((x) => x.browseId === la.browseId)) mergeAlbums.push(la);
      });
      const mergeArtists = [...live.artists];
      local.artists.forEach((la) => {
        if (!mergeArtists.some((x) => x.browseId === la.browseId)) mergeArtists.push(la);
      });
      const mergePlaylists = [...live.playlists];
      local.playlists.forEach((lp) => {
        if (!mergePlaylists.some((x) => x.browseId === lp.browseId)) mergePlaylists.push(lp);
      });

      set((prev) => ({
        isSearchingLive: false,
        tracks: mergeTracksPreserveFlags(prev.tracks, live.tracks),
        albums: mergeAlbumsPreserveFlags(prev.albums, live.albums),
        artists: mergeArtistsPreserveFlags(prev.artists, live.artists),
        searchResults: {
          tracks: mergeTracks,
          albums: mergeAlbums,
          artists: mergeArtists,
          playlists: mergePlaylists,
          continuation: live.continuation,
        },
      }));
    }, 260);
  },

  selectSearchFilter: (f) => {
    const st = get();
    set({ searchFilter: f });
    st.onSearchQueryChanged(st.searchQuery);
  },

  submitSearch: (q) => {
    const clean = q.trim();
    const st = get();
    const nextHist = clean
      ? [clean, ...st.searchHistory.filter((h) => h !== clean)].slice(0, 20)
      : st.searchHistory;
    set({ searchHistory: nextHist });
    st.onSearchQueryChanged(q);
    persistSnapshot(get());
  },

  removeSearchHistoryQuery: (q) => {
    set((s) => ({ searchHistory: s.searchHistory.filter((h) => h !== q) }));
    persistSnapshot(get());
  },

  ensureLyricsLoaded: async (track) => {
    const cached = get().lyricsCache[track.videoId];
    if (cached) {
      set({ lyricsResult: cached, lyricsLoading: false });
      return;
    }
    set({ lyricsLoading: true, lyricsResult: null, translatedLyricsLines: null });
    const res = await fetchLyricsForTrack(track);
    set((s) => ({
      lyricsLoading: false,
      lyricsResult: res,
      lyricsCache: { ...s.lyricsCache, [track.videoId]: res },
    }));
    if (get().preferences.lyricsShowTranslation) {
      const lines = res.syncedLines.length
        ? res.syncedLines.map((l) => l.text)
        : res.plainText.split('\n');
      set({ translatingLyrics: true });
      const tr = await translateLyricLines(lines, get().preferences.lyricsTranslationLanguage);
      set({ translatedLyricsLines: tr, translatingLyrics: false });
    }
  },

  adjustLyricsOffset: (deltaMs) => {
    const cur = get().lyricsResult;
    if (!cur) return;
    const updated: LyricsResult = {
      ...cur,
      syncOffsetMs: deltaMs === 0 ? 0 : cur.syncOffsetMs + deltaMs,
    };
    set((s) => ({
      lyricsResult: updated,
      lyricsCache: { ...s.lyricsCache, [cur.videoId]: updated },
    }));
    persistSnapshot(get());
  },

  searchLyricsManual: async (query) => {
    set({ lyricsSearching: true });
    const items = await searchLrcLib(query);
    set({ lyricsSearchResults: items, lyricsSearching: false });
  },

  applyLyricsCandidate: (candidate) => {
    const track = get().queueSnapshot.items[get().queueSnapshot.currentIndex];
    if (!track) return;
    const res = candidateToLyricsResult(track.videoId, candidate, 0);
    set((s) => ({
      lyricsResult: res,
      lyricsCache: { ...s.lyricsCache, [track.videoId]: res },
      translatedLyricsLines: null,
    }));
    persistSnapshot(get());
    get().showToast(`updated lyrics for ${track.title}`);
  },

  toggleLyricsDisplayMode: async (field) => {
    const nextVal = !get().preferences[field];
    get().updatePref(field, nextVal);
    if (field === 'lyricsShowTranslation' && nextVal && get().lyricsResult) {
      const res = get().lyricsResult!;
      const lines = res.syncedLines.length
        ? res.syncedLines.map((l) => l.text)
        : res.plainText.split('\n');
      set({ translatingLyrics: true });
      const tr = await translateLyricLines(lines, get().preferences.lyricsTranslationLanguage);
      set({ translatedLyricsLines: tr, translatingLyrics: false });
    }
  },

  loadMoreHome: () => {
    const st = get();
    if (st.liveHomeContinuation && !st.preferences.offlineMode) {
      void st.loadLiveHome(true);
    } else {
      set((s) => ({ communityExtraLoadCount: s.communityExtraLoadCount + 1 }));
    }
  },
  refreshHome: () => {
    set({ communityExtraLoadCount: 0 });
    if (!get().preferences.offlineMode) {
      void get().loadLiveHome(false);
    }
    get().showToast('refreshing youtube music feed');
  },

  goToAlbum: (track) => {
    if (track.album?.id) {
      get().dismissTrackActions();
      get().openDetail({ type: 'Album', browseId: track.album.id });
    } else {
      get().showToast('album unavailable for this track');
    }
  },

  goToArtist: (track) => {
    if (track.artists.length > 1) {
      get().openArtistPicker(track.artists);
    } else if (track.artists[0]?.id) {
      get().dismissTrackActions();
      get().openDetail({ type: 'Artist', browseId: track.artists[0].id });
    } else {
      get().showToast('artist page unavailable');
    }
  },

  updatePref: (key, val) => {
    const next = { ...get().preferences, [key]: val };
    savePreferences(next);
    set({ preferences: next });
    if (key === 'isDarkTheme') {
      const colors = val ? LIN_DARK_COLORS : LIN_LIGHT_COLORS;
      applyThemeCssVars(Boolean(val), get().artworkPalette.brightestAccent || colors.defaultAccent);
    }
    syncEqualizerToEngine(next);
  },

  toggleTheme: () => {
    get().updatePref('isDarkTheme', !get().preferences.isDarkTheme);
  },

  toggleOfflineMode: () => {
    const next = !get().preferences.offlineMode;
    get().updatePref('offlineMode', next);
    get().showToast(next ? 'offline mode on — local library & downloads only' : 'offline mode off');
  },

  setActiveEqProfile: (id) => {
    get().updatePref('activeEqProfileId', id);
  },

  updateCustomEqLive: (gains, preampDb) => {
    const prefs = get().preferences;
    const liveId = 'custom_live';
    const others = prefs.customEqProfiles.filter((p) => p.id !== liveId);
    const liveProfile: EqualizerProfile = {
      id: liveId,
      name: 'Custom',
      bandGainsDb: gains,
      preampDb,
      isBuiltIn: false,
    };
    const next: UserPreferences = {
      ...prefs,
      eqEnabled: true,
      activeEqProfileId: liveId,
      customEqProfiles: [liveProfile, ...others],
    };
    savePreferences(next);
    set({ preferences: next });
    syncEqualizerToEngine(next);
  },

  saveCustomEqProfile: (name, gains, preampDb) => {
    const id = `custom_${Date.now()}`;
    const prof: EqualizerProfile = {
      id,
      name: name.trim() || 'Custom EQ',
      bandGainsDb: [...gains],
      preampDb,
      isBuiltIn: false,
    };
    const next: UserPreferences = {
      ...get().preferences,
      eqEnabled: true,
      activeEqProfileId: id,
      customEqProfiles: [prof, ...get().preferences.customEqProfiles.filter((p) => p.id !== 'custom_live')],
    };
    savePreferences(next);
    set({ preferences: next });
    syncEqualizerToEngine(next);
    get().showToast(`saved eq preset: ${prof.name}`);
  },

  importAutoEqProfile: (name, rawText) => {
    const parsed = parseAutoEqProfile(rawText, name);
    if (!parsed) return false;
    const next: UserPreferences = {
      ...get().preferences,
      eqEnabled: true,
      activeEqProfileId: parsed.id,
      customEqProfiles: [parsed, ...get().preferences.customEqProfiles],
    };
    savePreferences(next);
    set({ preferences: next });
    syncEqualizerToEngine(next);
    get().showToast(`imported autoeq: ${parsed.name}`);
    return true;
  },

  deleteCustomEqProfile: (id) => {
    const prefs = get().preferences;
    const filtered = prefs.customEqProfiles.filter((p) => p.id !== id);
    const nextActive = prefs.activeEqProfileId === id ? 'flat' : prefs.activeEqProfileId;
    const next = { ...prefs, customEqProfiles: filtered, activeEqProfileId: nextActive };
    savePreferences(next);
    set({ preferences: next });
    syncEqualizerToEngine(next);
  },

  assignBluetoothEq: (deviceKey, deviceName, profileId) => {
    const prefs = get().preferences;
    const filtered = prefs.bluetoothEqAssignments.filter((a) => a.deviceKey !== deviceKey);
    const next = {
      ...prefs,
      bluetoothEqAssignments: [...filtered, { deviceKey, deviceName, profileId }],
    };
    savePreferences(next);
    set({ preferences: next });
    get().showToast(`bound eq profile to ${deviceName}`);
  },

  removeBluetoothEqAssignment: (deviceKey) => {
    const prefs = get().preferences;
    const next = {
      ...prefs,
      bluetoothEqAssignments: prefs.bluetoothEqAssignments.filter((a) => a.deviceKey !== deviceKey),
    };
    savePreferences(next);
    set({ preferences: next });
  },

  selectOutputDevice: (deviceKey, deviceName) => {
    set({ activeOutputDevice: { key: deviceKey, name: deviceName } });
    const assignment = get().preferences.bluetoothEqAssignments.find(
      (a) => a.deviceKey === deviceKey
    );
    if (assignment) {
      get().setActiveEqProfile(assignment.profileId);
      get().showToast(`auto-profile applied for ${deviceName}`);
    }
  },

  refreshOutputDevices: async () => {
    // Web equivalent of AudioDeviceCallback: uses MediaDevices.enumerateDevices()
    // when available, plus a clean simulated Bluetooth/USB audio device option for desktop demoing.
    const list: Array<{ key: string; name: string }> = [
      { key: 'default', name: 'Browser Audio Output' },
    ];
    try {
      if (navigator.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        devices
          .filter((d) => d.kind === 'audiooutput' && d.deviceId !== 'default')
          .forEach((d, idx) => {
            list.push({
              key: d.deviceId || `out_${idx}`,
              name: d.label || `Audio Output ${idx + 1}`,
            });
          });
      }
    } catch {
      // Permission not granted
    }
    if (list.length === 1) {
      list.push({ key: 'bt_studio_iem', name: 'Studio Wireless IEM (Simulated BT)' });
    }
    set({ availableOutputDevices: list });
  },

  exportBackupJson: () => {
    return buildBackupPayloadJson(get().preferences, get().itemTags);
  },

  importBackupJson: (raw) => {
    const payload = parseBackupPayloadJson(raw);
    if (!payload) return false;
    savePreferences(payload.preferences);
    set({ preferences: payload.preferences, itemTags: payload.itemTags });
    syncEqualizerToEngine(payload.preferences);
    applyThemeCssVars(payload.preferences.isDarkTheme, get().artworkPalette.brightestAccent);
    persistSnapshot(get());
    get().showToast('backup restored');
    return true;
  },

  selectStatsRange: (statsRange) => set({ statsRange }),
}));

export { romanizeIfSupported };
