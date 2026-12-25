// Worker: paints an example soil surface and sends it back as a bitmap. Same soil, same picture every time.
const palettes = { Loam: [74, 48, 32], Clay: [150, 88, 56], Sand: [206, 170, 118], Peat: [44, 32, 26] };

const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function paint(ctx, name) {
  const { width: w, height: h } = ctx.canvas, rand = seeded(name.length * 7919 + name.charCodeAt(0));
  const base = palettes[name];
  const tone = (d, a = 1) => `rgb(${base.map((c) => Math.max(0, Math.min(255, c + d))).join(' ')} / ${a})`;

  if (name === 'Clay') {
    // Dried plates: each pixel belongs to its nearest seed, and the gap between two seeds is a crack.
    const seeds = Array.from({ length: 34 }, () => [rand() * w, rand() * h, (rand() - 0.5) * 34]);
    const img = ctx.createImageData(w, h);
    const bendX = Float64Array.from({ length: h }, (_, y) => Math.sin(y / 17) * 5 + Math.sin(y / 5) * 1.5);
    const bendY = Float64Array.from({ length: w }, (_, x) => Math.sin(x / 19) * 5 + Math.sin(x / 6) * 1.5);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + bendX[y], py = y + bendY[x];
      let a = 1e9, b = 1e9, shade = 0;
      for (const [sx, sy, sd] of seeds) {
        const d = (px - sx) ** 2 + (py - sy) ** 2;
        if (d < a) { b = a; a = d; shade = sd; } else if (d < b) b = d;
      }
      const gap = Math.sqrt(b) - Math.sqrt(a), d = gap < 5 ? -95 + gap * 6 : shade + (rand() - 0.5) * 20 + (gap < 14 ? 14 - gap : 0) * -1.6;
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) img.data[i + c] = base[c] + d;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  ctx.fillStyle = tone(-18);
  ctx.fillRect(0, 0, w, h);
  const grains = { Loam: 9000, Sand: 26000, Peat: 2600 }[name];
  for (let i = 0; i < grains; i++) {
    const x = rand() * w, y = rand() * h, size = name === 'Sand' ? 0.6 + rand() * 1.3 : 1.5 + rand() ** 4 * (name === 'Loam' ? 9 : 7);
    const wave = name === 'Sand' ? Math.sin((y + Math.sin(x / 60) * 12) / 11) * 16 : 0;
    const crumb = (dx, dy, d) => {
      ctx.fillStyle = tone(d + wave);
      if (name === 'Sand') return ctx.fillRect(x - size, y - size, size * 2, size * 1.6); // too small to need a round shape
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, size, size * 0.78, x, 0, 7);
      ctx.fill();
    };
    const d = (rand() - 0.5) * 46;
    if (size > 3) crumb(size * 0.25, size * 0.35, -40);
    crumb(0, 0, d);
    if (size > 5) { ctx.fillStyle = tone(d + 26, 0.5); ctx.beginPath(); ctx.ellipse(x - size * 0.25, y - size * 0.3, size * 0.5, size * 0.3, x, 0, 7); ctx.fill(); }
  }
  // Roots and fibres
  for (let i = 0; i < { Loam: 26, Sand: 0, Peat: 420 }[name]; i++) {
    const x = rand() * w, y = rand() * h, a = rand() * 6.28, l = 14 + rand() * 46;
    ctx.strokeStyle = tone(40 + rand() * 50, 0.55);
    ctx.lineWidth = 0.6 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + rand() * 14, y + Math.sin(a) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
}

onmessage = ({ data: name }) => {
  const canvas = new OffscreenCanvas(560, 340);
  paint(canvas.getContext('2d', { willReadFrequently: true }), name); // CPU drawing: thousands of tiny shapes
  const bitmap = canvas.transferToImageBitmap();
  postMessage({ name, bitmap }, [bitmap]);
};
