import { STATS_RANGE_LABELS } from '../core/model/constants';
import { formatDurationMs } from '../core/model/libraryUtils';
import type {
  AlbumDetail,
  ArtistDetail,
  ListeningStatsSummary,
  PlaylistDetail,
  PlaylistSummary,
  Track,
} from '../core/model/types';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function loadArtImage(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('load err'));
      img.src = url;
    });
  } catch {
    return null;
  }
}

function drawCardBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accentColor: string
): void {
  ctx.fillStyle = '#0A0A0D';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w * 0.85, h * 0.15, 20, w * 0.85, h * 0.15, w * 0.85);
  grad.addColorStop(0, `${accentColor}38`);
  grad.addColorStop(1, 'rgba(10,10,13,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, w - 56, h - 56);
}

async function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('toBlob failed'));
    }, 'image/png');
  });
}

export async function renderMediaCardBlob(opts: {
  eyebrow: string;
  title: string;
  subtitle: string;
  meta: string;
  thumbnailUrl?: string | null;
  accentColor: string;
}): Promise<Blob> {
  const w = 1080;
  const h = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  drawCardBase(ctx, w, h, opts.accentColor);

  ctx.fillStyle = '#E85D04';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('LIN', 72, 92);

  ctx.fillStyle = '#999999';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText(opts.eyebrow.toUpperCase(), 144, 92);

  const img = await loadArtImage(opts.thumbnailUrl);
  const artSize = 760;
  const artX = (w - artSize) / 2;
  const artY = 160;
  ctx.fillStyle = '#1D1E24';
  ctx.fillRect(artX, artY, artSize, artSize);
  if (img) {
    ctx.drawImage(img, artX, artY, artSize, artSize);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(artX, artY, artSize, artSize);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '300 54px system-ui, sans-serif';
  const titleLines = wrapText(ctx, opts.title, w - 160).slice(0, 2);
  let y = 1010;
  for (const line of titleLines) {
    ctx.fillText(line, 80, y);
    y += 66;
  }

  ctx.fillStyle = '#B3B3B3';
  ctx.font = '400 32px system-ui, sans-serif';
  ctx.fillText(opts.subtitle.slice(0, 48), 80, y + 18);

  ctx.fillStyle = opts.accentColor;
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText(opts.meta.toUpperCase(), 80, h - 76);

  ctx.fillStyle = '#666666';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText('LIN · MUSIC CLIENT', w - 310, h - 76);

  return canvasToBlob(canvas);
}

export async function renderLyricsCardBlob(opts: {
  track: Track;
  selectedLines: string[];
  romanizedLines?: string[];
  accentColor: string;
}): Promise<Blob> {
  const w = 1080;
  const h = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  drawCardBase(ctx, w, h, opts.accentColor);

  ctx.fillStyle = '#E85D04';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('LIN', 72, 92);
  ctx.fillStyle = '#999999';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText('LYRICS CARD', 144, 92);

  // Header track
  const img = await loadArtImage(opts.track.thumbnailUrl);
  ctx.fillStyle = '#1D1E24';
  ctx.fillRect(72, 145, 110, 110);
  if (img) ctx.drawImage(img, 72, 145, 110, 110);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 32px system-ui, sans-serif';
  ctx.fillText(opts.track.title.slice(0, 34), 206, 192);
  ctx.fillStyle = '#999999';
  ctx.font = '400 26px system-ui, sans-serif';
  ctx.fillText(opts.track.artists.map((a) => a.name).join(', ').slice(0, 42), 206, 234);

  // Lyric lines
  let y = 370;
  const lines = opts.selectedLines.slice(0, 6);
  lines.forEach((line, idx) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '300 44px system-ui, sans-serif';
    const wrapped = wrapText(ctx, line, w - 150);
    for (const wl of wrapped) {
      if (y > h - 180) break;
      ctx.fillText(wl, 72, y);
      y += 56;
    }
    const rom = opts.romanizedLines?.[idx];
    if (rom && y < h - 170) {
      ctx.fillStyle = opts.accentColor;
      ctx.font = '400 24px system-ui, sans-serif';
      ctx.fillText(rom.slice(0, 56), 72, y - 6);
      y += 38;
    }
    y += 22;
  });

  ctx.fillStyle = '#666666';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText('♫ LIN · MUSIC', 72, h - 72);

  return canvasToBlob(canvas);
}

export async function renderStatsCardBlob(
  summary: ListeningStatsSummary,
  accentColor: string
): Promise<Blob> {
  const w = 1080;
  const h = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  drawCardBase(ctx, w, h, accentColor);

  ctx.fillStyle = '#E85D04';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('LIN', 72, 92);
  ctx.fillStyle = '#999999';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText(`LISTENING STATS · ${STATS_RANGE_LABELS[summary.range].label.toUpperCase()}`, 144, 92);

  const mins = Math.floor(summary.totalListenedMs / 60000);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  const timeText = hrs > 0 ? `${hrs}h ${remMins}m` : `${remMins}m`;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '300 96px system-ui, sans-serif';
  ctx.fillText(timeText, 72, 235);

  ctx.fillStyle = '#B3B3B3';
  ctx.font = '400 28px system-ui, sans-serif';
  ctx.fillText(
    `${summary.totalPlays} plays · ${summary.uniqueArtists} artists · ${summary.activeStreakDays}d streak`,
    72,
    290
  );

  // Hourly rhythm bars
  ctx.fillStyle = accentColor;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('HOURLY RHYTHM', 72, 370);
  const maxHr = Math.max(1, ...summary.hourlyMs);
  const barAreaW = w - 144;
  const barW = Math.floor(barAreaW / 24) - 4;
  summary.hourlyMs.forEach((ms, hr) => {
    const bh = Math.max(4, Math.round((ms / maxHr) * 120));
    const bx = 72 + hr * (barW + 4);
    const by = 520 - bh;
    ctx.fillStyle = hr === summary.peakHourOfDay ? '#E85D04' : accentColor;
    ctx.fillRect(bx, by, barW, bh);
  });

  // Top Artists
  ctx.fillStyle = '#999999';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('TOP ARTISTS', 72, 600);
  let y = 650;
  summary.topArtists.slice(0, 4).forEach((a, i) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '400 32px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${a.name}`, 72, y);
    ctx.fillStyle = '#888888';
    ctx.font = '400 24px system-ui, sans-serif';
    ctx.fillText(`${a.playCount} plays`, 720, y);
    y += 56;
  });

  // Top Tracks
  ctx.fillStyle = '#999999';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('TOP TRACKS', 72, 920);
  y = 970;
  summary.topTracks.slice(0, 4).forEach((t, i) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '400 30px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${t.track.title.slice(0, 28)}`, 72, y);
    ctx.fillStyle = '#888888';
    ctx.font = '400 24px system-ui, sans-serif';
    ctx.fillText(`${t.playCount}x`, 760, y);
    y += 54;
  });

  ctx.fillStyle = '#666666';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText('LIN · PERSONAL LISTENING REPORT', 72, h - 72);

  return canvasToBlob(canvas);
}

export async function shareOrDownloadBlob(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ title, text, files: [file] });
      return 'shared';
    } catch {
      // User cancelled or blocked; fall back to download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

export async function shareTextOrCopy(title: string, text: string): Promise<'shared' | 'copied'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      // Fall back to clipboard
    }
  }
  await navigator.clipboard?.writeText(text);
  return 'copied';
}

export function trackShareUrl(videoId: string, atMs?: number): string {
  const base = `https://music.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  if (atMs && atMs > 1000) return `${base}&t=${Math.floor(atMs / 1000)}`;
  return base;
}

export function trackCardMeta(track: Track, atMs?: number): string {
  if (atMs && atMs > 1000) {
    return `TRACK · AT ${formatDurationMs(atMs)}`;
  }
  return `TRACK · ${formatDurationMs(track.durationMs)}`;
}

export function albumCardMeta(album: AlbumDetail): string {
  return `${album.isEpOrSingle ? 'EP / SINGLE' : 'ALBUM'} · ${album.tracks.length} TRACKS`;
}

export function artistCardMeta(artist: ArtistDetail): string {
  return `ARTIST${artist.subscriberCount ? ` · ${artist.subscriberCount}` : ''}`;
}

export function playlistCardMeta(pl: PlaylistDetail | PlaylistSummary): string {
  const count = 'tracks' in pl ? pl.tracks.length : (pl.trackCount ?? 0);
  return `PLAYLIST · ${count} TRACKS`;
}
