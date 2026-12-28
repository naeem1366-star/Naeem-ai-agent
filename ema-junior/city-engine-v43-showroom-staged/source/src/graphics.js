import { T, clamp } from './core.js';

// High visual quality is the default target. Resolution is the first adaptive
// lever; expensive scene features are not abruptly disabled when frame time rises.
export function pixelRatioFor(dpr, width, height, preset = 'high', adaptiveScale = 1) {
  const device = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const cap = preset === 'light' ? 1.2 : 1.65;
  const targetWidth = preset === 'light' ? 1900 : 2560;
  const targetHeight = preset === 'light' ? 1500 : 1920;
  const scale = clamp(Number(adaptiveScale) || 1, 0.72, 1);
  return clamp(Math.min(device, cap, targetWidth / w, targetHeight / h) * scale, 0.6, cap);
}

export function adaptiveScaleFor(avgFrameMs, current = 1, preset = 'high') {
  if (preset === 'light') return 0.88;
  const scale = clamp(Number(current) || 1, 0.72, 1);
  if (!Number.isFinite(avgFrameMs) || avgFrameMs <= 0) return scale;
  if (avgFrameMs > 32) return Math.max(0.72, scale - 0.12);
  if (avgFrameMs > 20) return Math.max(0.72, scale - 0.08);
  if (avgFrameMs > 18) return Math.max(0.72, scale - 0.05);
  if (avgFrameMs < 15.2) return Math.min(1, scale + 0.025);
  return scale;
}

export function configureRenderer(renderer) {
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.sortObjects = true;
  return renderer;
}
