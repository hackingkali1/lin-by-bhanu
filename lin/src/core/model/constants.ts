import type {
  AmbientMode,
  AmbientReactivity,
  AlbumSortOrder,
  ArtistSortOrder,
  AudioQuality,
  ContentRegionOption,
  EqualizerProfile,
  ShuffleMode,
  SongSortOrder,
  StatsRange,
  UserPreferences,
} from './types';

export const EQ_BAND_FREQUENCIES_HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;
export const EQ_BAND_LABELS = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'] as const;
export const EQ_MIN_GAIN_DB = -12;
export const EQ_MAX_GAIN_DB = 12;

export const BUILT_IN_EQ_PRESETS: EqualizerProfile[] = [
  {
    id: 'flat',
    name: 'Flat',
    bandGainsDb: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
    preampDb: 0.0,
    isBuiltIn: true,
  },
  {
    id: 'preset_bass_boost',
    name: 'Bass Boost',
    bandGainsDb: [5.5, 4.8, 3.6, 1.8, 0.0, 0.0, 0.5, 1.0, 1.2, 1.0],
    preampDb: -2.0,
    isBuiltIn: true,
  },
  {
    id: 'preset_vocal',
    name: 'Vocal Clarity',
    bandGainsDb: [-2.0, -1.5, -0.5, 1.0, 2.5, 3.8, 4.2, 3.0, 1.5, 0.5],
    preampDb: -1.5,
    isBuiltIn: true,
  },
  {
    id: 'preset_harman_iem',
    name: 'Harman In-Ear',
    bandGainsDb: [3.2, 2.6, 1.2, -0.8, -1.2, 0.0, 2.2, 3.0, 1.8, 0.4],
    preampDb: -2.0,
    isBuiltIn: true,
  },
  {
    id: 'preset_late_night',
    name: 'Late Night',
    bandGainsDb: [3.5, 2.5, 1.2, 0.0, -0.5, 0.0, 1.0, 2.5, 3.2, 2.8],
    preampDb: -1.0,
    isBuiltIn: true,
  },
  {
    id: 'preset_treble',
    name: 'Air & Sparkle',
    bandGainsDb: [0.0, 0.0, 0.0, -0.5, -0.5, 0.5, 1.8, 3.2, 4.5, 5.0],
    preampDb: -2.0,
    isBuiltIn: true,
  },
  {
    id: 'preset_electronic',
    name: 'Electronic',
    bandGainsDb: [4.5, 3.8, 1.5, -1.0, -1.5, 0.5, 2.0, 3.2, 4.0, 3.5],
    preampDb: -2.0,
    isBuiltIn: true,
  },
  {
    id: 'preset_acoustic',
    name: 'Acoustic',
    bandGainsDb: [2.0, 1.5, 1.0, 0.5, 1.2, 1.5, 2.0, 2.6, 2.2, 1.2],
    preampDb: -1.0,
    isBuiltIn: true,
  },
];

export function resolveEqProfile(
  profileId: string,
  customProfiles: EqualizerProfile[]
): EqualizerProfile {
  return (
    BUILT_IN_EQ_PRESETS.find((p) => p.id === profileId) ||
    customProfiles.find((p) => p.id === profileId) ||
    BUILT_IN_EQ_PRESETS[0]
  );
}

export const AMBIENT_MODE_LABELS: Record<AmbientMode, string> = {
  AUDIO_REACTIVE: 'audio-reactive',
  AMBIENT_DRIFT: 'ambient drift',
  PURE_OLED: 'pure oled',
};

export interface ReactivityParams {
  label: string;
  energyScale: number;
  bassStiffness: number;
  totalStiffness: number;
  dampingRatio: number;
  attackScale: number;
  decayScale: number;
}

export const AMBIENT_REACTIVITY_CONFIG: Record<AmbientReactivity, ReactivityParams> = {
  SUBTLE: {
    label: 'subtle',
    energyScale: 0.45,
    bassStiffness: 85,
    totalStiffness: 70,
    dampingRatio: 1.0,
    attackScale: 0.55,
    decayScale: 0.7,
  },
  BALANCED: {
    label: 'balanced',
    energyScale: 0.75,
    bassStiffness: 135,
    totalStiffness: 105,
    dampingRatio: 0.94,
    attackScale: 0.8,
    decayScale: 0.85,
  },
  EXPRESSIVE: {
    label: 'expressive',
    energyScale: 1.0,
    bassStiffness: 185,
    totalStiffness: 135,
    dampingRatio: 0.88,
    attackScale: 1.0,
    decayScale: 1.0,
  },
  INTENSE: {
    label: 'intense',
    energyScale: 1.45,
    bassStiffness: 250,
    totalStiffness: 185,
    dampingRatio: 0.84,
    attackScale: 1.25,
    decayScale: 1.15,
  },
};

export const AUDIO_QUALITY_LABELS: Record<AudioQuality, string> = {
  HIGH: 'high (best opus/aac)',
  NORMAL: 'normal (balanced)',
  LOW: 'low (data saver)',
  AUTO: 'auto (wifi high / cellular normal)',
};

export const SHUFFLE_MODE_LABELS: Record<ShuffleMode, string> = {
  TRUE_RANDOM: 'True Random',
  ARTIST_SPREAD: 'Artist Spread',
  LEAST_PLAYED: 'Least Played',
};

export const SONG_SORT_LABELS: Record<SongSortOrder, string> = {
  TITLE_ASC: 'title (a–z)',
  TITLE_DESC: 'title (z–a)',
  ARTIST_ASC: 'artist (a–z)',
  DURATION_ASC: 'shortest',
  DURATION_DESC: 'longest',
  RANDOM: 'random',
};

export const ALBUM_SORT_LABELS: Record<AlbumSortOrder, string> = {
  TITLE_ASC: 'title (a–z)',
  TITLE_DESC: 'title (z–a)',
  ARTIST_ASC: 'artist (a–z)',
  YEAR_DESC: 'newest',
  YEAR_ASC: 'oldest',
};

export const ARTIST_SORT_LABELS: Record<ArtistSortOrder, string> = {
  NAME_ASC: 'name (a–z)',
  NAME_DESC: 'name (z–a)',
  SUBSCRIBERS_DESC: 'most subscribers',
};

export const STATS_RANGE_LABELS: Record<StatsRange, { label: string; days: number | null }> = {
  TODAY: { label: 'Today', days: 1 },
  SEVEN_DAYS: { label: '7 Days', days: 7 },
  THIRTY_DAYS: { label: '30 Days', days: 30 },
  ALL_TIME: { label: 'All Time', days: null },
};

export const CONTENT_REGION_PRESETS: ContentRegionOption[] = [
  { code: 'US', name: 'United States' },
  { code: 'IN', name: 'India' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'JP', name: 'Japan' },
  { code: 'KR', name: 'South Korea' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'BR', name: 'Brazil' },
  { code: 'MX', name: 'Mexico' },
  { code: 'SG', name: 'Singapore' },
];

export const ALL_CONTENT_REGIONS: ContentRegionOption[] = [
  ...CONTENT_REGION_PRESETS,
  { code: 'AR', name: 'Argentina' },
  { code: 'AT', name: 'Austria' },
  { code: 'BE', name: 'Belgium' },
  { code: 'CH', name: 'Switzerland' },
  { code: 'CL', name: 'Chile' },
  { code: 'CO', name: 'Colombia' },
  { code: 'CZ', name: 'Czechia' },
  { code: 'DK', name: 'Denmark' },
  { code: 'ES', name: 'Spain' },
  { code: 'FI', name: 'Finland' },
  { code: 'HK', name: 'Hong Kong' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'IE', name: 'Ireland' },
  { code: 'IL', name: 'Israel' },
  { code: 'IT', name: 'Italy' },
  { code: 'MY', name: 'Malaysia' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'NO', name: 'Norway' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'PH', name: 'Philippines' },
  { code: 'PL', name: 'Poland' },
  { code: 'PT', name: 'Portugal' },
  { code: 'SE', name: 'Sweden' },
  { code: 'TH', name: 'Thailand' },
  { code: 'TR', name: 'Turkey' },
  { code: 'TW', name: 'Taiwan' },
  { code: 'UA', name: 'Ukraine' },
  { code: 'VN', name: 'Vietnam' },
  { code: 'ZA', name: 'South Africa' },
];

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  isDarkTheme: true,
  ambientMode: 'AUDIO_REACTIVE',
  ambientReactivity: 'EXPRESSIVE',
  audioQuality: 'HIGH',
  downloadQuality: 'HIGH',
  downloadWifiOnly: false,
  smartDownloadsEnabled: false,
  smartDownloadsLimit: 50,
  recentlyPlayedDownloadsEnabled: false,
  recentlyPlayedDownloadsLimit: 20,
  capitalizeLabels: false,
  normalizeVolume: true,
  skipSilence: false,
  autoMix: true,
  sponsorBlockEnabled: false,
  reportPlaybackHistory: true,
  cacheLimitMb: 1024,
  includeMusicVideos: false,
  playbackSpeed: 1.0,
  playbackPitch: 1.0,
  showTrackThumbnails: false,
  contentRegion: 'US',
  songsSortOrder: 'TITLE_ASC',
  albumsSortOrder: 'TITLE_ASC',
  artistsSortOrder: 'NAME_ASC',
  offlineMode: false,
  crossfadeSeconds: 0,
  microFadeOnPause: true,
  shuffleMode: 'TRUE_RANDOM',
  eqEnabled: false,
  activeEqProfileId: 'flat',
  customEqProfiles: [],
  bluetoothEqAssignments: [],
  lyricsShowOriginal: true,
  lyricsShowRomanized: false,
  lyricsShowTranslation: false,
  lyricsTranslationLanguage: 'en',
};
