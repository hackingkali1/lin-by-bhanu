export interface ArtistRef {
  id: string;
  name: string;
}

export interface AlbumRef {
  id: string;
  title: string;
}

export interface Track {
  videoId: string;
  title: string;
  artists: ArtistRef[];
  album?: AlbumRef | null;
  durationMs: number;
  thumbnailUrl?: string | null;
  inLibrary: boolean;
  isLiked: boolean;
  feedbackTokenAdd?: string | null;
  feedbackTokenRemove?: string | null;
  setVideoId?: string | null;
  isExplicit: boolean;
  tags: string[];
  inHistory?: boolean;
  historyTimestampMs?: number;
  playCount?: number;
  localBlobUrl?: string | null;
  isLocalFile?: boolean;
}

export interface AlbumSummary {
  browseId: string;
  playlistId?: string | null;
  title: string;
  artists: ArtistRef[];
  year?: string | null;
  isEpOrSingle: boolean;
  thumbnailUrl?: string | null;
  inLibrary?: boolean;
  tags: string[];
}

export interface AlbumDetail {
  browseId: string;
  playlistId?: string | null;
  title: string;
  artists: ArtistRef[];
  year?: string | null;
  description?: string | null;
  isEpOrSingle: boolean;
  thumbnailUrl?: string | null;
  tracks: Track[];
  continuation?: string | null;
  inLibrary: boolean;
  tags: string[];
}

export interface ArtistSummary {
  browseId: string;
  name: string;
  subscriberCount?: string | null;
  thumbnailUrl?: string | null;
  isSubscribed?: boolean;
}

export interface ArtistDetail {
  browseId: string;
  name: string;
  description?: string | null;
  subscriberCount?: string | null;
  thumbnailUrl?: string | null;
  isSubscribed: boolean;
  shufflePlaylistId?: string | null;
  radioPlaylistId?: string | null;
  topSongsBrowseId?: string | null;
  topSongs: Track[];
  albums: AlbumSummary[];
  singlesAndEps: AlbumSummary[];
  relatedArtists: ArtistSummary[];
}

export interface PlaylistSummary {
  id: string;
  browseId: string;
  title: string;
  subtitle?: string | null;
  thumbnailUrl?: string | null;
  trackCount?: number | null;
  isEditable: boolean;
  tags: string[];
  autoDownload: boolean;
  description?: string | null;
  privacyStatus?: PlaylistPrivacy;
}

export interface PlaylistDetail {
  id: string;
  browseId: string;
  title: string;
  description?: string | null;
  author?: string | null;
  thumbnailUrl?: string | null;
  tracks: Track[];
  continuation?: string | null;
  isEditable: boolean;
  inLibrary: boolean;
  privacyStatus?: PlaylistPrivacy | null;
  radioEndpointPlaylistId?: string | null;
  shuffleEndpointPlaylistId?: string | null;
  tags: string[];
  autoDownload: boolean;
}

export type PlaylistPrivacy = 'PRIVATE' | 'UNLISTED' | 'PUBLIC';

export type HomeItem =
  | { kind: 'song'; track: Track }
  | { kind: 'album'; album: AlbumSummary }
  | { kind: 'playlist'; playlist: PlaylistSummary }
  | { kind: 'artist'; artist: ArtistSummary };

export interface SpeedDialEntry {
  key: string;
  item: HomeItem;
  isPinned: boolean;
}

export interface HomeSection {
  title: string;
  items: HomeItem[];
  isQuickPicks: boolean;
}

export interface MixChip {
  title: string;
  playlistId: string;
  params?: string | null;
  isSelected: boolean;
}

export interface SkipSegment {
  startMs: number;
  endMs: number;
  category: string;
}

export type RepeatMode = 'OFF' | 'ALL' | 'ONE';
export type ShuffleMode = 'TRUE_RANDOM' | 'ARTIST_SPREAD' | 'LEAST_PLAYED';
export type AmbientMode = 'AUDIO_REACTIVE' | 'AMBIENT_DRIFT' | 'PURE_OLED';
export type AmbientReactivity = 'SUBTLE' | 'BALANCED' | 'EXPRESSIVE' | 'INTENSE';
export type AudioQuality = 'HIGH' | 'NORMAL' | 'LOW' | 'AUTO';
export type SongSortOrder =
  | 'TITLE_ASC'
  | 'TITLE_DESC'
  | 'ARTIST_ASC'
  | 'DURATION_ASC'
  | 'DURATION_DESC'
  | 'RANDOM';
export type AlbumSortOrder = 'TITLE_ASC' | 'TITLE_DESC' | 'ARTIST_ASC' | 'YEAR_DESC' | 'YEAR_ASC';
export type ArtistSortOrder = 'NAME_ASC' | 'NAME_DESC' | 'SUBSCRIBERS_DESC';
export type SearchFilter = 'ALL' | 'SONGS' | 'ALBUMS' | 'EPS' | 'ARTISTS' | 'PLAYLISTS' | 'LIBRARY';
export type StatsRange = 'TODAY' | 'SEVEN_DAYS' | 'THIRTY_DAYS' | 'ALL_TIME';

export interface EqualizerProfile {
  id: string;
  name: string;
  bandGainsDb: number[]; // length 10: [31, 62, 125, 250, 500, 1K, 2K, 4K, 8K, 16K]
  preampDb: number;
  isBuiltIn: boolean;
}

export interface BluetoothEqAssignment {
  deviceKey: string;
  deviceName: string;
  profileId: string;
}

export interface AudioEnergy {
  bass: number;
  total: number;
}

export interface TrackArtworkPalette {
  colors: string[];
  brightestAccent: string;
}

export interface StreamInfo {
  videoId: string;
  url: string;
  mimeType: string;
  bitrate: number;
  loudnessDb?: number | null;
  expiresAtEpochMs: number;
  codecLabel: string;
  clientSource: string;
  userAgent: string;
}

export interface AccountSession {
  cookies: string;
  sapisid: string;
  visitorData: string;
  dataSyncId: string;
  accountName: string;
  accountHandle: string;
  email?: string | null;
  avatarUrl?: string | null;
  accessToken?: string | null;
  tokenExpiresAtMs?: number | null;
  createdAtEpochMs: number;
  mode: 'guest' | 'demo' | 'google_oauth' | 'cookie';
  verified?: boolean;
}

export interface UserPreferences {
  isDarkTheme: boolean;
  ambientMode: AmbientMode;
  ambientReactivity: AmbientReactivity;
  audioQuality: AudioQuality;
  downloadQuality: AudioQuality;
  downloadWifiOnly: boolean;
  smartDownloadsEnabled: boolean;
  smartDownloadsLimit: number;
  recentlyPlayedDownloadsEnabled: boolean;
  recentlyPlayedDownloadsLimit: number;
  capitalizeLabels: boolean;
  normalizeVolume: boolean;
  skipSilence: boolean;
  autoMix: boolean;
  sponsorBlockEnabled: boolean;
  reportPlaybackHistory: boolean;
  cacheLimitMb: number;
  includeMusicVideos: boolean;
  playbackSpeed: number;
  playbackPitch: number;
  showTrackThumbnails: boolean;
  contentRegion: string;
  songsSortOrder: SongSortOrder;
  albumsSortOrder: AlbumSortOrder;
  artistsSortOrder: ArtistSortOrder;
  offlineMode: boolean;
  crossfadeSeconds: number;
  microFadeOnPause: boolean;
  shuffleMode: ShuffleMode;
  eqEnabled: boolean;
  activeEqProfileId: string;
  customEqProfiles: EqualizerProfile[];
  bluetoothEqAssignments: BluetoothEqAssignment[];
  lyricsShowOriginal: boolean;
  lyricsShowRomanized: boolean;
  lyricsShowTranslation: boolean;
  lyricsTranslationLanguage: string;
}

export interface LyricLine {
  timeMs: number;
  text: string;
}

export interface LyricsResult {
  videoId: string;
  syncedLines: LyricLine[];
  plainText: string;
  source: string;
  syncOffsetMs: number;
}

export interface LyricsSearchCandidate {
  id: number;
  trackName: string;
  artistName: string;
  albumName?: string | null;
  durationSeconds?: number | null;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

export type SleepTimerState =
  | { kind: 'off' }
  | { kind: 'countdown'; remainingMs: number; endTimeEpochMs: number; fadeOutEnabled: boolean }
  | { kind: 'end_of_track'; fadeOutEnabled: boolean };

export type DownloadStateCode = 0 | 1 | 2 | 3; // 0=idle, 1=downloading, 2=completed, 3=failed

export interface DownloadRecord {
  videoId: string;
  state: DownloadStateCode;
  progressPercent: number;
  bytesDownloaded: number;
  totalBytes: number;
  sourceFlags: number; // bitmask: 1=manual, 2=smart, 4=recent, 8=playlist_sync
  updatedAtMs: number;
}

export const DOWNLOAD_SOURCE_MANUAL = 1;
export const DOWNLOAD_SOURCE_SMART = 2;
export const DOWNLOAD_SOURCE_RECENTLY_PLAYED = 4;
export const DOWNLOAD_SOURCE_PLAYLIST_SYNC = 8;

export interface PlaySessionRecord {
  id?: number;
  videoId: string;
  listenedMs: number;
  playedAtMs: number;
}

export interface RankedTrackStat {
  track: Track;
  playCount: number;
  totalListenedMs: number;
}

export interface RankedArtistStat {
  name: string;
  artistId?: string | null;
  playCount: number;
  totalListenedMs: number;
}

export interface RankedAlbumStat {
  title: string;
  albumId?: string | null;
  thumbnailUrl?: string | null;
  playCount: number;
  totalListenedMs: number;
}

export interface ListeningStatsSummary {
  range: StatsRange;
  totalListenedMs: number;
  totalPlays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  activeStreakDays: number;
  peakHourOfDay: number | null;
  hourlyMs: number[];
  topTracks: RankedTrackStat[];
  topArtists: RankedArtistStat[];
  topAlbums: RankedAlbumStat[];
}

export interface ItemTagRecord {
  itemId: string;
  itemType: 'track' | 'album' | 'playlist';
  tag: string;
}

export interface LinBackupPayload {
  version: number;
  exportedAtEpochMs: number;
  preferences: UserPreferences;
  itemTags: ItemTagRecord[];
}

export interface QueueSnapshot {
  items: Track[];
  currentIndex: number;
  sourceLabel: string;
  shuffleEnabled: boolean;
  repeatMode: RepeatMode;
}

export interface QueueUndoToken {
  previousItems: Track[];
  previousIndex: number;
  description: string;
}

export interface SearchResultPage {
  tracks: Track[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  playlists: PlaylistSummary[];
  continuation?: string | null;
}

export interface ContentRegionOption {
  code: string;
  name: string;
}

export type MainTab = 'Home' | 'Library' | 'Playlists';
export type LibrarySubTab = 'SONGS' | 'ARTISTS' | 'ALBUMS' | 'DOWNLOADS';
export type SongsSubFilter = 'LIBRARY' | 'LIKED' | 'HISTORY';
export type AlbumSubFilter = 'ALL' | 'EPS_SINGLES';
export type NowPlayingDockTab = 'PLAYER' | 'UP_NEXT' | 'LYRICS' | 'RELATED';
export type LocalDownloadPlaylistKind = 'SMART_DOWNLOADS' | 'RECENTLY_PLAYED_DOWNLOADS';

export type DetailRoute =
  | { type: 'Album'; browseId: string }
  | { type: 'Artist'; browseId: string }
  | { type: 'Playlist'; browseId: string }
  | { type: 'LocalPlaylist'; kind: LocalDownloadPlaylistKind }
  | { type: 'Settings' }
  | { type: 'Equalizer' }
  | { type: 'Stats' };

export interface EditablePlaylistContext {
  playlistId: string;
  playlistTitle: string;
}

export interface TagEditorTarget {
  itemId: string;
  itemType: 'track' | 'album' | 'playlist';
  title: string;
}

export interface LinToastMessage {
  id: number;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface DuplicateTrackGroup {
  key: string;
  reason: string;
  keptIndex: number;
  duplicateIndices: number[];
  tracks: Track[];
}
