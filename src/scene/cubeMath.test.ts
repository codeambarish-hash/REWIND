import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CELL_PITCH,
  CUBE_LAYERS,
  LAYER_DIM_BACK_Z,
  LAYER_FOCUS_FORWARD_Z,
  LAYER_FOCUS_SEPARATION,
  SLAB_SPLIT_SEPARATION,
  computeLayerVisualTargets,
  computePieceIdleRotation,
  computePieceTargetOffset,
  computePointerLightPosition,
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
} from './cubeMath';

test('generateCubeLayout produces exactly 27 unique pieces across 3 horizontal slabs', () => {
  const layout = generateCubeLayout();
  assert.equal(layout.length, 27);

  const coords = new Set(layout.map((p) => `${p.gx},${p.gy},${p.gz}`));
  assert.equal(coords.size, 27);

  const slabCounts = [0, 0, 0];
  let coreCount = 0;
  for (const piece of layout) {
    slabCounts[piece.slabIndex] += 1;
    if (piece.isCore) coreCount += 1;
    assert.equal(piece.basePos.x, piece.gx * CELL_PITCH);
    assert.equal(piece.basePos.y, piece.gy * CELL_PITCH);
    assert.equal(piece.basePos.z, piece.gz * CELL_PITCH);
  }

  assert.deepEqual(slabCounts, [9, 9, 9]);
  assert.equal(coreCount, 1);
});

test('computePieceTargetOffset lifts pieces on hover and separates into 3 slabs on click', () => {
  const layout = generateCubeLayout();
  const bottom = layout.find((p) => p.gx === -1 && p.gy === -1 && p.gz === 1)!;
  const middle = layout.find((p) => p.gx === 0 && p.gy === 0 && p.gz === 0)!;
  const top = layout.find((p) => p.gx === 1 && p.gy === 1 && p.gz === 1)!;

  const rest = computePieceTargetOffset(top, {
    isCubeHovered: false,
    isFocusedPiece: false,
    isSplit: false,
  });
  assert.deepEqual(rest, { x: 0, y: 0, z: 0 });

  const hovered = computePieceTargetOffset(top, {
    isCubeHovered: true,
    isFocusedPiece: false,
    isSplit: false,
  });
  assert.ok(hovered.x > 0);
  assert.ok(hovered.y > 0);
  assert.ok(hovered.z > 0);

  const bottomSplit = computePieceTargetOffset(bottom, {
    isCubeHovered: false,
    isFocusedPiece: false,
    isSplit: true,
  });
  const middleSplit = computePieceTargetOffset(middle, {
    isCubeHovered: false,
    isFocusedPiece: false,
    isSplit: true,
  });
  const topSplit = computePieceTargetOffset(top, {
    isCubeHovered: false,
    isFocusedPiece: false,
    isSplit: true,
  });

  assert.equal(bottomSplit.y, -SLAB_SPLIT_SEPARATION);
  assert.equal(middleSplit.y, 0);
  assert.equal(topSplit.y, SLAB_SPLIT_SEPARATION);
});

test('computePieceIdleRotation respects reduced-motion preference', () => {
  const [piece] = generateCubeLayout();
  const still = computePieceIdleRotation(piece, 4.2, false, false, true);
  assert.deepEqual(still, { x: 0, y: 0, z: 0 });

  const moving = computePieceIdleRotation(piece, 4.2, false, false, false);
  assert.ok(Math.abs(moving.x) + Math.abs(moving.y) + Math.abs(moving.z) > 0);
});

test('computePointerLightPosition clamps out-of-range pointer coordinates', () => {
  const light = computePointerLightPosition(3, -5, 2.0);
  assert.ok(light.x > 5 && light.x < 7);
  assert.ok(light.y < -2);
  assert.ok(light.z > 3.5);
});

test('dampValue approaches target smoothly and snaps when reducedMotion is true', () => {
  const next = dampValue(0, 10, 6, 0.016, false);
  assert.ok(next > 0 && next < 10);

  const instant = dampValue(0, 10, 6, 0.016, true);
  assert.equal(instant, 10);
});

test('getCubeFraming separates desktop and mobile layouts cleanly', () => {
  const desktop = getCubeFraming(1440, 900);
  const mobile = getCubeFraming(390, 844);
  assert.ok(desktop.offsetX > 1.5);
  assert.equal(mobile.offsetX, 0);
  assert.ok(mobile.offsetY > desktop.offsetY);
  assert.ok(desktop.scale > mobile.scale);
});

test('getCubeStateLabel returns clear accessible labels', () => {
  assert.match(getCubeStateLabel(false), /27-piece/);
  assert.match(getCubeStateLabel(true), /slabs/i);
  assert.match(getCubeStateLabel(true, 2), /Layer 1 focused/i);
  assert.match(getCubeStateLabel(true, 1), /Layer 2 focused/i);
  assert.match(getCubeStateLabel(true, 0), /Layer 3 focused/i);
});

test('CUBE_LAYERS maps 3 distinct layers with 9 pieces each from top to bottom', () => {
  assert.equal(CUBE_LAYERS.length, 3);
  assert.deepEqual(
    CUBE_LAYERS.map((l) => [l.layerNumber, l.slabIndex]),
    [
      [1, 2],
      [2, 1],
      [3, 0],
    ],
  );
  const layout = generateCubeLayout();
  for (const layer of CUBE_LAYERS) {
    assert.equal(layout.filter((p) => p.slabIndex === layer.slabIndex).length, 9);
    assert.equal(getLayerMetaBySlab(layer.slabIndex).layerNumber, layer.layerNumber);
  }
});

test('computePieceTargetOffset expands and brings selected layer forward while stepping others back', () => {
  const layout = generateCubeLayout();
  const top = layout.find((p) => p.gx === 0 && p.gy === 1 && p.gz === 0)!;
  const middle = layout.find((p) => p.gx === 0 && p.gy === 0 && p.gz === 0)!;
  const bottom = layout.find((p) => p.gx === 0 && p.gy === -1 && p.gz === 0)!;

  const topFocused = computePieceTargetOffset(top, {
    isCubeHovered: false,
    isFocusedPiece: false,
    isSplit: true,
    selectedLayer: 2,
  });
  const middleDimmed = computePieceTargetOffset(middle, {
    isCubeHovered: false,
    isFocusedPiece: false,
    isSplit: true,
    selectedLayer: 2,
  });
  const bottomDimmed = computePieceTargetOffset(bottom, {
    isCubeHovered: false,
    isFocusedPiece: false,
    isSplit: true,
    selectedLayer: 2,
  });

  assert.equal(topFocused.y, LAYER_FOCUS_SEPARATION);
  assert.equal(topFocused.z, LAYER_FOCUS_FORWARD_Z);
  assert.equal(middleDimmed.y, 0);
  assert.equal(middleDimmed.z, LAYER_DIM_BACK_Z);
  assert.equal(bottomDimmed.y, -LAYER_FOCUS_SEPARATION);
  assert.equal(bottomDimmed.z, LAYER_DIM_BACK_Z);
});

test('computeLayerVisualTargets highlights selected layer and dims non-selected layers', () => {
  const neutral = computeLayerVisualTargets(1, null, 0);
  assert.equal(neutral.outerOpacityFactor, 1);
  assert.equal(neutral.haloOpacity, 0);

  const selected = computeLayerVisualTargets(1, 1, 1);
  const dimmed = computeLayerVisualTargets(2, 1, 1);
  assert.equal(selected.outerOpacityFactor, 1);
  assert.ok(selected.emissiveBoost > 0);
  assert.ok(selected.haloOpacity > dimmed.haloOpacity);
  assert.ok(dimmed.outerOpacityFactor < 1);
  assert.ok(dimmed.emissiveBoost < 0);
});

test('getAdaptivePixelRatio caps DPR appropriately across software GL, mobile, and desktop', () => {
  assert.equal(getAdaptivePixelRatio(3, 1440, true), 1);
  assert.equal(getAdaptivePixelRatio(3, 390, false), 1.5);
  assert.equal(getAdaptivePixelRatio(3, 1440, false), 1.75);
  assert.equal(getAdaptivePixelRatio(1, 1440, false), 1);
  assert.equal(getAdaptivePixelRatio(Number.NaN, 1440, false), 1);
});

test('zero-allocation write* helpers match pure function outputs', () => {
  const layout = generateCubeLayout();
  const piece = layout.find((p) => p.gx === 1 && p.gy === 0 && p.gz === -1)!;

  const opts = { isCubeHovered: true, isFocusedPiece: true, isSplit: true, selectedLayer: 1 as const };
  const outOffset = { x: 0, y: 0, z: 0 };
  writePieceTargetOffset(piece, opts, outOffset);
  assert.deepEqual(outOffset, computePieceTargetOffset(piece, opts));

  const outRot = { x: 0, y: 0, z: 0 };
  writePieceIdleRotation(piece, 2.5, true, false, false, outRot);
  assert.deepEqual(outRot, computePieceIdleRotation(piece, 2.5, true, false, false));

  const outLight = { x: 0, y: 0, z: 0 };
  writePointerLightPosition(0.4, -0.6, 2.0, outLight);
  assert.deepEqual(outLight, computePointerLightPosition(0.4, -0.6, 2.0));

  const outLayer = { outerOpacityFactor: 0, emissiveBoost: 0, coreBoost: 0, edgeOpacityBoost: 0, haloOpacity: 0 };
  writeLayerVisualTargets(1, 1, 1, outLayer);
  assert.deepEqual(outLayer, computeLayerVisualTargets(1, 1, 1));
});
