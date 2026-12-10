// Find the outer frame of the question table on a rendered page (greyscale, any width ~1000px).
// Searches long straight near-vertical lines over a range of tilts, so it tolerates
// shift, scale and slight rotation (about +-3 degrees) of a scan.
function findFrame(gray, W, H) {
  const wide = new Uint8Array(W * H); // dark pixels, widened by 1px to each side
  for (let y = 0; y < H; y++)
    for (let x = 1; x < W - 1; x++)
      if (gray[y * W + x - 1] < 170 || gray[y * W + x] < 170 || gray[y * W + x + 1] < 170) wide[y * W + x] = 1;
  const found = [];
  for (let t = -26; t <= 26; t++) {
    const slope = t * 0.002;
    for (let x0 = Math.round(W * 0.04); x0 < W * 0.97; x0++) {
      let start = -1, last = -1, best = null, count = 0;
      for (let y = 0; y < H; y++) {
        const x = Math.round(x0 + slope * (y - H / 2));
        if (x < 0 || x >= W || !wide[y * W + x]) continue;
        if (last < 0 || y - last > 6) { start = y; count = 0; }
        last = y; count++;
        if (y - start > H * 0.45 && (!best || count > best.count)) best = { count, top: start, bottom: y };
      }
      if (best) {
        const at = y => [x0 + slope * (y - H / 2), y];
        found.push({ x: x0, count: best.count, top: at(best.top), bottom: at(best.bottom) });
      }
    }
  }
  if (!found.length) return null;
  const xs = found.map(f => f.x), lo = Math.min(...xs), hi = Math.max(...xs);
  if (hi - lo < W / 2) return null;
  const strongest = list => list.reduce((a, b) => b.count > a.count ? b : a);
  // least-squares fit through the middle of the dark pixels, for sub-pixel accuracy
  function fit({ top, bottom }) {
    const pts = [], slope = (bottom[0] - top[0]) / (bottom[1] - top[1]);
    for (let y = top[1]; y <= bottom[1]; y++) {
      const guess = Math.round(top[0] + slope * (y - top[1]));
      let sum = 0, n = 0;
      for (let x = guess - 2; x <= guess + 2; x++) if (gray[y * W + x] < 170) { sum += x; n++; }
      if (n && n < 5) pts.push([sum / n, y]); // five dark pixels: a crossing rule, skip
    }
    const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const k = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[1] - my) ** 2, 0);
    const at = y => [Math.round((mx + k * (y - my)) * 10) / 10, y];
    return [at(top[1]), at(bottom[1])];
  }
  const l = fit(strongest(found.filter(f => f.x - lo < 20))), r = fit(strongest(found.filter(f => hi - f.x < 20)));
  return [l[0], r[0], l[1], r[1]]; // TL, TR, BL, BR
}
if (typeof module !== 'undefined') module.exports = findFrame;
