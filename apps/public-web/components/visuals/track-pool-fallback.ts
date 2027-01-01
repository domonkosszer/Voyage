export interface TrackPoolFrameState {
  x: number;
  y: number;
  t: number;
  meters: number;
  swim: number;
  d: number;
  rate: number;
  k: number;
}

export interface TrackPoolRenderer {
  size: () => void;
  draw: (state: TrackPoolFrameState) => void;
  dispose: () => void;
}

/** 2D canvas software fallback when WebGL context creation fails. */
export function createFlatTrackPoolRenderer(
  canvas: HTMLCanvasElement,
  track: HTMLCanvasElement,
  lightCanvas: HTMLCanvasElement,
): TrackPoolRenderer {
  const ctx = canvas.getContext("2d");
  const tile = document.createElement("canvas");
  tile.width = tile.height = 1024;
  const g = tile.getContext("2d");
  const lightCtx = lightCanvas.getContext("2d");

  if (g && lightCtx) {
    const glow = lightCtx.getImageData(0, 0, 512, 512);
    for (let i = 0; i < glow.data.length; i += 4) {
      const v = glow.data[i];
      glow.data[i] = 5 + v * 0.93;
      glow.data[i + 1] = 130 + v;
      glow.data[i + 2] = 168 + v * 0.83;
    }
    lightCtx.putImageData(glow, 0, 0);
    for (let x = 0; x < 2; x++) {
      for (let y = 0; y < 2; y++) {
        g.drawImage(lightCanvas, 512 * x, 512 * y);
      }
    }
    g.fillStyle = "#042344";
    for (let i = 0; i < 5; i++) {
      g.fillRect(94 + 205 * i, 0, 17, 1024);
      g.fillRect(44 + 205 * i, 710, 117, 18);
    }
    g.fillStyle = "#06294c33";
    for (let i = 0; i < 60; i++) {
      g.fillRect((i * 1024) / 60, 0, 1.5, 1024);
      g.fillRect(0, (i * 1024) / 60, 1024, 1.5);
    }
  }

  return {
    size() {
      const cw = Math.max(1, canvas.clientWidth);
      const ch = Math.max(1, canvas.clientHeight);
      canvas.width = Math.min(1480, cw);
      canvas.height = Math.round((canvas.width * ch) / cw);
    },
    draw(s) {
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#050608";
      ctx.fillRect(0, 0, w, h);

      for (let isPool = 0; isPool < 2; isPool++) {
        if ((!isPool && s.d === 1) || (isPool && s.d === 0)) continue;
        const horizon = Math.round(h * (isPool ? 0.37 + 0.01 * Math.sin(s.swim) : 0.46));
        ctx.save();
        if (isPool) {
          ctx.beginPath();
          ctx.rect(0, h * (1 - s.d), w, h);
          ctx.clip();
          const grad = ctx.createLinearGradient(0, 0, 0, horizon);
          grad.addColorStop(0, "#1b83a3");
          grad.addColorStop(1, "#021e3e");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
          for (let j = 0; j < horizon; j += 2) {
            const z = h / (horizon - j);
            ctx.globalAlpha = 0.43 * Math.min(1, 5 / z);
            ctx.drawImage(
              lightCanvas,
              0,
              Math.floor((z * 85 + s.swim * 90 + 8 * Math.sin(j + s.t)) % 511),
              512,
              2,
              0,
              j,
              w,
              2,
            );
          }
        }
        const map = isPool ? tile : track;
        for (let j = horizon + 1; j < h; j += 2) {
          const v = (j - horizon) / h;
          const z = (isPool ? 1.27 : 1.04) / v;
          ctx.globalAlpha = Math.min(1, v * (isPool ? 3 : 6));
          const sy = map.width * (1 - (((z + (isPool ? s.swim : s.meters)) / (isPool ? 11 : 24.6)) % 1));
          const width = h * v * (isPool ? 6 : 9);
          const x =
            w * 0.5 -
            width * (isPool ? 0.5 : 0.355) +
            h * s.x * 0.06 +
            (isPool ? 0 : h * 0.2 * Math.exp(-v * 33));
          ctx.drawImage(
            map,
            0,
            sy,
            map.width,
            Math.min(map.width - sy, Math.max(1, (190 * z) / (j - horizon))),
            x,
            j,
            width,
            2,
          );
        }
        ctx.restore();
      }
    },
    dispose() {},
  };
}
