/** Periodic displaced light rays. Energy gathers along the folds in their projection. */
export function createCausticLightCanvas(): HTMLCanvasElement {
  const n = 512;
  const size = n * n;
  const a = new Float32Array(size);
  const b = new Float32Array(size);
  const c = new Float32Array(size);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d")!;
  const im = ctx.createImageData(n, n);

  let seed = 76201;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const octaves: ReadonlyArray<readonly [number, number]> = [
    [4, 1.15],
    [8, 0.58],
    [16, 0.244],
    [32, 0.051],
    [64, 0.008],
  ];

  for (const [grid, amplitude] of octaves) {
    const vals = Float32Array.from({ length: grid * grid }, () => rnd() - 0.5);
    for (let i = 0; i < size; i++) {
      const x = ((i % n) * grid) / n;
      const y = ((i >> 9) * grid) / n;
      const xi = x | 0;
      const yi = y | 0;
      const smooth = (f: number) => f * f * (3 - 2 * f);
      const fx = smooth(x - xi);
      const fy = smooth(y - yi);
      const v = (dx: number, dy: number) => vals[((yi + dy) % grid) * grid + ((xi + dx) % grid)];
      a[i] +=
        amplitude *
        ((v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) +
          (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy);
    }
  }

  const id = (x: number, y: number) => (x & 511) + ((y & 511) << 9);

  for (let i = 0; i < size; i++) {
    const x = i % n;
    const y = i >> 9;
    const dx = (a[id(x + 2, y)] - a[id(x - 2, y)]) * 355;
    const dy = (a[id(x, y + 2)] - a[id(x, y - 2)]) * 355;
    // Rotate the individual wave components to break up the sampling grid.
    b[i] = dx + 6 * Math.cos(0.123 * x + 0.074 * y + 3 * a[i]) + 2.4 * Math.cos(0.074 * x - 0.23 * y + 6 * a[i]);
    c[i] = dy + 3.6 * Math.cos(0.123 * x + 0.074 * y + 3 * a[i]) - 7.5 * Math.cos(0.074 * x - 0.23 * y + 6 * a[i]);
    im.data[4 * i + 1] = 128 + b[i] * 5.2;
    im.data[4 * i + 2] = 128 + c[i] * 5.2;
    im.data[4 * i + 3] = 255;
  }

  a.fill(0);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = id(x, y);
      const j = id(x + 1, y);
      const k = id(x, y + 1);
      const l = id(x + 1, y + 1);
      for (let sy = 0; sy < 4; sy++) {
        const u = sy * 0.25;
        const dx = b[i] * (1 - u) + b[k] * u;
        const dy = c[i] * (1 - u) + c[k] * u;
        const fx = b[j] * (1 - u) + b[l] * u - dx + 1;
        const fy = c[j] * (1 - u) + c[l] * u - dy;
        for (let sx = 0; sx < 4; sx++) {
          const X = x + dx + sx * 0.25 * fx + 512;
          const Y = y + u + dy + sx * 0.25 * fy + 512;
          const ix = X | 0;
          const iy = Y | 0;
          const wx = X - ix;
          const wy = Y - iy;
          a[id(ix, iy)] += (1 - wx) * (1 - wy);
          a[id(ix + 1, iy)] += wx * (1 - wy);
          a[id(ix, iy + 1)] += (1 - wx) * wy;
          a[id(ix + 1, iy + 1)] += wx * wy;
        }
      }
    }
  }

  for (let i = 0; i < size; i++) {
    im.data[4 * i] = Math.pow(a[i] / 16, 1.28) * 31;
  }

  ctx.putImageData(im, 0, 0);
  return canvas;
}
