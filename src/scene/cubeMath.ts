export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CubePieceSpec {
  id: string;
  index: number;
  gx: -1 | 0 | 1;
  gy: -1 | 0 | 1;
  gz: -1 | 0 | 1;
  slabIndex: 0 | 1 | 2;
  basePos: Vec3;
  phase: number;
  twistAxis: Vec3;
  twistAmp: number;
  tintMix: number;
  isCore: boolean;
}

export type SlabIndex = 0 | 1 | 2;

export interface PieceOffsetOptions {
  isCubeHovered: boolean;
  isFocusedPiece: boolean;
  isSplit: boolean;
  selectedLayer?: SlabIndex | null;
}

export interface LayerMeta {
  slabIndex: SlabIndex;
  layerNumber: 1 | 2 | 3;
  title: string;
  shortLabel: string;
  description: string;
}

export interface LayerVisualTargets {
  outerOpacityFactor: number;
  emissiveBoost: number;
  coreBoost: number;
  edgeOpacityBoost: number;
  haloOpacity: number;
}

export interface CubeFraming {
  offsetX: number;
  offsetY: number;
  scale: number;
  cameraZ: number;
  fov: number;
}

export const GRID_AXIS = [-1, 0, 1] as const;
export const PIECE_SIZE = 0.84;
export const PIECE_GAP = 0.12;
export const CELL_PITCH = PIECE_SIZE + PIECE_GAP;
export const SLAB_SPLIT_SEPARATION = 1.02;
export const LAYER_FOCUS_SEPARATION = 1.38;
export const LAYER_FOCUS_FORWARD_Z = 0.88;
export const LAYER_DIM_BACK_Z = -0.68;
export const HOVER_RADIAL_LIFT = 0.16;
export const HOVER_VERTICAL_LIFT = 0.12;
export const FOCUSED_PIECE_BONUS_LIFT = 0.18;

/**
 * Semantic mapping for the 3 horizontal layers (each containing exactly 9 cobalt-glass pieces).
 * Top (slabIndex 2, gy +1) = Layer 1, Middle (slabIndex 1, gy 0) = Layer 2, Bottom (slabIndex 0, gy -1) = Layer 3.
 */
export const CUBE_LAYERS: readonly LayerMeta[] = [
  {
    slabIndex: 2,
    layerNumber: 1,
    title: 'Contribution Activity',
    shortLabel: 'Layer 1 · Contributions',
    description: 'Commits, contribution calendar, active days, and 2026 cadence.',
  },
  {
    slabIndex: 1,
    layerNumber: 2,
    title: 'Pull Requests & Reviews',
    shortLabel: 'Layer 2 · PRs & Reviews',
    description: 'Pull requests opened, merged, and code reviews submitted in 2026.',
  },
  {
    slabIndex: 0,
    layerNumber: 3,
    title: 'Issues & Repositories',
    shortLabel: 'Layer 3 · Issues & Repos',
    description: 'Issues opened, closed, and repositories created during 2026.',
  },
] as const;

export function getLayerMetaBySlab(slabIndex: SlabIndex): LayerMeta {
  return CUBE_LAYERS.find((l) => l.slabIndex === slabIndex) ?? CUBE_LAYERS[0];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-6) {
    return { x: 0, y: 1, z: 0 };
  }
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/**
 * Generates the exact 27-piece 3x3x3 cube layout grouped into 3 horizontal slabs.
 */
export function generateCubeLayout(): CubePieceSpec[] {
  const pieces: CubePieceSpec[] = [];
  let index = 0;

  for (const gy of GRID_AXIS) {
    const slabIndex = (gy + 1) as 0 | 1 | 2;
    for (const gz of GRID_AXIS) {
      for (const gx of GRID_AXIS) {
        const isCore = gx === 0 && gy === 0 && gz === 0;
        const phase = index * 1.137 + gx * 0.41 + gy * 0.73 + gz * 0.59;
        const twistAxis = normalizeVec3({
          x: Math.sin(phase * 1.3) * 0.65,
          y: Math.cos(phase * 0.9) * 0.85,
          z: Math.sin(phase * 1.7 + 1.1) * 0.55,
        });
        const distFromCenter = Math.hypot(gx, gy, gz);
        const tintMix = clamp((distFromCenter / Math.sqrt(3)) * 0.85 + ((index % 5) * 0.03), 0, 1);

        pieces.push({
          id: `piece-${index}`,
          index,
          gx,
          gy,
          gz,
          slabIndex,
          basePos: {
            x: gx * CELL_PITCH,
            y: gy * CELL_PITCH,
            z: gz * CELL_PITCH,
          },
          phase,
          twistAxis,
          twistAmp: isCore ? 0.095 : 0.045 + ((index % 7) * 0.008),
          tintMix,
          isCore,
        });

        index += 1;
      }
    }
  }

  return pieces;
}

/**
 * Zero-allocation variant of computePieceTargetOffset for hot animation loops.
 */
export function writePieceTargetOffset(
  piece: CubePieceSpec,
  options: PieceOffsetOptions,
  out: Vec3,
): Vec3 {
  const { isCubeHovered, isFocusedPiece, isSplit, selectedLayer = null } = options;
  const hasLayerFocus = selectedLayer !== null;
  const expanded = isSplit || hasLayerFocus;

  let dx = 0;
  let dy = 0;
  let dz = 0;

  if (expanded) {
    const separation = hasLayerFocus ? LAYER_FOCUS_SEPARATION : SLAB_SPLIT_SEPARATION;
    dy += (piece.slabIndex - 1) * separation;

    const planarGap = hasLayerFocus && piece.slabIndex === selectedLayer ? 0.08 : 0.05;
    dx += piece.gx * planarGap;
    dz += piece.gz * planarGap;

    if (hasLayerFocus) {
      if (piece.slabIndex === selectedLayer) {
        dz += LAYER_FOCUS_FORWARD_Z;
      } else {
        dz += LAYER_DIM_BACK_Z;
      }
    }

    if (isCubeHovered) {
      dy += (piece.slabIndex - 1) * 0.1 + 0.05;
    }

    if (isFocusedPiece) {
      const direction = piece.slabIndex === 0 ? -1 : 1;
      dy += direction * 0.16;
      dx += piece.gx * 0.08;
      dz += piece.gz * 0.08 + (piece.slabIndex === selectedLayer ? 0.1 : 0);
    }
  } else {
    if (isCubeHovered) {
      dx += piece.gx * HOVER_RADIAL_LIFT;
      dy += piece.gy * (HOVER_RADIAL_LIFT * 0.85) + HOVER_VERTICAL_LIFT;
      dz += piece.gz * HOVER_RADIAL_LIFT;
    }

    if (isFocusedPiece) {
      const ry = piece.gy + 0.45;
      const len = Math.hypot(piece.gx, ry, piece.gz);
      if (len >= 1e-6) {
        dx += (piece.gx / len) * FOCUSED_PIECE_BONUS_LIFT;
        dy += (ry / len) * FOCUSED_PIECE_BONUS_LIFT;
        dz += (piece.gz / len) * FOCUSED_PIECE_BONUS_LIFT;
      } else {
        dy += FOCUSED_PIECE_BONUS_LIFT;
      }
    }
  }

  out.x = dx;
  out.y = dy;
  out.z = dz;
  return out;
}

/**
 * Computes the target positional offset (delta from basePos) for a single cube piece.
 */
export function computePieceTargetOffset(
  piece: CubePieceSpec,
  options: PieceOffsetOptions,
): Vec3 {
  return writePieceTargetOffset(piece, options, { x: 0, y: 0, z: 0 });
}

/**
 * Zero-allocation variant of computeLayerVisualTargets for hot animation loops.
 */
export function writeLayerVisualTargets(
  slabIndex: SlabIndex,
  selectedLayer: SlabIndex | null,
  splitVisual: number,
  out: LayerVisualTargets,
): LayerVisualTargets {
  if (selectedLayer === null) {
    out.outerOpacityFactor = 1;
    out.emissiveBoost = splitVisual * 0.1;
    out.coreBoost = splitVisual * 0.2;
    out.edgeOpacityBoost = splitVisual * 0.08;
    out.haloOpacity = splitVisual * 0.18;
    return out;
  }

  if (slabIndex === selectedLayer) {
    out.outerOpacityFactor = 1.0;
    out.emissiveBoost = 0.42;
    out.coreBoost = 0.65;
    out.edgeOpacityBoost = 0.36;
    out.haloOpacity = 0.56;
    return out;
  }

  out.outerOpacityFactor = 0.24;
  out.emissiveBoost = -0.22;
  out.coreBoost = -0.28;
  out.edgeOpacityBoost = -0.11;
  out.haloOpacity = 0.04;
  return out;
}

/**
 * Computes material/halo focus targets so selecting a layer highlights it while dimming the other two.
 */
export function computeLayerVisualTargets(
  slabIndex: SlabIndex,
  selectedLayer: SlabIndex | null,
  splitVisual: number,
): LayerVisualTargets {
  if (selectedLayer === null) {
    return {
      outerOpacityFactor: 1,
      emissiveBoost: splitVisual * 0.1,
      coreBoost: splitVisual * 0.2,
      edgeOpacityBoost: splitVisual * 0.08,
      haloOpacity: splitVisual * 0.18,
    };
  }

  if (slabIndex === selectedLayer) {
    return {
      outerOpacityFactor: 1.0,
      emissiveBoost: 0.42,
      coreBoost: 0.65,
      edgeOpacityBoost: 0.36,
      haloOpacity: 0.56,
    };
  }

  return {
    outerOpacityFactor: 0.24,
    emissiveBoost: -0.22,
    coreBoost: -0.28,
    edgeOpacityBoost: -0.11,
    haloOpacity: 0.04,
  };
}

/**
 * Zero-allocation variant of computePieceIdleRotation for hot animation loops.
 */
export function writePieceIdleRotation(
  piece: CubePieceSpec,
  elapsedSeconds: number,
  isCubeHovered: boolean,
  isSplit: boolean,
  reducedMotion: boolean,
  out: Vec3,
): Vec3 {
  if (reducedMotion) {
    out.x = 0;
    out.y = 0;
    out.z = 0;
    return out;
  }

  const stateMultiplier = isSplit ? 0.35 : isCubeHovered ? 0.7 : 1.0;
  const speed = 0.55 + (piece.index % 5) * 0.09;
  const waveA = Math.sin(elapsedSeconds * speed + piece.phase);
  const waveB = Math.cos(elapsedSeconds * (speed * 0.78) + piece.phase * 1.4);
  const angle = piece.twistAmp * stateMultiplier;

  out.x = piece.twistAxis.x * waveA * angle;
  out.y = piece.twistAxis.y * waveB * angle;
  out.z = piece.twistAxis.z * (waveA * 0.6 + waveB * 0.4) * angle;
  return out;
}

/**
 * Computes subtle independent idle rotation angles for each piece.
 */
export function computePieceIdleRotation(
  piece: CubePieceSpec,
  elapsedSeconds: number,
  isCubeHovered: boolean,
  isSplit: boolean,
  reducedMotion: boolean,
): Vec3 {
  return writePieceIdleRotation(
    piece,
    elapsedSeconds,
    isCubeHovered,
    isSplit,
    reducedMotion,
    { x: 0, y: 0, z: 0 },
  );
}

/**
 * Zero-allocation variant of computePointerLightPosition for hot animation loops.
 */
export function writePointerLightPosition(
  pointerX: number,
  pointerY: number,
  cubeOffsetX: number,
  out: Vec3,
): Vec3 {
  const nx = clamp(Number.isFinite(pointerX) ? pointerX : 0, -1, 1);
  const ny = clamp(Number.isFinite(pointerY) ? pointerY : 0, -1, 1);

  out.x = cubeOffsetX + nx * 4.4;
  out.y = ny * 3.4 + 0.5;
  out.z = 4.8 - Math.abs(nx) * 0.7;
  return out;
}

/**
 * Maps normalized pointer coordinates [-1, 1] onto a dynamic studio light plane in front of the cube.
 */
export function computePointerLightPosition(
  pointerX: number,
  pointerY: number,
  cubeOffsetX = 0,
): Vec3 {
  return writePointerLightPosition(pointerX, pointerY, cubeOffsetX, { x: 0, y: 0, z: 0 });
}

/**
 * Adapts WebGL pixel ratio to device class so high-DPR mobile/desktop GPUs stay fluid without sacrificing sharpness.
 */
export function getAdaptivePixelRatio(
  devicePixelRatio: number,
  viewportWidth: number,
  isSoftwareGl: boolean,
): number {
  if (isSoftwareGl) return 1;
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const maxDpr = viewportWidth < 768 ? 1.5 : 1.75;
  return Math.min(safeDpr, maxDpr);
}

/**
 * Frame-rate-independent exponential damping helper.
 */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  deltaSeconds: number,
  reducedMotion = false,
): number {
  if (reducedMotion || deltaSeconds <= 0) {
    return target;
  }
  const safeDt = Math.min(deltaSeconds, 0.1);
  const alpha = 1 - Math.exp(-lambda * safeDt);
  return current + (target - current) * alpha;
}

/**
 * Responsive framing parameters so the 3D cube stays prominent and unobstructed across desktop, tablet, and mobile.
 */
export function getCubeFraming(width: number, height: number): CubeFraming {
  const safeWidth = Math.max(width, 320);
  const safeHeight = Math.max(height, 420);
  const aspect = safeWidth / safeHeight;

  if (safeWidth >= 1200) {
    return {
      offsetX: 2.05,
      offsetY: 0.04,
      scale: 0.92,
      cameraZ: 9.1,
      fov: 37,
    };
  }

  if (safeWidth >= 1024) {
    return {
      offsetX: 1.75,
      offsetY: 0.04,
      scale: 0.82,
      cameraZ: 9.5,
      fov: 39,
    };
  }

  if (safeWidth >= 768) {
    return {
      offsetX: 0,
      offsetY: 1.45,
      scale: 0.7,
      cameraZ: 10.2,
      fov: 41,
    };
  }

  const narrowScale = aspect < 0.55 ? 0.54 : 0.6;
  return {
    offsetX: 0,
    offsetY: 1.88,
    scale: narrowScale,
    cameraZ: 10.8,
    fov: 43,
  };
}

export function getCubeStateLabel(isSplit: boolean, selectedLayer: SlabIndex | null = null): string {
  if (selectedLayer !== null) {
    const meta = getLayerMetaBySlab(selectedLayer);
    return `Layer ${meta.layerNumber} focused: ${meta.title}`;
  }
  return isSplit ? 'Three horizontal slabs separated' : 'Assembled 27-piece cube';
}
