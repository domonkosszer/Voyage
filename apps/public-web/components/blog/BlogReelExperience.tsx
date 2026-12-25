"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import "@/app/(site)/blog/blog-reel.css";

export type ReelStory = {
  issueNumber: number;
  title: string;
  polaroidTitle: string;
  slug: string;
  date: string;
  line: string;
  quote: string;
  coverUrl: string | null;
};

type FilmState = {
  position: number;
  time: number;
  speed: number;
  mx: number;
  my: number;
  energy: number;
  hover: number;
  u: number;
  invert: number;
  pull?: number;
  lastDrawn?: number;
};

type EdgePoint = { X: number; Y: number; z: number; x: number; y: number };
type FilmBounds = [number, [EdgePoint, EdgePoint], [EdgePoint, EdgePoint]];

function makeFallbackImage(title: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 900;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#181a1e";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#f8f8f5";
    ctx.font = "700 72px 'Helvetica Neue', Helvetica, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title.slice(0, 22) || "VOYAGE", c.width / 2, c.height / 2);
  }
  return c;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(() => resolve(img)).catch(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function createFilmEngine(
  initialCanvas: HTMLCanvasElement,
  stories: ReelStory[],
  storyImgs: (HTMLImageElement | HTMLCanvasElement)[],
  swimImg: HTMLImageElement | null,
  options?: { compact?: boolean }
) {
  let canvas = initialCanvas;
  const compact = Boolean(options?.compact);
  const texScale = compact ? 0.5 : 1;
  const W = 1440;
  const H = 1152;
  const texW = Math.round(W * texScale);
  const texH = Math.round(H * texScale);
  const rim = 106;
  const gap = 21;
  const count = stories.length;
  const mod = (a: number, b: number) => ((a % b) + b) % b;
  const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));

  function paper(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function fill(
    c: CanvasRenderingContext2D,
    img: HTMLImageElement | HTMLCanvasElement,
    x: number,
    y: number,
    w: number,
    h: number,
    zoom = 1
  ) {
    const iw = img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
    const ih = img instanceof HTMLImageElement ? img.naturalHeight || img.height : img.height;
    if (!iw || !ih) return;
    const s = Math.max(w / iw, h / ih) * zoom;
    c.drawImage(img, (iw - w / s) / 2, (ih - h / s) / 2, w / s, h / s, x, y, w, h);
  }

  const dopamineIndex = stories.findIndex((s, idx) => {
    if (s.slug !== "dopamine") return false;
    const img = storyImgs[idx];
    const iw = img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
    const ih = img instanceof HTMLImageElement ? img.naturalHeight || img.height : img.height;
    return iw > 0 && Math.abs(iw - ih) < 20;
  });

  function art(id: number, scan = 7) {
    const out = paper(Math.round((W - 2 * gap) * texScale), Math.round((H - 2 * rim) * texScale));
    const c = out.getContext("2d")!;
    const w = out.width;
    const h = out.height;
    const img = storyImgs[id];
    const slug = stories[id]?.slug;

    if (id === dopamineIndex) {
      // A contact sheet in the source image becomes a nine-frame flipbook.
      c.fillStyle = "#080809";
      c.fillRect(0, 0, w, h);
      const iw = img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
      const n = iw / 3;
      c.drawImage(img, (scan % 3) * n, Math.floor(scan / 3) * n, n, n, (w - h * 1.14) / 2, -h * 0.07, h * 1.14, h * 1.14);
      const data = c.getImageData(0, 0, w, h);
      const p = data.data;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const d = Math.hypot((x - w / 2) / (h * 0.427), (y - h / 2) / (h * 0.52));
          const l = Math.min(p[i], p[i + 1], p[i + 2]);
          const k = clamp((l - 147) / 76, 0, 1) * clamp((d - 0.7) * 4, 0, 1);
          for (let j = 0; j < 3; j++) p[i + j] = p[i + j] * (1 - k) + k * 8;
        }
      }
      c.putImageData(data, 0, 0);
    } else if (slug === "voyage" && swimImg) {
      fill(c, swimImg, 0, 0, w, h);
      const logo = paper(w, h);
      const ink = logo.getContext("2d")!;
      ink.fillStyle = "white";
      ink.fillRect(0, 0, w, h);
      ink.drawImage(img, w * 0.14, (h - w * 0.72) / 2, w * 0.72, w * 0.72);
      ink.globalCompositeOperation = "difference";
      ink.fillRect(0, 0, w, h);
      c.fillStyle = "rgba(0,0,0,.15)";
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "screen";
      c.drawImage(logo, 0, 0);
    } else {
      fill(c, img, 0, 0, w, h, id === 0 ? 1.02 : 1);
    }
    return out;
  }

  function exposure(photo: HTMLCanvasElement, id: number) {
    const out = paper(texW, texH);
    const c = out.getContext("2d")!;
    if (texScale !== 1) c.scale(texScale, texScale);
    const numStr = String(stories[id]?.issueNumber ?? id + 1).padStart(2, "0");
    c.fillStyle = "#151412";
    c.fillRect(0, 0, W, H);
    c.save();
    c.beginPath();
    c.roundRect(gap, rim, W - 2 * gap, H - 2 * rim, 9);
    c.clip();
    c.drawImage(photo, 0, 0, photo.width, photo.height, gap, rim, W - 2 * gap, H - 2 * rim);
    c.restore();
    for (let row = 0; row < 2; row++) {
      const y = row ? H - 49 : 49;
      c.globalCompositeOperation = "destination-out";
      for (let x = 45; x < W; x += 90) {
        c.beginPath();
        c.roundRect(x - 25, y - 30, 50, 60, 8);
        c.fill();
      }
      c.globalCompositeOperation = "source-over";
      c.fillStyle = "#f9ad58";
      c.font = "bold 21px monospace";
      const base = row ? H - 81 : 101;
      for (const x of [83, 803]) {
        c.fillText("VOYAGE  400", x, base);
        c.fillText(numStr + (x === 83 ? "" : "A"), x + 384, base);
        c.beginPath();
        c.moveTo(x + 333, base - 15);
        c.lineTo(x + 366, base - 8);
        c.lineTo(x + 333, base);
        c.fill();
      }
    }
    return out;
  }

  const vertex = `
    attribute vec4 pos;
    attribute vec2 coord;
    varying vec2 uv;
    void main(){ uv=coord; gl_Position=pos; }
  `;
  const fragment = `
    precision highp float;
    uniform sampler2D frame;
    uniform vec2 mouse,size;
    uniform float energy,time,story,invert;
    varying vec2 uv;
    float hash(vec2 p){return fract(sin(dot(mod(p,200.),vec2(16.9898,78.233)))*4375.5453);}
    void main(){
      vec2 d=(gl_FragCoord.xy-mouse)/size.y;
      float r=length(d), lens=1.-smoothstep(.0,.32,r);
      vec2 p=uv;
      float mask=smoothstep(.017,.048,p.x)*(1.-smoothstep(.952,.983,p.x))*smoothstep(.095,.13,p.y)*(1.-smoothstep(.87,.905,p.y));
      float a=energy*lens*mask;
      vec2 v=vec2(d.x,-d.y);
      if(story<.5){
        p-=v*a*(.47+.12*cos(65.*r-time*4.));
      }else if(story<1.5){
        p.x+=sin(floor(p.y*50.)*50.+floor(time*13.))*.038*a;
      }else if(story<2.5){
        p-=v*a*.77;
        p.y+=sin(p.x*52.+time*4.)*.009*a;
      }else{
        p+=normalize(v+.0001)*sin(92.*r-time*6.)*.025*a;
      }
      vec4 col=texture2D(frame,p);
      if(col.a<.36) discard;
      col.r=texture2D(frame,p+v*a*.13).r;
      col.b=texture2D(frame,p-v*a*.13).b;
      col.rgb=mix(col.rgb,1.-col.rgb,invert);
      float x=gl_FragCoord.x/size.x;
      float reflectance=.5+.5*cos(16.*x+sin(time*.56)*.22+d.x*.35*energy);
      col.rgb*=.87+.13*reflectance;
      col.rgb+=.103*pow(reflectance,6.)+.012;
      float gloss=pow(.5+.5*cos(21.*x-d.y*1.3+sin(time*.53)*.39),18.);
      col.rgb+=gloss*vec3(.052,.055,.064);
      col.rgb+=.11*(1.-smoothstep(.0,.004,min(uv.y,1.-uv.y)));
      col.rgb+=(hash(floor(gl_FragCoord.xy))-.5)*.045;
      gl_FragColor=col;
    }
  `;

  function createWebGL(target: HTMLCanvasElement, frames: HTMLCanvasElement[]) {
    const gl = target.getContext("webgl", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return null;
    const program = gl.createProgram();
    if (!program) return null;
    const attach = (type: number, code: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Shader allocation failed");
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || "Shader compile error");
      gl.attachShader(program, shader);
    };
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "Program link error");
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    for (const [name, n, offset] of [
      ["pos", 4, 0],
      ["coord", 2, 16],
    ] as const) {
      const loc = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 24, offset);
    }
    const uni: Record<string, WebGLUniformLocation | null> = {};
    for (const name of ["mouse", "size", "energy", "time", "story", "invert"]) {
      uni[name] = gl.getUniformLocation(program, name);
    }
    const textures = frames.map((f) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f);
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return tex;
    });
    return {
      start(s: FilmState) {
        const w = target.width;
        const h = target.height;
        gl.viewport(0, 0, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uni.size, w, h);
        gl.uniform2f(uni.mouse, s.mx * w, (1 - s.my) * h);
        gl.uniform1f(uni.time, s.time);
        gl.uniform1f(uni.energy, s.energy);
        gl.uniform1f(uni.invert, s.invert);
      },
      part(data: Float32Array, id: number, slot: number) {
        gl.bindTexture(gl.TEXTURE_2D, textures[slot]);
        gl.uniform1f(uni.story, id % 4);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, data.length / 6);
      },
    };
  }

  function createFallback(target: HTMLCanvasElement, frames: HTMLCanvasElement[]) {
    const c = target.getContext("2d")!;
    return {
      start(s: FilmState) {
        c.resetTransform();
        c.clearRect(0, 0, target.width, target.height);
        c.filter = s.invert > 0.5 ? "invert(1)" : "none";
      },
      part(data: Float32Array, _id: number, slot: number) {
        const w = target.width / 2;
        const h = target.height / 2;
        const x = (i: number) => w * (1 + data[i] / data[i + 3]);
        const y = (i: number) => h * (1 - data[i + 1] / data[i + 3]);
        for (let i = 0; i < data.length - 12; i += 12) {
          const dx = x(i + 12) - x(i);
          const dy = y(i + 12) - y(i);
          c.setTransform(dx + 1.3, dy, (x(i + 6) - x(i)) / texH, (y(i + 6) - y(i)) / texH, x(i), y(i));
          c.drawImage(frames[slot], data[i + 4] * texW, 0, (texW * 12) / data.length + 1, texH, 0, 0, 1, texH);
        }
      },
    };
  }

  const artSet = stories.map((_, id) => art(id));
  const frames = artSet.map((a, id) => exposure(a, id));
  const flipbookBase = frames.length;
  const enableFlipbook = !compact && dopamineIndex >= 0;
  if (enableFlipbook) {
    for (let i = 0; i < 9; i++) {
      frames.push(i === 7 ? frames[dopamineIndex] : exposure(art(dopamineIndex, i), dopamineIndex));
    }
  }

  let render: ReturnType<typeof createWebGL> | ReturnType<typeof createFallback> | null = null;
  try {
    render = createWebGL(canvas, frames);
  } catch (e) {
    console.warn(e);
  }
  if (!render) {
    if (!canvas.getContext("2d")) {
      const copy = canvas.cloneNode() as HTMLCanvasElement;
      canvas.replaceWith(copy);
      canvas = copy;
    }
    render = createFallback(canvas, frames);
  } else {
    frames.length = 0;
  }

  const slices = compact ? 64 : 128;
  const mesh = new Float32Array((slices + 1) * 12);
  let bounds: FilmBounds[] = [];

  function hit(x: number, y: number) {
    for (const [k, left, right] of bounds) {
      const edge = ([a, b]: [EdgePoint, EdgePoint]) => a.x + (b.x - a.x) * clamp((y - a.y) / (b.y - a.y), 0, 1);
      const l = edge(left);
      const r = edge(right);
      if (l <= x && x < r) return { k, u: (x - l) / (r - l) };
    }
    return { k: 0, u: 0.5 };
  }

  function draw(s: FilmState) {
    if (!render) return;
    render.start(s);
    const aspect = canvas.width / Math.max(1, canvas.height);
    const isMobilePortrait = compact && aspect < 1.2;
    const small = clamp((1.95 - aspect) * 0.8, 0, 1);
    const width = isMobilePortrait ? clamp(0.68 - Math.max(0, aspect - 0.75) * 0.22, 0.56, 0.68) : 0.396 + small * 0.49;
    const height = isMobilePortrait
      ? Math.min(0.46, width * aspect * 0.82)
      : Math.min(0.666 + small * 0.02, width * aspect * 0.95);
    const tension = clamp(s.speed, -1, 1);
    const wave = isMobilePortrait
      ? 0.022 + tension * 0.01
      : (1 - small * 0.68) * (0.124 + tension * 0.019);

    function point(u: number, side: number): EdgePoint {
      const z = isMobilePortrait
        ? 1 + 0.2 * (1 - Math.exp(-u * u * 1.15))
        : 1 + 0.64 * (1 - Math.exp(-u * u * 1.64));
      const x0 = u * width * (1 + (isMobilePortrait ? 0.02 : 0.07) * u * u);
      const x = x0 / z;
      const q = isMobilePortrait
        ? x * 3.6 + 0.32 + 0.06 * Math.sin(s.time * 0.65) + tension * 0.42
        : x * 8.15 - 0.2 * small + 0.45 + 0.097 * Math.sin(s.time * 0.65) + tension * 0.75;
      const pull = Math.exp(-((x + 0.5 - s.mx) ** 2) * 33) * s.energy;
      const lift =
        pull * (s.my - 0.5) * 0.18 + (s.pull || 0) * (0.035 + 0.115 * Math.exp(-((x + 0.5 - s.mx) ** 2) * 14));
      const scale = 1 + (z - 1) * (isMobilePortrait ? 0.14 : 0.28);
      const turn = isMobilePortrait
        ? 0.012 * Math.cos(q) + 0.016 * tension
        : 0.035 * Math.cos(q) * (1 - small * 0.42) + 0.026 * tension;
      const X = x0 + side * turn * z;
      const Y = (wave * Math.sin(q) + 0.003 - lift) * z - side * height * 0.5 * scale * (1 + 0.085 * pull);
      return { X, Y, z, x: 0.5 + X / z, y: 0.5 - Y / z };
    }

    bounds = [];
    for (let k = Math.floor(s.position) - 3; k <= Math.floor(s.position) + 4; k++) {
      const u = k - s.position - 0.5;
      if (point(u, 0).x > 1.12 || point(u + 1, 0).x < -0.12) continue;
      const edges: [EdgePoint, EdgePoint][] = [];
      for (let j = 0; j <= slices; j++) {
        const v = j / slices;
        const top = point(u + v, -1);
        const bottom = point(u + v, 1);
        if (j === 0 || j === slices) edges.push([top, bottom]);
        let i = j * 12;
        for (const pt of [top, bottom]) {
          mesh[i++] = 2 * pt.X;
          mesh[i++] = 2 * pt.Y;
          mesh[i++] = 0;
          mesh[i++] = pt.z;
          mesh[i++] = v;
          mesh[i++] = pt === top ? 0 : 1;
        }
      }
      if (edges.length === 2) bounds.push([k, edges[0], edges[1]]);
      const id = mod(k, count);
      const slot =
        enableFlipbook && id === dopamineIndex && s.energy > 0.2 && k === s.hover
          ? flipbookBase + Math.min(8, Math.floor(s.u * 9))
          : id;
      render.part(mesh, id, slot);
    }
  }

  return { artSet, hit, draw, getCanvas: () => canvas };
}

export function BlogReelExperience({ stories }: { stories: ReelStory[] }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || stories.length === 0) return;
    const container: HTMLDivElement = root;

    let cancelled = false;
    const count = stories.length;
    const $ = <T extends HTMLElement = HTMLElement>(sel: string) => container.querySelector<T>(sel)!;
    const num = (i: number) => String(i).padStart(2, "0");
    const mod = (n: number) => ((n % count) + count) % count;
    const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b));

    const hoverDevice = window.matchMedia("(hover:hover)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isMobile = window.innerWidth <= 740 || !hoverDevice.matches;

    const state: FilmState = { position: 0, time: 0, speed: 0, mx: 0.5, my: 0.5, energy: 0, hover: 0, u: 0.5, invert: 0 };
    const stage = $(".vr-stage");
    const grip = $(".vr-grip");
    const dialog = $<HTMLDialogElement>("dialog");
    const scaleControl = $(".vr-scale");
    const listEl = $(".vr-list");
    const surfaceEl = $(".vr-surface");
    const printEl = $(".print");
    const soundBtn = $(".vr-sound");
    const soundLabel = $(".vr-sound-label");
    const invertBtn = $(".vr-invert");
    const reelBtn = $(".vr-mode-reel");
    const tableBtn = $(".vr-mode-table");
    const indexBtn = $(".vr-mode-index");
    const deskEl = $(".vr-desk");
    const infoEl = $(".vr-info");
    const captionEl = $(".vr-caption");
    const countEl = $(".vr-count");
    const timeEl = $(".vr-time");
    const currentBtn = $(".vr-current");
    const currentSpan = $(".vr-current span");
    const captionP = $(".vr-caption p");
    const homeLink = $(".vr-home-blog");
    const closeBtn = $(".vr-close");
    const shuffleBtn = $(".vr-shuffle");
    const readLink = $<HTMLAnchorElement>(".vr-read");
    const dialogMeta = $(".dhead .meta");
    const dialogQuote = $(".quote");
    const dialogTitle = $(".dbase h2");

    // Clean containers for React StrictMode safety
    scaleControl.innerHTML = "";
    listEl.innerHTML = "";
    surfaceEl.innerHTML = "";
    printEl.innerHTML = "";

    let tableMode = false;
    let indexMode = false;
    let arrange: ((enter?: boolean) => void) | null = null;
    let film: ReturnType<typeof createFilmEngine> | null = null;
    let selected = -1;
    let aim = 0;
    let pointer: {
      id: number;
      x: number;
      y: number;
      last: number;
      pos: number;
      time: number;
      v: number;
      moved: boolean;
      pull?: boolean;
    } | null = null;
    let over = false;
    let mouseX = 0.5;
    let mouseY = 0.5;
    let velocity = 0;
    let negative = false;
    let sound: AudioContext | null = null;
    let master: GainNode | null = null;
    let enabled = false;
    let photos: string[] = [];
    let rafId = 0;
    let deskRaf = 0;
    let ro: ResizeObserver | null = null;

    function animate(el: Element, frames: Keyframe[], duration = 480) {
      if (!reduce.matches && typeof el.animate === "function") {
        el.animate(frames, { duration, easing: "cubic-bezier(.16,.82,.22,1)" });
      }
    }

    function chime(n: number, short = false) {
      if (!enabled || !sound || !master) return;
      const t = sound.currentTime;
      const freq = [261.63, 329.63, 392, 293.66][((n % 4) + 4) % 4];
      for (const ratio of short ? [1] : [1, 1.5, 2.01]) {
        const o = sound.createOscillator();
        const gain = sound.createGain();
        o.type = short ? "triangle" : "sine";
        o.frequency.value = short ? 1000 + freq : freq * ratio;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.055 / ratio, t + 0.009);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + (short ? 0.067 : 1.55));
        o.connect(gain);
        gain.connect(master);
        o.start(t);
        o.stop(t + (short ? 0.08 : 1.6));
      }
    }

    soundBtn.onclick = () => {
      if (!sound) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        sound = new AudioCtx();
        master = sound.createGain();
        master.connect(sound.destination);
      }
      sound.resume();
      enabled = !enabled;
      master?.gain.setTargetAtTime(+enabled, sound.currentTime, 0.01);
      soundBtn.setAttribute("aria-pressed", String(enabled));
      soundLabel.textContent = enabled ? "Sound on" : "Sound off";
      chime(selected);
    };

    const nearest = (i: number) => i + count * Math.round((aim - i) / count);

    const tabs = stories.map((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = "<span>" + "<i></i>".repeat(11) + "</span>" + num(s.issueNumber);
      b.setAttribute("aria-label", "Show " + s.title);
      b.onclick = () => go(nearest(i));
      scaleControl.append(b);
      return b;
    });

    // Scrubbing on the engraved scale
    let scrub: { id: number; x: number; left: number; unit: number; start: number; moved?: boolean } | null = null;
    scaleControl.onpointerdown = (e) => {
      if (e.button !== 0 || pointer || scrub) return;
      const r = scaleControl.getBoundingClientRect();
      const i = clamp(Math.floor((count * (e.clientX - r.left)) / r.width), 0, count - 1);
      scrub = { id: e.pointerId, x: e.clientX, left: r.left, unit: r.width / count, start: nearest(i) - i };
      scaleControl.setPointerCapture(e.pointerId);
    };
    scaleControl.onpointermove = (e) => {
      if (!scrub || scrub.id !== e.pointerId || (!scrub.moved && Math.abs(e.clientX - scrub.x) < 4)) return;
      scrub.moved = true;
      scaleControl.classList.add("scrubbing");
      aim = state.position = scrub.start + clamp((e.clientX - scrub.left) / scrub.unit - 0.5, 0, count - 1);
      velocity = 0;
      grip.classList.add("hide");
    };
    scaleControl.onpointerup = scaleControl.onpointercancel = (e) => {
      if (!scrub || scrub.id !== e.pointerId) return;
      scaleControl.classList.remove("scrubbing");
      const i = clamp(Math.floor((e.clientX - scrub.left) / scrub.unit), 0, count - 1);
      go(scrub.moved ? Math.round(state.position) : nearest(i));
      scrub = null;
    };

    function select(k: number) {
      if (mod(k) === selected) return;
      selected = mod(k);
      const s = stories[selected];
      countEl.textContent = num(s.issueNumber) + " / " + num(count);
      timeEl.textContent = s.date;
      currentSpan.textContent = s.title;
      captionP.textContent = s.line;
      tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === selected)));
      animate(captionEl, [{ opacity: 0.25, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], 340);
      chime(selected, true);
    }

    function showPrint() {
      const s = stories[selected];
      const printImg = printEl.querySelector("img");
      if (printImg && photos[selected]) printImg.src = photos[selected];
      dialogMeta.textContent = "VOYAGE   /   " + num(s.issueNumber) + "   —   " + s.date;
      dialogQuote.textContent = "“" + s.quote + "”";
      dialogTitle.textContent = s.title;
      readLink.href = "/blog/" + s.slug;
      animate(printEl, [{ opacity: 0.3, transform: "scale(1.13)" }, { opacity: 1, transform: "scale(1)" }], 920);
      animate(
        dialogQuote,
        [
          { opacity: 0, filter: "blur(14px)", transform: "translateY(14px)" },
          { opacity: 1, filter: "blur(0px)", transform: "none" },
        ],
        750
      );
      chime(selected);
    }

    function go(k: number, instant = false) {
      aim = k;
      grip.classList.add("hide");
      if (instant || reduce.matches || dialog.open || indexMode || tableMode) {
        state.position = k;
        velocity = 0;
        select(k);
        if (dialog.open) showPrint();
      }
    }

    function step(n: number) {
      go(Math.round(aim) + n);
    }

    container.querySelectorAll<HTMLButtonElement>(".prev").forEach((b) => (b.onclick = () => step(-1)));
    container.querySelectorAll<HTMLButtonElement>(".next").forEach((b) => (b.onclick = () => step(1)));

    invertBtn.onclick = () => {
      negative = !negative;
      container.classList.toggle("negative", negative);
      invertBtn.setAttribute("aria-pressed", String(negative));
      chime(selected + 2);
    };

    function setMode(isIndex: boolean, isTable = false) {
      if (isIndex === indexMode && isTable === tableMode) return;
      pointer = null;
      tableMode = isTable;
      tableBtn.setAttribute("aria-pressed", String(isTable));
      deskEl.hidden = !isTable;
      if (!isTable) {
        container.classList.remove("table-scroll");
        surfaceEl.style.minHeight = "";
      }
      indexMode = isIndex;
      container.classList.toggle("index-open", isIndex);
      reelBtn.setAttribute("aria-pressed", String(!isIndex && !isTable));
      indexBtn.setAttribute("aria-pressed", String(isIndex));
      stage.hidden = infoEl.hidden = isIndex || isTable;
      listEl.hidden = !isIndex;
      over = false;
      go(Math.round(aim), true);
      if (!isIndex) {
        window.scrollTo(0, 0);
      }
      if (isTable) {
        arrange?.(true);
      } else if (isIndex) {
        Array.from(listEl.children).forEach((el, i) =>
          animate(el, [{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }], 400 + i * 120)
        );
      } else {
        resize();
        animate(stage, [{ clipPath: "inset(48% 0)" }, { clipPath: "inset(-20% 0)" }], 630);
      }
      chime(selected);
    }

    tableBtn.onclick = () => setMode(false, true);
    reelBtn.onclick = () => setMode(false);
    indexBtn.onclick = () => setMode(true);
    homeLink.onclick = (e) => {
      e.preventDefault();
      setMode(false);
      go(nearest(0));
    };

    function preview(k: number) {
      if (!film) return;
      over = false;
      go(k, true);
      showPrint();
      if (!dialog.open) dialog.showModal();
      animate(dialog, [{ clipPath: "inset(48% 0)" }, { clipPath: "inset(0)" }], 530);
    }

    currentBtn.onclick = () => preview(Math.round(state.position));
    closeBtn.onclick = () => dialog.close();
    dialog.onpointermove = (e) => {
      const img = printEl.querySelector("img");
      if (!reduce.matches && img) {
        img.style.transform =
          "scale(1.09) translate(" +
          (0.5 - e.clientX / window.innerWidth) * 7 +
          "%," +
          (0.5 - e.clientY / window.innerHeight) * 7 +
          "%)";
      }
    };
    let downX = 0;
    dialog.onpointerdown = (e) => {
      downX = e.clientX;
    };
    dialog.onpointerup = (e) => {
      if (Math.abs(e.clientX - downX) > 65) step(e.clientX < downX ? 1 : -1);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === "Escape" && !dialog.open) setMode(false);
      if (e.key === "n" && !dialog.open) invertBtn.click();
      if (e.key === "t" && !dialog.open) setMode(false, !tableMode);
      if (e.key === "i" && !dialog.open) setMode(!indexMode);
      if ((indexMode || tableMode) && !dialog.open) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "Enter" && e.target === document.body) preview(Math.round(state.position));
    };
    document.addEventListener("keydown", onKeyDown);

    let rect = { x: 0, y: 0, width: 1, height: 1 } as DOMRect;
    let dragWidth = 300;
    function resize() {
      if (!film || indexMode || tableMode) return;
      const canvas = film.getCanvas();
      rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const scale = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2, 3200 / rect.width);
      canvas.width = Math.round(rect.width * scale);
      canvas.height = Math.round(rect.height * scale);
      dragWidth = rect.width * (rect.width < 750 ? 0.72 : 0.32);
      film.draw(state);
    }

    function track(e: PointerEvent) {
      if (!film || !rect.width || !rect.height) return;
      mouseX = clamp((e.clientX - rect.x) / rect.width, 0, 1);
      mouseY = clamp((e.clientY - rect.y) / rect.height, 0, 1);
      over = true;
      const { k, u } = film.hit(mouseX, mouseY);
      state.hover = k;
      state.u = u;
    }

    stage.onpointerdown = (e) => {
      if (!film || pointer || scrub || e.button !== 0) return;
      track(e);
      stage.setPointerCapture(e.pointerId);
      pointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        last: e.clientX,
        pos: state.position,
        time: performance.now(),
        v: 0,
        moved: false,
      };
      velocity = 0;
    };

    stage.onpointermove = (e) => {
      if (!film) return;
      track(e);
      if (!pointer || pointer.id !== e.pointerId) return;
      const dx = pointer.x - e.clientX;
      const t = performance.now();
      const dy = e.clientY - pointer.y;
      if (!pointer.moved && Math.hypot(dx, dy) > 6) {
        pointer.pull = dy > Math.abs(dx);
        pointer.moved = true;
      }
      if (pointer.pull) {
        state.pull = clamp(dy / (rect.height * 0.25), 0, 1.1);
        grip.classList.add("hide");
        return;
      }
      if (pointer.moved) {
        grip.classList.add("hide");
        pointer.v = 0.45 * pointer.v + (0.55 * (pointer.last - e.clientX)) / Math.max(t - pointer.time, 5);
        aim = state.position = pointer.pos + dx / dragWidth;
        state.speed = pointer.v * 0.55;
        pointer.last = e.clientX;
        pointer.time = t;
      }
    };

    stage.onpointerleave = () => {
      over = false;
    };

    const onScroll = () => {
      if (film && !indexMode && !tableMode) rect = film.getCanvas().getBoundingClientRect();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const release = (e: PointerEvent) => {
      if (!pointer || pointer.id !== e.pointerId) return;
      const p = pointer;
      pointer = null;
      if (e.pointerType !== "mouse") over = false;
      if (p.pull && (state.pull || 0) >= 0.72 && e.type === "pointerup") {
        state.pull = 0;
        setMode(false, true);
        return;
      }
      if (e.type === "pointerup" && !p.moved) {
        if (state.hover === Math.round(state.position)) preview(state.hover);
        else go(state.hover);
      } else {
        const v = performance.now() - p.time > 90 || e.type === "pointercancel" ? 0 : p.v;
        go(Math.round(state.position + clamp((v * 165) / dragWidth, -1.35, 1.35)));
      }
    };
    stage.onpointerup = stage.onpointercancel = release;

    let wheelSum = 0;
    let lastWheel = 0;
    let fired = false;
    const onWheel = (e: WheelEvent) => {
      if (indexMode || tableMode || dialog.open || e.ctrlKey || pointer || document.documentElement.scrollHeight > window.innerHeight + 2) {
        return;
      }
      e.preventDefault();
      const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 35 : 1);
      const t = performance.now();
      if (t - lastWheel > 150 || d * wheelSum < 0 || (Math.abs(d) >= 90 && t - lastWheel > 68)) {
        wheelSum = 0;
        fired = false;
      }
      lastWheel = t;
      wheelSum += d;
      if (!fired && Math.abs(wheelSum) > 21) {
        step(Math.sign(wheelSum));
        fired = true;
      }
    };
    window.addEventListener("wheel", onWheel, { passive: false });

    // Polaroid desk physics (exact desk.js behavior, generalized for N stories)
    function createTable(cardPhotos: string[]) {
      let z = 1;
      let held: {
        card: { el: HTMLButtonElement; i: number; x: number; y: number; vx: number; vy: number; rotation: number; spin: number };
        id: number;
        x: number;
        y: number;
        dx: number;
        dy: number;
        t: number;
        moved?: boolean;
      } | null = null;
      let previous = 0;
      const order = stories.map((_, i) => i);
      let width = 1;
      let height = 1;

      const noteTilts = [-2.4, 2.1, -1.7, 2.5];
      const cards = cardPhotos.map((src, i) => {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "snap";
        el.style.setProperty("--note-tilt", `${noteTilts[i % noteTilts.length]}deg`);

        const frame = document.createElement("span");
        frame.className = "snap-frame";
        const img = document.createElement("img");
        img.alt = "";
        img.draggable = false;
        img.src = src;

        // Hand-drawn thick black felt-tip (Edding) border SVG overlay
        const svgNS = "http://www.w3.org/2000/svg";
        const marker = document.createElementNS(svgNS, "svg");
        marker.setAttribute("class", "snap-marker");
        marker.setAttribute("viewBox", "0 0 300 225");
        marker.setAttribute("preserveAspectRatio", "none");
        marker.setAttribute("aria-hidden", "true");
        const p1 = document.createElementNS(svgNS, "path");
        p1.setAttribute(
          "d",
          "M 5 8 C 82 3, 218 4, 294 6 C 297 74, 296 152, 293 218 C 216 222, 86 220, 6 219 C 3 151, 4 74, 6 6"
        );
        p1.setAttribute("fill", "none");
        p1.setAttribute("stroke", "currentColor");
        p1.setAttribute("stroke-width", "10");
        p1.setAttribute("stroke-linecap", "round");
        p1.setAttribute("stroke-linejoin", "round");
        const p2 = document.createElementNS(svgNS, "path");
        p2.setAttribute(
          "d",
          "M 9 5 C 108 7, 206 5, 296 9 C 294 84, 297 148, 295 220 C 204 218, 92 222, 4 216 C 6 144, 3 82, 8 10"
        );
        p2.setAttribute("fill", "none");
        p2.setAttribute("stroke", "currentColor");
        p2.setAttribute("stroke-width", "4.5");
        p2.setAttribute("stroke-linecap", "round");
        p2.setAttribute("stroke-linejoin", "round");
        p2.setAttribute("opacity", "0.85");
        marker.append(p1, p2);
        frame.append(img, marker);

        const label = document.createElement("div");
        label.className = "snap-postit";
        const titleSpan = document.createElement("span");
        titleSpan.textContent = stories[i].polaroidTitle;
        const small = document.createElement("small");
        small.textContent = num(stories[i].issueNumber);
        label.append(titleSpan, small);

        el.append(frame, label);
        surfaceEl.append(el);

        const card = { el, i, x: 0.5, y: 0.5, vx: 0, vy: 0, rotation: 0, spin: 0 };

        el.onpointerdown = (e) => {
          if (held || e.button !== 0) return;
          el.setPointerCapture(e.pointerId);
          held = {
            card,
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            dx: card.x - e.clientX / width,
            dy: card.y - e.clientY / height,
            t: performance.now(),
          };
          card.vx = card.vy = card.spin = 0;
          el.getAnimations().forEach((a) => a.cancel());
          el.style.zIndex = String(++z);
          el.classList.add("held");
          chime(i, true);
        };

        el.onpointermove = (e) => {
          if (!held || held.id !== e.pointerId || held.card !== card) return;
          const t = performance.now();
          const dt = Math.max(9, t - held.t);
          const x = held.dx + e.clientX / width;
          const y = held.dy + e.clientY / height;
          if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 5) held.moved = true;
          if (!held.moved) return;
          card.vx = 0.32 * card.vx + (0.68 * (x - card.x) * 1000) / dt;
          card.vy = 0.32 * card.vy + (0.68 * (y - card.y) * 1000) / dt;
          card.rotation = clamp(card.rotation + (x - card.x) * 32, -16, 16);
          card.x = x;
          card.y = y;
          held.t = t;
          place(card);
        };

        el.onpointerup = el.onpointercancel = (e) => {
          if (!held || held.id !== e.pointerId) return;
          const { t, moved } = held;
          held = null;
          el.classList.remove("held");
          if (!moved && e.type === "pointerup") {
            preview(nearest(i));
          } else if (performance.now() - t < 95 && !reduce.matches) {
            card.vx = clamp(card.vx, -1.7, 1.7);
            card.vy = clamp(card.vy, -2.5, 2.5);
            card.spin = card.vx * 33;
            if (!deskRaf) {
              previous = performance.now();
              deskRaf = requestAnimationFrame(move);
            }
          } else {
            card.vx = card.vy = 0;
          }
        };

        el.onclick = (e) => {
          if (e.detail === 0) preview(nearest(i));
        };

        return card;
      });

      function place(c: (typeof cards)[number]) {
        const dx = (c.el.offsetWidth / width) * 0.44;
        const dy = Math.min(0.48, (c.el.offsetHeight / height) * 0.44);
        const cx = clamp(c.x, dx, 1 - dx);
        const cy = clamp(c.y, dy, 1 - dy);
        if (cx !== c.x) c.vx *= -0.38;
        if (cy !== c.y) c.vy *= -0.38;
        c.x = cx;
        c.y = cy;
        c.el.style.transform = `translate(${cx * width}px,${cy * height}px) translate(-50%,-50%) rotate(${c.rotation}deg)`;
      }

      function move(t: number) {
        const dt = Math.min(0.035, (t - previous) / 1000);
        previous = t;
        deskRaf = 0;
        let more = false;
        for (const c of cards) {
          if (held?.card === c || Math.abs(c.vx) + Math.abs(c.vy) < 0.008) continue;
          c.x += dt * c.vx;
          c.y += dt * c.vy;
          c.rotation = clamp(c.rotation + dt * c.spin, -20, 20);
          c.vx *= Math.exp(-6 * dt);
          c.vy *= Math.exp(-6 * dt);
          c.spin *= Math.exp(-6 * dt);
          place(c);
          more = true;
        }
        if (more && tableMode && !cancelled) deskRaf = requestAnimationFrame(move);
      }

      function computeLayout(narrow: boolean): {
        positions: [number, number, number, number][];
        cols: number;
        rows: number;
      } {
        if (count === 4) {
          return {
            cols: narrow ? 2 : 4,
            rows: narrow ? 2 : 1,
            positions: narrow
              ? [
                  [0.272, 0.26, -9, 0.45],
                  [0.724, 0.3, 8, 0.425],
                  [0.277, 0.72, 6, 0.425],
                  [0.716, 0.735, -8, 0.45],
                ]
              : [
                  [0.164, 0.42, -10, 0.283],
                  [0.389, 0.61, 7, 0.25],
                  [0.624, 0.38, -7, 0.283],
                  [0.837, 0.59, 10, 0.247],
                ],
          };
        }
        const cols = narrow ? 2 : Math.min(4, Math.max(2, count <= 3 ? count : count <= 6 ? 3 : 4));
        const rows = Math.ceil(count / cols);
        const positions: [number, number, number, number][] = Array.from({ length: count }, (_, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const rowItems = row === rows - 1 ? count - row * cols : cols;
          const offsetX = rowItems < cols ? (cols - rowItems) / (2 * cols) : 0;
          const jitterX = ((idx % 3) - 1) * (narrow ? 0.014 : 0.018);
          const jitterY = rows === 1 ? 0 : (col % 2 === 0 ? -1 : 1) * (0.045 / rows);
          const x = clamp(offsetX + (col + 0.5) / cols + jitterX, 0.14, 0.86);
          const y = rows === 1 ? (idx % 2 === 0 ? 0.42 : 0.58) : (row + 0.5) / rows + jitterY;
          const angle = (idx % 2 === 0 ? -1 : 1) * (5.5 + (idx % 3) * 2.2);
          const size = narrow ? 0.43 : Math.max(0.21, Math.min(0.265, 0.92 / cols));
          return [x, y, angle, size];
        });
        return { positions, cols, rows };
      }

      function doArrange(enter = false) {
        // Measure base single-screen viewport height before expanding for many rows
        container.classList.remove("table-scroll");
        surfaceEl.style.minHeight = "";
        width = surfaceEl.clientWidth;
        const baseHeight = surfaceEl.clientHeight;
        if (!width || !baseHeight) return;

        const narrow = window.innerWidth <= window.innerHeight;
        const { positions: layout, rows } = computeLayout(narrow);
        const sampleSize = layout[0]?.[3] ?? (narrow ? 0.43 : 0.23);
        const cardW = Math.min(width * sampleSize, narrow ? 210 : 340);
        const rowPitch = narrow ? Math.max(230, Math.round(cardW * 1.48)) : Math.max(290, Math.round(cardW * 1.06));
        const neededHeight = count > 4 ? rows * rowPitch + 48 : baseHeight;
        const scrollable = count > 4 && neededHeight > baseHeight + 12;

        if (scrollable) {
          container.classList.add("table-scroll");
          surfaceEl.style.minHeight = `${neededHeight}px`;
          height = neededHeight;
        } else {
          height = baseHeight;
        }

        order.forEach((i, j) => {
          const c = cards[i];
          const el = c.el;
          const [x, y, angle, size] = layout[j];
          const old = el.style.transform;
          const maxCardHeightBound = scrollable ? rowPitch * (narrow ? 0.78 : 1.05) : height * (narrow ? 0.36 : 0.68);
          el.style.width = Math.min(width * size, maxCardHeightBound) + "px";
          el.style.zIndex = String(++z);
          Object.assign(c, { x, y, rotation: angle + Math.random() * 5 - 2.5, vx: 0, vy: 0, spin: 0 });
          place(c);
          const enterY = scrollable ? Math.max(0, c.y * height - 90) : 0;
          animate(
            el,
            [
              {
                transform: enter ? `translate(${width * (0.2 + 0.2 * (j % 4))}px,${enterY}px) translate(-50%,0) scale(.7)` : old,
                opacity: enter ? 0 : 1,
              },
              { transform: el.style.transform, opacity: 1 },
            ],
            550 + Math.min(j, 8) * 70
          );
        });
      }

      shuffleBtn.onclick = () => {
        if (order.length > 1) {
          order.push(order.shift()!);
          if (order.length >= 3 && Math.random() > 0.5) [order[1], order[2]] = [order[2], order[1]];
        }
        doArrange();
        chime(order[0] ?? 0);
      };

      return doArrange;
    }

    const onWindowResize = () => {
      if (tableMode) arrange?.();
    };
    window.addEventListener("resize", onWindowResize);

    let last = 0;
    function tick(now: number) {
      if (cancelled) return;
      rafId = requestAnimationFrame(tick);
      if (!film || indexMode || tableMode || dialog.open || now - last < 13) return;
      if (
        reduce.matches &&
        !pointer &&
        !scrub &&
        state.position === aim &&
        selected === mod(aim) &&
        state.invert === +negative &&
        state.energy === 0 &&
        state.lastDrawn === state.position
      ) {
        return;
      }
      const dt = Math.min(0.034, (now - last) / 1000);
      last = now;
      const a = 1 - Math.exp(-dt * 12);
      if (!pointer?.pull) state.pull = (state.pull || 0) * (1 - a);
      if (!pointer && !scrub) {
        velocity += (aim - state.position) * 165 * dt;
        velocity *= Math.exp(-dt * 18);
        state.position += velocity * dt;
        if (Math.abs(state.position - aim) < 0.0002 && Math.abs(velocity) < 0.005) {
          state.position = aim;
          velocity = 0;
        }
        state.speed += (velocity * 0.16 - state.speed) * a;
      }
      select(Math.round(state.position));
      state.mx += (mouseX - state.mx) * a;
      state.my += (mouseY - state.my) * a;
      state.energy += ((over && !reduce.matches ? 1 : 0) - state.energy) * a;
      state.invert += ((negative ? 1 : 0) - state.invert) * (reduce.matches ? 1 : a);
      if (over && hoverDevice.matches && !reduce.matches && !grip.classList.contains("hide")) {
        grip.style.left = clamp(state.mx * 100 + 5, 6, 94) + "%";
        grip.style.top = clamp((state.my * 1.24 - 0.12) * 100 + 10, 6, 94) + "%";
      }
      if (!reduce.matches) state.time += dt;
      else {
        state.speed = 0;
        state.energy = 0;
        state.time = 0;
        state.pull = 0;
      }
      film.draw(state);
      state.lastDrawn = state.position;
    }

    async function setup() {
      select(0);
      const storyImgs = await Promise.all(
        stories.map((s) => {
          if (!s.coverUrl) return Promise.resolve(makeFallbackImage(s.title));
          const url =
            isMobile && s.coverUrl.startsWith("/api/blog/") && s.coverUrl.endsWith("/cover")
              ? `${s.coverUrl}?w=900`
              : s.coverUrl;
          return loadImage(url).catch(() => makeFallbackImage(s.title));
        })
      );
      const hasVoyage = stories.some((s) => s.slug === "voyage");
      const swimImg = hasVoyage ? await loadImage("/blog/swim.jpg").catch(() => null) : null;
      if (cancelled) return;

      const canvasEl = $<HTMLCanvasElement>(".vr-film");
      film = createFilmEngine(canvasEl, stories, storyImgs, swimImg, { compact: isMobile });
      photos = film.artSet.map((c) => c.toDataURL("image/jpeg", isMobile ? 0.82 : 0.94));
      printEl.append(new Image());

      stories.forEach((s, i) => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "entry";
        const span = document.createElement("span");
        span.className = "meta";
        span.textContent = num(s.issueNumber);
        const thumb = document.createElement("img");
        thumb.alt = "";
        thumb.className = "thumb";
        thumb.src = photos[i];
        const titleB = document.createElement("b");
        titleB.textContent = s.title;
        const time = document.createElement("time");
        time.className = "meta";
        time.textContent = s.date;
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        const use = document.createElementNS(svgNS, "use");
        use.setAttribute("href", "#vr-arrow");
        svg.append(use);
        const fly = document.createElement("img");
        fly.alt = "";
        fly.className = "fly";
        fly.src = photos[i];

        row.append(span, thumb, titleB, time, svg, fly);
        row.onpointermove = (e) => {
          if (reduce.matches) return;
          const r = row.getBoundingClientRect();
          const x = clamp((e.clientX - r.left) / r.width, 0.18, 0.82);
          fly.style.left = x * 100 + "%";
          row.style.setProperty("--angle", (x - 0.5) * 27 + "deg");
        };
        row.onpointerenter = () => chime(i, true);
        row.onclick = () => preview(nearest(i));
        listEl.append(row);
      });

      arrange = createTable(photos);
      if (tableMode) arrange(true);
      resize();
      ro = new ResizeObserver(resize);
      ro.observe(stage);
      rafId = requestAnimationFrame(tick);
    }

    setup();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (deskRaf) cancelAnimationFrame(deskRaf);
      ro?.disconnect();
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onWindowResize);
      if (dialog.open) dialog.close();
      sound?.close().catch(() => {});
      scaleControl.innerHTML = "";
      listEl.innerHTML = "";
      surfaceEl.innerHTML = "";
      printEl.innerHTML = "";
    };
  }, [stories]);

  if (stories.length === 0) {
    return (
      <div className="voyage-reel flex min-h-[100svh] items-center justify-center p-10">
        <p className="text-lg opacity-60">No stories yet. The journey starts soon.</p>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="voyage-reel">
      <svg style={{ position: "absolute", width: 0, height: 0 }} aria-hidden="true">
        <defs>
          <symbol id="vr-arrow" viewBox="0 0 40 40">
            <path d="M3 20h33M22 6l14 14-14 14" fill="none" stroke="currentColor" strokeWidth="2.1" />
          </symbol>
          <symbol id="vr-star" viewBox="0 0 100 100">
            <g stroke="currentColor" strokeLinecap="round" fill="none">
              <path strokeWidth="7.5" d="M42 6Q49 48 59 93M8 62Q43 49 94 37M12 32Q53 49 87 70M28 88Q46 56 73 10" />
              <path
                strokeWidth="2.5"
                d="M39 5Q52 72 62 96M5 64L95 34M9 29Q54 51 84 73M25 92Q50 56 71 8M45 10L53 79M9 59L89 40M21 39L90 71M62 21L31 88"
              />
            </g>
          </symbol>
        </defs>
      </svg>

      <header>
        <Link href="/" className="brand" aria-label="Voyage home">
          <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <g transform="rotate(-26 20 20)">
              <circle cx="20" cy="20" r="18" />
              <ellipse cx="20" cy="20" rx="9" ry="18" />
              <path d="M20 2v36M2 20h36M5 10q15 6 30 0M5 30q15-6 30 0" />
            </g>
          </svg>
          VOYAGE
        </Link>
        <nav>
          <Link href="/about">about</Link>
          <Link href="/collection/drop-01">collection</Link>
          <a href="#reel" className="vr-home-blog" aria-current="page">
            blog
          </a>
          <Link href="/in-progress">in progress</Link>
        </nav>
        <button type="button" className="vr-sound" aria-pressed="false" aria-label="Toggle sound">
          <span className="meter" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="vr-sound-label">Sound off</span>
        </button>
      </header>

      <main>
        <section className="mast">
          <h1>
            BLO<span>G</span>
          </h1>
          <button type="button" className="vr-invert" aria-label="Invert film" title="Invert film · N" aria-pressed="false">
            <svg>
              <use href="#vr-star" />
            </svg>
          </button>
          <div className="modes">
            <button type="button" className="vr-mode-reel" aria-pressed="true">
              <svg viewBox="0 0 24 24">
                <path d="M1 4h22v16H1zM1 8h22M1 16h22M5 4v4m5-4v4m5-4v4m4-4v4M5 16v4m5-4v4m5-4v4m4-4v4M12 8v8" />
              </svg>
              Reel
            </button>
            <button type="button" className="vr-mode-table" aria-pressed="false">
              <svg viewBox="0 0 24 24">
                <path d="M8 3h14v16H8zM5 6l-4 1 4 15 13-1" />
              </svg>
              Table
            </button>
            <button type="button" className="vr-mode-index" aria-pressed="false">
              <svg viewBox="0 0 24 24">
                <path d="M1 5h22M1 12h22M1 19h22" />
              </svg>
              Index
            </button>
          </div>
        </section>

        <section className="vr-stage" aria-label="Blog reel">
          <div className="shadow" />
          <canvas className="vr-film" aria-hidden="true" />
          <div className="vr-grip" aria-hidden="true">
            <svg viewBox="0 0 56 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M9 1 2 8l7 7M47 1l7 7-7 7M2 8h52" />
            </svg>
            <span>Drag</span>
          </div>
        </section>

        <section className="vr-info">
          <div className="vr-caption" aria-live="polite">
            <div className="meta">
              <span className="vr-count" />
              <i />
              <time className="vr-time" />
            </div>
            <button type="button" className="title vr-current">
              <span />
              <svg>
                <use href="#vr-arrow" />
              </svg>
            </button>
            <p />
          </div>
          <div className="vr-scale" aria-label="Select story" />
          <div className="steps">
            <button type="button" aria-label="Previous story" className="prev">
              <svg>
                <use href="#vr-arrow" />
              </svg>
            </button>
            <button type="button" aria-label="Next story" className="next">
              <svg>
                <use href="#vr-arrow" />
              </svg>
            </button>
          </div>
        </section>

        <section className="vr-desk" aria-label="Photographs" hidden>
          <div className="vr-surface" />
          <button type="button" className="vr-shuffle">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M1 6h3c6 0 8 12 14 12h4m-4-4 4 4-4 4M1 18h3q2 0 5-4m5-5q2-3 4-3h4m-4-4 4 4-4 4" />
            </svg>
            Shuffle
          </button>
        </section>

        <section className="vr-list" aria-label="All stories" hidden />
      </main>

      <dialog aria-label="Story preview">
        <div className="print" />
        <div className="dhead">
          <span className="meta" />
          <button type="button" className="vr-close" aria-label="Close preview">
            <svg viewBox="0 0 32 32">
              <path d="M5 5l22 22M5 27 27 5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </button>
        </div>
        <div className="quote" />
        <div className="dbase">
          <div>
            <h2 />
            <a className="vr-read" href={stories.length ? `/blog/${stories[0].slug}` : "#reel"}>
              Read story{" "}
              <svg>
                <use href="#vr-arrow" />
              </svg>
            </a>
          </div>
          <div className="steps">
            <button type="button" aria-label="Previous preview" className="prev">
              <svg>
                <use href="#vr-arrow" />
              </svg>
            </button>
            <button type="button" aria-label="Next preview" className="next">
              <svg>
                <use href="#vr-arrow" />
              </svg>
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
