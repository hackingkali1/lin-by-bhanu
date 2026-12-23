/**
 * Deterministic high-contrast brutalist/minimalist SVG cover art generator.
 * Produces same-origin data URIs so HTML5 Canvas (AlbumColorExtractor &
 * LinShareCardRenderer) reads pixels with zero CORS tainting and offline mode
 * always renders crisp artwork.
 */
export function generateCoverDataUrl(
  seed: string,
  accentHex: string,
  secondaryHex: string,
  label: string,
  variant: 'grid' | 'rings' | 'bars' | 'mono' = 'grid'
): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const n1 = Math.abs(hash) % 100;
  const n2 = Math.abs(hash >> 8) % 100;
  const safeLabel = label.replace(/[<>&"']/g, '').slice(0, 14).toUpperCase();

  let shapes = '';
  if (variant === 'rings') {
    const cx = 140 + (n1 % 120);
    const cy = 140 + (n2 % 120);
    shapes = `
      <circle cx="${cx}" cy="${cy}" r="165" fill="none" stroke="${accentHex}" stroke-width="2" opacity="0.85"/>
      <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="${secondaryHex}" stroke-width="18" opacity="0.55"/>
      <circle cx="${cx}" cy="${cy}" r="64" fill="${accentHex}" opacity="0.9"/>
      <rect x="28" y="28" width="344" height="344" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>
    `;
  } else if (variant === 'bars') {
    for (let i = 0; i < 8; i++) {
      const h = 70 + (((hash >> (i * 3)) & 0x3f) * 3.8);
      const x = 36 + i * 42;
      const col = i % 2 === 0 ? accentHex : secondaryHex;
      shapes += `<rect x="${x}" y="${360 - h}" width="32" height="${h}" fill="${col}" opacity="${i % 3 === 0 ? '0.92' : '0.45'}"/>`;
    }
  } else if (variant === 'mono') {
    shapes = `
      <polygon points="0,400 ${120 + n1 * 2},0 400,0 400,400" fill="${secondaryHex}" opacity="0.32"/>
      <rect x="${40 + (n1 % 80)}" y="${40 + (n2 % 80)}" width="210" height="210" fill="${accentHex}" opacity="0.88"/>
      <rect x="${120 + (n2 % 70)}" y="${130 + (n1 % 60)}" width="160" height="160" fill="#0B0A0A" stroke="#FFFFFF" stroke-width="2"/>
    `;
  } else {
    shapes = `
      <rect x="24" y="24" width="352" height="352" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1.5"/>
      <rect x="44" y="44" width="${130 + n1}" height="${130 + n2}" fill="${accentHex}" opacity="0.88"/>
      <rect x="${180 + (n1 % 50)}" y="${180 + (n2 % 50)}" width="150" height="150" fill="${secondaryHex}" opacity="0.72"/>
      <line x1="24" y1="200" x2="376" y2="200" stroke="#FFFFFF" stroke-width="1" opacity="0.28"/>
      <line x1="200" y1="24" x2="200" y2="376" stroke="#FFFFFF" stroke-width="1" opacity="0.28"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0B0A0A"/>
        <stop offset="100%" stop-color="#17171B"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#bg)"/>
    ${shapes}
    <rect x="24" y="340" width="352" height="36" fill="rgba(0,0,0,0.78)"/>
    <text x="36" y="364" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="16" font-weight="700" letter-spacing="2.5">${safeLabel}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
