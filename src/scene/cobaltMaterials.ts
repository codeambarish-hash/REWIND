import * as THREE from 'three';

/**
 * Generates a subtle tileable micro-roughness CanvasTexture so glass highlights feel physical.
 */
export function createGlassRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#202020';
    ctx.fillRect(0, 0, size, size);

    // Subtle directional micro-polish streaks and delicate optical speckle
    for (let i = 0; i < 420; i += 1) {
      const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * size;
      const y = (Math.sin(i * 78.233) * 0.5 + 0.5) * size;
      const w = 18 + (i % 34);
      const v = 22 + (i % 36);
      ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
      ctx.fillRect(x - w * 0.5, y, w, 1);
    }

    for (let i = 0; i < 900; i += 1) {
      const x = (Math.sin(i * 45.164 + 1.3) * 0.5 + 0.5) * size;
      const y = (Math.sin(i * 93.989 + 2.7) * 0.5 + 0.5) * size;
      const v = 16 + (i % 48);
      ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.5)`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft cobalt radial floor bounce light & contact shadow texture.
 */
export function createFloorGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
    grad.addColorStop(0, 'rgba(63, 134, 255, 0.52)');
    grad.addColorStop(0.28, 'rgba(29, 91, 255, 0.24)');
    grad.addColorStop(0.58, 'rgba(10, 32, 96, 0.08)');
    grad.addColorStop(1, 'rgba(3, 6, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, WARP) using the GPU renderer string.
 */
export function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') ?? probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Tests whether a WebGL context can be created in the current browser.
 */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
