import { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CELL_PITCH,
  LAYER_DIM_BACK_Z,
  LAYER_FOCUS_FORWARD_Z,
  LAYER_FOCUS_SEPARATION,
  PIECE_SIZE,
  SLAB_SPLIT_SEPARATION,
  dampValue,
  generateCubeLayout,
  getAdaptivePixelRatio,
  getCubeFraming,
  getCubeStateLabel,
  getLayerMetaBySlab,
  writeLayerVisualTargets,
  writePieceIdleRotation,
  writePieceTargetOffset,
  writePointerLightPosition,
  type CubePieceSpec,
  type LayerVisualTargets,
  type SlabIndex,
} from '../scene/cubeMath';
import {
  createFloorGlowTexture,
  createGlassRoughnessTexture,
  detectSoftwareWebGL,
  isWebGLAvailable,
} from '../scene/cobaltMaterials';
import { createCubeHaptics, type CubeHapticsController } from '../scene/cubeHaptics';
import { CubeFallback } from './CubeFallback';

export interface CobaltCubeSceneProps {
  isSplit: boolean;
  onToggleSplit: () => void;
  selectedLayer?: SlabIndex | null;
  onSelectLayer?: (layer: SlabIndex | null) => void;
  resetSignal: number;
  reducedMotion: boolean;
  onHoverChange?: (isHovered: boolean) => void;
  compactMode?: boolean;
}

interface PieceRig {
  spec: CubePieceSpec;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  outerMat: THREE.MeshPhysicalMaterial;
  coreMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  baseOuterOpacity: number;
  currentOffset: THREE.Vector3;
  currentRot: THREE.Vector3;
  currentHoverMix: number;
  currentOpacityFactor: number;
  currentEmissiveBoost: number;
  currentCoreBoost: number;
  currentEdgeBoost: number;
}

// Pre-allocated scratch helpers outside the render loop (zero per-frame GC)
const _pointerNdc = new THREE.Vector2(0, 0);
const _targetLightPos = new THREE.Vector3(2.5, 1.5, 4.8);
const _baseEuler = new THREE.Euler(0.46, -0.68, 0.04, 'YXZ');
const _lightScratch = { x: 0, y: 0, z: 0 };
const _offsetScratch = { x: 0, y: 0, z: 0 };
const _rotScratch = { x: 0, y: 0, z: 0 };
const _offsetOpts = {
  isCubeHovered: false,
  isFocusedPiece: false,
  isSplit: false,
  selectedLayer: null as SlabIndex | null,
};
const _slabTargets: [LayerVisualTargets, LayerVisualTargets, LayerVisualTargets] = [
  { outerOpacityFactor: 1, emissiveBoost: 0, coreBoost: 0, edgeOpacityBoost: 0, haloOpacity: 0 },
  { outerOpacityFactor: 1, emissiveBoost: 0, coreBoost: 0, edgeOpacityBoost: 0, haloOpacity: 0 },
  { outerOpacityFactor: 1, emissiveBoost: 0, coreBoost: 0, edgeOpacityBoost: 0, haloOpacity: 0 },
];

export const CobaltCubeScene = memo(function CobaltCubeScene({
  isSplit,
  onToggleSplit,
  selectedLayer = null,
  onSelectLayer,
  resetSignal,
  reducedMotion,
  onHoverChange,
  compactMode = false,
}: CobaltCubeSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [isHoveredAttr, setIsHoveredAttr] = useState(false);

  // Store reactive React props in refs so WebGLRenderer mounts exactly once
  const isSplitRef = useRef(isSplit);
  const selectedLayerRef = useRef<SlabIndex | null>(selectedLayer);
  const reducedMotionRef = useRef(reducedMotion);
  const compactModeRef = useRef(compactMode);
  const onToggleSplitRef = useRef(onToggleSplit);
  const onSelectLayerRef = useRef(onSelectLayer);
  const onHoverChangeRef = useRef(onHoverChange);
  const requestWakeRef = useRef<(() => void) | null>(null);
  const resetViewRef = useRef<(() => void) | null>(null);
  const hapticsRef = useRef<CubeHapticsController | null>(null);

  useEffect(() => {
    isSplitRef.current = isSplit;
    hapticsRef.current?.syncExpandedState(isSplit || selectedLayerRef.current !== null);
    requestWakeRef.current?.();
  }, [isSplit]);

  useEffect(() => {
    selectedLayerRef.current = selectedLayer;
    hapticsRef.current?.syncExpandedState(isSplitRef.current || selectedLayer !== null);
    requestWakeRef.current?.();
  }, [selectedLayer]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
    hapticsRef.current?.setReducedMotion(reducedMotion);
    requestWakeRef.current?.();
  }, [reducedMotion]);

  useEffect(() => {
    compactModeRef.current = compactMode;
    requestWakeRef.current?.();
  }, [compactMode]);

  useEffect(() => {
    onToggleSplitRef.current = onToggleSplit;
  }, [onToggleSplit]);

  useEffect(() => {
    onSelectLayerRef.current = onSelectLayer;
  }, [onSelectLayer]);

  useEffect(() => {
    onHoverChangeRef.current = onHoverChange;
  }, [onHoverChange]);

  useEffect(() => {
    if (resetSignal > 0) {
      resetViewRef.current?.();
    }
  }, [resetSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (!isWebGLAvailable()) {
      setWebglUnavailable(true);
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL();
    const initialWidth = Math.max(container.clientWidth || window.innerWidth, 320);
    const initialHeight = Math.max(container.clientHeight || window.innerHeight, 420);
    const isMobileViewport = initialWidth < 768;
    const initialFraming = getCubeFraming(initialWidth, initialHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(getAdaptivePixelRatio(window.devicePixelRatio, initialWidth, isSoftwareGl));
    renderer.setSize(initialWidth, initialHeight);
    // Translucent glass sculpture is grounded by floorGlow; skipping shadow pass saves 27 draws/frame
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'pan-y';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x03060e, 0.032);

    const camera = new THREE.PerspectiveCamera(
      initialFraming.fov,
      initialWidth / initialHeight,
      0.1,
      60,
    );
    camera.position.set(0, 0.12, initialFraming.cameraZ);
    camera.lookAt(0, 0, 0);

    // Procedural studio environment map for realistic cobalt glass & bevel reflections on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Shared procedural textures
    const roughnessMap = createGlassRoughnessTexture();
    roughnessMap.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const floorGlowTex = createFloorGlowTexture();
    floorGlowTex.anisotropy = 4;

    // Balanced studio lighting rig powered by RoomEnvironment + lightweight directional/point lights
    // (avoids expensive per-pixel RectAreaLight LTC lookups and 1024x1024 shadow map passes)
    const hemiLight = new THREE.HemisphereLight(0x9bc4ff, 0x050b1d, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf6f9ff, 2.5);
    keyLight.position.set(6.5, 7.5, 6.2);
    scene.add(keyLight);

    const rimCobaltLight = new THREE.DirectionalLight(0x2268ff, 3.6);
    rimCobaltLight.position.set(-6.5, 3.2, -4.5);
    scene.add(rimCobaltLight);

    const iceBackLight = new THREE.DirectionalLight(0xc2ddff, 1.55);
    iceBackLight.position.set(3.2, -4.5, -5.2);
    scene.add(iceBackLight);

    // Dynamic pointer-following light source
    const pointerLight = new THREE.PointLight(0x8ac2ff, 32, 18, 1.6);
    pointerLight.position.set(initialFraming.offsetX + 1.8, 1.6, 4.8);
    scene.add(pointerLight);

    // Secondary cobalt accent light on desktop hardware GPUs only
    const pointerAccentLight =
      !isSoftwareGl && !isMobileViewport
        ? new THREE.PointLight(0x1d5bff, 18, 16, 1.75)
        : null;
    if (pointerAccentLight) {
      pointerAccentLight.position.set(initialFraming.offsetX - 1.6, -1.2, 3.4);
      scene.add(pointerAccentLight);
    }

    // Root stage pivot positioned responsively
    const stageRoot = new THREE.Group();
    stageRoot.position.set(initialFraming.offsetX, initialFraming.offsetY, 0);
    stageRoot.scale.setScalar(initialFraming.scale);
    scene.add(stageRoot);

    // Soft cobalt reflection disc beneath the sculpture for spatial depth & grounding
    const floorGlowGeo = new THREE.CircleGeometry(3.55, 48);
    const floorGlowMat = new THREE.MeshBasicMaterial({
      map: floorGlowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const floorGlow = new THREE.Mesh(floorGlowGeo, floorGlowMat);
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0, -2.55, 0);
    stageRoot.add(floorGlow);

    // Cube assembly pivot (handles smooth orbital tilt & drag rotation)
    const cubeRoot = new THREE.Group();
    cubeRoot.rotation.copy(_baseEuler);
    stageRoot.add(cubeRoot);

    // Shared geometries tuned for crisp bevels with ~50% fewer triangles than segment-4 glass
    const outerSegments = isSoftwareGl || isMobileViewport ? 2 : 3;
    const outerGeo = new RoundedBoxGeometry(PIECE_SIZE, PIECE_SIZE, PIECE_SIZE, outerSegments, 0.095);
    const coreGeo = new RoundedBoxGeometry(
      PIECE_SIZE * 0.78,
      PIECE_SIZE * 0.78,
      PIECE_SIZE * 0.78,
      1,
      0.065,
    );
    const edgeBaseGeo = new THREE.BoxGeometry(PIECE_SIZE * 0.94, PIECE_SIZE * 0.94, PIECE_SIZE * 0.94);
    const edgeGeo = new THREE.EdgesGeometry(edgeBaseGeo, 20);
    edgeBaseGeo.dispose();
    const hitGeo = new THREE.BoxGeometry(PIECE_SIZE * 1.04, PIECE_SIZE * 1.04, PIECE_SIZE * 1.04);
    // Single shared invisible raycast material across all 27 proxy boxes
    const sharedHitMat = new THREE.MeshBasicMaterial({ visible: false });

    // Subtle horizontal optical datum planes appearing softly under each separated slab
    const slabHaloBaseGeo = new THREE.BoxGeometry(3.08, 0.024, 3.08);
    const slabHaloGeo = new THREE.EdgesGeometry(slabHaloBaseGeo);
    slabHaloBaseGeo.dispose();
    const slabHaloMats = [0, 1, 2].map(
      () =>
        new THREE.LineBasicMaterial({
          color: 0x3f88ff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
    );
    const slabHalos = slabHaloMats.map((mat) => {
      const line = new THREE.LineSegments(slabHaloGeo, mat);
      line.visible = false;
      cubeRoot.add(line);
      return line;
    });

    // Generate the exact 27-piece 3x3x3 cube formation
    const layoutSpecs = generateCubeLayout();
    const pieceRigs: PieceRig[] = [];
    const interactables: THREE.Object3D[] = [];

    const abyssBlue = new THREE.Color(0x04123b);
    const deepCobalt = new THREE.Color(0x0b33a8);
    const electricCobalt = new THREE.Color(0x1656f0);
    const coreHeartColor = new THREE.Color(0x2876ff);

    for (const spec of layoutSpecs) {
      const group = new THREE.Group();
      group.position.set(spec.basePos.x, spec.basePos.y, spec.basePos.z);

      const shellColor = deepCobalt.clone().lerp(electricCobalt, 0.25 + spec.tintMix * 0.55);
      const coreTint = spec.isCore
        ? coreHeartColor.clone()
        : abyssBlue.clone().lerp(deepCobalt, 0.45 + spec.tintMix * 0.5);

      // Layer 1: Sculpted beveled outer cobalt glass shell
      // Uses high-IOR optical clearcoat transparency instead of full-scene transmission pass (eliminates extra render pass/frame)
      const baseOuterOpacity = isSoftwareGl ? 0.68 : 0.72;
      const outerMat = new THREE.MeshPhysicalMaterial({
        color: shellColor,
        emissive: new THREE.Color(0x061b66),
        emissiveIntensity: 0.28 + spec.tintMix * 0.14,
        roughness: 0.11,
        roughnessMap,
        metalness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        specularIntensity: 1.0,
        specularColor: new THREE.Color(0xcde2ff),
        ior: 1.56,
        iridescence: !isSoftwareGl && !isMobileViewport ? 0.18 : 0,
        iridescenceIOR: 1.35,
        envMapIntensity: 1.9,
        transparent: true,
        opacity: baseOuterOpacity,
        depthWrite: false,
      });

      const outerMesh = new THREE.Mesh(outerGeo, outerMat);
      outerMesh.renderOrder = 2;
      group.add(outerMesh);

      // Layer 2: Deep internal sapphire refraction volume using lightweight MeshStandardMaterial
      const coreMat = new THREE.MeshStandardMaterial({
        color: coreTint,
        emissive: spec.isCore ? new THREE.Color(0x1f6bff) : new THREE.Color(0x04124a),
        emissiveIntensity: spec.isCore ? 1.35 : 0.22 + spec.tintMix * 0.16,
        roughness: 0.32,
        metalness: 0.48,
        envMapIntensity: 1.35,
        transparent: true,
        opacity: 1.0,
      });

      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.renderOrder = 1;
      group.add(coreMesh);

      // Layer 3: Whisper-fine specular bevel highlight edge
      const edgeMat = new THREE.LineBasicMaterial({
        color: spec.isCore ? 0x9ec8ff : 0x5d9cff,
        transparent: true,
        opacity: spec.isCore ? 0.38 : 0.14,
        depthWrite: false,
      });
      const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
      edgeLines.renderOrder = 3;
      group.add(edgeLines);

      // Simplified invisible proxy box on layer 1 using the single shared hit material
      const hitMesh = new THREE.Mesh(hitGeo, sharedHitMat);
      hitMesh.userData.pieceIndex = spec.index;
      hitMesh.userData.slabIndex = spec.slabIndex;
      hitMesh.layers.set(1);
      group.add(hitMesh);
      interactables.push(hitMesh);

      cubeRoot.add(group);

      pieceRigs.push({
        spec,
        group,
        hitMesh,
        outerMat,
        coreMat,
        edgeMat,
        baseOuterOpacity,
        currentOffset: new THREE.Vector3(0, 0, 0),
        currentRot: new THREE.Vector3(0, 0, 0),
        currentHoverMix: 0,
        currentOpacityFactor: 1,
        currentEmissiveBoost: 0,
        currentCoreBoost: 0,
        currentEdgeBoost: 0,
      });
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster restricted exclusively to proxy collision boxes on layer 1
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    // Interactive state stored locally (zero 60Hz React setState calls)
    let isPointerInside = false;
    let isCubeHovered = false;
    let focusedPieceIndex: number | null = null;
    let focusedSlabIndex: SlabIndex | null = null;
    let lastRaycastTime = 0;

    // Gentle orbital drag state + auto-parallax
    let isDragging = false;
    let dragDistance = 0;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragYawOffset = 0;
    let dragPitchOffset = 0;
    let targetYawOffset = 0;
    let targetPitchOffset = 0;
    let splitVisual = isSplitRef.current || selectedLayerRef.current !== null ? 1 : 0;

    let currentFraming = initialFraming;
    let cachedRect = container.getBoundingClientRect();
    let frameId = 0;
    let disposed = false;
    let contextLost = false;
    let isInViewport = true;
    let isPageVisible = !document.hidden;
    let lastTimestamp = performance.now();
    let elapsedSeconds = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastHaloActiveLayer: SlabIndex | null | undefined = undefined;

    const refreshCachedRect = () => {
      cachedRect = container.getBoundingClientRect();
    };

    const haptics = createCubeHaptics({
      reducedMotion: reducedMotionRef.current,
      initialExpanded: isSplitRef.current || selectedLayerRef.current !== null,
      onFire: (event) => {
        container.setAttribute('data-haptics-last', event);
      },
    });
    hapticsRef.current = haptics;
    container.setAttribute('data-haptics-supported', haptics.supported ? 'true' : 'false');
    container.setAttribute('data-haptics-platform', haptics.platform);
    container.setAttribute('data-hovered-piece', 'none');

    const updatePausedAttr = (paused: boolean) => {
      container.setAttribute('data-render-paused', paused ? 'true' : 'false');
    };
    updatePausedAttr(false);

    const setHoverState = (nextHovered: boolean) => {
      if (isCubeHovered === nextHovered) return;
      isCubeHovered = nextHovered;
      setIsHoveredAttr(nextHovered);
      onHoverChangeRef.current?.(nextHovered);
      container.style.cursor = nextHovered ? (isDragging ? 'grabbing' : 'pointer') : 'default';
    };

    const runRaycast = (allowHoverHaptic = true) => {
      if (!isPointerInside) {
        focusedPieceIndex = null;
        focusedSlabIndex = null;
        container.setAttribute('data-hovered-piece', 'none');
        setHoverState(false);
        if (allowHoverHaptic) {
          haptics.handlePointerHover(false, null);
        }
        return;
      }
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const hitIndex = hits[0].object.userData.pieceIndex;
        const hitSlab = hits[0].object.userData.slabIndex;
        focusedPieceIndex = typeof hitIndex === 'number' ? hitIndex : null;
        focusedSlabIndex =
          hitSlab === 0 || hitSlab === 1 || hitSlab === 2 ? hitSlab : null;
        container.setAttribute(
          'data-hovered-piece',
          focusedPieceIndex !== null ? String(focusedPieceIndex) : 'none',
        );
        setHoverState(true);
        if (allowHoverHaptic) {
          haptics.handlePointerHover(true, focusedPieceIndex);
        }
      } else {
        focusedPieceIndex = null;
        focusedSlabIndex = null;
        container.setAttribute('data-hovered-piece', 'none');
        setHoverState(false);
        if (allowHoverHaptic) {
          haptics.handlePointerHover(false, null);
        }
      }
    };

    const stepSimulation = (dt: number) => {
      const reduced = reducedMotionRef.current;
      const activeLayer = selectedLayerRef.current;
      const expanded = isSplitRef.current || activeLayer !== null;
      const compact = compactModeRef.current;

      if (!reduced) {
        elapsedSeconds += dt;
      }

      // Smoothly damp slab separation first so framing scale and datum frames stay locked in sync
      splitVisual = dampValue(splitVisual, expanded ? 1 : 0, 5.8, dt, reduced);

      // Smoothly damp cube framing on resize transitions & zoom back smoothly when slabs expand
      const focusZoom = activeLayer !== null ? 0.27 : 0.25;
      const compactScaleFactor = compact ? 0.86 : 1;
      const targetScale = currentFraming.scale * compactScaleFactor * (1 - splitVisual * focusZoom);
      const targetOffsetX = compact ? currentFraming.offsetX + 0.35 : currentFraming.offsetX;
      const layerShiftY = activeLayer !== null ? -(activeLayer - 1) * 0.28 : 0;
      const targetOffsetY = currentFraming.offsetY - splitVisual * 0.08 + layerShiftY;
      stageRoot.position.x = dampValue(stageRoot.position.x, targetOffsetX, 6.2, dt, reduced);
      stageRoot.position.y = dampValue(stageRoot.position.y, targetOffsetY, 6.2, dt, reduced);
      const nextScale = dampValue(stageRoot.scale.x, targetScale, 6.4, dt, reduced);
      stageRoot.scale.setScalar(nextScale);

      // Dynamic pointer-following light glides in front of the glass blocks (zero allocation)
      writePointerLightPosition(_pointerNdc.x, _pointerNdc.y, targetOffsetX, _lightScratch);
      const focusLightY = activeLayer !== null ? (activeLayer - 1) * 1.1 : 0;
      _targetLightPos.set(_lightScratch.x, _lightScratch.y + focusLightY * 0.45, _lightScratch.z);
      pointerLight.position.x = dampValue(pointerLight.position.x, _targetLightPos.x, 6.5, dt, reduced);
      pointerLight.position.y = dampValue(pointerLight.position.y, _targetLightPos.y, 6.5, dt, reduced);
      pointerLight.position.z = dampValue(pointerLight.position.z, _targetLightPos.z, 6.5, dt, reduced);

      if (pointerAccentLight) {
        pointerAccentLight.position.x = dampValue(
          pointerAccentLight.position.x,
          targetOffsetX - _pointerNdc.x * 3.1,
          5.0,
          dt,
          reduced,
        );
        pointerAccentLight.position.y = dampValue(
          pointerAccentLight.position.y,
          -_pointerNdc.y * 2.1 - 0.6 + focusLightY * 0.35,
          5.0,
          dt,
          reduced,
        );
      }

      // Smoothly damp drag rotation & serene slow idle orbit
      dragYawOffset = dampValue(dragYawOffset, targetYawOffset, 8.5, dt, reduced);
      dragPitchOffset = dampValue(dragPitchOffset, targetPitchOffset, 8.5, dt, reduced);

      const idleYaw = reduced ? 0 : elapsedSeconds * (activeLayer !== null ? 0.08 : 0.14);
      const idlePitch = reduced ? 0 : Math.sin(elapsedSeconds * 0.32) * 0.045;
      const pointerTiltYaw = _pointerNdc.x * 0.18;
      const pointerTiltPitch = -_pointerNdc.y * 0.13;

      cubeRoot.rotation.y = _baseEuler.y + idleYaw + dragYawOffset + pointerTiltYaw;
      cubeRoot.rotation.x = _baseEuler.x + idlePitch + dragPitchOffset + pointerTiltPitch;
      cubeRoot.rotation.z = _baseEuler.z + (reduced ? 0 : Math.cos(elapsedSeconds * 0.24) * 0.025);

      // Subtle floating levitation
      cubeRoot.position.y = reduced
        ? 0
        : Math.sin(elapsedSeconds * 0.68) * 0.08 + (isCubeHovered ? 0.07 : 0);

      // Compute layer visual targets ONCE per slab (3 times/frame instead of 30)
      writeLayerVisualTargets(0, activeLayer, splitVisual, _slabTargets[0]);
      writeLayerVisualTargets(1, activeLayer, splitVisual, _slabTargets[1]);
      writeLayerVisualTargets(2, activeLayer, splitVisual, _slabTargets[2]);

      const haloColorDirty = lastHaloActiveLayer !== activeLayer;
      if (haloColorDirty) lastHaloActiveLayer = activeLayer;

      // Animate slab datum rings locked exactly beneath each separated slab
      const activeSeparation = activeLayer !== null ? LAYER_FOCUS_SEPARATION : SLAB_SPLIT_SEPARATION;
      for (let i = 0; i < slabHalos.length; i += 1) {
        const slab = i as SlabIndex;
        const line = slabHalos[i];
        const mat = slabHaloMats[i];
        const gy = i - 1;
        const layerTarget = _slabTargets[i];
        mat.opacity = dampValue(mat.opacity, expanded ? layerTarget.haloOpacity : 0, 7, dt, reduced);
        if (haloColorDirty) {
          mat.color.setHex(activeLayer === slab ? 0x99ccff : 0x2f6cd8);
        }
        line.visible = mat.opacity > 0.015;
        line.position.y = gy * (CELL_PITCH + activeSeparation * splitVisual);
        line.position.z =
          activeLayer === null
            ? 0
            : activeLayer === slab
              ? LAYER_FOCUS_FORWARD_Z * splitVisual
              : LAYER_DIM_BACK_Z * splitVisual;
      }

      // Soft cobalt floor glow breathes gently with hover and split state
      floorGlowMat.opacity = 0.56 + splitVisual * 0.16 + (isCubeHovered ? 0.12 : 0);
      floorGlow.position.y = -2.42 - splitVisual * 0.72;

      // Update each of the 27 individual glass pieces (zero heap allocations)
      const posLambda = expanded ? 5.6 : 6.8;
      _offsetOpts.isCubeHovered = isCubeHovered;
      _offsetOpts.isSplit = expanded;
      _offsetOpts.selectedLayer = activeLayer;

      for (let i = 0; i < pieceRigs.length; i += 1) {
        const rig = pieceRigs[i];
        const isFocused = focusedPieceIndex === i;
        const sameHoveredSlab = expanded && focusedSlabIndex === rig.spec.slabIndex;
        _offsetOpts.isFocusedPiece = isFocused;

        writePieceTargetOffset(rig.spec, _offsetOpts, _offsetScratch);
        writePieceIdleRotation(rig.spec, elapsedSeconds, isCubeHovered, expanded, reduced, _rotScratch);

        rig.currentOffset.x = dampValue(rig.currentOffset.x, _offsetScratch.x, posLambda, dt, reduced);
        rig.currentOffset.y = dampValue(rig.currentOffset.y, _offsetScratch.y, posLambda, dt, reduced);
        rig.currentOffset.z = dampValue(rig.currentOffset.z, _offsetScratch.z, posLambda, dt, reduced);

        rig.group.position.set(
          rig.spec.basePos.x + rig.currentOffset.x,
          rig.spec.basePos.y + rig.currentOffset.y,
          rig.spec.basePos.z + rig.currentOffset.z,
        );

        rig.currentRot.x = dampValue(rig.currentRot.x, _rotScratch.x, 6.2, dt, reduced);
        rig.currentRot.y = dampValue(rig.currentRot.y, _rotScratch.y, 6.2, dt, reduced);
        rig.currentRot.z = dampValue(rig.currentRot.z, _rotScratch.z, 6.2, dt, reduced);
        rig.group.rotation.set(rig.currentRot.x, rig.currentRot.y, rig.currentRot.z);

        const hoverTarget = isFocused ? 1 : sameHoveredSlab ? 0.52 : isCubeHovered ? 0.25 : 0;
        rig.currentHoverMix = dampValue(rig.currentHoverMix, hoverTarget, 9, dt, reduced);

        const layerVisual = _slabTargets[rig.spec.slabIndex];
        rig.currentOpacityFactor = dampValue(
          rig.currentOpacityFactor,
          layerVisual.outerOpacityFactor,
          6.8,
          dt,
          reduced,
        );
        rig.currentEmissiveBoost = dampValue(
          rig.currentEmissiveBoost,
          layerVisual.emissiveBoost,
          6.8,
          dt,
          reduced,
        );
        rig.currentCoreBoost = dampValue(
          rig.currentCoreBoost,
          layerVisual.coreBoost,
          6.8,
          dt,
          reduced,
        );
        rig.currentEdgeBoost = dampValue(
          rig.currentEdgeBoost,
          layerVisual.edgeOpacityBoost,
          6.8,
          dt,
          reduced,
        );

        const baseEmissive = rig.spec.isCore ? 1.35 : 0.22 + rig.spec.tintMix * 0.16;
        rig.coreMat.emissiveIntensity = Math.max(
          0.04,
          baseEmissive + rig.currentHoverMix * 0.5 + rig.currentCoreBoost,
        );
        rig.outerMat.emissiveIntensity = Math.max(
          0.04,
          0.26 + rig.spec.tintMix * 0.14 + rig.currentHoverMix * 0.22 + rig.currentEmissiveBoost,
        );
        rig.coreMat.opacity = Math.max(0.18, Math.min(1, rig.currentOpacityFactor));
        const wantDepthWrite = rig.currentOpacityFactor > 0.75;
        if (rig.coreMat.depthWrite !== wantDepthWrite) {
          rig.coreMat.depthWrite = wantDepthWrite;
        }
        rig.outerMat.opacity = Math.max(0.14, Math.min(1, rig.baseOuterOpacity * rig.currentOpacityFactor));
        rig.edgeMat.opacity = Math.max(
          0.03,
          (rig.spec.isCore ? 0.38 : 0.14) + rig.currentHoverMix * 0.26 + rig.currentEdgeBoost,
        );
      }
    };

    // Pace software WebGL safely using fenceSync + 80ms cooldown so UI & screenshots never stall
    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed || contextLost) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const shouldRenderContinuously = () => isInViewport && isPageVisible && !reducedMotionRef.current;

    const scheduleNextFrame = () => {
      if (disposed || contextLost) return;
      if (!shouldRenderContinuously()) {
        renderBusy = false;
        updatePausedAttr(!isInViewport || !isPageVisible);
        if (renderDirty && isInViewport && isPageVisible) {
          requestWake();
        }
        return;
      }
      updatePausedAttr(false);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed || contextLost || !isInViewport || !isPageVisible) {
        renderBusy = false;
        updatePausedAttr(true);
        return;
      }
      renderDirty = false;
      const now = performance.now();
      const dt = Math.min((now - lastTimestamp) / 1000, 0.06);
      lastTimestamp = now;

      stepSimulation(dt);
      renderer.render(scene, camera);

      if (reducedMotionRef.current) {
        if (isSoftwareGl) {
          afterDraw(() => {
            renderBusy = false;
            if (renderDirty && isInViewport && isPageVisible) requestWake();
          });
        } else {
          renderBusy = false;
          if (renderDirty && isInViewport && isPageVisible) requestWake();
        }
      } else {
        scheduleNextFrame();
      }
    };

    const requestWake = () => {
      if (disposed || contextLost || !isInViewport || !isPageVisible) {
        updatePausedAttr(!isInViewport || !isPageVisible);
        return;
      }
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      updatePausedAttr(false);
      lastTimestamp = performance.now();
      frameId = requestAnimationFrame(tick);
    };

    requestWakeRef.current = requestWake;

    resetViewRef.current = () => {
      targetYawOffset = 0;
      targetPitchOffset = 0;
      requestWake();
    };

    // Cached bounding rect — avoids layout thrash on every pointermove
    const updatePointerFromClient = (clientX: number, clientY: number) => {
      if (cachedRect.width === 0 || cachedRect.height === 0) return;
      const nx = ((clientX - cachedRect.left) / cachedRect.width) * 2 - 1;
      const ny = -((clientY - cachedRect.top) / cachedRect.height) * 2 + 1;
      _pointerNdc.set(
        Math.max(-1, Math.min(1, nx)),
        Math.max(-1, Math.min(1, ny)),
      );
      isPointerInside =
        clientX >= cachedRect.left &&
        clientX <= cachedRect.right &&
        clientY >= cachedRect.top &&
        clientY <= cachedRect.bottom;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!isDragging && (!isInViewport || !isPageVisible)) return;
      updatePointerFromClient(event.clientX, event.clientY);

      if (isDragging) {
        const dx = event.clientX - dragStartX;
        const dy = event.clientY - dragStartY;
        dragDistance = Math.hypot(dx, dy);
        targetYawOffset = Math.max(-1.6, Math.min(1.6, targetYawOffset + event.movementX * 0.008));
        targetPitchOffset = Math.max(-0.65, Math.min(0.65, targetPitchOffset + event.movementY * 0.006));
        container.style.cursor = 'grabbing';
        if (reducedMotionRef.current) requestWake();
        return;
      }

      const now = performance.now();
      if (now - lastRaycastTime >= 40) {
        lastRaycastTime = now;
        runRaycast();
      }
      if (reducedMotionRef.current) requestWake();
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      updatePointerFromClient(event.clientX, event.clientY);
      // Skip hover haptic on direct press so touch taps do not emit enter + click overlap
      runRaycast(false);
      if (isCubeHovered) {
        isDragging = true;
        dragDistance = 0;
        dragStartX = event.clientX;
        dragStartY = event.clientY;
        container.style.cursor = 'grabbing';
      }
    };

    const handlePointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      container.style.cursor = isCubeHovered ? 'pointer' : 'default';
      if (dragDistance < 7) {
        const prevExpanded = isSplitRef.current || selectedLayerRef.current !== null;
        if (onSelectLayerRef.current && focusedSlabIndex !== null) {
          const next = selectedLayerRef.current === focusedSlabIndex ? null : focusedSlabIndex;
          const nextExpanded = next !== null ? true : isSplitRef.current;
          // Fire transition haptic synchronously inside the user gesture for Android Chrome support;
          // subsequent React prop effect deduplicates via syncExpandedState.
          if (nextExpanded !== prevExpanded) {
            haptics.syncExpandedState(nextExpanded);
          } else {
            haptics.handleBlockClick();
          }
          onSelectLayerRef.current(next);
        } else {
          haptics.syncExpandedState(!prevExpanded);
          onToggleSplitRef.current();
        }
      }
      if (reducedMotionRef.current) requestWake();
    };

    const handlePointerLeave = () => {
      isPointerInside = false;
      focusedPieceIndex = null;
      focusedSlabIndex = null;
      container.setAttribute('data-hovered-piece', 'none');
      setHoverState(false);
      haptics.handlePointerHover(false, null);
      if (reducedMotionRef.current) requestWake();
    };

    const handleResize = () => {
      const width = Math.max(container.clientWidth || window.innerWidth, 320);
      const height = Math.max(container.clientHeight || window.innerHeight, 420);
      refreshCachedRect();
      currentFraming = getCubeFraming(width, height);
      camera.fov = currentFraming.fov;
      camera.aspect = width / height;
      camera.position.z = currentFraming.cameraZ;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      renderer.setPixelRatio(getAdaptivePixelRatio(window.devicePixelRatio, width, isSoftwareGl));
      requestWake();
    };

    const handleVisibilityChange = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible && isInViewport) {
        requestWake();
      } else {
        updatePausedAttr(true);
      }
    };

    // Pause 3D WebGL completely while hero sculpture is scrolled offscreen (frees GPU/CPU for Rewind Story)
    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isInViewport = entry.isIntersecting;
              if (isInViewport && isPageVisible) {
                refreshCachedRect();
                requestWake();
              } else {
                updatePausedAttr(true);
              }
            },
            { threshold: 0.01, rootMargin: '-64px 0px 0px 0px' },
          )
        : null;
    intersectionObserver?.observe(container);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      setWebglUnavailable(true);
    };

    const handleContextRestored = () => {
      contextLost = false;
      setWebglUnavailable(false);
      requestWake();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('scroll', refreshCachedRect, { passive: true });
    container.addEventListener('pointerdown', handlePointerDown);
    container.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('pointerup', handlePointerUp);
    document.addEventListener('pointerleave', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', handleResize);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    // Draw initial crisp frame immediately
    stepSimulation(0.016);
    requestWake();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      intersectionObserver?.disconnect();
      haptics.dispose();
      hapticsRef.current = null;
      requestWakeRef.current = null;
      resetViewRef.current = null;

      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', refreshCachedRect);
      container.removeEventListener('pointerdown', handlePointerDown);
      container.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('pointerleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      outerGeo.dispose();
      coreGeo.dispose();
      edgeGeo.dispose();
      hitGeo.dispose();
      sharedHitMat.dispose();
      slabHaloGeo.dispose();
      for (const mat of slabHaloMats) {
        mat.dispose();
      }
      floorGlowGeo.dispose();
      floorGlowMat.dispose();
      roughnessMap.dispose();
      floorGlowTex.dispose();
      envTarget.dispose();

      for (const rig of pieceRigs) {
        rig.outerMat.dispose();
        rig.coreMat.dispose();
        rig.edgeMat.dispose();
      }

      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <CubeFallback
        isSplit={isSplit}
        selectedLayer={selectedLayer}
        onToggleSplit={onToggleSplit}
        reducedMotion={reducedMotion}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="cobalt-cube-canvas"
      data-cube-state={isSplit || selectedLayer !== null ? 'split' : 'assembled'}
      data-cube-hovered={isHoveredAttr ? 'true' : 'false'}
      data-piece-count="27"
      data-layer-counts="9,9,9"
      data-selected-layer={
        selectedLayer !== null ? String(getLayerMetaBySlab(selectedLayer).layerNumber) : 'none'
      }
      role="img"
      aria-label={`Interactive 3D cobalt glass sculpture: ${getCubeStateLabel(isSplit, selectedLayer)}. Click any layer to highlight and expand it, or use the controls below.`}
      className="h-full w-full select-none"
    />
  );
});
