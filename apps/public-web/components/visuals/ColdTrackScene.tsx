"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface PacePreset {
  id: string;
  label: string;
  speed: number; // meters per second visual feel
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

/** Builds a crisp chalk-on-black running track texture procedurally on an offscreen canvas. */
function createTrackTexture(maxAnisotropy: number): { colorMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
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
    // Deep cold matte rubber/asphalt base
    ctx.fillStyle = "#050608";
    ctx.fillRect(0, 0, size, size);

    rctx.fillStyle = "#c8c8c8";
    rctx.fillRect(0, 0, size, size);

    // Deterministic pseudo-random generator for raw asphalt & chalk grain
    let seed = 49157;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Subtle monochrome surface aggregate grain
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

    // Helper for dry chalk line with subtle raw stipple edges
    const drawChalkLine = (x1: number, y1: number, x2: number, y2: number, width: number, color = "#edf0f5", alpha = 0.92) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.lineCap = "butt";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Chalk roughness contrast (chalk is rougher/brighter)
      rctx.save();
      rctx.strokeStyle = "#f0f0f0";
      rctx.lineWidth = width + 2;
      rctx.beginPath();
      rctx.moveTo(x1, y1);
      rctx.lineTo(x2, y2);
      rctx.stroke();
      rctx.restore();

      // Organic chalk speckle along the line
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

    // 9 architectural chalk lane boundaries (8 lanes)
    for (let i = 0; i <= lanes; i++) {
      const x = marginX + i * laneW;
      const isOuter = i === 0 || i === lanes;
      drawChalkLine(x, 0, x, size, isOuter ? 14 : 11, "#eef1f6", isOuter ? 0.96 : 0.88);
    }

    // Subtle dashed break / cut-in line along lane 2/3 border
    const dashX = marginX + laneW * 2.5;
    for (let y = 40; y < size; y += 136) {
      drawChalkLine(dashX, y, dashX, y + 66, 7, "#dce2ea", 0.52);
    }

    // Crisp transverse start / split line across all lanes
    const splitY = size * 0.74;
    drawChalkLine(marginX, splitY, size - marginX, splitY, 10, "#eef1f6", 0.9);

    // Subtle angled break-line crossing lanes (echoing brutalist athletic geometry)
    drawChalkLine(marginX, size * 0.44, size - marginX, size * 0.24, 9, "#eef1f6", 0.76);

    // Surgical micro-accent: ultra-fine cold pale-chalk directional ticks on two lanes only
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

    // Minimal stenciled lane numerals (1 to 8) painted flat on the black rubber
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 104px Arial, Helvetica, sans-serif";
    const numY = splitY - 102;
    for (let i = 0; i < lanes; i++) {
      const cx = marginX + (i + 0.5) * laneW;
      ctx.fillStyle = "rgba(238, 241, 246, 0.88)";
      ctx.fillText(String(i + 1), cx, numY);

      // Subtle stencil cut across the middle of the numeral
      ctx.fillStyle = "#050608";
      ctx.fillRect(cx - 46, numY - 2, 92, 5);

      // Dry chalk erosion over the numerals
      for (let g = 0; g < 160; g++) {
        ctx.fillStyle = `rgba(5, 6, 8, ${0.28 + rand() * 0.45})`;
        ctx.fillRect(cx + (rand() - 0.5) * 76, numY + (rand() - 0.5) * 86, 2.5, 2.5);
      }
    }
    ctx.restore();

    // Fine 10m cadence ticks along the inner curb edge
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

  return { colorMap, roughnessMap };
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

    // Straight foreground transitioning smoothly into a sweeping architectural right-hand turn
    const bendS = Math.max(0, s - 13);
    const centerX = 0.0056 * Math.pow(bendS, 1.9);
    const tangentDx = bendS > 0 ? 0.0056 * 1.9 * Math.pow(bendS, 0.9) : 0;
    const invLen = 1 / Math.hypot(tangentDx, 1);
    // Perpendicular vector in XZ plane pointing right of forward (-Z)
    const rightX = invLen;
    const rightZ = tangentDx * invLen;

    // Subtle track cant/banking inward on the curve
    const bank = Math.min(0.11, bendS * 0.0014);

    for (let ix = 0; ix <= segW; ix++) {
      const u = ix / segW;
      const offset = (u - 0.5) * width;
      const px = centerX + rightX * offset;
      const pz = z + rightZ * offset;
      // Outer lanes rise very gently as the curve deepens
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
      centerX + rightX * (curbOffset - curbHalfWidth), py, z + rightZ * (curbOffset - curbHalfWidth),
      centerX + rightX * (curbOffset + curbHalfWidth), py, z + rightZ * (curbOffset + curbHalfWidth),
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

export function ColdTrackScene() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const metersRef = useRef<HTMLSpanElement>(null);

  const [paceIndex, setPaceIndex] = useState(1);
  const [running, setRunning] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);

  const paceRef = useRef(PACES[1]);
  const runningRef = useRef(true);

  useEffect(() => {
    paceRef.current = PACES[paceIndex];
  }, [paceIndex]);

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setClearColor(0x050608, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050608);
    scene.fog = new THREE.FogExp2(0x050608, 0.0255);

    const camera = new THREE.PerspectiveCamera(49, 1, 0.1, 160);
    camera.position.set(-2.3, 1.05, 4.6);

    // Cold architectural grazing lighting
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
    const trackMesh = new THREE.Mesh(trackGeometry, trackMaterial);
    scene.add(trackMesh);

    const curbGeometry = createInnerCurbGeometry();
    const curbMaterial = new THREE.MeshBasicMaterial({
      color: 0xd9e0ea,
      transparent: true,
      opacity: 0.52,
    });
    const curbMesh = new THREE.Mesh(curbGeometry, curbMaterial);
    scene.add(curbMesh);

    let disposed = false;
    let visible = false;
    let raf = 0;
    let lastTime = 0;

    let currentSpeed = paceRef.current.speed;
    let currentFov = paceRef.current.fov;
    let currentBank = paceRef.current.bank;
    let pointerX = 0;
    let pointerY = 0;
    let smoothPointerX = 0;
    let smoothPointerY = 0;
    let scrollReveal = 0.5;
    let smoothScroll = 0.5;
    let totalMeters = 0;
    let lastMeterDisplay = -1;

    function updateCamera(dt: number) {
      const preset = paceRef.current;
      const targetSpeed = runningRef.current && !reducedMotion.matches ? preset.speed : 0;
      const targetFov = runningRef.current ? preset.fov : 43;
      const targetBank = runningRef.current ? preset.bank : 0.012;

      const k = Math.min(1, dt * 3.8 || 0.08);
      currentSpeed += (targetSpeed - currentSpeed) * k;
      currentFov += (targetFov - currentFov) * k;
      currentBank += (targetBank - currentBank) * k;
      smoothPointerX += (pointerX - smoothPointerX) * Math.min(1, dt * 4.5 || 0.1);
      smoothPointerY += (pointerY - smoothPointerY) * Math.min(1, dt * 4.5 || 0.1);
      smoothScroll += (scrollReveal - smoothScroll) * Math.min(1, dt * 5.0 || 0.1);

      // Advance UV offset along the curved ribbon so the track rushes smoothly toward the viewer
      if (currentSpeed > 0.001) {
        colorMap.offset.y += currentSpeed * dt * 0.068;
        roughnessMap.offset.y = colorMap.offset.y;
        totalMeters += currentSpeed * dt;
        const displayMeters = Math.floor(totalMeters);
        if (displayMeters !== lastMeterDisplay && metersRef.current) {
          lastMeterDisplay = displayMeters;
          metersRef.current.textContent = `${String(displayMeters).padStart(4, "0")} M`;
        }
      }

      // Low architectural frog perspective over lanes 2-3, descending smoothly on scroll
      const camY = 2.15 - smoothScroll * 1.18 + smoothPointerY * 0.14;
      const camX = -2.35 + smoothPointerX * 0.72;
      camera.position.set(camX, Math.max(0.76, camY), 4.8);

      if (Math.abs(camera.fov - currentFov) > 0.02) {
        camera.fov = currentFov;
        camera.updateProjectionMatrix();
      }

      const lookX = 2.1 + smoothPointerX * 1.05;
      const lookY = 0.62 - smoothScroll * 0.22;
      camera.lookAt(lookX, lookY, -34);

      // Subtle architectural banking roll into the right-hand curve
      camera.rotation.z = -(currentBank + smoothPointerX * 0.024);
    }

    function resize() {
      if (!canvas || disposed) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 640 ? 1.25 : 1.5));
      renderer.setSize(width, height, false);
      updateCamera(0);
      renderer.render(scene, camera);
    }

    function updateScrollProgress() {
      const bounds = section!.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const raw = (vh - bounds.top) / (vh + bounds.height * 0.45);
      scrollReveal = Math.max(0, Math.min(1, raw));
    }

    function onPointerMove(event: PointerEvent) {
      const bounds = section!.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const nx = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      const ny = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
      pointerX = Math.max(-1, Math.min(1, nx));
      pointerY = Math.max(-1, Math.min(1, ny));
    }

    function onPointerLeave() {
      pointerX = 0;
      pointerY = 0;
    }

    function tick(time: number) {
      if (disposed || !visible || document.hidden) {
        raf = 0;
        lastTime = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
      lastTime = time;

      updateCamera(dt);
      renderer.render(scene, camera);
    }

    const start = () => {
      if (disposed || document.hidden || !visible) return;
      if (reducedMotion.matches) {
        updateCamera(0);
        renderer.render(scene, camera);
        return;
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastTime = 0;
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      },
      { threshold: 0.02, rootMargin: "140px 0px" },
    );

    const resizeObserver = new ResizeObserver(resize);
    const onVisibility = () => (document.hidden ? stop() : start());

    observer.observe(section);
    resizeObserver.observe(canvas);
    window.addEventListener("scroll", updateScrollProgress, { passive: true });
    section.addEventListener("pointermove", onPointerMove, { passive: true });
    section.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    updateScrollProgress();
    resize();

    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("scroll", updateScrollProgress);
      section.removeEventListener("pointermove", onPointerMove);
      section.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      trackGeometry.dispose();
      trackMaterial.dispose();
      curbGeometry.dispose();
      curbMaterial.dispose();
      colorMap.dispose();
      roughnessMap.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, []);

  const currentPreset = PACES[paceIndex];

  return (
    <section
      ref={sectionRef}
      className="cold-track"
      aria-label="Kinetic track study"
    >
      {!webglFailed ? (
        <canvas ref={canvasRef} className="cold-track__canvas" aria-hidden="true" />
      ) : (
        <div className="cold-track__fallback" aria-hidden="true" />
      )}

      <div className="cold-track__vignette" aria-hidden="true" />

      <div className="cold-track__overlay">
        <div className="cold-track__statement">
          <p className="cold-track__quote">Progress is earned in repetition.</p>
        </div>

        <div className="cold-track__bar" role="region" aria-label="Track pace controls">
          <div className="cold-track__telemetry" aria-live="off">
            <span className="cold-track__meters" ref={metersRef}>0000 M</span>
            <span className="cold-track__cadence">{running ? currentPreset.cadence : "HOLD"}</span>
          </div>

          <div className="cold-track__paces" role="group" aria-label="Select track pace">
            {PACES.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={paceIndex === index ? "is-active" : ""}
                aria-pressed={paceIndex === index}
                onClick={() => {
                  setPaceIndex(index);
                  if (!running) setRunning(true);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="cold-track__toggle"
            onClick={() => setRunning((value) => !value)}
            aria-label={running ? "Pause track motion" : "Resume track motion"}
          >
            {running ? "PAUSE" : "RUN"}
          </button>
        </div>
      </div>
    </section>
  );
}
