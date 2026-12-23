/**
 * Shared InnerTube, audio stream, image CORS, and translation handlers.
 * Uses only Web-standard Fetch APIs (`Request` / `Response`) so the same code
 * runs identically inside Vite dev/preview middleware locally and Vercel Edge.
 */

const YTM_ORIGIN = 'https://music.youtube.com';
const YTM_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';

const ALLOWED_INNERTUBE_ENDPOINTS = new Set([
  'browse',
  'next',
  'search',
  'music/get_search_suggestions',
  'account/account_menu',
  'like/like',
  'feedback',
]);

async function computeSapisidHash(sapisid: string, origin: string): Promise<string> {
  const ts = Math.floor(Date.now() / 1000);
  const input = `${ts} ${sapisid} ${origin}`;
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-1', data);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `SAPISIDHASH ${ts}_${hex}`;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

export async function handleInnerTubeProxy(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  try {
    const body = (await req.json()) as {
      endpoint: string;
      payload?: Record<string, unknown>;
      cookies?: string;
      sapisid?: string;
      visitorData?: string;
      gl?: string;
      hl?: string;
    };

    if (!ALLOWED_INNERTUBE_ENDPOINTS.has(body.endpoint)) {
      return jsonResponse({ error: 'Unsupported InnerTube endpoint' }, 400);
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Origin: YTM_ORIGIN,
      Referer: `${YTM_ORIGIN}/`,
      'X-Origin': YTM_ORIGIN,
      'X-YouTube-Client-Name': '67',
      'X-YouTube-Client-Version': '1.20250310.01.00',
      'User-Agent': YTM_UA,
    };

    if (body.cookies) {
      headers['Cookie'] = body.cookies;
    }
    if (body.visitorData) {
      headers['X-Goog-Visitor-Id'] = body.visitorData;
    }
    if (body.sapisid) {
      headers['Authorization'] = await computeSapisidHash(body.sapisid, YTM_ORIGIN);
      headers['X-Goog-AuthUser'] = '0';
    }

    const fullPayload = {
      context: {
        client: {
          clientName: 'WEB_REMIX',
          clientVersion: '1.20250310.01.00',
          hl: body.hl || 'en',
          gl: body.gl || 'US',
          ...(body.visitorData ? { visitorData: body.visitorData } : {}),
        },
      },
      ...(body.payload ?? {}),
    };

    const upstream = await fetch(`${YTM_ORIGIN}/youtubei/v1/${body.endpoint}?prettyPrint=false`, {
      method: 'POST',
      headers,
      body: JSON.stringify(fullPayload),
    });

    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'InnerTube proxy error' },
      500
    );
  }
}

interface AdaptiveFormat {
  itag?: number;
  url?: string;
  mimeType?: string;
  bitrate?: number;
  audioSampleRate?: string;
  approxDurationMs?: string;
  contentLength?: string;
}

interface PlayerClientDef {
  name: string;
  userAgent: string;
  context: Record<string, unknown>;
}

const STREAM_CLIENTS: PlayerClientDef[] = [
  {
    name: 'IOS',
    userAgent: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)',
    context: {
      client: {
        clientName: 'IOS',
        clientVersion: '20.10.4',
        deviceMake: 'Apple',
        deviceModel: 'iPhone16,2',
        osName: 'iPhone',
        osVersion: '18.3.2.22D82',
        hl: 'en',
        gl: 'US',
      },
    },
  },
  {
    name: 'ANDROID_VR',
    userAgent:
      'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    context: {
      client: {
        clientName: 'ANDROID_VR',
        clientVersion: '1.60.19',
        deviceMake: 'Oculus',
        deviceModel: 'Quest 3',
        osName: 'Android',
        osVersion: '12L',
        androidSdkVersion: '32',
        hl: 'en',
        gl: 'US',
      },
    },
  },
  {
    name: 'ANDROID_TESTSUITE',
    userAgent: 'com.google.android.youtube/1.9 (Linux; U; Android 13; sdk_gphone64_x86_64) gzip',
    context: {
      client: {
        clientName: 'ANDROID_TESTSUITE',
        clientVersion: '1.9',
        osName: 'Android',
        osVersion: '13',
        androidSdkVersion: '33',
        hl: 'en',
        gl: 'US',
      },
    },
  },
];

let cachedVisitorData: { value: string; expiresAt: number } | null = null;

async function getVisitorData(): Promise<string> {
  if (cachedVisitorData && cachedVisitorData.expiresAt > Date.now()) {
    return cachedVisitorData.value;
  }
  try {
    const res = await fetch(`${YTM_ORIGIN}/youtubei/v1/visitor_id?prettyPrint=false`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': YTM_UA,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB_REMIX',
            clientVersion: '1.20250310.01.00',
          },
        },
      }),
    });
    const j = (await res.json()) as { responseContext?: { visitorData?: string } };
    const vd = j.responseContext?.visitorData || '';
    if (vd) {
      cachedVisitorData = { value: vd, expiresAt: Date.now() + 25 * 60 * 1000 };
    }
    return vd;
  } catch {
    return '';
  }
}

interface ResolvedStreamEntry {
  expiresAt: number;
  url: string;
  mimeType: string;
  bitrate: number;
  codecLabel: string;
  clientSource: string;
  durationMs: number;
  totalBytes: number;
  userAgent: string;
}

// Simple in-memory URL cache (short TTL) so HTTP Range seeks don't re-hit /player each chunk
const resolvedStreamCache = new Map<string, ResolvedStreamEntry>();

function pickAudioFormat(
  formats: AdaptiveFormat[],
  quality: string
): AdaptiveFormat | null {
  const audioOnly = formats.filter(
    (f) => f.url && f.mimeType && f.mimeType.startsWith('audio/')
  );
  if (audioOnly.length === 0) return null;

  const sorted = [...audioOnly].sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
  if (quality === 'LOW') {
    return sorted[sorted.length - 1] ?? sorted[0];
  }
  if (quality === 'NORMAL') {
    const mid = sorted.find((f) => f.itag === 140 || (f.bitrate ?? 0) <= 140_000);
    return mid ?? sorted[0];
  }
  // Prefer AAC/MP4 (itag 140) for rock-solid Edge/Chrome/Safari seeking, fallback to Opus
  const m4aBest = sorted.find((f) => f.mimeType?.includes('mp4a'));
  const opusBest = sorted.find((f) => f.mimeType?.includes('opus'));
  return m4aBest ?? opusBest ?? sorted[0];
}

async function resolvePlayableStream(
  videoId: string,
  quality: string,
  forceRefresh = false
): Promise<ResolvedStreamEntry | null> {
  const cacheKey = `${videoId}:${quality}`;
  if (!forceRefresh) {
    const cached = resolvedStreamCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached;
    }
  } else {
    resolvedStreamCache.delete(cacheKey);
  }

  const visitorData = await getVisitorData();

  for (const client of STREAM_CLIENTS) {
    try {
      const clientCtx = visitorData
        ? { ...(client.context.client as Record<string, unknown>), visitorData }
        : client.context.client;

      const reqHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': client.userAgent,
      };
      if (visitorData) {
        reqHeaders['X-Goog-Visitor-Id'] = visitorData;
      }

      const res = await fetch('https://youtubei.googleapis.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: reqHeaders,
        body: JSON.stringify({
          context: { client: clientCtx },
          videoId,
          contentCheckOk: true,
          racyCheckOk: true,
        }),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        playabilityStatus?: { status?: string };
        videoDetails?: { lengthSeconds?: string };
        streamingData?: { adaptiveFormats?: AdaptiveFormat[] };
      };
      if (data.playabilityStatus?.status !== 'OK') continue;
      const formats = data.streamingData?.adaptiveFormats ?? [];
      const chosen = pickAudioFormat(formats, quality);
      if (!chosen?.url) continue;

      // Probe a tiny bounded byte range (googlevideo blocks un-ranged/open Range with 403!)
      const probe = await fetch(chosen.url, {
        headers: {
          Range: 'bytes=0-1023',
          'User-Agent': client.userAgent,
        },
      });
      if (!probe.ok && probe.status !== 206) continue;

      let totalBytes = chosen.contentLength ? parseInt(chosen.contentLength, 10) : 0;
      const probeRange = probe.headers.get('content-range');
      if (!totalBytes && probeRange) {
        const m = probeRange.match(/\/(\d+)$/);
        if (m) totalBytes = parseInt(m[1], 10);
      }
      await probe.body?.cancel().catch(() => {});
      if (!totalBytes || totalBytes <= 0) continue;

      const mimeBase = (chosen.mimeType || 'audio/mp4').split(';')[0].trim();
      const kbps = Math.round((chosen.bitrate ?? 128000) / 1000);
      const codecName = chosen.mimeType?.includes('opus') ? 'OPUS' : 'AAC';
      const durationMs = data.videoDetails?.lengthSeconds
        ? parseInt(data.videoDetails.lengthSeconds, 10) * 1000
        : chosen.approxDurationMs
          ? parseInt(chosen.approxDurationMs, 10)
          : 0;

      const entry: ResolvedStreamEntry = {
        expiresAt: Date.now() + 20 * 60 * 1000,
        url: chosen.url,
        mimeType: mimeBase,
        bitrate: chosen.bitrate ?? 128_000,
        codecLabel: `${codecName} ${kbps}K`,
        clientSource: client.name,
        durationMs,
        totalBytes,
        userAgent: client.userAgent,
      };
      resolvedStreamCache.set(cacheKey, entry);
      return entry;
    } catch {
      // Try next InnerTube client
    }
  }
  return null;
}

const STREAM_CHUNK_BYTES = 512 * 1024; // 512 KB bounded slice accepted cleanly by googlevideo

const embedFallbackCache = new Map<
  string,
  { candidates: Array<{ videoId: string; title: string }>; expiresAt: number }
>();

function cleanMusicQueryText(raw: string): string {
  return raw
    .replace(/\([^)]*(lyrical|official|video|audio|telugu|tamil|hindi|malayalam|kannada|4k|hd|promo|teaser|song|full|status)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(lyrical|official|full\s*video|video\s*song|audio\s*song|jukebox|4k|hd)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanChannelArtist(raw: string): string {
  return raw
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\b(T-Series.*|Aditya Music.*|Sony Music.*|Zee Music.*|Lahari Music.*|Saregama.*|Tips Official|YRF)\b/gi, '')
    .trim();
}

async function checkVideoEmbeddable(videoId: string, visitorData: string): Promise<boolean> {
  try {
    const res = await fetch('https://youtubei.googleapis.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': STREAM_CLIENTS[0].userAgent,
        ...(visitorData ? { 'X-Goog-Visitor-Id': visitorData } : {}),
      },
      body: JSON.stringify({
        context: {
          client: {
            ...(STREAM_CLIENTS[0].context.client as Record<string, unknown>),
            ...(visitorData ? { visitorData } : {}),
          },
        },
        videoId,
        contentCheckOk: true,
        racyCheckOk: true,
      }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      playabilityStatus?: { status?: string; playableInEmbed?: boolean };
    };
    return data.playabilityStatus?.status === 'OK' && data.playabilityStatus?.playableInEmbed !== false;
  } catch {
    return false;
  }
}

async function findEmbeddableAlternate(
  originalVideoId: string,
  rawTitle: string,
  rawArtist: string
): Promise<Array<{ videoId: string; title: string }>> {
  const cached = embedFallbackCache.get(originalVideoId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.candidates;
  }

  const pipeParts = rawTitle.split('|').map((s) => cleanMusicQueryText(s)).filter(Boolean);
  const beforeParen = cleanMusicQueryText(rawTitle.split(/[|(\[]/)[0] || '') || pipeParts[0] || rawTitle;
  const baseSong = beforeParen;
  const secondHint = pipeParts[1] || '';
  const artistHint = cleanChannelArtist(rawArtist);

  const queries = Array.from(
    new Set(
      [
        baseSong,
        secondHint ? `${baseSong} ${secondHint}`.trim() : '',
        artistHint ? `${baseSong} ${artistHint}`.trim() : '',
      ].filter((q) => q.length >= 2)
    )
  );

  const coreTokens = baseSong
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u0fff]+/)
    .filter((w) => w.length >= 3);
  const exactPrefix = baseSong.toLowerCase().trim();

  interface Cand {
    videoId: string;
    title: string;
    score: number;
  }
  const candidateMap = new Map<string, Cand>();

  const scoreAndInsert = (vid: string, title: string, baseWeight: number) => {
    if (!vid || vid === originalVideoId || candidateMap.has(vid)) return;
    const low = title.toLowerCase();
    let score = baseWeight;
    if (exactPrefix && low.includes(exactPrefix)) score += 50;
    coreTokens.forEach((tk) => {
      if (low.includes(tk)) score += 15;
    });
    if (/\b(reaction|interview|trailer|review|making|status|shorts)\b/i.test(low)) score -= 35;
    if (/\b(remix|slowed|lofi|8d)\b/i.test(low) && !/\b(remix|slowed|lofi)\b/i.test(rawTitle)) {
      score -= 12;
    }
    candidateMap.set(vid, { videoId: vid, title, score });
  };

  const collectFromSearch = async (query: string, songsOnly: boolean) => {
    try {
      const payload: Record<string, unknown> = { query };
      if (songsOnly) payload.params = 'EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D';
      const sRes = await fetch(`${YTM_ORIGIN}/youtubei/v1/search?prettyPrint=false`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: YTM_ORIGIN,
          'User-Agent': YTM_UA,
        },
        body: JSON.stringify({
          context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20250310.01.00', hl: 'en', gl: 'US' } },
          ...payload,
        }),
      });
      if (!sRes.ok) return;
      const data = (await sRes.json()) as {
        contents?: {
          tabbedSearchResultsRenderer?: {
            tabs?: Array<{
              tabRenderer?: {
                content?: {
                  sectionListRenderer?: {
                    contents?: Array<Record<string, unknown>>;
                  };
                };
              };
            }>;
          };
        };
      };
      const secs =
        data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content
          ?.sectionListRenderer?.contents ?? [];

      for (const sec of secs) {
        const rows =
          ((sec as { musicShelfRenderer?: { contents?: unknown[] } }).musicShelfRenderer?.contents) ||
          ((sec as { itemSectionRenderer?: { contents?: unknown[] } }).itemSectionRenderer?.contents) ||
          [];
        for (const rWrap of rows) {
          const rr = (rWrap as {
            musicResponsiveListItemRenderer?: {
              playlistItemData?: { videoId?: string };
              flexColumns?: Array<{
                musicResponsiveListItemFlexColumnRenderer?: {
                  text?: { runs?: Array<{ text?: string }> };
                };
              }>;
            };
          }).musicResponsiveListItemRenderer;
          const vid = rr?.playlistItemData?.videoId;
          if (!vid) continue;
          const title = (rr?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [])
            .map((x) => x.text ?? '')
            .join('')
            .trim();
          scoreAndInsert(vid, title, songsOnly ? 24 : 14);
        }
      }
    } catch {
      // Ignore query failure
    }
  };

  const collectFromYtWeb = async (query: string) => {
    try {
      const html = await fetch(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        { headers: { 'User-Agent': YTM_UA } }
      ).then((r) => r.text());
      const m = html.match(/var ytInitialData = (\{.+?\});<\/script>/);
      if (!m) return;
      const parsed = JSON.parse(m[1]) as {
        contents?: {
          twoColumnSearchResultsRenderer?: {
            primaryContents?: {
              sectionListRenderer?: {
                contents?: Array<{
                  itemSectionRenderer?: {
                    contents?: Array<{
                      videoRenderer?: {
                        videoId?: string;
                        title?: { runs?: Array<{ text?: string }> };
                        ownerText?: { runs?: Array<{ text?: string }> };
                      };
                    }>;
                  };
                }>;
              };
            };
          };
        };
      };
      const items =
        parsed?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
          ?.contents?.[0]?.itemSectionRenderer?.contents ?? [];
      for (const it of items.slice(0, 12)) {
        const vr = it.videoRenderer;
        if (!vr?.videoId) continue;
        const title = (vr.title?.runs ?? []).map((r) => r.text ?? '').join('').trim();
        const ch = (vr.ownerText?.runs ?? []).map((r) => r.text ?? '').join('').toLowerCase();
        // Deprioritize channels known to block third-party embeds, boost topic/lyric channels
        const channelBonus =
          ch.includes('t-series') || ch.includes('aditya music')
            ? -8
            : ch.includes('topic') || ch.includes('lyric') || ch.includes('music')
              ? 16
              : 8;
        scoreAndInsert(vr.videoId, title, channelBonus);
      }
    } catch {
      // Ignore web search fallback failure
    }
  };

  await Promise.all([
    ...queries.slice(0, 2).flatMap((q) => [collectFromSearch(q, true), collectFromSearch(q, false)]),
    collectFromYtWeb(`${baseSong} ${secondHint} audio lyrics`.trim()),
  ]);

  const ranked = Array.from(candidateMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  if (ranked.length === 0) return [];
  const visitorData = await getVisitorData();

  const checks = await Promise.all(
    ranked.map(async (c) => ({
      cand: c,
      ok: await checkVideoEmbeddable(c.videoId, visitorData),
    }))
  );

  // Put player-verified embeddable matches first, plus any unscored backups up to 8
  const verifiedList = checks
    .filter((x) => x.ok)
    .map((x) => ({ videoId: x.cand.videoId, title: x.cand.title }));
  const finalCandidates =
    verifiedList.length > 0
      ? verifiedList.slice(0, 8)
      : ranked.slice(0, 6).map((c) => ({ videoId: c.videoId, title: c.title }));

  embedFallbackCache.set(originalVideoId, {
    candidates: finalCandidates,
    expiresAt: Date.now() + 30 * 60 * 1000,
  });
  return finalCandidates;
}

export async function handleStreamProxy(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Range',
      },
    });
  }

  const url = new URL(req.url, 'http://localhost');
  const videoId = url.searchParams.get('videoId')?.trim() || '';
  const quality = url.searchParams.get('quality') || 'HIGH';
  const metaOnly = url.searchParams.get('meta') === '1';
  const findEmbeddable = url.searchParams.get('findEmbeddable') === '1';

  if (findEmbeddable) {
    const rawTitle = url.searchParams.get('title') || '';
    const rawArtist = url.searchParams.get('artist') || '';
    if (!videoId || !rawTitle) {
      return jsonResponse({ error: 'Missing videoId or title' }, 400);
    }
    const candidates = await findEmbeddableAlternate(videoId, rawTitle, rawArtist);
    if (candidates.length === 0) {
      return jsonResponse({ found: false, candidates: [] }, 404);
    }
    return jsonResponse(
      {
        found: true,
        videoId: candidates[0].videoId,
        title: candidates[0].title,
        candidates,
      },
      200
    );
  }

  if (!videoId || videoId.startsWith('demo_') || videoId.startsWith('local_')) {
    return jsonResponse({ error: 'Not a remote stream videoId' }, 400);
  }

  let resolved = await resolvePlayableStream(videoId, quality);
  if (!resolved) {
    return jsonResponse({ error: 'Unable to extract playable audio stream' }, 502);
  }

  if (metaOnly) {
    return jsonResponse({
      videoId,
      mimeType: resolved.mimeType,
      bitrate: resolved.bitrate,
      codecLabel: resolved.codecLabel,
      clientSource: resolved.clientSource,
      durationMs: resolved.durationMs,
      totalBytes: resolved.totalBytes,
    });
  }

  if (req.method === 'HEAD') {
    return new Response(null, {
      status: 200,
      headers: {
        'Content-Type': resolved.mimeType,
        'Content-Length': String(resolved.totalBytes),
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
        'X-Lin-Codec': resolved.codecLabel,
      },
    });
  }

  const rangeHeader = req.headers.get('range');
  if (rangeHeader) {
    const match = rangeHeader.match(/bytes=(\d+)-(\d*)/i);
    const start = match ? parseInt(match[1], 10) : 0;
    if (start >= resolved.totalBytes) {
      return new Response(null, {
        status: 416,
        headers: {
          'Content-Range': `bytes */${resolved.totalBytes}`,
          'Access-Control-Allow-Origin': '*',
        },
      });
    }
    const requestedEnd = match?.[2] ? parseInt(match[2], 10) : start + STREAM_CHUNK_BYTES - 1;
    const end = Math.min(requestedEnd, start + STREAM_CHUNK_BYTES - 1, resolved.totalBytes - 1);

    let upstream = await fetch(resolved.url, {
      headers: {
        Range: `bytes=${start}-${end}`,
        'User-Agent': resolved.userAgent,
      },
    });

    if (upstream.status === 403) {
      const refreshed = await resolvePlayableStream(videoId, quality, true);
      if (refreshed) {
        resolved = refreshed;
        upstream = await fetch(resolved.url, {
          headers: {
            Range: `bytes=${start}-${Math.min(end, resolved.totalBytes - 1)}`,
            'User-Agent': resolved.userAgent,
          },
        });
      }
    }

    if (!upstream.ok && upstream.status !== 206) {
      return jsonResponse({ error: `Upstream audio status ${upstream.status}` }, 502);
    }

    const outHeaders = new Headers();
    outHeaders.set('Content-Type', upstream.headers.get('content-type') || resolved.mimeType);
    outHeaders.set('Content-Range', `bytes ${start}-${end}/${resolved.totalBytes}`);
    outHeaders.set('Content-Length', String(end - start + 1));
    outHeaders.set('Accept-Ranges', 'bytes');
    outHeaders.set('Access-Control-Allow-Origin', '*');
    outHeaders.set('Access-Control-Expose-Headers', 'Content-Length, Content-Range, X-Lin-Codec');
    outHeaders.set('X-Lin-Codec', resolved.codecLabel);
    outHeaders.set('Cache-Control', 'no-store');

    return new Response(upstream.body, {
      status: 206,
      headers: outHeaders,
    });
  }

  // Un-ranged GET (e.g., offline download fetch): stream bounded chunks sequentially inside ReadableStream
  const activeEntry = resolved;
  let offset = 0;
  let cancelled = false;
  const bodyStream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (cancelled || offset >= activeEntry.totalBytes) {
        controller.close();
        return;
      }
      const end = Math.min(offset + STREAM_CHUNK_BYTES - 1, activeEntry.totalBytes - 1);
      try {
        const chunkRes = await fetch(activeEntry.url, {
          headers: {
            Range: `bytes=${offset}-${end}`,
            'User-Agent': activeEntry.userAgent,
          },
        });
        if (!chunkRes.ok && chunkRes.status !== 206) {
          controller.error(new Error(`Chunk fetch failed (${chunkRes.status})`));
          return;
        }
        const buf = new Uint8Array(await chunkRes.arrayBuffer());
        offset = end + 1;
        controller.enqueue(buf);
        if (offset >= activeEntry.totalBytes) {
          controller.close();
        }
      } catch (err) {
        controller.error(err);
      }
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(bodyStream, {
    status: 200,
    headers: {
      'Content-Type': activeEntry.mimeType,
      'Content-Length': String(activeEntry.totalBytes),
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Content-Length, Content-Range, X-Lin-Codec',
      'X-Lin-Codec': activeEntry.codecLabel,
      'Cache-Control': 'no-store',
    },
  });
}

const ALLOWED_IMAGE_HOSTS = new Set([
  'yt3.googleusercontent.com',
  'lh3.googleusercontent.com',
  'i.ytimg.com',
  'yt3.ggpht.com',
]);

export async function handleImageProxy(req: Request): Promise<Response> {
  const url = new URL(req.url, 'http://localhost');
  const rawTarget = url.searchParams.get('url') || '';
  try {
    const parsed = new URL(rawTarget);
    if (!ALLOWED_IMAGE_HOSTS.has(parsed.hostname)) {
      return new Response('Forbidden host', { status: 403 });
    }
    const upstream = await fetch(parsed.toString(), {
      headers: { 'User-Agent': YTM_UA },
    });
    if (!upstream.ok) return new Response('Image upstream error', { status: upstream.status });
    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': upstream.headers.get('content-type') || 'image/jpeg',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return new Response('Invalid image url', { status: 400 });
  }
}

export async function handleTranslateProxy(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url, 'http://localhost');
    const tl = url.searchParams.get('tl') || 'en';
    const q = url.searchParams.get('q') || '';
    if (!q.trim()) {
      return jsonResponse({ translatedText: '' }, 200);
    }

    const upstream = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(q)}`;
    const res = await fetch(upstream, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) {
      return jsonResponse({ translatedText: '' }, res.status);
    }
    const json = (await res.json()) as Array<Array<[string]>>;
    const translatedText = Array.isArray(json?.[0])
      ? json[0].map((seg) => seg[0] ?? '').join('')
      : '';
    return jsonResponse({ translatedText }, 200);
  } catch {
    return jsonResponse({ error: 'translate failed' }, 500);
  }
}
