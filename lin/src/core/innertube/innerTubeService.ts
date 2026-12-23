import type {
  AccountSession,
  AlbumDetail,
  AlbumRef,
  AlbumSummary,
  ArtistDetail,
  ArtistRef,
  ArtistSummary,
  HomeItem,
  HomeSection,
  MixChip,
  PlaylistDetail,
  PlaylistSummary,
  SearchFilter,
  SearchResultPage,
  SkipSegment,
  Track,
} from '../model/types';

/* eslint-disable @typescript-eslint/no-explicit-any */

interface YtmRun {
  text?: string;
  navigationEndpoint?: {
    watchEndpoint?: { videoId?: string; playlistId?: string };
    browseEndpoint?: {
      browseId?: string;
      browseEndpointContextSupportedConfigs?: {
        browseEndpointContextMusicConfig?: { pageType?: string };
      };
    };
  };
}

export function normalizeCookieHeader(rawInput: string): string {
  return rawInput
    .trim()
    .replace(/^cookie:\s*/i, '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

export function extractSapisidFromCookies(cookieStr: string): string {
  const normalized = normalizeCookieHeader(cookieStr);
  const parts = normalized.split(';');
  for (const part of parts) {
    const [rawK, ...rest] = part.trim().split('=');
    const k = rawK?.trim();
    if (k === 'SAPISID' || k === '__Secure-3PAPISID' || k === '__Secure-1PAPISID') {
      return rest.join('=').trim();
    }
  }
  return '';
}

export function toProxyImage(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('data:') || rawUrl.startsWith('/')) return rawUrl;
  try {
    let upgraded = rawUrl;
    if (upgraded.includes('googleusercontent.com') || upgraded.includes('ggpht.com')) {
      upgraded = upgraded.replace(/=w\d+-h\d+[^&\s]*/i, '=w544-h544-l90-rj');
      upgraded = upgraded.replace(/=s\d+-c/i, '=w544-h544-l90-rj');
    }
    const u = new URL(upgraded);
    if (
      u.hostname === 'yt3.googleusercontent.com' ||
      u.hostname === 'lh3.googleusercontent.com' ||
      u.hostname === 'i.ytimg.com' ||
      u.hostname === 'yt3.ggpht.com'
    ) {
      return `/api/image?url=${encodeURIComponent(upgraded)}`;
    }
    return upgraded;
  } catch {
    return rawUrl;
  }
}

function pickThumbnailUrl(obj: any): string | null {
  const thumbs: Array<{ url?: string; width?: number }> | undefined =
    obj?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
    obj?.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
    obj?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails ||
    obj?.thumbnail?.thumbnails ||
    obj?.thumbnails;
  if (!Array.isArray(thumbs) || thumbs.length === 0) return null;
  const best = thumbs[thumbs.length - 1];
  return toProxyImage(best?.url || thumbs[0]?.url);
}

function runsText(runs?: YtmRun[]): string {
  if (!Array.isArray(runs)) return '';
  return runs.map((r) => r.text ?? '').join('').trim();
}

function parseDurationToMs(text?: string | null): number {
  if (!text) return 0;
  const m = text.trim().match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (!m) return 0;
  if (m[3]) {
    return (parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3], 10)) * 1000;
  }
  return (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) * 1000;
}

function isExplicitBadges(badges: any[]): boolean {
  if (!Array.isArray(badges)) return false;
  return badges.some(
    (b) => b?.musicInlineBadgeRenderer?.icon?.iconType === 'MUSIC_EXPLICIT_BADGE'
  );
}

function extractArtistsAndAlbumFromRuns(runs: YtmRun[]): {
  artists: ArtistRef[];
  album: AlbumRef | null;
  durationMs: number;
} {
  const artists: ArtistRef[] = [];
  let album: AlbumRef | null = null;
  let durationMs = 0;

  for (const run of runs) {
    const txt = (run.text ?? '').trim();
    if (!txt || txt === '•' || txt === '&' || txt === ',') continue;
    const dur = parseDurationToMs(txt);
    if (dur > 0) {
      durationMs = dur;
      continue;
    }
    const browse = run.navigationEndpoint?.browseEndpoint;
    const pageType =
      browse?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;
    if (browse?.browseId) {
      if (
        pageType === 'MUSIC_PAGE_TYPE_ALBUM' ||
        pageType === 'MUSIC_PAGE_TYPE_AUDIOBOOK' ||
        browse.browseId.startsWith('MPREb')
      ) {
        album = { id: browse.browseId, title: txt };
      } else if (
        pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
        browse.browseId.startsWith('UC') ||
        browse.browseId.startsWith('FEmusic_library_privately_owned_artist')
      ) {
        artists.push({ id: browse.browseId, name: txt });
      }
    }
  }

  return { artists, album, durationMs };
}

function parseResponsiveRow(
  row: any,
  fallbackAlbum?: AlbumRef | null,
  fallbackArtists?: ArtistRef[]
): HomeItem | null {
  if (!row) return null;
  const flexCols: any[] = row.flexColumns ?? [];
  const col0Runs: YtmRun[] = flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];
  const col1Runs: YtmRun[] = flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];
  const col2Runs: YtmRun[] = flexCols[2]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];

  const fixedText =
    row.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.[0]?.text;

  const title = runsText(col0Runs);
  const videoId: string | undefined =
    row.playlistItemData?.videoId ||
    row.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
      ?.playNavigationEndpoint?.watchEndpoint?.videoId ||
    col0Runs[0]?.navigationEndpoint?.watchEndpoint?.videoId;

  const browseId: string | undefined =
    row.navigationEndpoint?.browseEndpoint?.browseId ||
    col0Runs[0]?.navigationEndpoint?.browseEndpoint?.browseId;
  const pageType: string | undefined =
    row.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs
      ?.browseEndpointContextMusicConfig?.pageType ||
    col0Runs[0]?.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs
      ?.browseEndpointContextMusicConfig?.pageType;

  const thumb = pickThumbnailUrl(row.thumbnail);
  const isExplicit = isExplicitBadges(row.badges);

  if (videoId) {
    const parsed1 = extractArtistsAndAlbumFromRuns([...col1Runs, ...col2Runs]);
    const rawArtists =
      parsed1.artists.length > 0
        ? parsed1.artists
        : fallbackArtists && fallbackArtists.length > 0
          ? fallbackArtists
          : extractFallbackArtistNames(col1Runs);
    const durationMs = parseDurationToMs(fixedText) || parsed1.durationMs || 0;

    const track: Track = {
      videoId,
      title: title || 'Untitled Track',
      artists: rawArtists.length > 0 ? rawArtists : [{ id: 'UC_unknown', name: 'YouTube Music' }],
      album: parsed1.album || fallbackAlbum || null,
      durationMs,
      thumbnailUrl: thumb,
      inLibrary: false,
      isLiked: false,
      setVideoId: row.playlistItemData?.playlistSetVideoId || null,
      isExplicit,
      tags: ['ytm'],
    };
    return { kind: 'song', track };
  }

  if (browseId) {
    if (
      pageType === 'MUSIC_PAGE_TYPE_ALBUM' ||
      browseId.startsWith('MPREb')
    ) {
      const meta = extractArtistsAndAlbumFromRuns(col1Runs);
      const subtitleText = runsText(col1Runs);
      const yearMatch = subtitleText.match(/\b(19|20)\d{2}\b/);
      const isEp =
        /^(ep|single)\b/i.test(subtitleText) ||
        subtitleText.toLowerCase().includes('ep ·') ||
        subtitleText.toLowerCase().includes('single ·');
      const album: AlbumSummary = {
        browseId,
        playlistId: null,
        title: title || 'Untitled Album',
        artists:
          meta.artists.length > 0
            ? meta.artists
            : extractFallbackArtistNames(col1Runs, ['album', 'single', 'ep']),
        year: yearMatch?.[0] ?? null,
        isEpOrSingle: isEp,
        thumbnailUrl: thumb,
        inLibrary: false,
        tags: ['ytm'],
      };
      return { kind: 'album', album };
    }

    if (
      pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
      pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' ||
      browseId.startsWith('UC')
    ) {
      const subText = runsText(col1Runs);
      const artist: ArtistSummary = {
        browseId,
        name: title || 'Artist',
        subscriberCount: subText.replace(/^Artist\s*•\s*/i, '') || null,
        thumbnailUrl: thumb,
        isSubscribed: false,
      };
      return { kind: 'artist', artist };
    }

    if (
      pageType === 'MUSIC_PAGE_TYPE_PLAYLIST' ||
      browseId.startsWith('VL') ||
      browseId.startsWith('PL') ||
      browseId.startsWith('RD')
    ) {
      const subText = runsText(col1Runs);
      const countMatch = subText.match(/(\d+)\s+songs?/i);
      const playlist: PlaylistSummary = {
        id: browseId.replace(/^VL/, ''),
        browseId,
        title: title || 'Playlist',
        subtitle: subText || 'YouTube Music',
        thumbnailUrl: thumb,
        trackCount: countMatch ? parseInt(countMatch[1], 10) : null,
        isEditable: false,
        tags: ['ytm'],
        autoDownload: false,
      };
      return { kind: 'playlist', playlist };
    }
  }

  return null;
}

function extractFallbackArtistNames(
  runs: YtmRun[],
  skipWords: string[] = []
): ArtistRef[] {
  const txt = runsText(runs);
  if (!txt) return [];
  const segs = txt
    .split('•')
    .map((s) => s.trim())
    .filter(
      (s) =>
        s &&
        !parseDurationToMs(s) &&
        !/^\d+\s+plays?$/i.test(s) &&
        !/^\d+\s+views?$/i.test(s) &&
        !/^(19|20)\d{2}$/.test(s) &&
        !/^(song|video)$/i.test(s) &&
        !skipWords.includes(s.toLowerCase())
    );
  const candidate = segs[0];
  if (!candidate) return [];
  return candidate.split(/,|&/).map((name) => ({
    id: `UC_search_${name.trim().toLowerCase().replace(/\s+/g, '_')}`,
    name: name.trim(),
  }));
}

function parseTwoRowCard(card: any): HomeItem | null {
  if (!card) return null;
  const titleRuns: YtmRun[] = card.title?.runs ?? [];
  const subRuns: YtmRun[] = card.subtitle?.runs ?? [];
  const title = runsText(titleRuns);
  const thumb = pickThumbnailUrl(card.thumbnailRenderer);

  const watchVideoId: string | undefined =
    card.navigationEndpoint?.watchEndpoint?.videoId ||
    card.thumbnailOverlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
      ?.playNavigationEndpoint?.watchEndpoint?.videoId;

  const browseId: string | undefined =
    card.navigationEndpoint?.browseEndpoint?.browseId ||
    titleRuns[0]?.navigationEndpoint?.browseEndpoint?.browseId;
  const pageType: string | undefined =
    card.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs
      ?.browseEndpointContextMusicConfig?.pageType;

  if (watchVideoId) {
    const parsedSub = extractArtistsAndAlbumFromRuns(subRuns);
    const artists =
      parsedSub.artists.length > 0
        ? parsedSub.artists
        : extractFallbackArtistNames(subRuns);
    const track: Track = {
      videoId: watchVideoId,
      title: title || 'Track',
      artists: artists.length > 0 ? artists : [{ id: 'UC_ytm', name: 'YouTube Music' }],
      album: parsedSub.album,
      durationMs: 210_000,
      thumbnailUrl: thumb,
      inLibrary: false,
      isLiked: false,
      isExplicit: isExplicitBadges(card.subtitleBadges),
      tags: ['ytm'],
    };
    return { kind: 'song', track };
  }

  if (browseId) {
    if (pageType === 'MUSIC_PAGE_TYPE_ALBUM' || browseId.startsWith('MPREb')) {
      const subText = runsText(subRuns);
      const parsedSub = extractArtistsAndAlbumFromRuns(subRuns);
      const yearMatch = subText.match(/\b(19|20)\d{2}\b/);
      const album: AlbumSummary = {
        browseId,
        playlistId: null,
        title: title || 'Album',
        artists:
          parsedSub.artists.length > 0
            ? parsedSub.artists
            : extractFallbackArtistNames(subRuns, ['album', 'ep', 'single']),
        year: yearMatch?.[0] ?? null,
        isEpOrSingle: /\b(ep|single)\b/i.test(subText),
        thumbnailUrl: thumb,
        inLibrary: false,
        tags: ['ytm'],
      };
      return { kind: 'album', album };
    }

    if (
      pageType === 'MUSIC_PAGE_TYPE_ARTIST' ||
      pageType === 'MUSIC_PAGE_TYPE_USER_CHANNEL' ||
      browseId.startsWith('UC')
    ) {
      const artist: ArtistSummary = {
        browseId,
        name: title || 'Artist',
        subscriberCount: runsText(subRuns) || null,
        thumbnailUrl: thumb,
        isSubscribed: false,
      };
      return { kind: 'artist', artist };
    }

    const playlist: PlaylistSummary = {
      id: browseId.replace(/^VL/, ''),
      browseId,
      title: title || 'Playlist',
      subtitle: runsText(subRuns) || 'YouTube Music',
      thumbnailUrl: thumb,
      trackCount: null,
      isEditable: false,
      tags: ['ytm'],
      autoDownload: false,
    };
    return { kind: 'playlist', playlist };
  }

  return null;
}

export async function callInnerTube(
  endpoint: string,
  payload: Record<string, unknown>,
  session: AccountSession | null,
  gl = 'US'
): Promise<any | null> {
  try {
    const res = await fetch('/api/innertube', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        endpoint,
        payload,
        gl,
        hl: 'en',
        ...(session && session.mode === 'cookie' && session.cookies
          ? {
              cookies: session.cookies,
              sapisid: session.sapisid,
              visitorData: session.visitorData,
            }
          : {}),
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function parseShelvesToSections(shelves: any[]): {
  sections: HomeSection[];
  quickPicks: Track[];
} {
  const sections: HomeSection[] = [];
  const quickPicks: Track[] = [];

  for (const sh of shelves) {
    const carousel = sh?.musicCarouselShelfRenderer;
    const shelf = sh?.musicShelfRenderer;

    if (carousel) {
      const header =
        carousel.header?.musicCarouselShelfBasicHeaderRenderer ||
        carousel.header?.musicResponsiveHeaderRenderer;
      const title = runsText(header?.title?.runs) || 'Discover';
      const items: HomeItem[] = [];
      for (const c of carousel.contents ?? []) {
        const parsed =
          parseTwoRowCard(c.musicTwoRowItemRenderer) ||
          parseResponsiveRow(c.musicResponsiveListItemRenderer);
        if (parsed) {
          items.push(parsed);
          if (parsed.kind === 'song') quickPicks.push(parsed.track);
        }
      }
      if (items.length > 0) {
        sections.push({
          title,
          items,
          isQuickPicks: title.toLowerCase().includes('quick picks'),
        });
      }
    } else if (shelf) {
      const title = runsText(shelf.title?.runs) || 'Tracks';
      const items: HomeItem[] = [];
      for (const c of shelf.contents ?? []) {
        const parsed = parseResponsiveRow(c.musicResponsiveListItemRenderer);
        if (parsed) {
          items.push(parsed);
          if (parsed.kind === 'song') quickPicks.push(parsed.track);
        }
      }
      if (items.length > 0) {
        sections.push({
          title,
          items,
          isQuickPicks: title.toLowerCase().includes('quick picks'),
        });
      }
    }
  }

  return { sections, quickPicks };
}

export async function fetchLiveYtmHome(
  session: AccountSession | null,
  gl: string,
  continuation?: string | null
): Promise<{
  sections: HomeSection[];
  quickPicks: Track[];
  continuation: string | null;
}> {
  const sections: HomeSection[] = [];
  const quickPicks: Track[] = [];
  let nextCont: string | null = null;

  const homeData = await callInnerTube(
    'browse',
    continuation ? { continuation } : { browseId: 'FEmusic_home' },
    session,
    gl
  );

  const homeSectionList =
    homeData?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
      ?.sectionListRenderer ||
    homeData?.continuationContents?.sectionListContinuation;

  if (homeSectionList) {
    const parsedHome = parseShelvesToSections(homeSectionList.contents ?? []);
    sections.push(...parsedHome.sections);
    quickPicks.push(...parsedHome.quickPicks);
    nextCont =
      homeSectionList.continuations?.[0]?.nextContinuationData?.continuation ?? null;
  }

  // On initial load also pull FEmusic_explore to guarantee New Albums & Trending songs
  if (!continuation) {
    const expData = await callInnerTube('browse', { browseId: 'FEmusic_explore' }, session, gl);
    const expSecs =
      expData?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
        ?.sectionListRenderer?.contents ?? [];
    const parsedExp = parseShelvesToSections(expSecs);
    for (const sec of parsedExp.sections) {
      if (!sections.some((s) => s.title.toLowerCase() === sec.title.toLowerCase())) {
        sections.push(sec);
      }
    }
    for (const qp of parsedExp.quickPicks) {
      if (!quickPicks.some((x) => x.videoId === qp.videoId)) quickPicks.push(qp);
    }
  }

  return { sections, quickPicks, continuation: nextCont };
}

const SEARCH_FILTER_PARAMS: Partial<Record<SearchFilter, string>> = {
  SONGS: 'EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D',
  ALBUMS: 'EgWKAQIYAWoKEAMQBBAJEAoQBQ%3D%3D',
  EPS: 'EgWKAQIYAWoKEAMQBBAJEAoQBQ%3D%3D',
  ARTISTS: 'EgWKAQIgAWoKEAMQBBAJEAoQBQ%3D%3D',
  PLAYLISTS: 'EgeKAQQoADgBagwQDhAKEAMQBRAJEAQ%3D',
};

export async function searchLiveYtm(
  query: string,
  filter: SearchFilter,
  session: AccountSession | null,
  gl: string
): Promise<SearchResultPage> {
  const result: SearchResultPage = {
    tracks: [],
    albums: [],
    artists: [],
    playlists: [],
    continuation: null,
  };
  if (!query.trim()) return result;

  const payload: Record<string, unknown> = { query: query.trim() };
  if (SEARCH_FILTER_PARAMS[filter]) {
    payload.params = SEARCH_FILTER_PARAMS[filter];
  }

  const data = await callInnerTube('search', payload, session, gl);
  if (!data) return result;

  const sectionContents: any[] =
    data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content
      ?.sectionListRenderer?.contents ?? [];

  const pushItem = (item: HomeItem | null) => {
    if (!item) return;
    if (item.kind === 'song') {
      const idx = result.tracks.findIndex((t) => t.videoId === item.track.videoId);
      if (idx === -1) {
        result.tracks.push(item.track);
      } else {
        const prev = result.tracks[idx];
        result.tracks[idx] = {
          ...prev,
          durationMs: item.track.durationMs > 0 ? item.track.durationMs : prev.durationMs,
          album: item.track.album || prev.album,
        };
      }
    } else if (
      item.kind === 'album' &&
      !result.albums.some((a) => a.browseId === item.album.browseId)
    ) {
      result.albums.push(item.album);
    } else if (
      item.kind === 'artist' &&
      !result.artists.some((a) => a.browseId === item.artist.browseId)
    ) {
      result.artists.push(item.artist);
    } else if (
      item.kind === 'playlist' &&
      !result.playlists.some((p) => p.browseId === item.playlist.browseId)
    ) {
      result.playlists.push(item.playlist);
    }
  };

  for (const sec of sectionContents) {
    // Top result card shelf
    const cardShelf = sec?.musicCardShelfRenderer;
    if (cardShelf) {
      const cardWatchId = cardShelf.onTap?.watchEndpoint?.videoId;
      const cardBrowseId = cardShelf.onTap?.browseEndpoint?.browseId;
      const cardTitle = runsText(cardShelf.title?.runs);
      const cardSubRuns: YtmRun[] = cardShelf.subtitle?.runs ?? [];
      const cardThumb = pickThumbnailUrl(cardShelf.thumbnail);

      if (cardWatchId) {
        const meta = extractArtistsAndAlbumFromRuns(cardSubRuns);
        pushItem({
          kind: 'song',
          track: {
            videoId: cardWatchId,
            title: cardTitle || 'Track',
            artists:
              meta.artists.length > 0
                ? meta.artists
                : extractFallbackArtistNames(cardSubRuns),
            album: meta.album,
            durationMs: meta.durationMs || 210_000,
            thumbnailUrl: cardThumb,
            inLibrary: false,
            isLiked: false,
            isExplicit: false,
            tags: ['ytm'],
          },
        });
      } else if (cardBrowseId?.startsWith('UC')) {
        pushItem({
          kind: 'artist',
          artist: {
            browseId: cardBrowseId,
            name: cardTitle || 'Artist',
            subscriberCount: runsText(cardSubRuns),
            thumbnailUrl: cardThumb,
          },
        });
      } else if (cardBrowseId?.startsWith('MPREb')) {
        const meta = extractArtistsAndAlbumFromRuns(cardSubRuns);
        pushItem({
          kind: 'album',
          album: {
            browseId: cardBrowseId,
            title: cardTitle || 'Album',
            artists:
              meta.artists.length > 0
                ? meta.artists
                : extractFallbackArtistNames(cardSubRuns),
            isEpOrSingle: false,
            thumbnailUrl: cardThumb,
            tags: ['ytm'],
          },
        });
      }

      for (const c of cardShelf.contents ?? []) {
        pushItem(parseResponsiveRow(c.musicResponsiveListItemRenderer));
      }
    }

    const shelf = sec?.musicShelfRenderer;
    if (shelf) {
      for (const c of shelf.contents ?? []) {
        pushItem(parseResponsiveRow(c.musicResponsiveListItemRenderer));
      }
    }

    const itemSec = sec?.itemSectionRenderer;
    if (itemSec) {
      for (const c of itemSec.contents ?? []) {
        pushItem(parseResponsiveRow(c.musicResponsiveListItemRenderer));
      }
    }
  }

  // When user selects ALL filter, also pull dedicated SONGS shelf so tracks get exact durations & albums
  if (filter === 'ALL') {
    const songRes = await callInnerTube(
      'search',
      { query: query.trim(), params: SEARCH_FILTER_PARAMS.SONGS },
      session,
      gl
    );
    const sTabs =
      songRes?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content
        ?.sectionListRenderer?.contents ?? [];
    for (const sec of sTabs) {
      for (const c of sec?.musicShelfRenderer?.contents ?? []) {
        pushItem(parseResponsiveRow(c.musicResponsiveListItemRenderer));
      }
    }
  }

  return result;
}

export async function fetchLiveAlbumDetail(
  browseId: string,
  session: AccountSession | null,
  gl: string
): Promise<AlbumDetail | null> {
  const data = await callInnerTube('browse', { browseId }, session, gl);
  if (!data) return null;

  const twoCol = data?.contents?.twoColumnBrowseResultsRenderer;
  const headerRenderer =
    twoCol?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]
      ?.musicResponsiveHeaderRenderer ||
    data?.header?.musicDetailHeaderRenderer;

  if (!headerRenderer) return null;

  const title = runsText(headerRenderer.title?.runs) || 'Album';
  const strapOrSub = [
    ...(headerRenderer.straplineTextOne?.runs ?? []),
    ...(headerRenderer.subtitle?.runs ?? []),
  ];
  const parsedMeta = extractArtistsAndAlbumFromRuns(strapOrSub);
  const artists =
    parsedMeta.artists.length > 0
      ? parsedMeta.artists
      : extractFallbackArtistNames(headerRenderer.straplineTextOne?.runs ?? headerRenderer.subtitle?.runs ?? []);
  const subtitleText = runsText(headerRenderer.subtitle?.runs);
  const yearMatch = subtitleText.match(/\b(19|20)\d{2}\b/);
  const thumb = pickThumbnailUrl(headerRenderer.thumbnail);
  const description = runsText(
    headerRenderer.description?.musicDescriptionShelfRenderer?.description?.runs
  );

  const albumRef: AlbumRef = { id: browseId, title };
  const trackRows =
    twoCol?.secondaryContents?.sectionListRenderer?.contents?.[0]?.musicShelfRenderer
      ?.contents ??
    data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
      ?.sectionListRenderer?.contents?.[0]?.musicShelfRenderer?.contents ??
    [];

  const tracks: Track[] = [];
  for (const rowWrap of trackRows) {
    const parsed = parseResponsiveRow(
      rowWrap?.musicResponsiveListItemRenderer,
      albumRef,
      artists
    );
    if (parsed?.kind === 'song') {
      tracks.push({
        ...parsed.track,
        thumbnailUrl: parsed.track.thumbnailUrl || thumb,
      });
    }
  }

  return {
    browseId,
    playlistId: null,
    title,
    artists: artists.length > 0 ? artists : [{ id: 'UC_ytm', name: 'Various Artists' }],
    year: yearMatch?.[0] ?? null,
    description: description || null,
    isEpOrSingle: /\b(ep|single)\b/i.test(subtitleText),
    thumbnailUrl: thumb,
    tracks,
    continuation: null,
    inLibrary: false,
    tags: ['ytm'],
  };
}

export async function fetchLiveArtistDetail(
  browseId: string,
  session: AccountSession | null,
  gl: string
): Promise<ArtistDetail | null> {
  const data = await callInnerTube('browse', { browseId }, session, gl);
  if (!data) return null;

  const header =
    data?.header?.musicImmersiveHeaderRenderer ||
    data?.header?.musicVisualHeaderRenderer;
  const name = runsText(header?.title?.runs) || 'Artist';
  const description = runsText(header?.description?.runs);
  const thumb = pickThumbnailUrl(header?.thumbnail);
  const subscriberCount = runsText(
    header?.subscriptionButton?.subscribeButtonRenderer?.subscriberCountText?.runs
  );
  const shufflePlaylistId =
    header?.playButton?.buttonRenderer?.navigationEndpoint?.watchEndpoint?.playlistId ?? null;
  const radioPlaylistId =
    header?.startRadioButton?.buttonRenderer?.navigationEndpoint?.watchEndpoint?.playlistId ??
    `RDEM_${browseId}`;

  const sections: any[] =
    data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
      ?.sectionListRenderer?.contents ?? [];

  const artistRef: ArtistRef = { id: browseId, name };
  const topSongs: Track[] = [];
  const albums: AlbumSummary[] = [];
  const singlesAndEps: AlbumSummary[] = [];
  const relatedArtists: ArtistSummary[] = [];

  for (const sec of sections) {
    const shelf = sec?.musicShelfRenderer;
    const carousel = sec?.musicCarouselShelfRenderer;

    if (shelf) {
      for (const c of shelf.contents ?? []) {
        const parsed = parseResponsiveRow(
          c.musicResponsiveListItemRenderer,
          null,
          [artistRef]
        );
        if (parsed?.kind === 'song') topSongs.push(parsed.track);
      }
    }

    if (carousel) {
      const cTitle = runsText(
        carousel.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs
      ).toLowerCase();
      for (const c of carousel.contents ?? []) {
        const parsed = parseTwoRowCard(c.musicTwoRowItemRenderer);
        if (!parsed) continue;
        if (parsed.kind === 'album') {
          if (cTitle.includes('single') || cTitle.includes('ep')) {
            singlesAndEps.push({ ...parsed.album, isEpOrSingle: true });
          } else {
            albums.push(parsed.album);
          }
        } else if (parsed.kind === 'artist') {
          relatedArtists.push(parsed.artist);
        } else if (parsed.kind === 'song') {
          topSongs.push(parsed.track);
        }
      }
    }
  }

  return {
    browseId,
    name,
    description: description || null,
    subscriberCount: subscriberCount || null,
    thumbnailUrl: thumb,
    isSubscribed: false,
    shufflePlaylistId,
    radioPlaylistId,
    topSongsBrowseId: null,
    topSongs,
    albums,
    singlesAndEps,
    relatedArtists,
  };
}

export async function fetchLivePlaylistDetail(
  browseId: string,
  session: AccountSession | null,
  gl: string
): Promise<PlaylistDetail | null> {
  const normBrowse =
    browseId.startsWith('VL') || browseId.startsWith('PL') || browseId.startsWith('OL') || browseId.startsWith('RD')
      ? browseId.startsWith('VL')
        ? browseId
        : `VL${browseId}`
      : browseId;

  const data = await callInnerTube('browse', { browseId: normBrowse }, session, gl);
  if (!data) return null;

  const twoCol = data?.contents?.twoColumnBrowseResultsRenderer;
  const headerRenderer =
    twoCol?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]
      ?.musicResponsiveHeaderRenderer ||
    data?.header?.musicDetailHeaderRenderer ||
    data?.header?.musicEditablePlaylistDetailHeaderRenderer?.header?.musicResponsiveHeaderRenderer ||
    data?.header?.musicEditablePlaylistDetailHeaderRenderer?.header?.musicDetailHeaderRenderer;

  const title = runsText(headerRenderer?.title?.runs) || 'Playlist';
  const thumb = pickThumbnailUrl(headerRenderer?.thumbnail);
  const subtitle = runsText(headerRenderer?.subtitle?.runs);
  const description = runsText(
    headerRenderer?.description?.musicDescriptionShelfRenderer?.description?.runs ??
      headerRenderer?.description?.runs
  );

  const trackRows =
    twoCol?.secondaryContents?.sectionListRenderer?.contents?.[0]?.musicShelfRenderer
      ?.contents ??
    twoCol?.secondaryContents?.sectionListRenderer?.contents?.[0]?.musicPlaylistShelfRenderer
      ?.contents ??
    data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
      ?.sectionListRenderer?.contents?.[0]?.musicPlaylistShelfRenderer?.contents ??
    [];

  const tracks: Track[] = [];
  for (const rowWrap of trackRows) {
    const parsed = parseResponsiveRow(rowWrap?.musicResponsiveListItemRenderer);
    if (parsed?.kind === 'song') tracks.push(parsed.track);
  }

  return {
    id: normBrowse.replace(/^VL/, ''),
    browseId: normBrowse,
    title,
    description: description || null,
    author: subtitle || 'YouTube Music',
    thumbnailUrl: thumb,
    tracks,
    continuation: null,
    isEditable: false,
    inLibrary: false,
    privacyStatus: 'PUBLIC',
    radioEndpointPlaylistId: null,
    shuffleEndpointPlaylistId: null,
    tags: ['ytm'],
    autoDownload: false,
  };
}

export async function fetchLiveRadioMix(
  videoId: string,
  playlistId: string | null,
  params: string | null,
  session: AccountSession | null,
  gl: string
): Promise<{ tracks: Track[]; chips: MixChip[]; label: string } | null> {
  const payload: Record<string, unknown> = {
    enablePersistentPlaylistPanel: true,
    isAudioOnly: true,
  };
  if (playlistId) {
    payload.playlistId = playlistId.replace(/^VL/, '');
  } else {
    payload.videoId = videoId;
    payload.playlistId = `RDAMVM${videoId}`;
  }
  if (params) payload.params = params;

  const data = await callInnerTube('next', payload, session, gl);
  if (!data) return null;

  const panel =
    data?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer
      ?.watchNextTabbedResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.musicQueueRenderer
      ?.content?.playlistPanelRenderer;
  const subHeader =
    data?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer
      ?.watchNextTabbedResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.musicQueueRenderer
      ?.subHeaderChipCloud?.chipCloudRenderer?.chips ?? [];

  const tracks: Track[] = [];
  for (const item of panel?.contents ?? []) {
    const v = item?.playlistPanelVideoRenderer;
    if (!v?.videoId) continue;
    const longRuns: YtmRun[] = v.longBylineText?.runs ?? [];
    const parsedMeta = extractArtistsAndAlbumFromRuns(longRuns);
    tracks.push({
      videoId: v.videoId,
      title: runsText(v.title?.runs) || 'Track',
      artists:
        parsedMeta.artists.length > 0
          ? parsedMeta.artists
          : extractFallbackArtistNames(v.shortBylineText?.runs ?? longRuns),
      album: parsedMeta.album,
      durationMs: parseDurationToMs(runsText(v.lengthText?.runs)) || 210_000,
      thumbnailUrl: pickThumbnailUrl(v.thumbnail),
      inLibrary: false,
      isLiked: false,
      isExplicit: isExplicitBadges(v.badges),
      tags: ['ytm', 'mix'],
    });
  }

  const chips: MixChip[] = subHeader
    .map((c: any) => {
      const chip = c?.chipCloudChipRenderer;
      const chipTitle = runsText(chip?.text?.runs);
      const nav = chip?.navigationEndpoint?.queueUpdateCommand?.fetchContentsCommand?.watchEndpoint;
      if (!chipTitle) return null;
      return {
        title: chipTitle.toLowerCase(),
        playlistId: nav?.playlistId || (playlistId ?? `RDAMVM${videoId}`),
        params: nav?.params ?? null,
        isSelected: Boolean(chip?.isSelected),
      };
    })
    .filter(Boolean) as MixChip[];

  return {
    tracks,
    chips,
    label: `radio · ${tracks[0]?.title || 'mix'}`,
  };
}

export async function verifyAndSyncYtmAccount(
  rawCookies: string,
  gl: string
): Promise<{
  session: AccountSession;
  likedTracks: Track[];
  libraryTracks: Track[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  playlists: PlaylistSummary[];
} | null> {
  const cookies = normalizeCookieHeader(rawCookies);
  const sapisid = extractSapisidFromCookies(cookies);
  if (!cookies || !sapisid) return null;

  const tempSess: AccountSession = {
    cookies,
    sapisid,
    visitorData: '',
    dataSyncId: '',
    accountName: 'YouTube Music',
    accountHandle: '@ytm_user',
    createdAtEpochMs: Date.now(),
    mode: 'cookie',
    verified: false,
  };

  const menu = await callInnerTube('account/account_menu', {}, tempSess, gl);
  const activeHeader =
    menu?.actions?.[0]?.openPopupAction?.popup?.multiPageMenuRenderer?.header
      ?.activeAccountHeaderRenderer;

  if (!activeHeader) {
    return null;
  }

  const accountName = runsText(activeHeader.accountName?.runs) || 'YouTube Music Account';
  const accountHandle =
    runsText(activeHeader.channelHandle?.runs) ||
    runsText(activeHeader.email?.runs) ||
    '@ytm_verified';
  const avatarUrl = pickThumbnailUrl(activeHeader.accountPhoto);

  const verifiedSession: AccountSession = {
    ...tempSess,
    accountName,
    accountHandle,
    avatarUrl,
    verified: true,
  };

  const [likedRes, libRes, albumsRes, artistsRes, playlistsRes] = await Promise.all([
    callInnerTube('browse', { browseId: 'FEmusic_liked_videos' }, verifiedSession, gl),
    callInnerTube('browse', { browseId: 'FEmusic_liked_tracks' }, verifiedSession, gl),
    callInnerTube('browse', { browseId: 'FEmusic_liked_albums' }, verifiedSession, gl),
    callInnerTube('browse', { browseId: 'FEmusic_library_corpus_artists' }, verifiedSession, gl),
    callInnerTube('browse', { browseId: 'FEmusic_liked_playlists' }, verifiedSession, gl),
  ]);

  const extractGridAndShelfItems = (data: any): HomeItem[] => {
    const out: HomeItem[] = [];
    const secs =
      data?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
        ?.sectionListRenderer?.contents ?? [];
    for (const s of secs) {
      for (const c of s?.musicShelfRenderer?.contents ?? []) {
        const parsed = parseResponsiveRow(c.musicResponsiveListItemRenderer);
        if (parsed) out.push(parsed);
      }
      for (const c of s?.gridRenderer?.items ?? []) {
        const parsed = parseTwoRowCard(c.musicTwoRowItemRenderer);
        if (parsed) out.push(parsed);
      }
    }
    return out;
  };

  const likedTracks = extractGridAndShelfItems(likedRes)
    .filter((i): i is { kind: 'song'; track: Track } => i.kind === 'song')
    .map((i) => ({ ...i.track, isLiked: true, inLibrary: true }));

  const libraryTracks = extractGridAndShelfItems(libRes)
    .filter((i): i is { kind: 'song'; track: Track } => i.kind === 'song')
    .map((i) => ({ ...i.track, inLibrary: true }));

  const albums = extractGridAndShelfItems(albumsRes)
    .filter((i): i is { kind: 'album'; album: AlbumSummary } => i.kind === 'album')
    .map((i) => ({ ...i.album, inLibrary: true }));

  const artists = extractGridAndShelfItems(artistsRes)
    .filter((i): i is { kind: 'artist'; artist: ArtistSummary } => i.kind === 'artist')
    .map((i) => ({ ...i.artist, isSubscribed: true }));

  const playlists = extractGridAndShelfItems(playlistsRes)
    .filter((i): i is { kind: 'playlist'; playlist: PlaylistSummary } => i.kind === 'playlist')
    .map((i) => i.playlist)
    .filter((p) => !p.id.startsWith('SE'));

  return {
    session: verifiedSession,
    likedTracks,
    libraryTracks,
    albums,
    artists,
    playlists,
  };
}

export function buildDemoSponsorSegments(durationMs: number): SkipSegment[] {
  if (!durationMs || durationMs < 30_000) return [];
  return [
    { startMs: 0, endMs: 4500, category: 'music_offtopic (intro)' },
    {
      startMs: Math.max(durationMs - 6000, Math.round(durationMs * 0.9)),
      endMs: durationMs,
      category: 'music_offtopic (outro)',
    },
  ];
}

export async function fetchSponsorBlockSegments(videoId: string): Promise<SkipSegment[]> {
  if (!videoId || videoId.startsWith('demo_') || videoId.startsWith('local_')) {
    return [];
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const url = `https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(videoId)}&category=music_offtopic`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as Array<{ segment?: [number, number]; category?: string }>;
    return data
      .filter((s) => Array.isArray(s.segment) && s.segment.length === 2)
      .map((s) => ({
        startMs: Math.round(s.segment![0] * 1000),
        endMs: Math.round(s.segment![1] * 1000),
        category: s.category || 'music_offtopic',
      }));
  } catch {
    return [];
  }
}

export function buildDemoMixForTrack(
  seedTrack: Track,
  allTracks: Track[]
): {
  tracks: Track[];
  chips: MixChip[];
  label: string;
} {
  const sameTags = allTracks.filter(
    (t) =>
      t.videoId !== seedTrack.videoId &&
      t.tags.some((tag) => seedTrack.tags.includes(tag))
  );
  const rest = allTracks.filter(
    (t) => t.videoId !== seedTrack.videoId && !sameTags.some((s) => s.videoId === t.videoId)
  );
  const mixed = [seedTrack, ...sameTags, ...rest].slice(0, 12);
  const chips: MixChip[] = [
    { title: 'all', playlistId: `RDAMVM${seedTrack.videoId}`, params: null, isSelected: true },
    { title: 'familiar', playlistId: `RDAMVM${seedTrack.videoId}`, params: 'fam', isSelected: false },
    { title: 'discover', playlistId: `RDAMVM${seedTrack.videoId}`, params: 'disc', isSelected: false },
    { title: 'deep cuts', playlistId: `RDAMVM${seedTrack.videoId}`, params: 'deep', isSelected: false },
  ];
  return {
    tracks: mixed,
    chips,
    label: `mix · ${seedTrack.title}`,
  };
}
