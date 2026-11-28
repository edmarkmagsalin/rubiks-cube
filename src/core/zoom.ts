export const DEFAULT_MIN_ZOOM = 0.5;
export const DEFAULT_MAX_ZOOM = 3;
/** Factor applied by zoomIn() / zoomOut(). */
export const ZOOM_STEP = 1.25;

/** `modifier`: Shift / Ctrl / Cmd + wheel zooms (default). `always`: the plain wheel zooms too. */
export type WheelZoomMode = 'modifier' | 'always';

export interface ZoomRange {
  min: number;
  max: number;
}

export interface WheelLike {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
}

export interface Point {
  x: number;
  y: number;
}

/** Builds a sane range: finite, min above 0, max not below min. */
export function normalizeZoomRange(min?: number, max?: number): ZoomRange {
  const lo = typeof min === 'number' && Number.isFinite(min) && min > 0 ? min : DEFAULT_MIN_ZOOM;
  const hi = typeof max === 'number' && Number.isFinite(max) && max > 0 ? max : DEFAULT_MAX_ZOOM;
  return { min: lo, max: Math.max(lo, hi) };
}

/** Keeps a zoom inside the range. Anything that is not a finite number becomes 1 (then clamped). */
export function clampZoom(value: number, range: ZoomRange = normalizeZoomRange()): number {
  const v = Number.isFinite(value) ? value : 1;
  return Math.min(range.max, Math.max(range.min, v));
}

/** Scroll amount of a wheel event in pixels. Shift + wheel often reports deltaX instead of deltaY. */
export function wheelAmount(e: WheelLike): number {
  const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; // lines, pages, pixels
  return raw * unit;
}

/**
 * New zoom after one wheel event. Wheel up (negative delta) zooms in.
 * A trackpad pinch (Ctrl + small deltas) is more sensitive than a mouse wheel notch.
 */
export function zoomFromWheel(current: number, e: WheelLike, range: ZoomRange = normalizeZoomRange()): number {
  const amount = wheelAmount(e);
  const pinch = e.ctrlKey && Math.abs(amount) < 40;
  const sensitivity = pinch ? 0.01 : 0.0015;
  const limited = Math.max(-200, Math.min(200, amount)); // one huge event never jumps the zoom
  return clampZoom(current * Math.exp(-limited * sensitivity), range);
}

/** Zoom while two fingers pinch: the zoom follows the distance between them. */
export function pinchZoom(startZoom: number, startDistance: number, distance: number, range: ZoomRange = normalizeZoomRange()): number {
  return clampZoom((startZoom * distance) / Math.max(startDistance, 1), range);
}

export type TwoFingerGesture = 'pending' | 'zoom' | 'turn';

/**
 * Tells a pinch from a two-finger drag. Fingers moving apart or together change the
 * distance (zoom); both fingers moving the same way move the centroid (whole-cube turn).
 * The first change that passes `threshold` pixels and is larger than the other decides.
 */
export function classifyTwoFinger(
  startDistance: number,
  startCentroid: Point,
  distance: number,
  centroid: Point,
  threshold = 8,
): TwoFingerGesture {
  const spread = Math.abs(distance - startDistance);
  const move = Math.hypot(centroid.x - startCentroid.x, centroid.y - startCentroid.y);
  if (Math.max(spread, move) < threshold) return 'pending';
  return spread > move ? 'zoom' : 'turn';
}
