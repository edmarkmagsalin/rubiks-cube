import * as THREE from 'three/webgpu';
import { ZOOM_STEP, clampZoom, normalizeZoomRange, pinchZoom, zoomFromWheel, type ZoomRange } from './zoom';

/**
 * Zoom of the camera (camera.zoom keeps the perspective constant, so nothing
 * gets clipped). Changes ease toward the target; pinch sets it directly.
 */
export class ZoomControls {
  /** Called when the zoom target changes from the user or the ref handle (not for prop updates). */
  onChange?: (zoom: number) => void;

  private target = 1;
  private current = 1;
  private range: ZoomRange = normalizeZoomRange();
  private readonly camera: THREE.PerspectiveCamera;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  /** The zoom the camera is moving toward. */
  get value(): number {
    return this.target;
  }

  setRange(min?: number, max?: number): void {
    this.range = normalizeZoomRange(min, max);
    this.set(this.target, { silent: true });
  }

  /**
   * `immediate` jumps instead of easing. `silent` skips onChange (used when the
   * zoom prop changes, so the app is not told about its own value).
   */
  set(zoom: number, options: { immediate?: boolean; silent?: boolean } = {}): void {
    const next = clampZoom(zoom, this.range);
    const changed = next !== this.target;
    this.target = next;
    if (options.immediate) {
      this.current = next;
      this.apply();
    }
    if (changed && !options.silent) this.onChange?.(next);
  }

  byWheel(e: WheelEvent): void {
    this.set(zoomFromWheel(this.target, e, this.range));
  }

  /** Pinch: the zoom follows the distance between two fingers, with no easing. */
  byPinch(startZoom: number, startDistance: number, distance: number): void {
    this.set(pinchZoom(startZoom, startDistance, distance, this.range), { immediate: true });
  }

  step(direction: 1 | -1): void {
    this.set(direction > 0 ? this.target * ZOOM_STEP : this.target / ZOOM_STEP);
  }

  /** Call once per frame with the elapsed time in seconds. */
  update(dt: number): void {
    if (this.current === this.target) return;
    this.current += (this.target - this.current) * (1 - Math.exp(-dt * 14));
    if (Math.abs(this.target - this.current) < 0.0005) this.current = this.target;
    this.apply();
  }

  private apply(): void {
    this.camera.zoom = this.current;
    this.camera.updateProjectionMatrix();
  }
}
