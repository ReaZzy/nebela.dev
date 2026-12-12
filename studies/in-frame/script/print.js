let pathHeights = null,
  rim = null;
function mountainPrint(photo, region, skyline, wording, W, H, cfg) {
  const factor = Math.min(2.5, 3400 / W),
    w = Math.ceil(W * factor),
    h = Math.ceil(H * factor);
  const hi = draw(w, h),
    small = draw(Math.round(w / 14), Math.round(h / 14));
  hi.imageSmoothingQuality = "high";
  hi.drawImage(photo, ...region, 0, 0, w, h);
  small.imageSmoothingQuality = "high";
  small.drawImage(hi.canvas, 0, 0, small.canvas.width, small.canvas.height);
  const soft = draw(w, h);
  soft.drawImage(small.canvas, 0, 0, w, h);
  const src = hi.getImageData(0, 0, w, h),
    a = src.data,
    local = soft.getImageData(0, 0, w, h).data;
  const edge = new Float32Array(w);
  const [top, bottom] = cfg.levels;
  const theme = root.classList.contains("light");
  const floorAt = (x, y) => (y * w + x) * 4;
  const luma = (pixels, k) => pixels[k] * 0.26 + pixels[k + 1] * 0.63 + pixels[k + 2] * 0.11;
  const topLimit = [149, 170, 188][pick];
  const bands = new Uint8ClampedArray(w * h);
  for (let x = 0; x < w; x++) {
    let y = 0;
    if (pick === 1 || pick > 2) y = Math.round((skyline[((x / w) * W) | 0] * h) / H);
    else {
      for (; y < h - 5; y++) {
        const i = floorAt(x, y);
        if (
          luma(a, i) < topLimit - 3 &&
          luma(a, i + w * 8) < topLimit - 6 &&
          luma(a, i + w * 16) < topLimit - 6
        )
          break;
      }
    }
    edge[x] = clamp(y, 0, h - 2);
  }
  const softEdge = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -3; k <= 3; k++) sum += edge[clamp(x + k, 0, w - 1)];
    softEdge[x] = 0.72 * edge[x] + (0.28 * sum) / 7;
  }
  const raw = new Array(W);
  for (let x = 0; x < W; x++) raw[x] = (softEdge[Math.floor((x * w) / W)] * H) / h;
  // Ease the steep, near-vertical ice edges into a silhouette the feet can follow.
  if (pick === 3 || pick === 4 || pick === 1) {
    const shallow = Float32Array.from(raw),
      deep = Float32Array.from(raw),
      limit = pick === 3 ? 0.675 : 0.745;
    for (let i = 1; i < W; i++) {
      shallow[i] = Math.min(shallow[i], shallow[i - 1] + limit);
      deep[i] = Math.max(deep[i], deep[i - 1] - limit);
    }
    for (let i = W - 2; i >= 0; i--) {
      shallow[i] = Math.min(shallow[i], shallow[i + 1] + limit);
      deep[i] = Math.max(deep[i], deep[i + 1] - limit);
    }
    for (let i = 0; i < W; i++) raw[i] = (shallow[i] + deep[i]) * 0.5;
    for (let x = 0; x < w; x++) {
      const k = (x / w) * W,
        b = Math.floor(k);
      softEdge[x] = (mix(raw[b], raw[Math.min(W - 1, b + 1)], k - b) * h) / H;
    }
  }
  rim = raw;
  pathHeights = ground(raw, W, H);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let n = y * w + x,
        k = 4 * n,
        f = softEdge[x],
        depth = y - f;
      if (depth < -1) {
        a[k + 3] = 0;
        continue;
      }
      const l = luma(a, k),
        avg = luma(local, k);
      let t = clamp((top - l + (avg - l) * 0.86) / (top - bottom));
      if (pick === 3)
        t =
          l < 133
            ? clamp(0.17 + (l - 67) / 235 + (l - avg) * 0.009)
            : clamp(0.38 + (l - 146) / 114 + (l - avg) * 0.013);
      if (pick === 4) t = clamp(0.09 + (224 - l) / 204 + (avg - l) * 0.012);
      if (pick === 1) t = clamp((175 - l + (avg - l) * 0.51) / 144);
      t = clamp((t - 0.36) * 1.34 + 0.355);
      const rim = depth < 1.6 * factor ? clamp(1 - depth / (1.6 * factor)) : 0;
      const lines = clamp(Math.abs(l - avg) * 0.018);
      const v = clamp(0.035 + 0.89 * t + lines * 0.09);
      bands[n] = v * 255;
      const light = clamp(0.018 + 0.724 * Math.pow(v, 2.12) + lines * 0.162 + 0.54 * rim);
      a[k] = theme ? 5 : Math.round(35 + 104 * light);
      a[k + 1] = theme ? 75 : Math.round(132 + 110 * light);
      a[k + 2] = theme ? 45 : Math.round(87 + 95 * light);
      a[k + 3] = Math.round(255 * light * clamp(depth + 1));
    }
  hi.putImageData(src, 0, 0);
  const em = clamp(W * 0.0051, 3.8, 5.75) * factor,
    dx = em * 0.602,
    dy = em * 1.01;
  const tale = wording.replace(/\s+/g, " ").trim() + "  ";
  hi.textBaseline = "middle";
  hi.textAlign = "center";
  const ink = theme ? ["#286647", "#06653a", "#003d21"] : ["#7cdeb2", "#a5f5c2", "#d5ffd9"];
  const pages = [[], [], []];
  let z = 0;
  for (let y = dy * 0.47; y < h; y += dy) {
    for (let x = dx * 0.5; x < w; x += dx) {
      if (y < softEdge[x | 0] - dy * 0.28) continue;
      let c = tale[z++ % tale.length];
      if (c === " ") continue;
      const i = Math.floor(y) * w + Math.floor(x),
        q = clamp(i + w * 2, 0, w * h - 1);
      const lum = (bands[i] * 2 + bands[q] + bands[Math.max(0, i - w * 2)]) / 1020;
      const level = lum < 0.29 ? 0 : lum < 0.6 ? 1 : 2;
      pages[level].push([x, y, c, clamp(0.235 + 1.035 * lum)]);
    }
  }
  pages.forEach((ls, i) => {
    hi.font = [500, 630, 790][i] + " " + em.toFixed(2) + "px GMono,monospace";
    hi.fillStyle = ink[i];
    for (const [x, y, c, a] of ls) {
      hi.globalAlpha = a;
      hi.fillText(c, x, y);
    }
  });
  hi.globalAlpha = 1;
  return hi.canvas;
}
function ground(raw, w, h) {
  const result = new Float32Array(w),
    r = Math.max(3, Math.floor(w * 0.009));
  for (let i = 0; i < w; i++) {
    let sum = 0,
      weight = 0;
    for (let j = -r; j <= r; j++) {
      const v = r + 1 - Math.abs(j);
      sum += v * raw[clamp(i + j, 0, w - 1)];
      weight += v;
    }
    result[i] = clamp((0.65 * sum) / weight + 0.35 * raw[i] + 1.4, 0.05 * h, 0.94 * h);
  }
  for (let i = 1; i < w; i++) result[i] = Math.max(result[i], result[i - 1] - 0.62);
  for (let i = w - 2; i >= 0; i--) result[i] = Math.max(result[i], result[i + 1] - 0.62);
  return result;
}
