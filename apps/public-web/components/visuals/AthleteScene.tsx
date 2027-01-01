"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

type Athlete = "runner" | "cyclist";
type Playback = { start: () => void; stop: () => void; resize: () => void };

export default function AthleteScene({ athlete, visible, onReady, onError }: {
  athlete: Athlete; visible: boolean; onReady: () => void; onError: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const playback = useRef<Playback | null>(null);
  const active = useRef(visible);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: element, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      onError();
      return;
    }

    let disposed = false;
    let raf = 0;
    let last = 0;
    let mixer: THREE.AnimationMixer | null = null;
    let model: THREE.Group | null = null;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(29, 1, 0.05, 60);
    const target = new THREE.Vector3(0, athlete === "runner" ? 0.9 : 0.83, 0);
    scene.add(new THREE.HemisphereLight(0xf7f7f4, 0x6a6c70, 2.1));
    const key = new THREE.DirectionalLight(0xfff4e6, 2.3);
    key.position.set(3, 5, 3);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xc5d8f1, 1.35);
    fill.position.set(-3, 2, -3);
    scene.add(fill);

    // A soft, transparent contact shadow; no opaque plane or costly realtime shadow map.
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const context = shadowCanvas.getContext("2d");
    if (context) {
      const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
      gradient.addColorStop(0, "rgba(0,0,0,.34)");
      gradient.addColorStop(0.38, "rgba(0,0,0,.17)");
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 128, 128);
    }
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(athlete === "runner" ? 1.6 : 2.5, athlete === "runner" ? 0.72 : 0.9),
      new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.7 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.012;
    scene.add(shadow);

    let cameraProgress = 0;
    function positionCamera() {
      const isMobile = window.matchMedia("(max-width: 767px)").matches;
      const motion = athlete === "runner"
        ? Math.min(1, cameraProgress / 0.48)
        : Math.max(0, Math.min(1, (cameraProgress - 0.18) / 0.62));
      target.x = athlete === "runner" ? motion * 0.08 : motion * 0.12;
      const azimuth = athlete === "runner" ? 0.63 - motion * 0.22 : 0.28 + motion * (isMobile ? 0.36 : 0.55);
      camera.position.copy(target).add(new THREE.Vector3(
        azimuth, 0.12 + motion * 0.07, 1,
      ).normalize().multiplyScalar((athlete === "runner" ? 4.55 : 4.65) * Math.max(1, 0.92 / camera.aspect)));
      camera.lookAt(target);
    }
    function resize() {
      if (!element || disposed) return;
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      positionCamera();
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 500 ? 1 : 1.5));
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    }
    const onScene = (event: Event) => {
      const detail = (event as CustomEvent<{ athlete: Athlete; progress: number }>).detail;
      if (detail.athlete !== athlete || disposed) return;
      cameraProgress = detail.progress;
      positionCamera();
    };
    const section = element.closest<HTMLElement>(".voyage-campaign");
    if (section) {
      const bounds = (athlete === "cyclist" ? section.querySelector<HTMLElement>(".voyage-object__sequence") : section)?.getBoundingClientRect();
      if (bounds) cameraProgress = Math.max(0, Math.min(1, -bounds.top / Math.max(1, bounds.height - window.innerHeight)));
    }
    window.addEventListener("voyage:scene", onScene);

    const interval = window.matchMedia("(max-width: 767px)").matches ? 1000 / 30 : 1000 / 40;
    function tick(time: number) {
      if (disposed || !active.current || document.hidden) { raf = 0; last = 0; return; }
      raf = requestAnimationFrame(tick);
      if (time - last < interval) return;
      const delta = last ? Math.min((time - last) / 1000, 0.08) : 0;
      last = time;
      mixer?.update(delta);
      renderer.render(scene, camera);
    }
    const start = () => { if (!raf && !document.hidden && active.current) raf = requestAnimationFrame(tick); };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; };
    const syncPage = () => { if (document.hidden) stop(); else start(); };
    playback.current = { start, stop, resize };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    document.addEventListener("visibilitychange", syncPage);
    resize();

    const loader = new GLTFLoader();
    loader.load(`/${athlete}/${athlete}.glb`, (gltf) => {
      if (disposed) return;
      model = gltf.scene;
      scene.add(model);
      const clip = THREE.AnimationClip.findByName(gltf.animations, athlete === "runner" ? "Jog" : "Ride");
      if (!clip) { onError(); return; }
      mixer = new THREE.AnimationMixer(model);
      const action = mixer.clipAction(clip);
      // Jog is authored at 168 steps/min; Ride is authored at ~72 RPM.
      action.setLoop(THREE.LoopRepeat, Infinity).play();
      resize();
      onReady();
      start();
    }, undefined, () => { if (!disposed) onError(); });

    if (active.current) start();
    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncPage);
      window.removeEventListener("voyage:scene", onScene);
      playback.current = null;
      mixer?.stopAllAction();
      if (model) {
        model.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
              for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
              material.dispose();
            }
          }
        });
      }
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      shadowTexture.dispose();
      renderer.dispose();
      // StrictMode replays this effect on the same canvas. Losing its context
      // here makes the replacement renderer fail before it can initialize.
    };
  // The renderer's lifetime is the mounted model, not changes to intersection or callback identities.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athlete]);

  useEffect(() => {
    active.current = visible;
    if (visible) playback.current?.start();
    else playback.current?.stop();
  }, [visible]);

  return <canvas ref={canvas} className="voyage-athlete__canvas" aria-hidden="true" />;
}
