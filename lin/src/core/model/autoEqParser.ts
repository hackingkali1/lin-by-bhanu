import { EQ_BAND_FREQUENCIES_HZ, EQ_MAX_GAIN_DB, EQ_MIN_GAIN_DB } from './constants';
import type { EqualizerProfile } from './types';

interface ParametricBand {
  type: 'PK' | 'LS' | 'HS' | 'LSC' | 'HSC';
  freqHz: number;
  gainDb: number;
  q: number;
}

function clampGain(v: number): number {
  return Math.max(EQ_MIN_GAIN_DB, Math.min(EQ_MAX_GAIN_DB, Number(v.toFixed(1))));
}

function interpolateLogFreq(points: Array<[number, number]>, targetFreq: number): number {
  if (points.length === 0) return 0;
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  if (targetFreq <= sorted[0][0]) return sorted[0][1];
  if (targetFreq >= sorted[sorted.length - 1][0]) return sorted[sorted.length - 1][1];
  const logTarget = Math.log10(targetFreq);
  for (let i = 0; i < sorted.length - 1; i++) {
    const [f1, g1] = sorted[i];
    const [f2, g2] = sorted[i + 1];
    if (targetFreq >= f1 && targetFreq <= f2) {
      const l1 = Math.log10(Math.max(1, f1));
      const l2 = Math.log10(Math.max(1, f2));
      const t = l2 === l1 ? 0 : (logTarget - l1) / (l2 - l1);
      return g1 + (g2 - g1) * t;
    }
  }
  return 0;
}

function biquadMagnitudeDb(band: ParametricBand, freqHz: number, sampleRate = 48000): number {
  const w0 = (2 * Math.PI * band.freqHz) / sampleRate;
  const w = (2 * Math.PI * freqHz) / sampleRate;
  const A = Math.pow(10, band.gainDb / 40);
  const sinW0 = Math.sin(w0);
  const cosW0 = Math.cos(w0);
  const alpha = sinW0 / (2 * Math.max(0.1, band.q));

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (band.type === 'PK') {
    b0 = 1 + alpha * A;
    b1 = -2 * cosW0;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW0;
    a2 = 1 - alpha / A;
  } else if (band.type === 'LS' || band.type === 'LSC') {
    const sqA = Math.sqrt(A);
    b0 = A * (A + 1 - (A - 1) * cosW0 + 2 * sqA * alpha);
    b1 = 2 * A * (A - 1 - (A + 1) * cosW0);
    b2 = A * (A + 1 - (A - 1) * cosW0 - 2 * sqA * alpha);
    a0 = A + 1 + (A - 1) * cosW0 + 2 * sqA * alpha;
    a1 = -2 * (A - 1 + (A + 1) * cosW0);
    a2 = A + 1 + (A - 1) * cosW0 - 2 * sqA * alpha;
  } else {
    const sqA = Math.sqrt(A);
    b0 = A * (A + 1 + (A - 1) * cosW0 + 2 * sqA * alpha);
    b1 = -2 * A * (A - 1 + (A + 1) * cosW0);
    b2 = A * (A + 1 + (A - 1) * cosW0 - 2 * sqA * alpha);
    a0 = A + 1 - (A - 1) * cosW0 + 2 * sqA * alpha;
    a1 = 2 * (A - 1 - (A + 1) * cosW0);
    a2 = A + 1 - (A - 1) * cosW0 - 2 * sqA * alpha;
  }

  const cosW = Math.cos(w);
  const sinW = Math.sin(w);
  const cos2W = Math.cos(2 * w);
  const sin2W = Math.sin(2 * w);

  const numRe = b0 + b1 * cosW + b2 * cos2W;
  const numIm = -b1 * sinW - b2 * sin2W;
  const denRe = a0 + a1 * cosW + a2 * cos2W;
  const denIm = -a1 * sinW - a2 * sin2W;

  const numSq = numRe * numRe + numIm * numIm;
  const denSq = Math.max(1e-12, denRe * denRe + denIm * denIm);
  return 10 * Math.log10(Math.max(1e-12, numSq / denSq));
}

export function parseAutoEqProfile(
  rawText: string,
  name: string,
  id = `autoeq_${Date.now()}`
): EqualizerProfile | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  let preampDb = 0;
  const preampMatch = trimmed.match(/Preamp:\s*(-?\d+(?:\.\d+)?)\s*dB/i);
  if (preampMatch) {
    preampDb = clampGain(parseFloat(preampMatch[1]));
  }

  // 1. GraphicEQ: f1 g1; f2 g2; ...
  const graphicLine = trimmed
    .split(/\r?\n/)
    .find((line) => line.toLowerCase().includes('graphiceq:'));
  if (graphicLine) {
    const payload = graphicLine.split(/graphiceq:/i)[1] ?? '';
    const points: Array<[number, number]> = [];
    for (const pair of payload.split(';')) {
      const m = pair.trim().match(/(\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/);
      if (m) {
        points.push([parseFloat(m[1]), parseFloat(m[2])]);
      }
    }
    if (points.length >= 2) {
      const bandGainsDb = EQ_BAND_FREQUENCIES_HZ.map((hz) =>
        clampGain(interpolateLogFreq(points, hz))
      );
      return {
        id,
        name: name.trim() || 'Imported AutoEQ',
        bandGainsDb,
        preampDb,
        isBuiltIn: false,
      };
    }
  }

  // 2. EqualizerAPO Parametric Filter lines
  const filterRegex =
    /Filter\s+\d+:\s+ON\s+(PK|LS|HS|LSC|HSC)\s+Fc\s+(\d+(?:\.\d+)?)\s*Hz\s+Gain\s+(-?\d+(?:\.\d+)?)\s*dB(?:\s+Q\s+(\d+(?:\.\d+)?))?/gi;
  const bands: ParametricBand[] = [];
  let match: RegExpExecArray | null;
  while ((match = filterRegex.exec(trimmed)) !== null) {
    bands.push({
      type: match[1].toUpperCase() as ParametricBand['type'],
      freqHz: parseFloat(match[2]),
      gainDb: parseFloat(match[3]),
      q: match[4] ? parseFloat(match[4]) : 1.41,
    });
  }

  if (bands.length > 0) {
    const bandGainsDb = EQ_BAND_FREQUENCIES_HZ.map((hz) => {
      const totalDb = bands.reduce((acc, b) => acc + biquadMagnitudeDb(b, hz), 0);
      return clampGain(totalDb);
    });
    return {
      id,
      name: name.trim() || 'Imported AutoEQ',
      bandGainsDb,
      preampDb,
      isBuiltIn: false,
    };
  }

  return null;
}
