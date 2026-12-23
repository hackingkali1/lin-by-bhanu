import { STATS_RANGE_LABELS } from './constants';
import type {
  AlbumSortOrder,
  AlbumSummary,
  ArtistSortOrder,
  ArtistSummary,
  DuplicateTrackGroup,
  ListeningStatsSummary,
  PlaySessionRecord,
  RankedAlbumStat,
  RankedArtistStat,
  RankedTrackStat,
  ShuffleMode,
  SongSortOrder,
  StatsRange,
  Track,
} from './types';

export function formatDurationMs(durationMs: number): string {
  if (!durationMs || durationMs <= 0) return '0:00';
  const totalSec = Math.floor(durationMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatStorageBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 mb';
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} kb`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} mb`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} gb`;
}

function normalizeSortKey(str: string): string {
  return str.trim().toLowerCase();
}

export function parseAlbumYear(year?: string | null): number | null {
  if (!year) return null;
  const m = year.match(/\b(\d{4})\b/);
  return m ? parseInt(m[1], 10) : null;
}

export function parseSubscriberCount(str?: string | null): number {
  if (!str) return 0;
  const m = str.toUpperCase().match(/(\d[\d,]*(?:\.\d+)?)(?:\s*([KMB])(?![A-Za-z]))?/);
  if (!m) return 0;
  const num = parseFloat(m[1].replace(/,/g, ''));
  const suffix = m[2];
  if (suffix === 'B') return num * 1_000_000_000;
  if (suffix === 'M') return num * 1_000_000;
  if (suffix === 'K') return num * 1_000;
  return num;
}

export function primaryArtistKey(track: Track): string {
  return track.artists[0]?.name ? normalizeSortKey(track.artists[0].name) : '_unknown_';
}

export function shuffleTracks(
  tracks: Track[],
  anchorIndex: number | null,
  mode: ShuffleMode,
  playCounts: Record<string, number>
): Track[] {
  if (tracks.length <= 1) return [...tracks];
  const anchor = anchorIndex !== null && tracks[anchorIndex] ? tracks[anchorIndex] : null;
  const pool = anchor ? tracks.filter((_, idx) => idx !== anchorIndex) : [...tracks];

  let shuffled: Track[];
  if (mode === 'LEAST_PLAYED') {
    const scored = pool.map((t) => ({
      track: t,
      count: playCounts[t.videoId] ?? 0,
      tie: Math.random(),
    }));
    scored.sort((a, b) => (a.count !== b.count ? a.count - b.count : a.tie - b.tie));
    shuffled = scored.map((s) => s.track);
  } else if (mode === 'ARTIST_SPREAD') {
    // Group by primary artist, shuffle each bucket, then interleave by bucket size
    const buckets = new Map<string, Track[]>();
    for (const t of pool) {
      const k = primaryArtistKey(t);
      const arr = buckets.get(k) ?? [];
      arr.push(t);
      buckets.set(k, arr);
    }
    for (const arr of buckets.values()) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    }
    shuffled = [];
    let lastArtist = anchor ? primaryArtistKey(anchor) : '';
    while (buckets.size > 0) {
      const keys = Array.from(buckets.keys());
      const candidates = keys.filter((k) => k !== lastArtist);
      const chosenPool = candidates.length > 0 ? candidates : keys;
      chosenPool.sort((a, b) => (buckets.get(b)?.length ?? 0) - (buckets.get(a)?.length ?? 0));
      const pickKey = chosenPool[Math.floor(Math.random() * Math.min(2, chosenPool.length))];
      const bucket = buckets.get(pickKey)!;
      shuffled.push(bucket.shift()!);
      lastArtist = pickKey;
      if (bucket.length === 0) buckets.delete(pickKey);
    }
  } else {
    shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
  }

  return anchor ? [anchor, ...shuffled] : shuffled;
}

export function sortTracks(
  tracks: Track[],
  order: SongSortOrder,
  shuffleMode: ShuffleMode,
  playCounts: Record<string, number>
): Track[] {
  const copy = [...tracks];
  switch (order) {
    case 'TITLE_ASC':
      return copy.sort((a, b) => normalizeSortKey(a.title).localeCompare(normalizeSortKey(b.title)));
    case 'TITLE_DESC':
      return copy.sort((a, b) => normalizeSortKey(b.title).localeCompare(normalizeSortKey(a.title)));
    case 'ARTIST_ASC':
      return copy.sort((a, b) => {
        const cmp = primaryArtistKey(a).localeCompare(primaryArtistKey(b));
        return cmp !== 0 ? cmp : normalizeSortKey(a.title).localeCompare(normalizeSortKey(b.title));
      });
    case 'DURATION_ASC':
      return copy.sort((a, b) => a.durationMs - b.durationMs);
    case 'DURATION_DESC':
      return copy.sort((a, b) => b.durationMs - a.durationMs);
    case 'RANDOM':
      return shuffleTracks(copy, null, shuffleMode, playCounts);
  }
}

export function sortAlbums(albums: AlbumSummary[], order: AlbumSortOrder): AlbumSummary[] {
  const copy = [...albums];
  switch (order) {
    case 'TITLE_ASC':
      return copy.sort((a, b) => normalizeSortKey(a.title).localeCompare(normalizeSortKey(b.title)));
    case 'TITLE_DESC':
      return copy.sort((a, b) => normalizeSortKey(b.title).localeCompare(normalizeSortKey(a.title)));
    case 'ARTIST_ASC':
      return copy.sort((a, b) =>
        normalizeSortKey(a.artists[0]?.name ?? '').localeCompare(
          normalizeSortKey(b.artists[0]?.name ?? '')
        )
      );
    case 'YEAR_DESC':
      return copy.sort((a, b) => (parseAlbumYear(b.year) ?? 0) - (parseAlbumYear(a.year) ?? 0));
    case 'YEAR_ASC':
      return copy.sort(
        (a, b) => (parseAlbumYear(a.year) ?? 9999) - (parseAlbumYear(b.year) ?? 9999)
      );
  }
}

export function sortArtists(artists: ArtistSummary[], order: ArtistSortOrder): ArtistSummary[] {
  const copy = [...artists];
  switch (order) {
    case 'NAME_ASC':
      return copy.sort((a, b) => normalizeSortKey(a.name).localeCompare(normalizeSortKey(b.name)));
    case 'NAME_DESC':
      return copy.sort((a, b) => normalizeSortKey(b.name).localeCompare(normalizeSortKey(a.name)));
    case 'SUBSCRIBERS_DESC':
      return copy.sort(
        (a, b) =>
          parseSubscriberCount(b.subscriberCount) - parseSubscriberCount(a.subscriberCount)
      );
  }
}

function normalizeTrackSignature(track: Track): string {
  const cleanTitle = track.title
    .replace(/\s*[(\[](?:official|remaster(?:ed)?|live|explicit|clean|audio|video|lyric|hd|hq|bonus)[^)\]]*[)\]]/gi, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const cleanArtist = (track.artists[0]?.name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${cleanTitle}::${cleanArtist}`;
}

export function findDuplicateTracks(tracks: Track[]): DuplicateTrackGroup[] {
  const seenById = new Map<string, number[]>();
  const seenByFuzzy = new Map<string, number[]>();

  tracks.forEach((t, idx) => {
    const idArr = seenById.get(t.videoId) ?? [];
    idArr.push(idx);
    seenById.set(t.videoId, idArr);
  });

  const exactDupIndices = new Set<number>();
  const groups: DuplicateTrackGroup[] = [];

  for (const [videoId, indices] of seenById.entries()) {
    if (indices.length > 1) {
      const kept = indices[0];
      const dups = indices.slice(1);
      dups.forEach((d) => exactDupIndices.add(d));
      groups.push({
        key: `id:${videoId}`,
        reason: 'Exact duplicate',
        keptIndex: kept,
        duplicateIndices: dups,
        tracks: indices.map((i) => tracks[i]),
      });
    }
  }

  tracks.forEach((t, idx) => {
    if (exactDupIndices.has(idx)) return;
    const sig = normalizeTrackSignature(t);
    const arr = seenByFuzzy.get(sig) ?? [];
    arr.push(idx);
    seenByFuzzy.set(sig, arr);
  });

  for (const [sig, indices] of seenByFuzzy.entries()) {
    if (indices.length > 1) {
      groups.push({
        key: `fuzzy:${sig}`,
        reason: 'Same song & artist',
        keptIndex: indices[0],
        duplicateIndices: indices.slice(1),
        tracks: indices.map((i) => tracks[i]),
      });
    }
  }

  return groups;
}

function dayKey(epochMs: number): number {
  const d = new Date(epochMs);
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

export function calculateListeningStats(
  sessions: PlaySessionRecord[],
  tracksById: Record<string, Track>,
  range: StatsRange,
  nowMs = Date.now()
): ListeningStatsSummary {
  const days = STATS_RANGE_LABELS[range].days;
  let cutoffMs = 0;
  if (days === 1) {
    const startToday = new Date(nowMs);
    startToday.setHours(0, 0, 0, 0);
    cutoffMs = startToday.getTime();
  } else if (days !== null) {
    cutoffMs = nowMs - days * 86_400_000;
  }

  const filtered = sessions.filter((s) => s.playedAtMs >= cutoffMs);
  const hourlyMs = new Array<number>(24).fill(0);
  const trackAcc = new Map<string, { playCount: number; totalListenedMs: number }>();
  const artistAcc = new Map<string, { name: string; artistId?: string | null; playCount: number; totalListenedMs: number }>();
  const albumAcc = new Map<string, { title: string; albumId?: string | null; thumbnailUrl?: string | null; playCount: number; totalListenedMs: number }>();

  let totalListenedMs = 0;
  for (const s of filtered) {
    totalListenedMs += s.listenedMs;
    const hr = new Date(s.playedAtMs).getHours();
    hourlyMs[hr] += s.listenedMs;

    const prevT = trackAcc.get(s.videoId) ?? { playCount: 0, totalListenedMs: 0 };
    trackAcc.set(s.videoId, {
      playCount: prevT.playCount + 1,
      totalListenedMs: prevT.totalListenedMs + s.listenedMs,
    });

    const track = tracksById[s.videoId];
    if (track) {
      for (const art of track.artists) {
        const key = art.name.toLowerCase();
        const prevA = artistAcc.get(key) ?? {
          name: art.name,
          artistId: art.id,
          playCount: 0,
          totalListenedMs: 0,
        };
        artistAcc.set(key, {
          ...prevA,
          playCount: prevA.playCount + 1,
          totalListenedMs: prevA.totalListenedMs + s.listenedMs,
        });
      }
      if (track.album?.title) {
        const aKey = track.album.id || track.album.title.toLowerCase();
        const prevAlb = albumAcc.get(aKey) ?? {
          title: track.album.title,
          albumId: track.album.id,
          thumbnailUrl: track.thumbnailUrl,
          playCount: 0,
          totalListenedMs: 0,
        };
        albumAcc.set(aKey, {
          ...prevAlb,
          playCount: prevAlb.playCount + 1,
          totalListenedMs: prevAlb.totalListenedMs + s.listenedMs,
        });
      }
    }
  }

  let peakHourOfDay: number | null = null;
  let maxHourMs = 0;
  hourlyMs.forEach((ms, hr) => {
    if (ms > maxHourMs) {
      maxHourMs = ms;
      peakHourOfDay = hr;
    }
  });

  // Streak across all sessions
  const activeDays = new Set<number>(sessions.map((s) => dayKey(s.playedAtMs)));
  let streak = 0;
  const cursor = new Date(nowMs);
  cursor.setHours(0, 0, 0, 0);
  if (!activeDays.has(dayKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDays.has(dayKey(cursor.getTime()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const topTracks: RankedTrackStat[] = Array.from(trackAcc.entries())
    .map(([vid, st]) => ({
      track: tracksById[vid],
      playCount: st.playCount,
      totalListenedMs: st.totalListenedMs,
    }))
    .filter((x) => Boolean(x.track))
    .sort((a, b) => b.totalListenedMs - a.totalListenedMs || b.playCount - a.playCount)
    .slice(0, 15);

  const topArtists: RankedArtistStat[] = Array.from(artistAcc.values())
    .sort((a, b) => b.totalListenedMs - a.totalListenedMs || b.playCount - a.playCount)
    .slice(0, 10);

  const topAlbums: RankedAlbumStat[] = Array.from(albumAcc.values())
    .sort((a, b) => b.totalListenedMs - a.totalListenedMs || b.playCount - a.playCount)
    .slice(0, 10);

  return {
    range,
    totalListenedMs,
    totalPlays: filtered.length,
    uniqueTracks: trackAcc.size,
    uniqueArtists: artistAcc.size,
    activeStreakDays: streak,
    peakHourOfDay,
    hourlyMs,
    topTracks,
    topArtists,
    topAlbums,
  };
}
