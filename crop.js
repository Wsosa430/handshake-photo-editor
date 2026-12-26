// Crop math. No DOM in here, so it can be tested on its own.
//
// A crop is { x, y, zoom, turns }:
//   x, y   how far the photo's centre sits from the circle's centre,
//          measured in circle widths (0.5 = half a circle), not pixels
//   zoom   1 = the photo's short side exactly fills the circle
//   turns  quarter turns clockwise, 0 to 3
//
// Because x and y are relative, one crop draws correctly at any size:
// the big editor, a 72px profile photo or a 28px comment avatar.

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const START = Object.freeze({ x: 0, y: 0, zoom: 1, turns: 0 });

const between = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Photo width and height in circle widths, at this zoom and rotation.
export function extent(photo, crop) {
  const short = Math.min(photo.width, photo.height);
  const w = (photo.width / short) * crop.zoom;
  const h = (photo.height / short) * crop.zoom;
  return crop.turns % 2 ? { w: h, h: w } : { w, h };
}

// Keep zoom in range and never let an empty gap show inside the circle.
export function clamp(photo, crop) {
  const zoom = between(crop.zoom, MIN_ZOOM, MAX_ZOOM);
  const { w, h } = extent(photo, { ...crop, zoom });
  const mx = (w - 1) / 2;
  const my = (h - 1) / 2;
  // "+ 0" turns -0 into 0
  return { ...crop, zoom, x: between(crop.x, -mx, mx) + 0, y: between(crop.y, -my, my) + 0 };
}

export function move(photo, crop, dx, dy) {
  return clamp(photo, { ...crop, x: crop.x + dx, y: crop.y + dy });
}

// Zoom while keeping the point under the cursor (px, py) in place.
export function zoomTo(photo, crop, zoom, px = 0, py = 0) {
  const next = between(zoom, MIN_ZOOM, MAX_ZOOM);
  const k = next / crop.zoom;
  return clamp(photo, { ...crop, zoom: next, x: px - (px - crop.x) * k, y: py - (py - crop.y) * k });
}

// Quarter turn clockwise around the circle's centre, so a centred face stays centred.
export function rotate(photo, crop) {
  return clamp(photo, { ...crop, turns: (crop.turns + 1) % 4, x: -crop.y, y: crop.x });
}

// How many of the photo's own pixels fall across the circle.
export function sourcePixels(photo, crop) {
  return Math.min(photo.width, photo.height) / crop.zoom;
}

// What a renderer needs to draw the crop in a circle `size` pixels wide.
export function placement(photo, crop, size) {
  return {
    scale: (size / Math.min(photo.width, photo.height)) * crop.zoom,
    dx: crop.x * size,
    dy: crop.y * size,
    degrees: crop.turns * 90,
  };
}
