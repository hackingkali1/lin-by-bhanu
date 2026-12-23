import type { TrackArtworkPalette } from '../model/types';

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function circularHueDistance(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

const DEFAULT_PALETTE: TrackArtworkPalette = {
  colors: ['#00FF00', '#F9721F', '#183828'],
  brightestAccent: '#00FF00',
};

const paletteCache = new Map<string, TrackArtworkPalette>();

/**
 * Port of AlbumColorExtractor using an offscreen HTML5 Canvas.
 * Samples scaled artwork pixels into 24-degree hue buckets to compute dominant
 * palette blobs and brightestAccent for AnimatedAmbientCanvas & UI highlights.
 */
export async function extractArtworkPalette(
  artworkUrl?: string | null,
  fallbackAccent = '#00FF00'
): Promise<TrackArtworkPalette> {
  if (!artworkUrl) {
    return { colors: [fallbackAccent, '#F9721F', '#112218'], brightestAccent: fallbackAccent };
  }
  const cached = paletteCache.get(artworkUrl);
  if (cached) return cached;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = artworkUrl;
    });

    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return DEFAULT_PALETTE;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    interface Cluster {
      hueSum: number;
      sSum: number;
      lSum: number;
      weight: number;
    }
    const buckets = new Map<number, Cluster>();
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;
      const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (s < 0.14 || l < 0.08 || l > 0.94) continue;
      const bucket = Math.floor(h / 24);
      const w = s * (1 - Math.abs(l - 0.55));
      const c = buckets.get(bucket) ?? { hueSum: 0, sSum: 0, lSum: 0, weight: 0 };
      c.hueSum += h * w;
      c.sSum += s * w;
      c.lSum += l * w;
      c.weight += w;
      buckets.set(bucket, c);
    }

    const clusters = Array.from(buckets.values())
      .map((c) => ({
        hue: c.hueSum / c.weight,
        avgS: c.sSum / c.weight,
        avgL: c.lSum / c.weight,
        weight: c.weight,
      }))
      .sort((a, b) => b.weight - a.weight);

    if (clusters.length === 0) {
      return { colors: [fallbackAccent, '#444444'], brightestAccent: fallbackAccent };
    }

    const picked: typeof clusters = [];
    for (const c of clusters) {
      if (picked.every((p) => circularHueDistance(p.hue, c.hue) >= 28)) {
        picked.push(c);
        if (picked.length >= 4) break;
      }
    }

    const colors = picked.map((c) =>
      hslToHex(c.hue, Math.min(0.95, Math.max(0.55, c.avgS)), Math.min(0.68, Math.max(0.38, c.avgL)))
    );
    const brightestCluster = [...picked].sort(
      (a, b) => b.avgS * 0.65 + b.avgL * 0.35 - (a.avgS * 0.65 + a.avgL * 0.35)
    )[0];
    const brightestAccent = hslToHex(
      brightestCluster.hue,
      Math.min(0.98, Math.max(0.75, brightestCluster.avgS)),
      Math.min(0.64, Math.max(0.5, brightestCluster.avgL))
    );

    const result: TrackArtworkPalette = { colors, brightestAccent };
    paletteCache.set(artworkUrl, result);
    return result;
  } catch {
    return DEFAULT_PALETTE;
  }
}
