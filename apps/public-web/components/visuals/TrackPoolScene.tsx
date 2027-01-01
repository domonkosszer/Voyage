"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { WATER_FRAGMENT_SHADER } from "./water-shader";
import { createCausticLightCanvas } from "./caustic-light";
import {
  createFlatTrackPoolRenderer,
  type TrackPoolFrameState,
  type TrackPoolRenderer,
} from "./track-pool-fallback";

interface PacePreset {
  id: string;
  label: string;
  speed: number;
  fov: number;
  bank: number;
  cadence: string;
}

const PACES: readonly PacePreset[] = [
  { id: "base", label: "BASE", speed: 4.4, fov: 44, bank: 0.018, cadence: "STEADY" },
  { id: "tempo", label: "TEMPO", speed: 6.6, fov: 49, bank: 0.042, cadence: "CONTROLLED" },
  { id: "threshold", label: "THRESHOLD", speed: 9.2, fov: 54, bank: 0.068, cadence: "EDGE" },
  { id: "peak", label: "PEAK", speed: 12.8, fov: 60, bank: 0.098, cadence: "LIMIT" },
];

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};

/** Builds a crisp chalk-on-black running track texture procedurally on an offscreen canvas. */
function createTrackTexture(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  colorCanvas: HTMLCanvasElement;
} {
  const size = 2048;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext("2d");

  if (ctx && rctx) {
    ctx.fillStyle = "#050608";
    ctx.fillRect(0, 0, size, size);

    rctx.fillStyle = "#c8c8c8";
    rctx.fillRect(0, 0, size, size);

    let seed = 49157;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 42000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(12 + rand() * 24);
      const alpha = 0.14 + rand() * 0.22;
      ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, ${alpha})`;
      ctx.fillRect(x, y, 2, 2);

      const rv = Math.floor(155 + rand() * 85);
      rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rctx.fillRect(x, y, 3, 3);
    }

    const lanes = 8;
    const marginX = size * 0.075;
    const usableW = size - marginX * 2;
    const laneW = usableW / lanes;

    const drawChalkLine = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      width: number,
      color = "#edf0f5",
      alpha = 0.92,
    ) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.lineCap = "butt";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      rctx.save();
      rctx.strokeStyle = "#f0f0f0";
      rctx.lineWidth = width + 2;
      rctx.beginPath();
      rctx.moveTo(x1, y1);
      rctx.lineTo(x2, y2);
      rctx.stroke();
      rctx.restore();

      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      const count = Math.min(2600, Math.floor(dist * 0.7));
      ctx.fillStyle = "#050608";
      for (let i = 0; i < count; i++) {
        const t = rand();
        const px = x1 + dx * t + (rand() - 0.5) * (width * 1.15);
        const py = y1 + dy * t + (rand() - 0.5) * (width * 1.15);
        ctx.globalAlpha = 0.25 + rand() * 0.35;
        ctx.fillRect(px, py, 2.2, 2.2);
      }
      ctx.restore();
    };

    for (let i = 0; i <= lanes; i++) {
      const x = marginX + i * laneW;
      const isOuter = i === 0 || i === lanes;
      drawChalkLine(x, 0, x, size, isOuter ? 14 : 11, "#eef1f6", isOuter ? 0.96 : 0.88);
    }

    const dashX = marginX + laneW * 2.5;
    for (let y = 40; y < size; y += 136) {
      drawChalkLine(dashX, y, dashX, y + 66, 7, "#dce2ea", 0.52);
    }

    const splitY = size * 0.74;
    drawChalkLine(marginX, splitY, size - marginX, splitY, 10, "#eef1f6", 0.9);
    drawChalkLine(marginX, size * 0.44, size - marginX, size * 0.24, 9, "#eef1f6", 0.76);

    ctx.save();
    ctx.strokeStyle = "rgba(224, 232, 166, 0.78)";
    ctx.lineWidth = 4.5;
    for (let lane = 2; lane <= 3; lane++) {
      const lx = marginX + lane * laneW;
      const tickY = size * 0.52 - (lane - 2) * 28;
      ctx.beginPath();
      ctx.moveTo(lx + laneW * 0.14, tickY + 14);
      ctx.lineTo(lx + laneW * 0.84, tickY - 12);
      ctx.lineTo(lx + laneW * 0.73, tickY - 22);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 104px Arial, Helvetica, sans-serif";
    const numY = splitY - 102;
    for (let i = 0; i < lanes; i++) {
      const cx = marginX + (i + 0.5) * laneW;
      ctx.fillStyle = "rgba(238, 241, 246, 0.88)";
      ctx.fillText(String(i + 1), cx, numY);

      ctx.fillStyle = "#050608";
      ctx.fillRect(cx - 46, numY - 2, 92, 5);

      for (let g = 0; g < 160; g++) {
        ctx.fillStyle = `rgba(5, 6, 8, ${0.28 + rand() * 0.45})`;
        ctx.fillRect(cx + (rand() - 0.5) * 76, numY + (rand() - 0.5) * 86, 2.5, 2.5);
      }
    }
    ctx.restore();

    for (let y = 0; y < size; y += 256) {
      drawChalkLine(marginX - 24, y, marginX, y, 5, "#9aa3b0", 0.45);
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.wrapS = THREE.ClampToEdgeWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(1, 5.2);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = Math.min(8, maxAnisotropy);
  colorMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 5.2);
  roughnessMap.anisotropy = Math.min(8, maxAnisotropy);
  roughnessMap.needsUpdate = true;

  return { colorMap, roughnessMap, colorCanvas };
}

/** Builds a parametrically curved, subtly banked 3D track ribbon receding into black infinity. */
function createCurvedTrackGeometry(): THREE.BufferGeometry {
  const width = 14.4;
  const length = 128;
  const segW = 28;
  const segL = 180;
  const startZ = 6;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segL; iz++) {
    const t = iz / segL;
    const s = t * length;
    const z = startZ - s;

    const bendS = Math.max(0, s - 13);
    const centerX = 0.0056 * Math.pow(bendS, 1.9);
    const tangentDx = bendS > 0 ? 0.0056 * 1.9 * Math.pow(bendS, 0.9) : 0;
    const invLen = 1 / Math.hypot(tangentDx, 1);
    const rightX = invLen;
    const rightZ = tangentDx * invLen;
    const bank = Math.min(0.11, bendS * 0.0014);

    for (let ix = 0; ix <= segW; ix++) {
      const u = ix / segW;
      const offset = (u - 0.5) * width;
      const px = centerX + rightX * offset;
      const pz = z + rightZ * offset;
      const py = Math.max(0, -offset) * bank * 0.45;

      positions.push(px, py, pz);
      uvs.push(u, t);
    }
  }

  const row = segW + 1;
  for (let iz = 0; iz < segL; iz++) {
    for (let ix = 0; ix < segW; ix++) {
      const a = iz * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Builds a razor-thin raised inner curb line hugging the inside of lane 1. */
function createInnerCurbGeometry(): THREE.BufferGeometry {
  const length = 128;
  const segL = 180;
  const startZ = 6;
  const curbHalfWidth = 0.045;
  const curbOffset = -6.18;

  const positions: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= segL; iz++) {
    const t = iz / segL;
    const s = t * length;
    const z = startZ - s;
    const bendS = Math.max(0, s - 13);
    const centerX = 0.0056 * Math.pow(bendS, 1.9);
    const tangentDx = bendS > 0 ? 0.0056 * 1.9 * Math.pow(bendS, 0.9) : 0;
    const invLen = 1 / Math.hypot(tangentDx, 1);
    const rightX = invLen;
    const rightZ = tangentDx * invLen;
    const bank = Math.min(0.11, bendS * 0.0014);
    const py = Math.max(0, -curbOffset) * bank * 0.45 + 0.03;

    positions.push(
      centerX + rightX * (curbOffset - curbHalfWidth),
      py,
      z + rightZ * (curbOffset - curbHalfWidth),
      centerX + rightX * (curbOffset + curbHalfWidth),
      py,
      z + rightZ * (curbOffset + curbHalfWidth),
    );
  }

  for (let iz = 0; iz < segL; iz++) {
    const a = iz * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function makeWebGLRenderer(
  canvas: HTMLCanvasElement,
  pattern: HTMLCanvasElement,
): TrackPoolRenderer | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }

  renderer.setClearColor(0x050608, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050608);
  scene.fog = new THREE.FogExp2(0x050608, 0.0255);

  const camera = new THREE.PerspectiveCamera(49, 1, 0.1, 160);
  camera.position.set(-2.3, 1.05, 4.6);

  const ambient = new THREE.AmbientLight(0xd9e3f0, 0.55);
  scene.add(ambient);

  const coldKey = new THREE.DirectionalLight(0xf0f6ff, 1.65);
  coldKey.position.set(10, 14, -18);
  scene.add(coldKey);

  const lowSkim = new THREE.DirectionalLight(0x9fb4cc, 0.85);
  lowSkim.position.set(-8, 4, 12);
  scene.add(lowSkim);

  const { colorMap, roughnessMap } = createTrackTexture(renderer.capabilities.getMaxAnisotropy());

  const trackGeometry = createCurvedTrackGeometry();
  const trackMaterial = new THREE.MeshStandardMaterial({
    map: colorMap,
    roughnessMap,
    roughness: 0.86,
    metalness: 0.12,
  });
  scene.add(new THREE.Mesh(trackGeometry, trackMaterial));

  const curbGeometry = createInnerCurbGeometry();
  const curbMaterial = new THREE.MeshBasicMaterial({
    color: 0xd9e0ea,
    transparent: true,
    opacity: 0.52,
  });
  scene.add(new THREE.Mesh(curbGeometry, curbMaterial));

  const caustic = new THREE.CanvasTexture(pattern);
  caustic.wrapS = caustic.wrapT = THREE.RepeatWrapping;
  caustic.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const uni = {
    lightMap: { value: caustic },
    head: { value: new THREE.Vector2() },
    res: { value: new THREE.Vector2() },
    distanceM: { value: 0 },
    time: { value: 0 },
    rate: { value: 0 },
    dive: { value: 0 },
  };

  const pool = new THREE.Scene();
  const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeometry = new THREE.PlaneGeometry(2, 2);
  const quadMaterial = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    vertexShader: "varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: WATER_FRAGMENT_SHADER,
  });
  pool.add(new THREE.Mesh(quadGeometry, quadMaterial));
  renderer.autoClear = false;

  const size = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    camera.aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1850000 / (w * h))));
    renderer.setSize(w, h, false);
    uni.res.value.set(canvas.width, canvas.height);
  };

  return {
    size,
    draw(s: TrackPoolFrameState) {
      const { x, y, d, meters, t, swim, rate, k } = s;
      if (d < 1) {
        const align = ease((k - 0.22) / 0.36);
        const camX = -2.35 + align * 0.82 + x * (0.72 - 0.56 * align);
        camera.position.set(camX, 2.1 - 0.86 * ease(k * 2) - align * 0.31 + y * 0.14, 4.8);
        camera.fov = 44 + rate * 16 + align * 6;
        camera.updateProjectionMatrix();
        camera.lookAt(2.1 + 1.05 * x - align * 3.63, 0.43 - align * 3.8, -34);
        camera.rotation.z = -(0.018 + 0.08 * rate + 0.024 * x) * (1 - align);
        colorMap.offset.y = roughnessMap.offset.y = ((meters * 5.2) / 128 + 0.062) % 1;
        renderer.render(scene, camera);
      } else {
        renderer.clear();
      }
      if (d > 0) {
        uni.time.value = t;
        uni.distanceM.value = swim;
        uni.dive.value = d;
        uni.head.value.set(x, y);
        uni.rate.value = rate;
        renderer.render(pool, lens);
      }
    },
    dispose() {
      quadMaterial.dispose();
      quadGeometry.dispose();
      caustic.dispose();
      trackGeometry.dispose();
      trackMaterial.dispose();
      curbGeometry.dispose();
      curbMaterial.dispose();
      colorMap.dispose();
      roughnessMap.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function TrackPoolScene() {
  const shell = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const metersRef = useRef<HTMLSpanElement>(null);

  const [pace, setPace] = useState(1);
  const [running, setRunning] = useState(true);
  const [pool, setPool] = useState(false);

  const mode = useRef({ pace, running });
  mode.current = { pace, running };

  function isReducedMotion() {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function sightHidden() {
    if (isReducedMotion() || !shell.current || !stage.current) return false;
    return shell.current.getBoundingClientRect().top > -0.42 * stage.current.offsetHeight;
  }

  function jump(wet: boolean) {
    if (!shell.current || !stage.current) return;
    const r = shell.current.getBoundingClientRect();
    window.scrollTo({
      top: window.scrollY + r.top + (r.height - stage.current.offsetHeight) * (wet ? 0.84 : 0.19),
      behavior: isReducedMotion() ? "instant" : "smooth",
    });
  }

  useEffect(() => {
    const el = shell.current;
    const panel = stage.current;
    const canvas = screen.current;
    if (!el || !panel || !canvas) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) setRunning(false);

    let active = false;
    let renderer: TrackPoolRenderer | null = null;
    let raf = 0;
    let previous = 0;
    let px = 0;
    let py = 0;
    let lastMeter = -1;
    let inPool = false;
    let settle = 0;

    const s: TrackPoolFrameState = { x: 0, y: 0, t: 0, meters: 0, swim: 0, d: 0, rate: 0.31, k: 0 };

    const motion = () => setRunning(!reduce.matches);
    const bike = document.querySelector<HTMLElement>(".voyage-athlete--cyclist");

    const scroll = (event?: Event) => {
      const rect = el.getBoundingClientRect();
      s.k = clamp(-rect.top / Math.max(1, rect.height - panel.offsetHeight));
      const raw = (s.k - 0.365) / 0.3;
      s.d = reduce.matches ? Number(raw >= 0.5) : ease(raw);
      panel.style.setProperty("--wet", String(s.d));

      const iris = reduce.matches ? 1 : clamp((s.k - 0.005) / 0.157);
      if (iris > 0 && iris < 1) {
        if (event) {
          cancelAnimationFrame(settle);
          settle = requestAnimationFrame(() => scroll());
        }
        const r = bike?.getBoundingClientRect();
        const cx = r ? r.left + r.width * (window.innerWidth < 768 ? 0.65 : 0.64) : panel.offsetWidth * 0.64;
        const cy = r ? r.top + r.height * 0.722 : panel.offsetHeight * 0.722;
        const radius = Math.hypot(
          Math.max(cx, panel.offsetWidth - cx),
          Math.max(cy, panel.offsetHeight - cy),
        );
        panel.style.clipPath = `circle(${radius * Math.pow(iris, 1.56)}px at ${cx}px ${cy}px)`;
      } else {
        panel.style.clipPath = iris >= 1 ? "none" : "circle(0% at 50% 50%)";
      }

      panel.style.setProperty("--ui", String(ease((iris - 0.76) / 0.25)));
      if ((s.d >= 0.5) !== inPool) {
        inPool = !inPool;
        setPool(inPool);
      }
      if (active) start();
    };

    const reset = () => {
      px = py = 0;
    };

    const look = (e: PointerEvent) => {
      if (e.pointerType === "touch" || reduce.matches) return;
      const r = panel.getBoundingClientRect();
      if (!r.width || !r.height) return;
      px = ((e.clientX - r.left) / r.width) * 2 - 1;
      py = ((e.clientY - r.top) / r.height) * 2 - 1;
    };

    function tick(now: number) {
      raf = 0;
      if (!active || document.hidden || !renderer) return;
      const dt = previous ? Math.min(0.075, (now - previous) / 1000) : 0;
      previous = now;
      const preset = PACES[mode.current.pace];

      if (mode.current.running && (s.k > 0 || reduce.matches)) {
        const f = 1 - Math.exp(-4.2 * dt);
        s.x += (px - s.x) * f;
        s.y += (py - s.y) * f;
        s.rate += ((preset.fov - 44) / 16 - s.rate) * f;
        const v = 4.4 + s.rate * 8.4;
        const speed = v * (1 - s.d) + (1.02 + s.rate * 1.95) * s.d;
        s.meters += speed * dt;
        s.swim += dt * (1.02 + s.rate * 1.95);
        s.t += dt;
      }

      const m = Math.floor(s.meters);
      if (lastMeter !== m && metersRef.current) {
        lastMeter = m;
        metersRef.current.textContent = `${String(m).padStart(4, "0")} M`;
      }

      renderer.draw(s);
      if (mode.current.running && (s.k > 0 || reduce.matches)) start();
      else previous = 0;
    }

    function start() {
      if (!raf && active && !document.hidden) raf = requestAnimationFrame(tick);
    }

    function stop() {
      cancelAnimationFrame(raf);
      raf = previous = 0;
    }

    function resize() {
      scroll();
      renderer?.size();
      start();
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        active = entry.isIntersecting;
        if (!active) {
          stop();
          return;
        }
        if (!renderer) {
          const pattern = createCausticLightCanvas();
          renderer =
            makeWebGLRenderer(canvas, pattern) ||
            createFlatTrackPoolRenderer(canvas, createTrackTexture(1).colorCanvas, pattern);
        }
        resize();
      },
      { rootMargin: "190px 0px" },
    );

    const visibility = () => (document.hidden ? stop() : start());
    const ro = new ResizeObserver(resize);
    ro.observe(panel);
    observer.observe(panel);
    el.addEventListener("restart", start);
    window.addEventListener("scroll", scroll, { passive: true });
    panel.addEventListener("pointermove", look);
    panel.addEventListener("pointerleave", reset);
    document.addEventListener("visibilitychange", visibility);
    reduce.addEventListener("change", motion);
    scroll();

    return () => {
      cancelAnimationFrame(settle);
      stop();
      renderer?.dispose();
      observer.disconnect();
      ro.disconnect();
      el.removeEventListener("restart", start);
      window.removeEventListener("scroll", scroll);
      panel.removeEventListener("pointermove", look);
      panel.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", visibility);
      reduce.removeEventListener("change", motion);
    };
  }, []);

  useEffect(() => {
    shell.current?.dispatchEvent(new Event("restart"));
  }, [running, pace]);

  return (
    <section ref={shell} className="distance" aria-label="Track and pool">
      <div
        ref={stage}
        className="cold-track"
        onFocusCapture={() => {
          if (sightHidden()) jump(false);
        }}
      >
        <canvas ref={screen} className="cold-track__canvas" aria-hidden="true" />
        <div className="cold-track__vignette" aria-hidden="true" />
        <div className="cold-track__overlay">
          <div className="discipline">
            <div className="cold-track__statement">
              <p className="cold-track__quote" aria-hidden={pool}>
                Progress is earned in repetition.
              </p>
              <p className="cold-track__quote" aria-hidden={!pool}>
                One more length.
              </p>
            </div>
            <div className="switch" role="group" aria-label="Select environment">
              <button type="button" aria-pressed={!pool} onClick={() => jump(false)}>
                Track
              </button>
              <button type="button" aria-pressed={pool} onClick={() => jump(true)}>
                Pool
              </button>
            </div>
          </div>
          <div className="cold-track__bar" role="region" aria-label="Pace controls">
            <div className="cold-track__telemetry" aria-live="off">
              <span className="cold-track__meters" ref={metersRef}>
                0000 M
              </span>
              <span className="cold-track__cadence">{running ? PACES[pace].cadence : "HOLD"}</span>
            </div>
            <div className="cold-track__paces" role="group" aria-label="Select pace">
              {PACES.map((p, i) => (
                <button
                  type="button"
                  key={p.id}
                  className={pace === i ? "is-active" : ""}
                  aria-pressed={pace === i}
                  onClick={() => {
                    setPace(i);
                    setRunning(true);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="cold-track__toggle"
              onClick={() => setRunning((value) => !value)}
            >
              {running ? "Pause" : pool ? "Swim" : "Run"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
