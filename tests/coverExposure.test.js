import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareEbookCover, softenHighlights } from '../src/coverExposure.js';

function sample(bright, white = 255) {
  const pixels = new Uint8ClampedArray(400);
  for (let i = 0; i < 100; i++)
    pixels.set(i < bright ? [white, white, white, 255] : [95, 38, 33, 255], 4 * i);
  return pixels;
}

test('A normal dark binding with white text is unchanged', () => {
  const pixels = sample(2);
  assert.equal(softenHighlights(pixels), false);
  assert.deepEqual(pixels, sample(2));
});

test('A flash reflection softens without dimming dark inks', () => {
  const pixels = sample(10);
  assert.equal(softenHighlights(pixels), true);
  assert.ok(pixels[0] > 215 && pixels[0] < 240);
  assert.deepEqual(pixels.slice(40), sample(10).slice(40));
});

test('Broad overexposure triggers even without any clipped pixels', () => {
  const pixels = sample(92, 216);
  assert.equal(softenHighlights(pixels), true);
  assert.ok(pixels[1] < 216 && pixels[1] > 180);
});

test('Digital whites are preserved more gently than flash photographs', () => {
  const digital = sample(100), photo = sample(100);
  assert.equal(softenHighlights(digital, true), true);
  assert.equal(softenHighlights(photo), true);
  assert.ok(digital[1] > photo[1] && digital[1] >= 240 && digital[1] < 255);
});

test('Near-white tones retain ordering and opacity', () => {
  const pixels = sample(100);
  for (let i = 0; i < 100; i++) pixels.set([156+i, 156+i, 156+i, 215], i * 4);
  assert.equal(softenHighlights(pixels), true);
  for (let i = 4; i < pixels.length; i += 4) {
    assert.ok(pixels[i] >= pixels[i-4]);
    assert.equal(pixels[i+3], 215);
  }
});

test('External and oversized embedded cover inputs are refused before decoding', async () => {
  await assert.rejects(prepareEbookCover('https://example.test/book.jpg'), /local/);
  await assert.rejects(prepareEbookCover(new Blob([new ArrayBuffer(16 * 1024 * 1024 + 1)])), /size/);
});
