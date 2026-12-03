/**
 * Deterministic verification QR SVG matrix & certificate helpers.
 */

export function renderVerifyQrSvg(code, size = 96) {
  const n = 21;
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r, c) => {
    const inBox = (br, bc) => r >= br && r < br + 7 && c >= bc && c < bc + 7;
    return inBox(0, 0) || inBox(0, n - 7) || inBox(n - 7, 0);
  };

  const finderCell = (r, c, br, bc) => {
    const lr = r - br;
    const lc = c - bc;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  const rects = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let dark = false;
      if (r < 7 && c < 7) dark = finderCell(r, c, 0, 0);
      else if (r < 7 && c >= n - 7) dark = finderCell(r, c, 0, n - 7);
      else if (r >= n - 7 && c < 7) dark = finderCell(r, c, n - 7, 0);
      else if (!isFinder(r, c)) {
        const bit = ((hash >>> ((r * 7 + c * 13) % 24)) ^ (r * 31 + c * 17)) & 1;
        dark = bit === 1;
      }
      if (dark) {
        rects.push(`<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#080c11" />`);
      }
    }
  }

  return `
    <svg viewBox="0 0 ${n + 2} ${n + 2}" width="${size}" height="${size}" class="rounded-lg bg-white p-1.5" role="img" aria-label="QR code for ${code}">
      <rect width="${n + 2}" height="${n + 2}" fill="#ffffff" />
      ${rects.join('')}
    </svg>
  `;
}
