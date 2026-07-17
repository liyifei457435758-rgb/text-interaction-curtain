import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const layout = readFileSync(new URL('../src/layout.js', import.meta.url), 'utf8');
const font = statSync(new URL('../assets/fonts/cangji-gaodeguomiaohhei.otf', import.meta.url));

assert.match(html, /文字交互幕帘/);
assert.match(html, /导入文稿/);
assert.match(html, /本屏上限/);
assert.match(css, /CangjiGuomiaohei/);
assert.match(app, /class TextCurtain/);
assert.match(app, /localStorage/);
assert.match(layout, /createLayout/);
assert.ok(font.size > 3_000_000);

console.log('smoke-tests-ok');
