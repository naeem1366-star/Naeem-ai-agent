import test from 'node:test';
import assert from 'node:assert/strict';
import { pixelRatioFor, adaptiveScaleFor } from '../src/graphics.js';
import { Form } from '../src/core.js';

test('high preset keeps a high but bounded render scale', () => {
  const ratio = pixelRatioFor(2.8, 412, 915, 'high', 1);
  assert.ok(ratio > 1.5 && ratio <= 1.65);
});

test('mobile high preset stays within the safer 1.65 render cap', () => {
  assert.equal(pixelRatioFor(2.8, 412, 915, 'auto', 1), 1.65);
});

test('very slow frames trigger stronger adaptive resolution reduction', () => {
  assert.ok(adaptiveScaleFor(55, 1, 'auto') < adaptiveScaleFor(25, 1, 'auto'));
  assert.ok(adaptiveScaleFor(55, 1, 'auto') <= 0.88);
});

test('large desktop output is capped to a practical render width', () => {
  const ratio = pixelRatioFor(2, 3840, 2160, 'high', 1);
  assert.ok(ratio * 3840 <= 2560.01);
  assert.ok(ratio * 2160 <= 1920.01);
});

test('adaptive resolution lowers scale when frame time is slow', () => {
  assert.ok(adaptiveScaleFor(25, 1, 'high') < 1);
  assert.ok(adaptiveScaleFor(18.5, 1, 'high') < 1);
  assert.equal(adaptiveScaleFor(25, 0.74, 'high'), 0.72);
});

test('adaptive resolution recovers gently when frame time is healthy', () => {
  assert.ok(adaptiveScaleFor(13, 0.8, 'high') > 0.8);
  assert.equal(adaptiveScaleFor(17, 0.9, 'high'), 0.9);
});

test('foliage geometry receives a lightweight per-vertex wind weight', () => {
  const form = new Form();
  form.surface = 4;
  form.box(0, 2, 0, 1, 2, 1, 0x52a83b);
  const geometry = form.geometry();
  const sway = geometry.getAttribute('sway');
  assert.ok(sway);
  assert.equal(sway.count, geometry.getAttribute('position').count);
  assert.ok(Array.from(sway.array).some((value) => value === 1));
  geometry.dispose();
});
