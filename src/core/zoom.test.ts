import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MAX_ZOOM,
  DEFAULT_MIN_ZOOM,
  classifyTwoFinger,
  clampZoom,
  normalizeZoomRange,
  pinchZoom,
  wheelAmount,
  zoomFromWheel,
} from './zoom';

const wheel = (deltaY: number, extra: Partial<Parameters<typeof zoomFromWheel>[1]> = {}) => ({
  deltaX: 0,
  deltaY,
  deltaMode: 0,
  ctrlKey: false,
  ...extra,
});

describe('zoom range', () => {
  it('uses 0.5x to 3x by default', () => {
    expect(normalizeZoomRange()).toEqual({ min: DEFAULT_MIN_ZOOM, max: DEFAULT_MAX_ZOOM });
    expect(DEFAULT_MIN_ZOOM).toBe(0.5);
    expect(DEFAULT_MAX_ZOOM).toBe(3);
  });

  it('fixes invalid ranges', () => {
    expect(normalizeZoomRange(-1, NaN)).toEqual({ min: 0.5, max: 3 });
    expect(normalizeZoomRange(2, 1)).toEqual({ min: 2, max: 2 });
    expect(normalizeZoomRange(0.25, 5)).toEqual({ min: 0.25, max: 5 });
  });

  it('clamps and repairs values', () => {
    expect(clampZoom(10)).toBe(3);
    expect(clampZoom(0.01)).toBe(0.5);
    expect(clampZoom(1.5)).toBe(1.5);
    expect(clampZoom(NaN)).toBe(1);
    expect(clampZoom(Infinity)).toBe(1);
  });
});

describe('wheel zoom', () => {
  it('zooms in when scrolling up and out when scrolling down', () => {
    expect(zoomFromWheel(1, wheel(-100)) > 1).toBe(true);
    expect(zoomFromWheel(1, wheel(100)) < 1).toBe(true);
  });

  it('stays inside the range', () => {
    expect(zoomFromWheel(3, wheel(-100))).toBe(3);
    expect(zoomFromWheel(0.5, wheel(100))).toBe(0.5);
  });

  it('reads deltaX when Shift turns the wheel horizontal', () => {
    expect(wheelAmount(wheel(0, { deltaX: -100 }))).toBe(-100);
    expect(zoomFromWheel(1, wheel(0, { deltaX: -100 })) > 1).toBe(true);
  });

  it('converts lines and pages to pixels', () => {
    expect(wheelAmount(wheel(3, { deltaMode: 1 }))).toBe(48);
    expect(wheelAmount(wheel(1, { deltaMode: 2 }))).toBe(400);
  });

  it('is more sensitive for a trackpad pinch than for a wheel notch', () => {
    const pinch = zoomFromWheel(1, wheel(-10, { ctrlKey: true }));
    const notchLike = zoomFromWheel(1, wheel(-10));
    expect(pinch > notchLike).toBe(true);
  });

  it('limits a single huge event', () => {
    expect(zoomFromWheel(1, wheel(-100000)) < 2).toBe(true);
  });
});

describe('pinch', () => {
  it('follows the distance between the fingers', () => {
    expect(pinchZoom(1, 100, 200)).toBe(2);
    expect(pinchZoom(2, 200, 100)).toBe(1);
  });

  it('stays inside the range and survives a zero start distance', () => {
    expect(pinchZoom(1, 100, 1000)).toBe(3);
    expect(pinchZoom(1, 100, 1)).toBe(0.5);
    expect(Number.isFinite(pinchZoom(1, 0, 50))).toBe(true);
  });
});

describe('two-finger gesture', () => {
  const origin = { x: 100, y: 100 };

  it('waits until a change passes the threshold', () => {
    expect(classifyTwoFinger(100, origin, 104, { x: 103, y: 100 })).toBe('pending');
  });

  it('spreading the fingers is a zoom', () => {
    expect(classifyTwoFinger(100, origin, 130, { x: 101, y: 100 })).toBe('zoom');
    expect(classifyTwoFinger(100, origin, 60, origin)).toBe('zoom');
  });

  it('moving both fingers the same way is a whole-cube turn', () => {
    expect(classifyTwoFinger(100, origin, 102, { x: 130, y: 100 })).toBe('turn');
    expect(classifyTwoFinger(100, origin, 100, { x: 100, y: 70 })).toBe('turn');
  });
});
