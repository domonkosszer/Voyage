"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

type Athlete = "runner" | "cyclist";
type Playback = { start: () => void; stop: () => void; resize: () => void };

export default function AthleteScene({
  athlete,
  visible,
  onReady,
  onError,
}: {
  athlete: Athlete;
  visible: boolean;
  onReady: () => void;
  onError: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const playback = useRef<Playback | null>(null);
  const active = useRef(visible);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: element,
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      onError();
      return;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = athlete === "runner" ? 1.08 : 1.04;

    let disposed = false;
    let raf = 0;
    let last = 0;
    let mixer: THREE.AnimationMixer | null = null;
    let model: THREE.Group | null = null;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 60);
    const target = new THREE.Vector3(0, athlete === "runner" ? 0.92 : 0.84, 0);

    if (athlete === "runner") {
      // Cold monolith lighting: hard ice-white edge carving out of pitch-black void.
      scene.add(new THREE.HemisphereLight(0xaec2d8, 0x090b0f, 0.72));

      const rim = new THREE.DirectionalLight(0xf2f7ff, 4.1);
      rim.position.set(-2.6, 3.8, -3.4);
      scene.add(rim);

      const key = new THREE.DirectionalLight(0xdde6f0, 1.95);
      key.position.set(2.9, 4.6, 2.3);
      scene.add(key);

      const coolFill = new THREE.DirectionalLight(0x8ba2bd, 0.65);
      coolFill.position.set(-3.0, 1.4, 2.2);
      scene.add(coolFill);
    } else {
      // Cold white expanse lighting: surgical contrast, zero warm amber cast.
      scene.add(new THREE.HemisphereLight(0xf4f6fa, 0x525a66, 1.75));

      const key = new THREE.DirectionalLight(0xf7faff, 2.55);
      key.position.set(3.2, 5.8, 2.6);
      scene.add(key);

      const rim = new THREE.DirectionalLight(0xc2d3e6, 1.65);
      rim.position.set(-3.4, 2.4, -3.2);
      scene.add(rim);
    }

    // Ground contact shadow (cyclist) or cold subtle floor sheen (runner).
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const context = shadowCanvas.getContext("2d");
    if (context) {
      const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 64);
      if (athlete === "runner") {
        gradient.addColorStop(0, "rgba(218, 230, 245, 0.18)");
        gradient.addColorStop(0.45, "rgba(180, 198, 220, 0.06)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        gradient.addColorStop(0, "rgba(7, 10, 14, 0.36)");
        gradient.addColorStop(0.4, "rgba(7, 10, 14, 0.16)");
        gradient.addColorStop(1, "rgba(7, 10, 14, 0)");
      }
      context.fillStyle = gradient;
      context.fillRect(0, 0, 128, 128);
    }
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(athlete === "runner" ? 1.85 : 2.55, athlete === "runner" ? 0.92 : 0.88),
      new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: athlete === "runner" ? 0.85 : 0.72,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.012;
    scene.add(shadow);

    let targetProgress = 0;
    let smoothProgress = 0;

    function positionCamera(progress: number) {
      const isMobile = window.matchMedia("(max-width: 767px)").matches;
      const aspectGuard = Math.max(1, 0.92 / Math.max(0.25, camera.aspect));

      if (athlete === "runner") {
        const approach = Math.min(1, progress / 0.78);
        const eased = approach * approach * (3 - 2 * approach);
        const azimuth = 0.78 - eased * (isMobile ? 0.74 : 0.96);
        const elevation = 0.24 - eased * 0.13;
        const distance = (5.45 - eased * 1.45) * aspectGuard;

        target.set(eased * 0.06, 0.92 + eased * 0.03, 0);
        camera.fov = 26 + eased * 4.2;
        camera.updateProjectionMatrix();
        camera.position.copy(target).add(
          new THREE.Vector3(azimuth, elevation, 1).normalize().multiplyScalar(distance),
        );
        camera.lookAt(target);
      } else {
        const sweep = Math.max(0, Math.min(1, (progress - 0.06) / 0.76));
        const eased = sweep * sweep * (3 - 2 * sweep);
        const azimuth = 0.18 + eased * (isMobile ? 0.56 : 0.78);
        const elevation = 0.06 + eased * 0.09;
        const distance = (5.25 - eased * 1.05) * aspectGuard;

        target.set(eased * 0.1, 0.84, 0);
        camera.fov = 26.5 + eased * 3.5;
        camera.updateProjectionMatrix();
        camera.position.copy(target).add(
          new THREE.Vector3(azimuth, elevation, 1).normalize().multiplyScalar(distance),
        );
        camera.lookAt(target);
      }
    }

    function resize() {
      if (!element || disposed) return;
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      positionCamera(smoothProgress);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 500 ? 1 : 1.5));
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    }

    const onScene = (event: Event) => {
      const detail = (event as CustomEvent<{ athlete: Athlete; progress: number }>).detail;
      if (detail.athlete !== athlete || disposed) return;
      targetProgress = detail.progress;
    };

    const section = element.closest<HTMLElement>(".voyage-campaign");
    if (section) {
      const bounds = section.getBoundingClientRect();
      const initial = Math.max(0, Math.min(1, -bounds.top / Math.max(1, bounds.height - window.innerHeight)));
      targetProgress = initial;
      smoothProgress = initial;
    }

    window.addEventListener("voyage:scene", onScene);

    const interval = window.matchMedia("(max-width: 767px)").matches ? 1000 / 30 : 1000 / 50;
    function tick(time: number) {
      if (disposed || !active.current || document.hidden) {
        raf = 0;
        last = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
      if (time - last < interval) return;
      const delta = last ? Math.min((time - last) / 1000, 0.08) : 0;
      last = time;

      // Damped inertia on camera scroll progress for weightless cinematic feel.
      const diff = targetProgress - smoothProgress;
      if (Math.abs(diff) > 0.0002) {
        smoothProgress += diff * Math.min(1, delta * 7.5 || 0.12);
        positionCamera(smoothProgress);
      }

      mixer?.update(delta);
      renderer.render(scene, camera);
    }

    const start = () => {
      if (!raf && !document.hidden && active.current) raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };
    const syncPage = () => {
      if (document.hidden) stop();
      else start();
    };

    playback.current = { start, stop, resize };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    document.addEventListener("visibilitychange", syncPage);
    resize();

    const loader = new GLTFLoader();
    loader.load(
      `/${athlete}/${athlete}.glb`,
      (gltf) => {
        if (disposed) return;
        model = gltf.scene;
        scene.add(model);
        const clip = THREE.AnimationClip.findByName(gltf.animations, athlete === "runner" ? "Jog" : "Ride");
        if (!clip) {
          onError();
          return;
        }
        mixer = new THREE.AnimationMixer(model);
        const action = mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity).play();
        resize();
        onReady();
        start();
      },
      undefined,
      onError,
    );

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
              for (const value of Object.values(material)) {
                if (value instanceof THREE.Texture) value.dispose();
              }
              material.dispose();
            }
          }
        });
      }
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      shadowTexture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athlete]);

  useEffect(() => {
    active.current = visible;
    if (visible) playback.current?.start();
    else playback.current?.stop();
  }, [visible]);

  return <canvas ref={canvas} className="voyage-athlete__canvas" aria-hidden="true" />;
}
