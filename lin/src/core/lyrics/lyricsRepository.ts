import type { LyricsResult, LyricsSearchCandidate, Track } from '../model/types';
import { parseLrc } from './lrcParser';

interface LrcLibApiItem {
  id: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

const DEMO_FALLBACK_LYRICS: Record<string, { synced: string; plain: string }> = {
  demo_t1: {
    synced: `[00:00.50]neon hum beneath the glass
[00:06.20]zero radius edges, midnight fast
[00:12.40]signal cutting through the static line
[00:18.60]every frequency aligns in time
[00:25.00]hold the rhythm in the amber glow
[00:31.50]pure black canvas letting colors flow`,
    plain: `neon hum beneath the glass
zero radius edges, midnight fast
signal cutting through the static line
every frequency aligns in time`,
  },
  demo_t2: {
    synced: `[00:01.00]밤하늘 아래 흐르는 빛 (under the night sky, flowing light)
[00:07.40]조용히 울리는 베이스 라인
[00:14.10]도시의 소음을 뒤로 한 채
[00:21.30]오늘도 끝없이 재생되는 밤`,
    plain: `밤하늘 아래 흐르는 빛
조용히 울리는 베이스 라인
도시의 소음을 뒤로 한 채
오늘도 끝없이 재생되는 밤`,
  },
  demo_t3: {
    synced: `[00:00.80]よるのまちをぬけて
[00:06.50]あかりがゆれるステップ
[00:12.80]おとがひびくまで
[00:19.20]このままおわらないメロディ`,
    plain: `よるのまちをぬけて
あかりがゆれるステップ
おとがひびくまで
このままおわらないメロディ`,
  },
};

export async function fetchLyricsForTrack(
  track: Track,
  existingOffsetMs = 0
): Promise<LyricsResult> {
  const artist = track.artists[0]?.name || 'Unknown artist';
  const durationSec = Math.round((track.durationMs || 180_000) / 1000);

  // 1. Try live LRCLIB public API (HTTPS GET; CORS allowed)
  try {
    const params = new URLSearchParams({
      track_name: track.title,
      artist_name: artist,
    });
    if (track.album?.title) params.set('album_name', track.album.title);
    if (durationSec > 0) params.set('duration', String(durationSec));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as LrcLibApiItem;
      const synced = data.syncedLyrics ? parseLrc(data.syncedLyrics) : [];
      const plain = data.plainLyrics || synced.map((l) => l.text).join('\n');
      if (synced.length > 0 || plain) {
        return {
          videoId: track.videoId,
          syncedLines: synced,
          plainText: plain,
          source: 'LRCLIB',
          syncOffsetMs: existingOffsetMs,
        };
      }
    }
  } catch {
    // Fall back cleanly when offline or LRCLIB misses
  }

  // 2. Built-in demo synced fallback for offline / demo tracks
  const demo = DEMO_FALLBACK_LYRICS[track.videoId];
  if (demo) {
    return {
      videoId: track.videoId,
      syncedLines: parseLrc(demo.synced),
      plainText: demo.plain,
      source: 'LIN Demo Cache',
      syncOffsetMs: existingOffsetMs,
    };
  }

  // Generate clean placeholder lyrics for synthetic tracks only if clearly labeled
  return {
    videoId: track.videoId,
    syncedLines: [
      { timeMs: 500, text: `${track.title.toLowerCase()} — ${artist.toLowerCase()}` },
      { timeMs: 6000, text: '• • •' },
      { timeMs: 12000, text: 'ambient pulse locked to stream clock' },
      { timeMs: 18500, text: 'search lrclib manually to attach synced lyrics' },
    ],
    plainText: `${track.title}\n${artist}\n\n(No remote LRCLIB match — tap "search lrclib manually" to query live LRCLIB.)`,
    source: 'Unavailable',
    syncOffsetMs: existingOffsetMs,
  };
}

export async function searchLrcLib(query: string): Promise<LyricsSearchCandidate[]> {
  if (!query.trim()) return [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(query.trim())}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const items = (await res.json()) as LrcLibApiItem[];
    return items.slice(0, 20).map((it) => ({
      id: it.id,
      trackName: it.trackName || 'Unknown track',
      artistName: it.artistName || 'Unknown artist',
      albumName: it.albumName || null,
      durationSeconds: it.duration ?? null,
      syncedLyrics: it.syncedLyrics ?? null,
      plainLyrics: it.plainLyrics ?? null,
    }));
  } catch {
    return [];
  }
}

export function candidateToLyricsResult(
  videoId: string,
  candidate: LyricsSearchCandidate,
  syncOffsetMs = 0
): LyricsResult {
  const syncedLines = candidate.syncedLyrics ? parseLrc(candidate.syncedLyrics) : [];
  const plainText = candidate.plainLyrics || syncedLines.map((l) => l.text).join('\n');
  return {
    videoId,
    syncedLines,
    plainText,
    source: 'LRCLIB (Picked)',
    syncOffsetMs,
  };
}

/**
 * Translates lyric lines. On Vercel, calls `/api/translate`; locally falls back
 * cleanly to a lightweight mock indicator if Google Translate CORS is blocked.
 */
export async function translateLyricLines(
  lines: string[],
  targetLang = 'en'
): Promise<string[]> {
  if (lines.length === 0) return [];
  const joined = lines.join('\n');
  try {
    // Try Vercel serverless proxy first, then direct endpoint
    const url = `/api/translate?tl=${encodeURIComponent(targetLang)}&q=${encodeURIComponent(joined)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as { translatedText?: string };
      if (data.translatedText) {
        return data.translatedText.split('\n');
      }
    }
  } catch {
    // Fallback below
  }

  // Mock / local fallback for known demo phrases or clear offline translation stub
  const demoMap: Record<string, string> = {
    '밤하늘 아래 흐르는 빛 (under the night sky, flowing light)':
      'Light flowing beneath the night sky',
    '조용히 울리는 베이스 라인': 'A bassline echoing quietly',
    '도시의 소음을 뒤로 한 채': 'Leaving the city noise behind',
    '오늘도 끝없이 재생되는 밤': 'Another night replaying without end',
    'よるのまちをぬけて': 'Slipping through the midnight streets',
    'あかりがゆれるステップ': 'Footsteps where the streetlights sway',
    'おとがひびくまで': 'Until the sound reverberates',
    'このままおわらないメロディ': 'An endless melody just like this',
  };
  return lines.map((l) => demoMap[l] ?? `[${targetLang}] ${l}`);
}
