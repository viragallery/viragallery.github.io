import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { auroraFragmentShader, auroraVertexShader } from './shaders';
import {
  buildAtelierBackdrop,
  buildGoldenParticles,
  buildLipstick,
  buildPedestal,
  buildPerfumeFlacon,
  buildSerumBottle,
  createSharedMaterials,
  createStudioEnvironment,
} from './sceneBuilders';
import type { SceneFocusId } from '../../data/products';
import { EDITORIAL_IMAGES } from '../../data/products';
import { SmartImage } from '../SmartImage';

export type SceneMood = 'champagne' | 'daylight' | 'night';

export interface MahoraSceneHandle {
  zoomBy: (factor: number) => void;
  resetView: () => void;
}

interface MahoraSceneProps {
  focus: SceneFocusId;
  mood: SceneMood;
  onSelectProduct: (key: SceneFocusId) => void;
  onHoverProduct?: (key: Exclude<SceneFocusId, 'overview'> | null) => void;
}

interface MoodPalette {
  bg: THREE.Color;
  fog: THREE.Color;
  auroraBase: THREE.Color;
  auroraMid: THREE.Color;
  auroraGold: THREE.Color;
  auroraRose: THREE.Color;
  auroraIntensity: number;
  keyColor: THREE.Color;
  keyIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  elixirIntensity: number;
  exposure: number;
}

const MOODS: Record<SceneMood, MoodPalette> = {
  champagne: {
    bg: new THREE.Color('#0B090A'),
    fog: new THREE.Color('#120D0E'),
    auroraBase: new THREE.Color('#0B090A'),
    auroraMid: new THREE.Color('#1F1416'),
    auroraGold: new THREE.Color('#E5B887'),
    auroraRose: new THREE.Color('#B56E64'),
    auroraIntensity: 1.05,
    keyColor: new THREE.Color('#FFE8C8'),
    keyIntensity: 2.85,
    fillColor: new THREE.Color('#E6ECFF'),
    fillIntensity: 1.05,
    rimColor: new THREE.Color('#F2B299'),
    rimIntensity: 18,
    hemiSky: new THREE.Color('#FFEAD2'),
    hemiGround: new THREE.Color('#2A1B19'),
    hemiIntensity: 0.72,
    elixirIntensity: 2.4,
    exposure: 1.12,
  },
  daylight: {
    bg: new THREE.Color('#1B1716'),
    fog: new THREE.Color('#241E1C'),
    auroraBase: new THREE.Color('#1A1615'),
    auroraMid: new THREE.Color('#3A302B'),
    auroraGold: new THREE.Color('#FFF0D8'),
    auroraRose: new THREE.Color('#DFC4B4'),
    auroraIntensity: 1.25,
    keyColor: new THREE.Color('#FFFDF8'),
    keyIntensity: 3.4,
    fillColor: new THREE.Color('#F0F5FF'),
    fillIntensity: 1.65,
    rimColor: new THREE.Color('#FFE4C4'),
    rimIntensity: 15,
    hemiSky: new THREE.Color('#FFFFFF'),
    hemiGround: new THREE.Color('#4B3D35'),
    hemiIntensity: 1.15,
    elixirIntensity: 1.9,
    exposure: 1.22,
  },
  night: {
    bg: new THREE.Color('#070609'),
    fog: new THREE.Color('#0C0A11'),
    auroraBase: new THREE.Color('#070609'),
    auroraMid: new THREE.Color('#151120'),
    auroraGold: new THREE.Color('#D49D66'),
    auroraRose: new THREE.Color('#7C4B68'),
    auroraIntensity: 0.92,
    keyColor: new THREE.Color('#FFD29D'),
    keyIntensity: 2.1,
    fillColor: new THREE.Color('#9FB4E8'),
    fillIntensity: 0.85,
    rimColor: new THREE.Color('#E59B78'),
    rimIntensity: 24,
    hemiSky: new THREE.Color('#8FA0D0'),
    hemiGround: new THREE.Color('#1A1014'),
    hemiIntensity: 0.48,
    elixirIntensity: 3.2,
    exposure: 1.04,
  },
};

const CAMERA_PRESETS: Record<
  SceneFocusId,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  overview: {
    pos: new THREE.Vector3(0.32, 2.15, 7.45),
    target: new THREE.Vector3(0, 1.12, 0.08),
  },
  perfume: {
    pos: new THREE.Vector3(0.55, 1.92, 3.45),
    target: new THREE.Vector3(0, 1.56, 0),
  },
  serum: {
    pos: new THREE.Vector3(2.65, 1.52, 2.85),
    target: new THREE.Vector3(1.52, 1.12, 0.56),
  },
  lipstick: {
    pos: new THREE.Vector3(-2.5, 1.28, 2.62),
    target: new THREE.Vector3(-1.54, 0.82, 0.62),
  },
};

function getResponsivePreset(focus: SceneFocusId, width: number) {
  const base = CAMERA_PRESETS[focus];
  if (width < 768) {
    const scale = focus === 'overview' ? 1.42 : 1.28;
    const offset = base.pos.clone().sub(base.target).multiplyScalar(scale);
    return { pos: base.target.clone().add(offset), target: base.target.clone() };
  }
  if (width < 1024) {
    const scale = focus === 'overview' ? 1.12 : 1.08;
    const offset = base.pos.clone().sub(base.target).multiplyScalar(scale);
    return { pos: base.target.clone().add(offset), target: base.target.clone() };
  }
  return { pos: base.pos.clone(), target: base.target.clone() };
}

export const MahoraScene = React.forwardRef<MahoraSceneHandle, MahoraSceneProps>(
  ({ focus, mood, onSelectProduct, onHoverProduct }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [webglFailed, setWebglFailed] = useState(false);

    const moodRef = useRef<SceneMood>(mood);
    const focusRef = useRef<SceneFocusId>(focus);
    const onSelectRef = useRef(onSelectProduct);
    const onHoverRef = useRef(onHoverProduct);

    const controlsRef = useRef<OrbitControls | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const transitionRef = useRef<{
      active: boolean;
      goalPos: THREE.Vector3;
      goalTarget: THREE.Vector3;
    }>({
      active: false,
      goalPos: CAMERA_PRESETS.overview.pos.clone(),
      goalTarget: CAMERA_PRESETS.overview.target.clone(),
    });

    useEffect(() => {
      moodRef.current = mood;
    }, [mood]);

    useEffect(() => {
      onSelectRef.current = onSelectProduct;
    }, [onSelectProduct]);

    useEffect(() => {
      onHoverRef.current = onHoverProduct;
    }, [onHoverProduct]);

    useEffect(() => {
      focusRef.current = focus;
      const w = containerRef.current?.clientWidth || window.innerWidth;
      const preset = getResponsivePreset(focus, w);
      transitionRef.current.goalPos.copy(preset.pos);
      transitionRef.current.goalTarget.copy(preset.target);
      transitionRef.current.active = true;
      if (controlsRef.current) {
        controlsRef.current.autoRotate = focus === 'overview';
      }
    }, [focus]);

    useImperativeHandle(ref, () => ({
      zoomBy: (factor: number) => {
        const cam = cameraRef.current;
        const ctrl = controlsRef.current;
        if (!cam || !ctrl) return;
        transitionRef.current.active = false;
        const offset = cam.position.clone().sub(ctrl.target);
        const nextLen = THREE.MathUtils.clamp(
          offset.length() * factor,
          ctrl.minDistance,
          ctrl.maxDistance
        );
        offset.setLength(nextLen);
        cam.position.copy(ctrl.target).add(offset);
      },
      resetView: () => {
        const w = containerRef.current?.clientWidth || window.innerWidth;
        const preset = getResponsivePreset('overview', w);
        transitionRef.current.goalPos.copy(preset.pos);
        transitionRef.current.goalTarget.copy(preset.target);
        transitionRef.current.active = true;
        onSelectRef.current('overview');
      },
    }));

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        });
      } catch {
        setWebglFailed(true);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = MOODS.champagne.exposure;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.transmissionResolutionScale = 0.75;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'pan-y';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = MOODS.champagne.bg.clone();
      const fog = new THREE.FogExp2(MOODS.champagne.fog.getHex(), 0.048);
      scene.fog = fog;

      // Studio PMREM reflections
      const envMap = createStudioEnvironment(renderer);
      scene.environment = envMap;

      // Camera
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const initialPreset = getResponsivePreset('overview', width);
      const camera = new THREE.PerspectiveCamera(width < 768 ? 48 : 36, width / height, 0.1, 60);
      camera.position.copy(initialPreset.pos);
      cameraRef.current = camera;

      const applyFramingOffset = (w: number, h: number) => {
        camera.aspect = w / h;
        camera.fov = w < 768 ? 48 : w < 1024 ? 41 : 36;
        if (w >= 1024) {
          // Shift the 3D atelier trio cleanly to the left so RTL Persian copy breathes on the right
          camera.setViewOffset(w, h, w * 0.155, -h * 0.015, w, h);
        } else {
          // Gently push the 3D trio slightly lower on mobile/tablet below the top headline
          camera.setViewOffset(w, h, 0, -h * 0.1, w, h);
        }
        camera.updateProjectionMatrix();
      };
      applyFramingOffset(width, height);

      // OrbitControls (smooth damping; wheel passes through to page unless Shift/Ctrl/Meta held)
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(initialPreset.target);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.enablePan = false;
      controls.enableZoom = false; // managed via +/- buttons + Shift/Ctrl+wheel so page scroll is silky
      controls.minDistance = 2.6;
      controls.maxDistance = 13.0;
      controls.minPolarAngle = 0.35;
      controls.maxPolarAngle = Math.PI * 0.485;
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.36;
      controls.update();
      controlsRef.current = controls;

      let idleTimer = 0;
      const onControlStart = () => {
        transitionRef.current.active = false;
        controls.autoRotate = false;
        window.clearTimeout(idleTimer);
      };
      const onControlEnd = () => {
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(() => {
          if (focusRef.current === 'overview') {
            controls.autoRotate = true;
          }
        }, 4200);
      };
      controls.addEventListener('start', onControlStart);
      controls.addEventListener('end', onControlEnd);

      // Ctrl/Meta + wheel zooms the 3D camera without hijacking normal page scroll
      const onWheel = (e: WheelEvent) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) {
          e.preventDefault();
          transitionRef.current.active = false;
          const factor = e.deltaY > 0 ? 1.09 : 0.91;
          const offset = camera.position.clone().sub(controls.target);
          offset.setLength(
            THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance)
          );
          camera.position.copy(controls.target).add(offset);
        }
      };
      renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

      // Smooth two-finger pinch zoom on mobile without blocking single-finger page scroll
      let lastPinchDist = 0;
      const onTouchStart = (e: TouchEvent) => {
        if (e.touches.length === 2) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          lastPinchDist = Math.hypot(dx, dy);
        }
      };
      const onTouchMove = (e: TouchEvent) => {
        if (e.touches.length === 2 && lastPinchDist > 0) {
          e.preventDefault();
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const factor = lastPinchDist / Math.max(10, dist);
          lastPinchDist = dist;
          transitionRef.current.active = false;
          const offset = camera.position.clone().sub(controls.target);
          offset.setLength(
            THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance)
          );
          camera.position.copy(controls.target).add(offset);
        }
      };
      const onTouchEnd = () => {
        lastPinchDist = 0;
      };
      renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
      renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: false });
      renderer.domElement.addEventListener('touchend', onTouchEnd, { passive: true });

      // ── Custom GLSL Fluid Aurora / Liquid Light Dome ──
      const auroraMat = new THREE.ShaderMaterial({
        vertexShader: auroraVertexShader,
        fragmentShader: auroraFragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uPointer: { value: new THREE.Vector2(0, 0) },
          uBaseColor: { value: MOODS.champagne.auroraBase.clone() },
          uMidColor: { value: MOODS.champagne.auroraMid.clone() },
          uGoldColor: { value: MOODS.champagne.auroraGold.clone() },
          uRoseColor: { value: MOODS.champagne.auroraRose.clone() },
          uIntensity: { value: MOODS.champagne.auroraIntensity },
        },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      });
      const auroraDome = new THREE.Mesh(new THREE.SphereGeometry(22, 48, 32), auroraMat);
      scene.add(auroraDome);

      // ── Lights (soft dynamic studio rig with PCF soft shadows) ──
      const hemi = new THREE.HemisphereLight(
        MOODS.champagne.hemiSky,
        MOODS.champagne.hemiGround,
        MOODS.champagne.hemiIntensity
      );
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(
        MOODS.champagne.keyColor,
        MOODS.champagne.keyIntensity
      );
      keyLight.position.set(4.5, 6.8, 5.2);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      const d = 3.8;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.022;
      keyLight.shadow.radius = 3.2;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(
        MOODS.champagne.fillColor,
        MOODS.champagne.fillIntensity
      );
      fillLight.position.set(-5.5, 3.6, 3.2);
      scene.add(fillLight);

      const rimLight = new THREE.SpotLight(
        MOODS.champagne.rimColor,
        MOODS.champagne.rimIntensity,
        18,
        Math.PI * 0.34,
        0.72,
        1.5
      );
      rimLight.position.set(-2.8, 4.4, -4.2);
      rimLight.target.position.set(0, 1.2, 0);
      scene.add(rimLight);
      scene.add(rimLight.target);

      // Warm golden backlight tucked behind the perfume flacon to illuminate the elixir
      const elixirGlow = new THREE.PointLight('#FFBE6B', MOODS.champagne.elixirIntensity, 6.5, 1.8);
      elixirGlow.position.set(0, 1.55, -0.55);
      scene.add(elixirGlow);

      // ── Stage Floor (reflective obsidian silk fading into fog) ──
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(18, 72),
        new THREE.MeshStandardMaterial({
          color: '#110C0E',
          roughness: 0.34,
          metalness: 0.22,
          envMapIntensity: 0.65,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      // ── Shared Luxury Materials & Display Trio ──
      const mats = createSharedMaterials();
      const stageGroup = new THREE.Group();
      scene.add(stageGroup);

      // 1. Center Pedestal + Perfume Flacon
      const centerH = 0.78;
      const centerPedestal = buildPedestal(
        0.92,
        centerH,
        mats.darkMarble,
        mats.champagneGold,
        mats.contactShadowTex
      );
      centerPedestal.position.set(0, 0, 0);
      stageGroup.add(centerPedestal);

      const { group: perfume, causticMat, liquidMat } = buildPerfumeFlacon(mats);
      perfume.position.set(0, centerH, 0);
      perfume.rotation.y = -0.18;
      stageGroup.add(perfume);

      // 2. Right-Front Pedestal + Dropper Serum
      const rightH = 0.5;
      const rightPedestal = buildPedestal(
        0.62,
        rightH,
        mats.travertine,
        mats.champagneGold,
        mats.contactShadowTex
      );
      rightPedestal.position.set(1.52, 0, 0.56);
      stageGroup.add(rightPedestal);

      const { group: serum, droplet } = buildSerumBottle(mats);
      serum.position.set(1.52, rightH, 0.56);
      serum.rotation.y = -0.38;
      stageGroup.add(serum);

      // 3. Left-Front Pedestal + Velvet Ruby Lipstick
      const leftH = 0.36;
      const leftPedestal = buildPedestal(
        0.64,
        leftH,
        mats.darkMarble,
        mats.roseGold,
        mats.contactShadowTex
      );
      leftPedestal.position.set(-1.54, 0, 0.62);
      stageGroup.add(leftPedestal);

      const lipstick = buildLipstick(mats);
      lipstick.position.set(-1.54, leftH, 0.62);
      lipstick.rotation.y = 0.32;
      stageGroup.add(lipstick);

      // Architectural backdrop screen & orbiting gold halo arches
      const { group: backdrop, haloOuter, haloInner } = buildAtelierBackdrop(mats);
      stageGroup.add(backdrop);

      // 3D Floating Golden Particles
      const isMobile = window.innerWidth < 768;
      const { points: particles, material: particleMat } = buildGoldenParticles(isMobile ? 140 : 260);
      scene.add(particles);

      // Subtle floating golden accent orbs orbiting gracefully around the trio
      const orbGeo = new THREE.SphereGeometry(0.036, 16, 16);
      const orb1 = new THREE.Mesh(orbGeo, mats.champagneGold);
      const orb2 = new THREE.Mesh(orbGeo, mats.roseGold);
      orb2.scale.setScalar(0.75);
      scene.add(orb1, orb2);

      // ── Raycasting for interactive hover & click-to-focus ──
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2(99, 99);
      const pointerSmooth = new THREE.Vector2(0, 0);
      const interactiveRoots = [perfume, serum, lipstick];
      let downX = 0;
      let downY = 0;
      let hoveredKey: Exclude<SceneFocusId, 'overview'> | null = null;

      const updateNdc = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const pickProduct = (): Exclude<SceneFocusId, 'overview'> | null => {
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(interactiveRoots, true);
        if (hits.length > 0) {
          const key = hits[0].object.userData.productKey as
            | Exclude<SceneFocusId, 'overview'>
            | undefined;
          return key ?? null;
        }
        return null;
      };

      const onPointerMove = (e: PointerEvent) => {
        updateNdc(e);
        if (e.pointerType === 'mouse') {
          const hit = pickProduct();
          if (hit !== hoveredKey) {
            hoveredKey = hit;
            renderer.domElement.dataset.cursorLabel = hit ? 'بررسی' : '';
            if (!hit) delete renderer.domElement.dataset.cursorLabel;
            onHoverRef.current?.(hit);
          }
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };

      const onPointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist > 6) return; // was an orbit drag, not a click
        updateNdc(e);
        const hit = pickProduct();
        if (hit) {
          onSelectRef.current(hit);
        } else if (focusRef.current !== 'overview') {
          onSelectRef.current('overview');
        }
      };

      renderer.domElement.addEventListener('pointermove', onPointerMove, { passive: true });
      renderer.domElement.addEventListener('pointerdown', onPointerDown, { passive: true });
      renderer.domElement.addEventListener('pointerup', onPointerUp, { passive: true });

      // ── Resize & visibility optimization ──
      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(1, entry.contentRect.width);
        const h = Math.max(1, entry.contentRect.height);
        renderer.setSize(w, h);
        applyFramingOffset(w, h);
      });
      resizeObserver.observe(container);

      let isVisible = true;
      const io = new IntersectionObserver(
        ([entry]) => {
          isVisible = entry.isIntersecting;
        },
        { threshold: 0.02 }
      );
      io.observe(container);

      // ── Animation Loop ──
      const clock = new THREE.Clock();
      let raf = 0;
      const targetScale = new THREE.Vector3();

      const animate = () => {
        raf = requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        if (!isVisible) return;

        const elapsed = clock.elapsedTime;

        // Smooth pointer parallax for shaders & subtle light drift
        const clampedX = THREE.MathUtils.clamp(pointerNdc.x, -1, 1);
        const clampedY = THREE.MathUtils.clamp(pointerNdc.y, -1, 1);
        pointerSmooth.x += (clampedX - pointerSmooth.x) * Math.min(1, dt * 3.5);
        pointerSmooth.y += (clampedY - pointerSmooth.y) * Math.min(1, dt * 3.5);

        auroraMat.uniforms.uTime.value = elapsed;
        auroraMat.uniforms.uPointer.value.copy(pointerSmooth);
        particleMat.uniforms.uTime.value = elapsed;
        particleMat.uniforms.uPointer.value.copy(pointerSmooth);
        causticMat.uniforms.uTime.value = elapsed;

        // Gentle ambient motion (alive yet serene)
        haloOuter.rotation.z = elapsed * 0.045;
        haloOuter.rotation.y = 0.12 + Math.sin(elapsed * 0.35) * 0.08 + pointerSmooth.x * 0.05;
        haloInner.rotation.z = -elapsed * 0.065;
        haloInner.rotation.x = -0.1 + Math.cos(elapsed * 0.42) * 0.07;

        droplet.position.y = 0.23 + Math.sin(elapsed * 2.1) * 0.016;
        liquidMat.emissiveIntensity = 0.32 + Math.sin(elapsed * 1.4) * 0.08;

        orb1.position.set(
          Math.cos(elapsed * 0.38) * 2.25,
          1.45 + Math.sin(elapsed * 0.9) * 0.28,
          Math.sin(elapsed * 0.38) * 1.15 - 0.2
        );
        orb2.position.set(
          Math.cos(elapsed * 0.31 + Math.PI) * 2.05,
          1.85 + Math.cos(elapsed * 0.78) * 0.22,
          Math.sin(elapsed * 0.31 + Math.PI) * 1.05 - 0.35
        );

        // Soft dynamic key-light sway
        keyLight.position.x = 4.5 + Math.sin(elapsed * 0.28) * 0.65 + pointerSmooth.x * 0.4;
        keyLight.position.z = 5.2 + Math.cos(elapsed * 0.24) * 0.45;

        // Subtle hover scale feedback (anchored at base y=0 so nothing floats!)
        const lerpS = Math.min(1, dt * 8);
        const setHoverScale = (obj: THREE.Object3D, key: Exclude<SceneFocusId, 'overview'>) => {
          const s = hoveredKey === key ? 1.035 : 1.0;
          targetScale.set(s, s, s);
          obj.scale.lerp(targetScale, lerpS);
        };
        setHoverScale(perfume, 'perfume');
        setHoverScale(serum, 'serum');
        setHoverScale(lipstick, 'lipstick');

        // Smooth lighting mood interpolation
        const pal = MOODS[moodRef.current];
        const ml = Math.min(1, dt * 3.2);
        (scene.background as THREE.Color).lerp(pal.bg, ml);
        fog.color.lerp(pal.fog, ml);
        auroraMat.uniforms.uBaseColor.value.lerp(pal.auroraBase, ml);
        auroraMat.uniforms.uMidColor.value.lerp(pal.auroraMid, ml);
        auroraMat.uniforms.uGoldColor.value.lerp(pal.auroraGold, ml);
        auroraMat.uniforms.uRoseColor.value.lerp(pal.auroraRose, ml);
        auroraMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(
          auroraMat.uniforms.uIntensity.value,
          pal.auroraIntensity,
          ml
        );
        keyLight.color.lerp(pal.keyColor, ml);
        keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, pal.keyIntensity, ml);
        fillLight.color.lerp(pal.fillColor, ml);
        fillLight.intensity = THREE.MathUtils.lerp(fillLight.intensity, pal.fillIntensity, ml);
        rimLight.color.lerp(pal.rimColor, ml);
        rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, pal.rimIntensity, ml);
        hemi.color.lerp(pal.hemiSky, ml);
        hemi.groundColor.lerp(pal.hemiGround, ml);
        hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, pal.hemiIntensity, ml);
        elixirGlow.intensity = THREE.MathUtils.lerp(
          elixirGlow.intensity,
          pal.elixirIntensity + Math.sin(elapsed * 1.6) * 0.25,
          ml
        );
        renderer.toneMappingExposure = THREE.MathUtils.lerp(
          renderer.toneMappingExposure,
          pal.exposure,
          ml
        );

        // One-shot smooth camera preset transition (yields immediately on drag)
        if (transitionRef.current.active) {
          const cl = 1 - Math.exp(-dt * 4.6);
          camera.position.lerp(transitionRef.current.goalPos, cl);
          controls.target.lerp(transitionRef.current.goalTarget, cl);
          if (
            camera.position.distanceTo(transitionRef.current.goalPos) < 0.015 &&
            controls.target.distanceTo(transitionRef.current.goalTarget) < 0.015
          ) {
            transitionRef.current.active = false;
          }
        }

        controls.autoRotate = controls.autoRotate && focusRef.current === 'overview';
        controls.update();
        renderer.render(scene, camera);
      };

      raf = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(idleTimer);
        resizeObserver.disconnect();
        io.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('end', onControlEnd);
        controls.dispose();
        renderer.domElement.removeEventListener('wheel', onWheel);
        renderer.domElement.removeEventListener('touchstart', onTouchStart);
        renderer.domElement.removeEventListener('touchmove', onTouchMove);
        renderer.domElement.removeEventListener('touchend', onTouchEnd);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);

        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
            obj.geometry?.dispose();
            const mat = obj.material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => m.dispose());
            } else if (mat) {
              mat.dispose();
            }
          }
        });
        envMap.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    if (webglFailed) {
      return (
        <div className="absolute inset-0 overflow-hidden bg-[#0B090A]">
          <SmartImage
            src={EDITORIAL_IMAGES.heroCard}
            fallbackSrcs={[EDITORIAL_IMAGES.heroCardFallback]}
            alt="کلکسیون لوکس ماهورا"
            wrapperClassName="w-full h-full"
            className="w-full h-full object-cover opacity-55"
            loading="eager"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-[#0B090A] via-[#0B090A]/55 to-transparent" />
        </div>
      );
    }

    return (
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full select-none"
        aria-label="صحنه سه‌بعدی تعاملی کلکسیون ماهورا"
      />
    );
  }
);

MahoraScene.displayName = 'MahoraScene';
