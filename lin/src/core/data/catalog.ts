import type {
  AlbumDetail,
  AlbumSummary,
  ArtistDetail,
  ArtistSummary,
  HomeSection,
  PlaylistDetail,
  PlaylistSummary,
  Track,
} from '../model/types';
import { generateCoverDataUrl } from './artworkGen';

const ART_COVERS = {
  obsidian: generateCoverDataUrl('obsidian', '#F9721F', '#22D3EE', 'OBSIDIAN', 'grid'),
  nightSeoul: generateCoverDataUrl('night-seoul', '#38BDF8', '#A855F7', 'SEOUL 02:00', 'rings'),
  tokyoDrift: generateCoverDataUrl('tokyo-drift', '#FF3B7F', '#FACC15', 'SHIBUYA LINE', 'bars'),
  subzero: generateCoverDataUrl('subzero', '#00FF88', '#0EA5E9', 'SUBZERO', 'mono'),
  amberPulse: generateCoverDataUrl('amber-pulse', '#F59E0B', '#EF4444', 'AMBER PULSE', 'rings'),
  glassTape: generateCoverDataUrl('glass-tape', '#E85D04', '#FFFFFF', 'GLASS TAPE', 'grid'),
  analogRain: generateCoverDataUrl('analog-rain', '#10B981', '#3B82F6', 'ANALOG RAIN', 'bars'),
  monolith: generateCoverDataUrl('monolith', '#A855F7', '#F9721F', 'MONOLITH', 'mono'),
  midnightCar: generateCoverDataUrl('midnight-car', '#22D3EE', '#F9721F', 'INTERSTATE', 'grid'),
  quietHours: generateCoverDataUrl('quiet-hours', '#6366F1', '#EC4899', 'QUIET HOURS', 'rings'),
  supermix: generateCoverDataUrl('supermix', '#F9721F', '#00FF00', 'MY SUPERMIX', 'bars'),
  discover: generateCoverDataUrl('discover', '#14B8A6', '#F43F5E', 'DISCOVER MIX', 'rings'),
  replay: generateCoverDataUrl('replay', '#FACC15', '#FB7185', 'REPLAY MIX', 'mono'),
  archive: generateCoverDataUrl('archive', '#60A5FA', '#A78BFA', 'ARCHIVE MIX', 'grid'),
};

export const DEMO_ARTISTS: ArtistSummary[] = [
  {
    browseId: 'UC_demo_kuro',
    name: 'Kuro & The Static',
    subscriberCount: '1.4M subscribers',
    thumbnailUrl: ART_COVERS.obsidian,
    isSubscribed: true,
  },
  {
    browseId: 'UC_demo_seoyeon',
    name: 'Seoyeon (서연)',
    subscriberCount: '820K subscribers',
    thumbnailUrl: ART_COVERS.nightSeoul,
    isSubscribed: true,
  },
  {
    browseId: 'UC_demo_haruka',
    name: 'Haruka Tapes',
    subscriberCount: '615K subscribers',
    thumbnailUrl: ART_COVERS.tokyoDrift,
    isSubscribed: true,
  },
  {
    browseId: 'UC_demo_vanta',
    name: 'Vanta Hardware',
    subscriberCount: '2.1M subscribers',
    thumbnailUrl: ART_COVERS.subzero,
    isSubscribed: true,
  },
  {
    browseId: 'UC_demo_sol',
    name: 'Solarix',
    subscriberCount: '490K subscribers',
    thumbnailUrl: ART_COVERS.amberPulse,
    isSubscribed: false,
  },
  {
    browseId: 'UC_demo_mira',
    name: 'Mira Voss',
    subscriberCount: '970K subscribers',
    thumbnailUrl: ART_COVERS.quietHours,
    isSubscribed: true,
  },
];

export const DEMO_ALBUMS: AlbumSummary[] = [
  {
    browseId: 'MPREb_obsidian',
    playlistId: 'OLAK5uy_obsidian',
    title: 'Zero Radius Architecture',
    artists: [{ id: 'UC_demo_kuro', name: 'Kuro & The Static' }],
    year: '2026',
    isEpOrSingle: false,
    thumbnailUrl: ART_COVERS.obsidian,
    inLibrary: true,
    tags: ['night', 'synth'],
  },
  {
    browseId: 'MPREb_seoul',
    playlistId: 'OLAK5uy_seoul',
    title: 'Night Signal (야간 신호)',
    artists: [{ id: 'UC_demo_seoyeon', name: 'Seoyeon (서연)' }],
    year: '2025',
    isEpOrSingle: false,
    thumbnailUrl: ART_COVERS.nightSeoul,
    inLibrary: true,
    tags: ['kr', 'chill'],
  },
  {
    browseId: 'MPREb_shibuya',
    playlistId: 'OLAK5uy_shibuya',
    title: 'Shibuya Loop EP',
    artists: [{ id: 'UC_demo_haruka', name: 'Haruka Tapes' }],
    year: '2026',
    isEpOrSingle: true,
    thumbnailUrl: ART_COVERS.tokyoDrift,
    inLibrary: true,
    tags: ['jp', 'citypop'],
  },
  {
    browseId: 'MPREb_subzero',
    playlistId: 'OLAK5uy_subzero',
    title: 'Subzero Telemetry',
    artists: [{ id: 'UC_demo_vanta', name: 'Vanta Hardware' }],
    year: '2024',
    isEpOrSingle: false,
    thumbnailUrl: ART_COVERS.subzero,
    inLibrary: true,
    tags: ['bass', 'focus'],
  },
  {
    browseId: 'MPREb_amber',
    playlistId: 'OLAK5uy_amber',
    title: 'Amber Pulse Single',
    artists: [{ id: 'UC_demo_sol', name: 'Solarix' }],
    year: '2026',
    isEpOrSingle: true,
    thumbnailUrl: ART_COVERS.amberPulse,
    inLibrary: false,
    tags: ['electronic'],
  },
  {
    browseId: 'MPREb_quiet',
    playlistId: 'OLAK5uy_quiet',
    title: 'Quiet Hours Acoustic',
    artists: [{ id: 'UC_demo_mira', name: 'Mira Voss' }],
    year: '2023',
    isEpOrSingle: false,
    thumbnailUrl: ART_COVERS.quietHours,
    inLibrary: true,
    tags: ['acoustic', 'sleep'],
  },
];

export const DEMO_TRACKS: Track[] = [
  {
    videoId: 'demo_t1',
    title: 'Neon Hum Beneath Glass',
    artists: [{ id: 'UC_demo_kuro', name: 'Kuro & The Static' }],
    album: { id: 'MPREb_obsidian', title: 'Zero Radius Architecture' },
    durationMs: 214_000,
    thumbnailUrl: ART_COVERS.obsidian,
    inLibrary: true,
    isLiked: true,
    isExplicit: false,
    tags: ['night', 'synth'],
    inHistory: true,
    historyTimestampMs: Date.now() - 1_200_000,
    playCount: 14,
  },
  {
    videoId: 'demo_t2',
    title: '야간 신호 (Night Signal)',
    artists: [{ id: 'UC_demo_seoyeon', name: 'Seoyeon (서연)' }],
    album: { id: 'MPREb_seoul', title: 'Night Signal (야간 신호)' },
    durationMs: 196_000,
    thumbnailUrl: ART_COVERS.nightSeoul,
    inLibrary: true,
    isLiked: true,
    isExplicit: false,
    tags: ['kr', 'chill'],
    inHistory: true,
    historyTimestampMs: Date.now() - 3_600_000,
    playCount: 11,
  },
  {
    videoId: 'demo_t3',
    title: 'よるのまち (Midnight Avenue)',
    artists: [{ id: 'UC_demo_haruka', name: 'Haruka Tapes' }],
    album: { id: 'MPREb_shibuya', title: 'Shibuya Loop EP' },
    durationMs: 184_000,
    thumbnailUrl: ART_COVERS.tokyoDrift,
    inLibrary: true,
    isLiked: false,
    isExplicit: false,
    tags: ['jp', 'night'],
    inHistory: true,
    historyTimestampMs: Date.now() - 7_200_000,
    playCount: 8,
  },
  {
    videoId: 'demo_t4',
    title: 'Subzero Telemetry',
    artists: [
      { id: 'UC_demo_vanta', name: 'Vanta Hardware' },
      { id: 'UC_demo_kuro', name: 'Kuro & The Static' },
    ],
    album: { id: 'MPREb_subzero', title: 'Subzero Telemetry' },
    durationMs: 242_000,
    thumbnailUrl: ART_COVERS.subzero,
    inLibrary: true,
    isLiked: true,
    isExplicit: true,
    tags: ['bass', 'focus'],
    inHistory: true,
    historyTimestampMs: Date.now() - 14_400_000,
    playCount: 19,
  },
  {
    videoId: 'demo_t5',
    title: 'Amber Pulse (Extended Mix)',
    artists: [{ id: 'UC_demo_sol', name: 'Solarix' }],
    album: { id: 'MPREb_amber', title: 'Amber Pulse Single' },
    durationMs: 229_000,
    thumbnailUrl: ART_COVERS.amberPulse,
    inLibrary: true,
    isLiked: false,
    isExplicit: false,
    tags: ['electronic'],
    inHistory: true,
    historyTimestampMs: Date.now() - 28_800_000,
    playCount: 6,
  },
  {
    videoId: 'demo_t6',
    title: 'Glass Tape 04',
    artists: [{ id: 'UC_demo_kuro', name: 'Kuro & The Static' }],
    album: { id: 'MPREb_obsidian', title: 'Zero Radius Architecture' },
    durationMs: 173_000,
    thumbnailUrl: ART_COVERS.glassTape,
    inLibrary: true,
    isLiked: false,
    isExplicit: false,
    tags: ['synth'],
    inHistory: false,
    playCount: 4,
  },
  {
    videoId: 'demo_t7',
    title: 'Analog Rain Over Concrete',
    artists: [{ id: 'UC_demo_vanta', name: 'Vanta Hardware' }],
    album: { id: 'MPREb_subzero', title: 'Subzero Telemetry' },
    durationMs: 205_000,
    thumbnailUrl: ART_COVERS.analogRain,
    inLibrary: true,
    isLiked: true,
    isExplicit: false,
    tags: ['focus', 'chill'],
    inHistory: true,
    historyTimestampMs: Date.now() - 50_000_000,
    playCount: 9,
  },
  {
    videoId: 'demo_t8',
    title: 'Monolith Frequency',
    artists: [{ id: 'UC_demo_vanta', name: 'Vanta Hardware' }],
    album: { id: 'MPREb_subzero', title: 'Subzero Telemetry' },
    durationMs: 258_000,
    thumbnailUrl: ART_COVERS.monolith,
    inLibrary: true,
    isLiked: false,
    isExplicit: true,
    tags: ['bass'],
    inHistory: false,
    playCount: 3,
  },
  {
    videoId: 'demo_t9',
    title: 'Interstate 95 After Midnight',
    artists: [{ id: 'UC_demo_mira', name: 'Mira Voss' }],
    album: { id: 'MPREb_quiet', title: 'Quiet Hours Acoustic' },
    durationMs: 191_000,
    thumbnailUrl: ART_COVERS.midnightCar,
    inLibrary: true,
    isLiked: true,
    isExplicit: false,
    tags: ['driving', 'night'],
    inHistory: true,
    historyTimestampMs: Date.now() - 80_000_000,
    playCount: 12,
  },
  {
    videoId: 'demo_t10',
    title: 'Quiet Hours (Unplugged)',
    artists: [{ id: 'UC_demo_mira', name: 'Mira Voss' }],
    album: { id: 'MPREb_quiet', title: 'Quiet Hours Acoustic' },
    durationMs: 168_000,
    thumbnailUrl: ART_COVERS.quietHours,
    inLibrary: true,
    isLiked: false,
    isExplicit: false,
    tags: ['acoustic', 'sleep'],
    inHistory: false,
    playCount: 5,
  },
  {
    videoId: 'demo_t11',
    title: 'Seoul Express 02:14',
    artists: [{ id: 'UC_demo_seoyeon', name: 'Seoyeon (서연)' }],
    album: { id: 'MPREb_seoul', title: 'Night Signal (야간 신호)' },
    durationMs: 202_000,
    thumbnailUrl: ART_COVERS.nightSeoul,
    inLibrary: true,
    isLiked: true,
    isExplicit: false,
    tags: ['kr'],
    inHistory: false,
    playCount: 7,
  },
  {
    videoId: 'demo_t12',
    title: 'Shibuya Rainwalk',
    artists: [{ id: 'UC_demo_haruka', name: 'Haruka Tapes' }],
    album: { id: 'MPREb_shibuya', title: 'Shibuya Loop EP' },
    durationMs: 179_000,
    thumbnailUrl: ART_COVERS.tokyoDrift,
    inLibrary: true,
    isLiked: false,
    isExplicit: false,
    tags: ['jp'],
    inHistory: false,
    playCount: 2,
  },
];

export const DEMO_PLAYLISTS: PlaylistSummary[] = [
  {
    id: 'LM',
    browseId: 'VLLM',
    title: 'Liked Music',
    subtitle: 'Your favorites',
    thumbnailUrl: ART_COVERS.obsidian,
    trackCount: 6,
    isEditable: false,
    tags: ['favorites'],
    autoDownload: false,
    privacyStatus: 'PRIVATE',
  },
  {
    id: 'PL_lin_late_night',
    browseId: 'VLPL_lin_late_night',
    title: 'Late Night Monochrome',
    subtitle: 'Curated · 5 tracks',
    description: 'Deep synth, nocturnal electronics, and minimal ambient.',
    thumbnailUrl: ART_COVERS.glassTape,
    trackCount: 5,
    isEditable: true,
    tags: ['night', 'synth'],
    autoDownload: true,
    privacyStatus: 'PRIVATE',
  },
  {
    id: 'PL_lin_focus_grid',
    browseId: 'VLPL_lin_focus_grid',
    title: 'Focus Grid 128',
    subtitle: 'Curated · 4 tracks',
    description: 'Zero distractions. Pure momentum.',
    thumbnailUrl: ART_COVERS.subzero,
    trackCount: 4,
    isEditable: true,
    tags: ['focus'],
    autoDownload: false,
    privacyStatus: 'UNLISTED',
  },
  {
    id: 'PL_lin_east_asia',
    browseId: 'VLPL_lin_east_asia',
    title: 'Seoul / Tokyo Afterhours',
    subtitle: 'Curated · 4 tracks',
    description: 'Korean & Japanese midnight city-pop and R&B.',
    thumbnailUrl: ART_COVERS.nightSeoul,
    trackCount: 4,
    isEditable: true,
    tags: ['kr', 'jp'],
    autoDownload: false,
    privacyStatus: 'PUBLIC',
  },
];

export const INITIAL_PLAYLIST_TRACK_IDS: Record<string, string[]> = {
  PL_lin_late_night: ['demo_t1', 'demo_t2', 'demo_t6', 'demo_t9', 'demo_t1'],
  PL_lin_focus_grid: ['demo_t4', 'demo_t7', 'demo_t8', 'demo_t5'],
  PL_lin_east_asia: ['demo_t2', 'demo_t3', 'demo_t11', 'demo_t12'],
};

export const DEMO_MIX_PLAYLISTS: PlaylistSummary[] = [
  {
    id: 'RDMM_supermix',
    browseId: 'VLRDMM_supermix',
    title: 'My Supermix',
    subtitle: 'Kuro, Seoyeon, Vanta Hardware',
    thumbnailUrl: ART_COVERS.supermix,
    trackCount: 12,
    isEditable: false,
    tags: [],
    autoDownload: false,
  },
  {
    id: 'RDCLAK_discover',
    browseId: 'VLRDCLAK_discover',
    title: 'Discover Mix',
    subtitle: 'Fresh picks for your taste',
    thumbnailUrl: ART_COVERS.discover,
    trackCount: 10,
    isEditable: false,
    tags: [],
    autoDownload: false,
  },
  {
    id: 'RDTMAK_replay',
    browseId: 'VLRDTMAK_replay',
    title: 'Replay Mix',
    subtitle: 'Tracks on heavy rotation',
    thumbnailUrl: ART_COVERS.replay,
    trackCount: 8,
    isEditable: false,
    tags: [],
    autoDownload: false,
  },
  {
    id: 'RDCLAK_archive',
    browseId: 'VLRDCLAK_archive',
    title: 'Archive Mix',
    subtitle: 'Deep cuts from your library',
    thumbnailUrl: ART_COVERS.archive,
    trackCount: 8,
    isEditable: false,
    tags: [],
    autoDownload: false,
  },
];

export function buildAlbumDetail(
  browseId: string,
  allTracks: Track[],
  allAlbums: AlbumSummary[]
): AlbumDetail | null {
  const album = allAlbums.find((a) => a.browseId === browseId);
  if (!album) return null;
  const tracks = allTracks.filter((t) => t.album?.id === browseId);
  return {
    browseId: album.browseId,
    playlistId: album.playlistId,
    title: album.title,
    artists: album.artists,
    year: album.year,
    description: `${album.isEpOrSingle ? 'EP / Single' : 'Studio Album'} · ${album.year || '2026'}`,
    isEpOrSingle: album.isEpOrSingle,
    thumbnailUrl: album.thumbnailUrl,
    tracks: tracks.length > 0 ? tracks : allTracks.slice(0, 4),
    inLibrary: Boolean(album.inLibrary),
    tags: album.tags,
  };
}

export function buildArtistDetail(
  browseId: string,
  allTracks: Track[],
  allAlbums: AlbumSummary[],
  allArtists: ArtistSummary[]
): ArtistDetail | null {
  const artist = allArtists.find((a) => a.browseId === browseId);
  if (!artist) return null;
  const topSongs = allTracks.filter((t) => t.artists.some((a) => a.id === browseId));
  const artistAlbums = allAlbums.filter(
    (al) => al.artists.some((a) => a.id === browseId) && !al.isEpOrSingle
  );
  const singlesAndEps = allAlbums.filter(
    (al) => al.artists.some((a) => a.id === browseId) && al.isEpOrSingle
  );
  const relatedArtists = allArtists.filter((a) => a.browseId !== browseId).slice(0, 5);
  return {
    browseId: artist.browseId,
    name: artist.name,
    description: `Curated artist profile for ${artist.name}.`,
    subscriberCount: artist.subscriberCount,
    thumbnailUrl: artist.thumbnailUrl,
    isSubscribed: Boolean(artist.isSubscribed),
    shufflePlaylistId: `RDAMVM_${browseId}`,
    radioPlaylistId: `RD_${browseId}`,
    topSongs: topSongs.length > 0 ? topSongs : allTracks.slice(0, 5),
    albums: artistAlbums,
    singlesAndEps,
    relatedArtists,
  };
}

export function buildPlaylistDetail(
  browseId: string,
  allPlaylists: PlaylistSummary[],
  playlistTracksMap: Record<string, string[]>,
  allTracks: Track[]
): PlaylistDetail | null {
  const normId = browseId.replace(/^VL/, '');
  const summary =
    allPlaylists.find((p) => p.browseId === browseId || p.id === normId) ||
    DEMO_MIX_PLAYLISTS.find((p) => p.browseId === browseId || p.id === normId);
  if (!summary) return null;

  let tracks: Track[] = [];
  if (normId === 'LM') {
    tracks = allTracks.filter((t) => t.isLiked);
  } else if (playlistTracksMap[normId]) {
    tracks = playlistTracksMap[normId]
      .map((vid) => allTracks.find((t) => t.videoId === vid))
      .filter((t): t is Track => Boolean(t));
  } else if (normId.startsWith('RD')) {
    tracks = [...allTracks].sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0)).slice(0, 8);
  }

  return {
    id: summary.id,
    browseId: summary.browseId,
    title: summary.title,
    description: summary.description ?? summary.subtitle ?? null,
    author: summary.isEditable ? 'You' : 'YouTube Music',
    thumbnailUrl: summary.thumbnailUrl ?? tracks[0]?.thumbnailUrl ?? ART_COVERS.supermix,
    tracks,
    isEditable: summary.isEditable,
    inLibrary: true,
    privacyStatus: summary.privacyStatus ?? 'PRIVATE',
    radioEndpointPlaylistId: `RD_${summary.id}`,
    shuffleEndpointPlaylistId: `RDSHUF_${summary.id}`,
    tags: summary.tags,
    autoDownload: summary.autoDownload,
  };
}

export function buildCommunitySections(
  allAlbums: AlbumSummary[],
  allTracks: Track[],
  allArtists: ArtistSummary[]
): HomeSection[] {
  return [
    {
      title: 'trending & charts',
      isQuickPicks: false,
      items: allTracks.slice(0, 6).map((track) => ({ kind: 'song', track })),
    },
    {
      title: 'recommended albums',
      isQuickPicks: false,
      items: allAlbums.map((album) => ({ kind: 'album', album })),
    },
    {
      title: 'artists you might like',
      isQuickPicks: false,
      items: allArtists.map((artist) => ({ kind: 'artist', artist })),
    },
  ];
}
