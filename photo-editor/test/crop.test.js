import test from 'node:test';
import assert from 'node:assert/strict';
import { START, MAX_ZOOM, clamp, move, zoomTo, rotate, extent, sourcePixels, placement } from '../crop.js';

const wide = { width: 1600, height: 1000 };
const tall = { width: 800, height: 1200 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('a wide photo can slide sideways but not up or down at zoom 1', () => {
  const c = move(wide, START, 9, 9);
  near(c.x, 0.3);
  near(c.y, 0);
});

test('zoom stays in range', () => {
  assert.equal(zoomTo(wide, START, 99).zoom, MAX_ZOOM);
  assert.equal(zoomTo(wide, START, 0.1).zoom, 1);
});

test('zooming keeps the point under the cursor in place', () => {
  const a = { ...START, x: 0.1, zoom: 2 };
  const b = zoomTo(wide, a, 3, 0.2, -0.1);
  near((0.2 - a.x) / a.zoom, (0.2 - b.x) / b.zoom);
  near((-0.1 - a.y) / a.zoom, (-0.1 - b.y) / b.zoom);
});

test('zooming back out never leaves a gap in the circle', () => {
  const corner = move(tall, zoomTo(tall, START, 4), 9, 9);
  const c = zoomTo(tall, corner, 1);
  const { w, h } = extent(tall, c);
  assert.ok(Math.abs(c.x) <= (w - 1) / 2 + 1e-9 && Math.abs(c.y) <= (h - 1) / 2 + 1e-9);
});

test('four rotations return to the start', () => {
  const a = clamp(wide, { x: 0.2, y: 0.1, zoom: 2, turns: 0 });
  let b = a;
  for (let i = 0; i < 4; i++) b = rotate(wide, b);
  near(b.x, a.x); near(b.y, a.y);
  assert.equal(b.turns, 0);
});

test('the same crop scales to any size', () => {
  const c = { x: 0.25, y: -0.1, zoom: 2, turns: 0 };
  const big = placement(wide, c, 240), small = placement(wide, c, 24);
  near(big.dx / small.dx, 10);
  near(big.scale / small.scale, 10);
});

test('zooming in uses fewer of the photo\'s pixels', () => {
  assert.equal(sourcePixels(wide, zoomTo(wide, START, 2)), 500);
});
