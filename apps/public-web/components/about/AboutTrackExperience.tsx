"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import "@/app/(site)/about/about-track.css";

const { cos, sin, PI, hypot, min, max, abs, floor } = Math;
const TAU = 2 * PI;
const clip = (x: number, l = 0, h = 1) => max(l, min(h, x));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const ease = (x: number) => {
  const c = clip(x);
  return c * c * (3 - 2 * c);
};

type Vec3 = [number, number, number];
const vadd = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const r = 1 / max(0.0001, hypot(a[0], a[1], a[2]));
  return [a[0] * r, a[1] * r, a[2] * r];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function createSurfaceTexture(rand: () => number) {
  const c = makeCanvas(4096, 512);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#dc3925";
  g.fillRect(0, 0, 4096, 512);
  g.fillStyle = "#f9f5ec";
  for (let i = 0; i < 5; i++) g.fillRect(0, i * 128 - 3.7, 4096, 7.4);
  g.fillRect(2120, 0, 8, 512);
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(2058, 64 + i * 128);
    g.rotate(PI * 0.5);
    g.font = '900 115px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.scale(0.94, 1.08);
    g.fillText(String(i + 1), 0, 0);
    g.restore();
    g.fillRect(1993, i * 128 + 18, 5, 92);
    g.fillRect(1290 + i * 70, i * 128, 5, 128);
    g.fillRect(2810 - i * 70, i * 128, 5, 128);
    for (let j = 0; j < 3; j++) {
      const s = 2505 + j * 18;
      const y = 128 * i + 2;
      g.fillRect(s, y, 5, 19);
    }
    for (let j = 0; j < 2; j++) {
      const s = 1640 + j * 649;
      const y = 128 * i + 66;
      g.beginPath();
      g.moveTo(s, y - 15);
      g.lineTo(s + 37, y);
      g.lineTo(s, y + 15);
      g.fill();
    }
  }
  for (let x = 360; x < 953; x += 126) {
    g.fillRect(x, 0, 5, 30);
    g.fillRect(x, 482, 5, 30);
  }
  g.fillRect(3340, 0, 8, 512);
  g.fillRect(750, 0, 8, 512);

  const pix = g.getImageData(0, 0, 4096, 512);
  const d = pix.data;
  for (let k = 0; k < d.length; k += 4) {
    const a = (rand() + rand() - 1) * 0.3 + (rand() < 0.068 ? -0.24 : 0);
    const r = d[k + 1] > 140 && rand() < 0.032;
    d[k] = (r ? 215 : d[k]) * (1 + a);
    d[k + 1] = (r ? 74 : d[k + 1]) * (1 + a * 1.5);
    d[k + 2] = (r ? 48 : d[k + 2]) * (1 + a * 1.6);
  }
  g.putImageData(pix, 0, 0);
  return c;
}

function createTrackRenderer(
  canvas: HTMLCanvasElement,
  tex: HTMLCanvasElement,
  data: Float32Array,
  indices: Uint16Array
) {
  const gl = canvas.getContext("webgl", {
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });
  if (!gl) return createCpuRenderer(canvas, tex, data, indices);

  const prog = gl.createProgram()!;
  const attach = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "Shader error");
    gl.attachShader(prog, s);
  };

  attach(
    gl.VERTEX_SHADER,
    "attribute vec3 p;attribute vec2 uv;attribute float l;varying vec3 v;void main(){gl_Position=vec4(p,1.);v=vec3(uv,l);}"
  );
  attach(
    gl.FRAGMENT_SHADER,
    `precision highp float;uniform sampler2D tex;varying vec3 v;
    void main(){
      vec3 col=texture2D(tex, v.xy).rgb;
      float l=v.z;
      vec2 p=gl_FragCoord.xy;
      float grit=fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;
      col*=vec3(l,.15+.85*l,.28+.72*l);
      col+=vec3(.07,.012,.055)*(1.-min(l,1.));
      col+=vec3(1.,.82,.65)*max(0.,l-1.)*.28;
      gl_FragColor=vec4(col+grit*.068,1.);
    }`
  );
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const vbuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbuf);
  for (const [name, n, k] of [
    ["p", 3, 0],
    ["uv", 2, 3],
    ["l", 1, 5],
  ] as const) {
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 24, k * 4);
  }
  const ibuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);

  const ext = gl.getExtension("EXT_texture_filter_anisotropic");
  if (ext) {
    gl.texParameterf(
      gl.TEXTURE_2D,
      ext.TEXTURE_MAX_ANISOTROPY_EXT,
      min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT))
    );
  }
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);

  return () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  };
}

function createCpuRenderer(
  canvas: HTMLCanvasElement,
  tex: HTMLCanvasElement,
  data: Float32Array,
  indices: Uint16Array
) {
  const src = tex.getContext("2d")!.getImageData(0, 0, 4096, 512).data;
  const g = canvas.getContext("2d")!;
  const verts = new Float32Array(data.length);
  let frame: ImageData | null = null;
  let z: Float32Array | null = null;

  return () => {
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h) return;
    if (!frame || frame.width !== w || frame.height !== h) {
      frame = g.createImageData(w, h);
      z = new Float32Array(w * h);
    }
    const out = frame.data;
    out.fill(0);
    z!.fill(2);
    verts.set(data);
    for (let i = 0; i < verts.length; i += 6) {
      verts[i] = (1 + data[i]) * w * 0.5;
      verts[i + 1] = (1 - data[i + 1]) * h * 0.5;
    }
    const a = verts;
    for (let i = 0; i < indices.length; i += 3) {
      const u = indices[i] * 6;
      const v = indices[i + 1] * 6;
      const t = indices[i + 2] * 6;
      const x0 = a[u];
      const y0 = a[u + 1];
      const x1 = a[v];
      const y1 = a[v + 1];
      const x2 = a[t];
      const y2 = a[t + 1];
      const dx1 = x1 - x0;
      const dy1 = y1 - y0;
      const dx2 = x2 - x0;
      const dy2 = y2 - y0;
      const D = dx1 * dy2 - dx2 * dy1;
      if (abs(D) < 0.001) continue;
      const xend = min(w - 1, max(x0, x1, x2));
      const yend = min(h - 1, max(y0, y1, y2));
      const sx = max(0, floor(min(x0, x1, x2)));
      for (let y = max(0, floor(min(y0, y1, y2))); y <= yend; y++) {
        for (let x = sx; x <= xend; x++) {
          const b = ((x - x0) * dy2 - (y - y0) * dx2) / D;
          const f = ((y - y0) * dx1 - (x - x0) * dy1) / D;
          const e = 1 - b - f;
          if (b < 0 || f < 0 || e < 0) continue;
          const pos = x + y * w;
          const depth = a[u + 2] * e + a[v + 2] * b + a[t + 2] * f;
          if (depth > z![pos]) continue;
          z![pos] = depth;
          const tx = (4095 * (a[u + 3] * e + a[v + 3] * b + a[t + 3] * f)) | 0;
          const ty = (511 * (a[u + 4] * e + a[v + 4] * b + a[t + 4] * f)) | 0;
          const l = a[u + 5] * e + a[v + 5] * b + a[t + 5] * f;
          const k = (tx + ty * 4096) * 4;
          const m = pos * 4;
          out[m] = src[k] * l;
          out[m + 1] = src[k + 1] * (0.18 + 0.82 * l);
          out[m + 2] = src[k + 2] * (0.36 + 0.64 * l) + 15 * (1 - l);
          out[m + 3] = 255;
        }
      }
    }
    g.putImageData(frame, 0, 0);
  };
}

export function AboutTrackExperience() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const container: HTMLDivElement = root;

    let seed = 417;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const $ = <T extends HTMLElement = HTMLElement>(sel: string) => container.querySelector<T>(sel)!;
    const list = <T extends HTMLElement = HTMLElement>(sel: string) => Array.from(container.querySelectorAll<T>(sel));

    const track = $<HTMLCanvasElement>(".va-track");
    const mist = $<HTMLCanvasElement>(".va-mist");
    const marksEl = $(".va-marks");
    const meter = $(".va-meter");
    const pointerEl = $(".va-pointer");
    const hint = $(".va-hint");
    const shadow = $(".va-shadow");
    const srEl = $(".va-sr");
    const jokeEl = $(".va-joke");
    const dareBtn = $<HTMLButtonElement>(".va-dare");
    const inviteLink = $<HTMLAnchorElement>(".va-invite");
    const prevBtn = $<HTMLButtonElement>(".va-prev");
    const nextBtn = $<HTMLButtonElement>(".va-next");
    const menuBtn = $<HTMLButtonElement>(".va-menu");
    const headerEl = $("header");
    const copy = list<HTMLElement>(".va-copy section");
    const stops = list<HTMLButtonElement>("[data-step]");

    // Fast, subtle studio atmosphere & grain (320x200 scaled softly = 15x faster than 1260x800)
    const grain = makeCanvas(160, 160);
    const gg = grain.getContext("2d")!;
    const noise = gg.createImageData(160, 160);
    for (let i = 0; i < noise.data.length; i += 4) {
      noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = rand() * 255;
      noise.data[i + 3] = 255;
    }
    gg.putImageData(noise, 0, 0);
    container.style.setProperty("--va-grain", `url(${grain.toDataURL()})`);

    const grid = Float32Array.from({ length: 65536 }, rand);
    const valueNoise = (x: number, y: number) => {
      const a = floor(x);
      const b = floor(y);
      const l = ease(x - a);
      const m = ease(y - b);
      const idx = a + 256 * b;
      return mix(
        mix(grid[idx & 65535], grid[(idx + 1) & 65535], l),
        mix(grid[(idx + 256) & 65535], grid[(idx + 257) & 65535], l),
        m
      );
    };
    const mw = (mist.width = 320);
    const mh = (mist.height = 200);
    const mctx = mist.getContext("2d")!;
    const mim = mctx.createImageData(mw, mh);
    const md = mim.data;
    for (let j = 0, k = 0; j < mh; j++) {
      for (let i = 0; i < mw; i++, k += 4) {
        const x = i / mw;
        const y = j / mh;
        let n = 0;
        let f = 1;
        for (let r = 0; r < 5; r++) {
          n += (valueNoise(x * 4 * f + 25, y * 7 * f + 9) * 0.54) / f ** 0.9;
          f *= 2.02;
        }
        const mistAmt = ease((n - 0.53 + (y - 0.78) * 0.6 + 0.1 * cos(5 * x)) * 2.8) * 0.58;
        const h = clip(0.08 + 0.88 * y + 0.12 * (n - 0.5));
        const rgb = [mix(180, 232, h), mix(202, 237, h), mix(214, 240, h)];
        md[k] = mix(rgb[0], 246, mistAmt);
        md[k + 1] = mix(rgb[1], 248, mistAmt);
        md[k + 2] = mix(rgb[2], 250, mistAmt);
        md[k + 3] = 255;
      }
    }
    mctx.putImageData(mim, 0, 0);

    // 3D Möbius Running Track geometry (mobile-adaptive segments for smooth 60fps everywhere)
    const segments = window.innerWidth < 720 ? 156 : 224;
    const rows = 12;
    const stride = rows + 3;
    const vertCount = (segments + 1) * stride;
    const data = new Float32Array(vertCount * 6);
    const indices = new Uint16Array(segments * (stride - 1) * 6);
    for (let i = 0, p = 0; i < segments; i++) {
      for (let j = 0; j < stride - 1; j++) {
        const a = i * stride + j;
        const b = a + stride;
        indices.set([a, b, a + 1, b, b + 1, a + 1], p);
        p += 6;
      }
    }
    const render = createTrackRenderer(track, createSurfaceTexture(rand), data, indices);

    function draw(progress: number, time: number, yawVal: number, pitchVal: number) {
      const u = ease(progress);
      const v = ease(progress - 1);
      const w = ease(progress - 2);
      const A = 1 - u;
      const B = u - v;
      const C = v - w;
      const D = w;
      const swirl = sin(progress * PI);
      const Y = yawVal + 0.06 * sin(time * 0.45) + 0.63 * sin(TAU * progress) - 0.125 * progress;
      const X = pitchVal + 0.022 * sin(time * 0.73) + 0.16 * swirl;
      const ry = cos(Y);
      const sy = sin(Y);
      const rx = cos(X);
      const sx = sin(X);
      const view = ([x, y, z]: Vec3): Vec3 => {
        const xx = x * ry + z * sy;
        const zz = z * ry - x * sy;
        return [xx, y * rx - zz * sx, y * sx + zz * rx];
      };

      const line: Vec3[] = [];
      const rails: Vec3[] = [];
      const verts: Vec3[] = [];

      for (let i = 0; i <= segments; i++) {
        const t = (i / segments - 0.5) * TAU;
        const s = sin(t);
        const c = cos(t);
        const s2 = sin(2 * t);
        const c2 = cos(2 * t);
        const x = 2.29 * s * A + (1.84 * s + 0.15 * s2) * B + 2.01 * s * C + 2.04 * s * D;
        let y =
          (-0.895 * c + 0.48 * s + 0.065 * c2 - 0.102 * s2) * A +
          (-0.74 * c - 0.5 * s + 0.54 * s2) * B +
          (0.93 * s2 + 0.11 * c) * C +
          (-0.96 * c + 0.32 * s) * D;
        const z = 1.34 * c * A + 1.52 * c * B + 1.44 * c * C + 1.28 * c * D;
        y += 0.043 * sin(2 * t + time * 0.63) + swirl * 0.16 * cos(3 * t);
        line.push(view([x, y, z]));
      }

      const UP = view([0, 1, 0]);
      for (let i = 0; i <= segments; i++) {
        const t = (i / segments - 0.5) * TAU;
        const s = sin(t);
        const c = cos(t);
        const tangent = unit(vadd(line[(i + 1) % segments], line[(i + segments - 1) % segments], -1));
        const side = unit(cross(tangent, UP));
        const norm = cross(side, tangent);
        const tilt =
          t * 0.5 +
          A * (-0.035 - 0.75 * s - 0.205 * (1 - c)) +
          B * (-0.46 + 0.33 * s + 0.88 * c) +
          C * (0.2 + 0.49 * sin(2 * t) - 0.55 * c) +
          D * (0.91 - 0.53 * s - 0.48 * (1 - c)) +
          0.04 * sin(t + time * 0.6) +
          0.4 * swirl;
        const wide = unit(vadd([norm[0] * cos(tilt), norm[1] * cos(tilt), norm[2] * cos(tilt)], side, sin(tilt)));
        const thickness = 0.625 * A + 0.54 * B + 0.43 * C + 0.43 * D;
        const normal = unit(cross(tangent, wide));
        rails.push(wide);
        for (let j = -1; j <= rows + 1; j++) {
          let p = vadd(line[i], wide, thickness * (1 - 2 * clip(j / rows)));
          if (j === -1 || j === rows + 1) p = vadd(p, normal, (j === -1 ? 1 : -1) * 0.022);
          verts.push(p);
        }
      }

      let left = 10;
      let right = -10;
      let low = 10;
      let high = -10;
      const sun = unit([-0.63, 0.72, 0.69]);
      const occStep = max(6, floor(segments / 28));
      const occWindow = floor(segments * 0.13);

      for (let i = 0; i <= segments; i++) {
        const wv = rails[i];
        for (let j = 0; j < stride; j++) {
          const k = i * stride + j;
          const p = verts[k];
          const prev = i ? k - stride : (segments - 1) * stride + stride - 1 - j;
          const next = i < segments ? k + stride : stride + stride - 1 - j;
          const norm = unit(cross(vadd(verts[next], verts[prev], -1), wv));
          if (dot(norm, [-p[0], -p[1], 10 - p[2]]) < 0) {
            norm[0] *= -1;
            norm[1] *= -1;
            norm[2] *= -1;
          }
          const diff = dot(norm, sun);
          const fr = 1 - abs(norm[2]);
          let occlusion = 0;
          for (let r = 0; r < segments; r += occStep) {
            const di = abs(i - r);
            if (di < occWindow || di > segments - occWindow) continue;
            const dx = line[r][0] - p[0];
            const dy = line[r][1] - p[1];
            const dz = line[r][2] - p[2];
            const d2 = dx * dx + dy * dy + dz * dz;
            if (dz > 0) occlusion += max(0, 1 - d2 * 0.185) * 0.078;
          }
          const lit =
            (0.602 + 0.545 * diff + 0.052 * max(0, diff) + 0.077 * p[2] + 0.044 * fr - 0.28 * fr * fr - 0.09 * occlusion) *
            (1 - 0.5 * min(1, occlusion));
          const f = 10 / (10 - p[2]);
          const x = p[0] * f;
          const y = p[1] * f;
          left = min(left, x);
          right = max(right, x);
          low = min(low, y);
          high = max(high, y);
          data.set([x, y, -p[2] * 0.18, i / segments, clip((j - 1) / rows), j === 0 || j === stride - 1 ? 0.29 : clip(lit, 0.23, 1.39)], k * 6);
        }
      }

      const aspect = track.width / max(1, track.height);
      const scale = min(1.86 / max(0.01, right - left), 1.53 / max(0.01, high - low) / aspect, 0.53);
      for (let i = 0; i < data.length; i += 6) {
        data[i] = (data[i] - (left + right) * 0.5) * scale;
        data[i + 1] = (data[i + 1] - (low + high) * 0.5) * scale * aspect + 0.045 + 0.023 * sin(time * 1.25);
      }
      render();
    }

    // StrictMode-safe ruler ticks
    marksEl.innerHTML = "";
    for (let i = 0; i <= 60; i++) marksEl.append(document.createElement("i"));

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let step = -1;
    let target = 0;
    let value = 0;
    let lap = 1;
    let now = 0;
    let last = 0;
    let raf = 0;
    let dirty = true;
    let grab: { x: number; y: number; spin: number; bend: number; t: number; prev: number } | null = null;
    let drag: { x: number; touch: boolean } | null = null;
    let spin = 0;
    let bend = 0;
    let yaw = 0;
    let pitch = 0;
    let px = 0;
    let py = 0;
    let velocity = 0;
    let moved = false;
    let cancelled = false;

    const go = (i: number) => {
      const idx = ((i % 4) + 4) % 4;
      window.scrollTo({ top: idx * lap, behavior: media.matches ? "instant" : "smooth" });
    };

    const play = () => {
      if (!raf && !cancelled) raf = requestAnimationFrame(loop);
    };

    const update = () => {
      target = clip(window.scrollY / max(1, lap), 0, 3);
      dirty = true;
      play();
    };

    const size = () => {
      lap = max(1, (document.documentElement.scrollHeight - window.innerHeight) / 3);
      const d = min(window.devicePixelRatio || 1, 2, 2200 / max(1, track.clientWidth));
      track.width = Math.round(track.clientWidth * d);
      track.height = Math.round(track.clientHeight * d);
      update();
    };

    function loop(t: number) {
      raf = 0;
      if (cancelled) return;
      const dt = clip(t - last, 1, 50);
      last = t;
      const still = media.matches;
      if (!still) now += dt * 0.001;
      const old = value;
      value = still ? Math.round(target) : mix(value, target, 1 - Math.exp(-dt / 63));
      if (abs(target - value) < 0.0008) value = target;
      const s = clip(Math.round(value), 0, 3);

      if (s !== step) {
        if (!grab) {
          yaw -= TAU * Math.round(yaw / TAU);
          spin = 0;
          velocity = 0;
          bend = 0;
        }
        step = s;
        copy.forEach((sec, i) => {
          sec.inert = s !== i;
          sec.classList.toggle("on", s === i);
          if (i === s) stops[i].setAttribute("aria-current", "step");
          else stops[i].removeAttribute("aria-current");
        });
        const heading = copy[s].querySelector("h1,h2")?.textContent ?? "";
        srEl.textContent = `Lap ${s + 1} of 4. ${heading}`;
        hint.style.opacity = s === 0 && !moved ? "0.72" : "0";
      }

      if (dirty || old !== value) {
        copy.forEach((sec, i) => {
          const delta = clip(i - value, -1, 1);
          sec.style.opacity = String(1 - ease((abs(delta) - 0.11) / 0.385));
          sec.style.transform = `translateY(${delta * 17}vh)`;
          sec.style.visibility = abs(delta) > 0.52 ? "hidden" : "visible";
        });
        pointerEl.style.left = `${(value / 3) * 100}%`;
        mist.style.transform = `translate(${-value * 1.4}%, ${-value * 1.1}%)`;
        dirty = false;
      }

      if (!grab && !still) {
        spin += velocity * dt;
        velocity *= Math.exp(-dt / 180);
        bend *= Math.exp(-dt / 680);
      }
      const speed = still ? 1 : 1 - Math.exp(-dt / (grab ? 32 : 104));
      yaw = mix(yaw, spin + px * 0.21, speed);
      pitch = mix(pitch, bend + py * 0.13, speed);
      shadow.style.opacity = String(0.62 - 0.14 * sin(now * 1.25));
      draw(value, now, yaw, pitch);
      if (!still && !document.hidden) play();
    }

    const hideHint = () => {
      moved = true;
      hint.style.opacity = "0";
    };

    const onTrackPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      grab = { x: e.clientX, y: e.clientY, spin, bend, t: e.timeStamp, prev: e.clientX };
      velocity = 0;
      track.setPointerCapture(e.pointerId);
    };
    track.addEventListener("pointerdown", onTrackPointerDown);

    const onWindowPointerMove = (e: PointerEvent) => {
      if (grab) {
        if (abs(grab.x - e.clientX) > 4) hideHint();
        const speed = 5.8 / max(1, track.clientWidth);
        spin = grab.spin + (e.clientX - grab.x) * speed;
        bend = clip(grab.bend + (e.clientY - grab.y) * speed, -1.2, 1.2);
        velocity = clip(((e.clientX - grab.prev) * speed) / max(8, e.timeStamp - grab.t), -0.009, 0.009);
        grab.prev = e.clientX;
        grab.t = e.timeStamp;
        play();
      } else if (e.pointerType === "mouse" && !media.matches) {
        px = e.clientX / window.innerWidth - 0.5;
        py = e.clientY / window.innerHeight - 0.5;
      }
    };
    window.addEventListener("pointermove", onWindowPointerMove);

    const onLostCapture = (e: PointerEvent) => {
      if (grab && e.timeStamp - grab.t > 70) velocity = 0;
      grab = null;
    };
    track.addEventListener("lostpointercapture", onLostCapture);

    nextBtn.onclick = () => go(step + 1);
    prevBtn.onclick = () => go(step - 1);

    stops.forEach((b, i) => {
      b.style.left = `${(i * 100) / 3}%`;
      b.onclick = (e) => {
        if (!e.detail) go(i);
      };
    });

    const at = (e: PointerEvent) => {
      const r = meter.getBoundingClientRect();
      return clip((e.clientX - r.left) / max(1, r.width)) * 3;
    };

    meter.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      meter.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, touch: false };
      document.documentElement.style.scrollSnapType = "none";
    };
    meter.onpointermove = (e) => {
      if (!drag) return;
      if (abs(e.clientX - drag.x) > 4) drag.touch = true;
      if (drag.touch) window.scrollTo(0, at(e) * lap);
    };
    meter.onpointerup = meter.onpointercancel = meter.onlostpointercapture = (e) => {
      if (!drag) return;
      drag = null;
      document.documentElement.style.scrollSnapType = "";
      go(Math.round(e.type === "pointercancel" ? target : at(e)));
    };

    dareBtn.onclick = () => {
      jokeEl.classList.add("no");
      dareBtn.hidden = true;
      inviteLink.hidden = false;
      inviteLink.focus({ preventScroll: true });
      if (!media.matches) {
        spin += 0.85;
        velocity = -0.0047;
        play();
      }
    };

    const toggleMenu = (on: boolean) => {
      menuBtn.setAttribute("aria-expanded", String(on));
      if (menuBtn.firstChild) menuBtn.firstChild.nodeValue = on ? "Close " : "Menu ";
      headerEl.classList.toggle("open", on);
    };
    menuBtn.onclick = () => toggleMenu(menuBtn.getAttribute("aria-expanded") !== "true");

    const onWindowClick = (e: MouseEvent) => {
      if (!menuBtn.contains(e.target as Node)) toggleMenu(false);
    };
    window.addEventListener("click", onWindowClick);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") toggleMenu(false);
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        go(step + (e.key === "ArrowRight" ? 1 : -1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", size);
    document.addEventListener("visibilitychange", play);
    media.addEventListener("change", update);

    size();
    value = target;

    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      document.documentElement.style.scrollSnapType = "";
      track.removeEventListener("pointerdown", onTrackPointerDown);
      track.removeEventListener("lostpointercapture", onLostCapture);
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("click", onWindowClick);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", play);
      media.removeEventListener("change", update);
      marksEl.innerHTML = "";
    };
  }, []);

  return (
    <div ref={rootRef} className="voyage-about">
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <symbol id="va-globe" viewBox="0 0 40 40">
            <g fill="none" stroke="currentColor" strokeWidth="2.05" transform="rotate(-27 20 20)">
              <circle cx="20" cy="20" r="18" />
              <ellipse cx="20" cy="20" rx="8.6" ry="18" />
              <path d="M20 2v36M2 20h36M5 10q15 6 30 0M5 30q15-6 30 0" />
            </g>
          </symbol>
        </defs>
      </svg>

      <div className="va-sky" aria-hidden="true">
        <canvas className="va-mist" />
      </div>

      <div className="va-scene">
        <header>
          <Link className="va-logo" href="/" aria-label="VOYAGE home">
            <svg aria-hidden="true">
              <use href="#va-globe" />
            </svg>
            VOYAGE
          </Link>
          <button type="button" className="va-menu" aria-controls="va-nav" aria-expanded="false">
            Menu <span />
          </button>
          <nav id="va-nav" aria-label="Main">
            <a aria-current="page" href="#va-start">
              about
            </a>
            <Link href="/collection/drop-01">collection</Link>
            <Link href="/blog">blog</Link>
            <Link href="/in-progress">in progress</Link>
          </nav>
        </header>

        <main>
          <div className="va-art">
            <div className="va-shadow" />
            <canvas
              className="va-track"
              role="img"
              aria-label="Four lanes on a floating red running track twist into one continuous loop. Drag horizontally to turn it."
            />
            <div className="va-hint" aria-hidden="true">
              Drag to rotate
            </div>
          </div>

          <div className="va-copy">
            <section>
              <div className="va-lap">
                Lap 01 <i /> 04
              </div>
              <h1>
                Who are <br />
                <em>we?</em>
              </h1>
              <p>
                We’re a community built around sport, the outdoors and good energy, creating sessions, events and stories.
              </p>
            </section>

            <section>
              <div className="va-lap">
                Lap 02 <i /> 04
              </div>
              <h2>
                What do <br />
                <em>we do?</em>
              </h2>
              <p>A mixture of design, lifestyle, movement and brand culture.</p>
              <Link className="va-go" href="/collection/drop-01">
                See the collection
              </Link>
            </section>

            <section>
              <div className="va-lap">
                Lap 03 <i /> 04
              </div>
              <h2>
                Should <br />
                you <em>join?</em>
              </h2>
              <p className="va-joke">
                <span>nahh not really tbh just stay at home</span>
                <br />
                <span>stick to your old shit</span>
              </p>
              <button type="button" className="va-go va-dare" aria-expanded="false">
                Yeah, right
              </button>
              <a
                className="va-go va-invite"
                href="https://www.instagram.com/voyagesportsclub?igsh=ZHB4dWtsYzZqbW9m&utm_source=qr"
                target="_blank"
                rel="noreferrer"
                hidden
              >
                See you outside
              </a>
            </section>

            <section>
              <div className="va-lap">
                Lap 04 <i /> 04
              </div>
              <h2>
                Events <br />
                <em>&amp; shit.</em>
              </h2>
              <p>Runs, rides, sessions, pop-ups, maybe a race, maybe just coffee. If something’s happening, it’ll show up here.</p>
              <div className="va-socials">
                <a
                  className="va-go"
                  href="https://www.instagram.com/voyagesportsclub?igsh=ZHB4dWtsYzZqbW9m&utm_source=qr"
                  target="_blank"
                  rel="noreferrer"
                >
                  Instagram
                </a>
                <a className="va-go" href="https://www.youtube.com" target="_blank" rel="noreferrer">
                  YouTube
                </a>
                <Link className="va-go" href="/blog">
                  Blog
                </Link>
                <a className="va-go" href="https://voyagesportsclub.ch" target="_blank" rel="noreferrer">
                  Club
                </a>
              </div>
            </section>
          </div>
        </main>

        <footer>
          <span className="va-club-tag">VOYAGE SPORTS CLUB</span>
          <div className="va-meter" aria-label="Lap navigation">
            <div className="va-marks" aria-hidden="true" />
            <div className="va-pointer" />
            <button type="button" data-step="0" aria-label="Lap 1, Who are we?">
              01
            </button>
            <button type="button" data-step="1" aria-label="Lap 2, What do we do?">
              02
            </button>
            <button type="button" data-step="2" aria-label="Lap 3, Should you join?">
              03
            </button>
            <button type="button" data-step="3" aria-label="Lap 4, Events and socials">
              04
            </button>
          </div>
          <div className="va-step-controls">
            <button type="button" className="va-prev" aria-label="Previous lap">
              Prev
            </button>
            <button type="button" className="va-next" aria-label="Next lap">
              Next
            </button>
          </div>
        </footer>

        <div className="va-sr" role="status" />
      </div>

      <div className="va-distance" aria-hidden="true">
        <div id="va-start" />
        <div />
        <div />
        <div />
      </div>
    </div>
  );
}
