/**
 * Adaptive canvas DPR & hardware capability helpers so animations stay fluid
 * across mobile phones, laptops/PCs (14"–32"), and Smart TVs (40"–85", 1080p/4K).
 */

export function isConstrainedViewportOrDevice(viewportWidth?: number): boolean {
  if (typeof window === 'undefined') return false;
  const vw = viewportWidth ?? window.innerWidth;
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  // Treat very wide 4K/TV viewports (>=2200px), narrow mobile (<640px), or <=4-core SoCs conservatively
  return cores <= 4 || mem <= 4 || vw >= 2200 || vw < 640;
}

export function getOptimalCanvasDpr(viewportWidth?: number): number {
  if (typeof window === 'undefined') return 1;
  const rawDpr = window.devicePixelRatio || 1;
  const vw = viewportWidth ?? window.innerWidth;
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;

  // 4K / ultra-large TV screens (40"–85"): native 1x pixel grid already exceeds 2160p density at couch distance
  if (vw >= 2200) {
    return 1;
  }

  // Entry/mid mobile & <=4-core TV/laptop SoCs: 1.35x keeps edges crisp while cutting fill-rate ~45%
  if (cores <= 4 || mem <= 4 || vw < 640) {
    return Math.min(rawDpr, 1.35);
  }

  // Standard laptops & 14"–32" desktop monitors
  if (vw >= 1600) {
    return Math.min(rawDpr, 1.5);
  }

  return Math.min(rawDpr, 1.75);
}
