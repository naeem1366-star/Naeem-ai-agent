import test from 'node:test';
import assert from 'node:assert/strict';
import { pixelRatioFor, adaptiveScaleFor } from '../src/graphics.js';

test('high preset keeps a high but bounded render scale', () => {
  const ratio = pixelRatioFor(2.8, 412, 915, 'high', 1);
  assert.ok(ratio > 1.6 && ratio <= 1.85);
});

test('large desktop output is capped to a practical render width', () => {
  const ratio = pixelRatioFor(2, 3840, 2160, 'high', 1);
  assert.ok(ratio * 3840 <= 2560.01);
  assert.ok(ratio * 2160 <= 1920.01);
});

test('adaptive resolution lowers scale when frame time is slow', () => {
  assert.ok(adaptiveScaleFor(25, 1, 'high') < 1);
  assert.equal(adaptiveScaleFor(25, 0.74, 'high'), 0.72);
});

test('adaptive resolution recovers gently when frame time is healthy', () => {
  assert.ok(adaptiveScaleFor(13, 0.8, 'high') > 0.8);
  assert.equal(adaptiveScaleFor(17, 0.9, 'high'), 0.9);
});
