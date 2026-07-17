import assert from 'node:assert/strict';
import { createLayout, glyphPlacement, tokenizeManuscript, verticalGlyph } from '../src/layout.js';

const sample = '甲，乙。“AI”《书名》/结束。';
const tokens = tokenizeManuscript(sample);
assert.equal(tokens.some(token => token.character === '《'), false);
assert.equal(tokens.some(token => token.character === '书' && token.bookTitle), true);
assert.equal(verticalGlyph('…'), '︙');
assert.equal(verticalGlyph('“'), '﹃');
assert.ok(Math.abs(glyphPlacement('，', 20).offsetX - 5.6) < 1e-9);
assert.equal(glyphPlacement('/', 20).rotation, Math.PI / 2);

const copy = tokenizeManuscript('文'.repeat(405));
const desktop = createLayout(copy, 1280, 720);
const wide = createLayout(copy, 1920, 1080);
const mobile = createLayout(copy, 390, 844);

assert.equal(desktop.visibleCount, 405);
assert.equal(wide.visibleCount, 405);
assert.equal(mobile.visibleCount, 405);
assert.equal(desktop.cells.filter(Boolean).length, 405);
assert.equal(wide.cells.filter(Boolean).length, 405);
assert.equal(mobile.cells.filter(Boolean).length, 405);
assert.equal(desktop.columns, wide.columns);
assert.equal(desktop.rows, wide.rows);

const oversized = createLayout(tokenizeManuscript('文'.repeat(1200)), 1280, 720);
assert.ok(oversized.visibleCount < 1200);
assert.equal(oversized.capacity, 819);

console.log('layout-tests-ok');
