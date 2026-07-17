import { createLayout, glyphPlacement, tokenizeManuscript, verticalGlyph } from './layout.js';

const DEFAULT_MANUSCRIPT = `我是一凡 / Yvan。我的底色是雕塑，但现在更常把自己放在“雕塑 × AIGC × 超级个体”的交叉口里工作。对我来说，人类负责感受，AI 负责扩展：人提出欲望、判断质感、感受世界的重量，AI 则把想法推远，变成图像、脚本、系统、空间和新的工作流。

我最近做过一些和艺术、自动化、品牌有关的实验：一边继续推进数字雕塑、AI 装置、交互影像等艺术项目，一边写了一套一键无人直播脚本，把原本需要人盯着跑的流程拆成可以自动执行的系统；同时也在参与一个高端装修设计工作室的品牌设计，从视觉气质、内容表达，到空间行业该如何被更准确地讲出来，都在重新梳理。

我感兴趣的不是单纯“用 AI 做图”或者追热点，而是怎么把 AI 当成新的手、眼睛和工作室。它可以帮我扩展创作速度，也可以倒逼我重新理解材料、观看、商业表达和个人生产力。我想做的是一个更自由的超级个体：能做作品，也能做工具；能理解审美，也能搭建系统；能在 AGI 到来的现场，一边观察，一边动手。`;

const STORAGE_KEY = 'text-interaction-curtain-manuscript';
const FONT_STACK = '400 24px "CangjiGuomiaohei", "Songti SC", STSong, SimSun, serif';

const elements = {
  stage: document.getElementById('stage'),
  canvas: document.getElementById('curtain'),
  panelToggle: document.getElementById('panelToggle'),
  panel: document.getElementById('controlPanel'),
  importButton: document.getElementById('importButton'),
  restoreButton: document.getElementById('restoreButton'),
  fileInput: document.getElementById('fileInput'),
  characterCount: document.getElementById('characterCount'),
  capacityCount: document.getElementById('capacityCount'),
  copyStatus: document.getElementById('copyStatus'),
  strengthInput: document.getElementById('strengthInput'),
  strengthValue: document.getElementById('strengthValue'),
  reachInput: document.getElementById('reachInput'),
  reachValue: document.getElementById('reachValue'),
  inertiaInput: document.getElementById('inertiaInput'),
  inertiaValue: document.getElementById('inertiaValue'),
  resetButton: document.getElementById('resetButton')
};

class TextCurtain {
  constructor(canvas, stage, onMetrics) {
    this.canvas = canvas;
    this.stage = stage;
    this.context = canvas.getContext('2d');
    this.onMetrics = onMetrics;
    this.tokens = [];
    this.columns = [];
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.layout = null;
    this.pointer = null;
    this.running = false;
    this.physics = {
      strength: 0.72,
      radius: 58,
      damping: 0.97,
      gravity: 0.18
    };

    this.bindPointerEvents();
  }

  setTokens(tokens) {
    this.tokens = tokens;
    this.rebuild();
  }

  setStrength(value) { this.physics.strength = value; }
  setRadius(value) { this.physics.radius = value; }
  setDamping(value) { this.physics.damping = value; }

  resize() {
    const bounds = this.stage.getBoundingClientRect();
    this.width = bounds.width;
    this.height = bounds.height;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.context.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.rebuild();
  }

  rebuild() {
    if (!this.width || !this.height) return;
    this.layout = createLayout(this.tokens, this.width, this.height);
    this.columns = [];

    for (let visualColumn = 0; visualColumn < this.layout.columns; visualColumn += 1) {
      const readingColumn = this.layout.columns - 1 - visualColumn;
      const x = this.layout.left + visualColumn * this.layout.columnGap;
      const column = [];

      for (let row = 0; row < this.layout.rows; row += 1) {
        const y = this.layout.top + row * this.layout.rowGap;
        const token = this.layout.cells[readingColumn * this.layout.rows + row];
        column.push({
          x,
          y,
          previousX: x,
          previousY: y,
          anchorX: x,
          anchorY: y,
          pinned: row === 0,
          restLength: this.layout.rowGap,
          token,
          alpha: 0.5 + ((visualColumn + row * 2) % 6) * 0.06
        });
      }

      this.columns.push(column);
    }

    this.onMetrics?.({
      characters: this.tokens.length,
      capacity: this.layout.capacity,
      visible: this.layout.visibleCount
    });
  }

  start() {
    if (this.running) return;
    this.running = true;
    const frame = () => {
      this.integrate();
      this.solveConstraints();
      this.paint();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  integrate() {
    for (const column of this.columns) {
      for (const point of column) {
        if (point.pinned) continue;
        const velocityX = (point.x - point.previousX) * this.physics.damping;
        const velocityY = (point.y - point.previousY) * this.physics.damping;
        point.previousX = point.x;
        point.previousY = point.y;
        point.x += velocityX;
        point.y += velocityY + this.physics.gravity;
      }
    }
  }

  solveConstraints() {
    for (let pass = 0; pass < 7; pass += 1) {
      for (const column of this.columns) {
        const anchor = column[0];
        anchor.x = anchor.anchorX;
        anchor.y = anchor.anchorY;

        for (let index = 1; index < column.length; index += 1) {
          const upper = column[index - 1];
          const lower = column[index];
          const deltaX = lower.x - upper.x;
          const deltaY = lower.y - upper.y;
          const distance = Math.max(0.0001, Math.hypot(deltaX, deltaY));
          const error = (distance - lower.restLength) / distance;

          if (upper.pinned) {
            lower.x -= deltaX * error;
            lower.y -= deltaY * error;
          } else {
            const correctionX = deltaX * error * 0.5;
            const correctionY = deltaY * error * 0.5;
            upper.x += correctionX;
            upper.y += correctionY;
            lower.x -= correctionX;
            lower.y -= correctionY;
          }
        }
      }
    }
  }

  paint() {
    const context = this.context;
    context.clearRect(0, 0, this.width, this.height);
    context.fillStyle = '#2d2926';
    context.strokeStyle = '#2d2926';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `400 ${this.layout?.fontSize || 24}px "CangjiGuomiaohei", "Songti SC", STSong, SimSun, serif`;

    for (const column of this.columns) {
      for (const point of column) {
        if (!point.token) continue;
        context.globalAlpha = point.alpha;
        if (point.token.bookTitle) this.paintBookTitleWave(point);

        const placement = glyphPlacement(point.token.character, this.layout.fontSize);
        context.save();
        context.translate(point.x + placement.offsetX, point.y + placement.offsetY);
        if (placement.rotation) context.rotate(placement.rotation);
        context.fillText(verticalGlyph(point.token.character), 0, 0);
        context.restore();
      }
    }

    context.globalAlpha = 1;
  }

  paintBookTitleWave(point) {
    const context = this.context;
    const fontSize = this.layout.fontSize;
    const centerX = point.x - fontSize * 0.58;
    const top = point.y - fontSize * 0.48;
    const height = fontSize * 0.96;
    const segments = 12;

    context.save();
    context.beginPath();
    for (let segment = 0; segment <= segments; segment += 1) {
      const progress = segment / segments;
      const x = centerX + Math.sin(progress * Math.PI * 4) * fontSize * 0.055;
      const y = top + progress * height;
      if (segment === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.lineWidth = Math.max(1, fontSize * 0.055);
    context.stroke();
    context.restore();
  }

  bindPointerEvents() {
    const position = event => {
      const bounds = this.canvas.getBoundingClientRect();
      return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    };

    const begin = event => {
      this.pointer = position(event);
      if (event.pointerType !== 'mouse') this.canvas.setPointerCapture?.(event.pointerId);
    };

    const move = event => {
      const next = position(event);
      if (!this.pointer) {
        this.pointer = next;
        return;
      }
      this.applyImpulse(this.pointer, next);
      this.pointer = next;
    };

    const end = () => { this.pointer = null; };

    this.canvas.addEventListener('pointerenter', begin);
    this.canvas.addEventListener('pointerdown', begin);
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerleave', end);
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  applyImpulse(previous, next) {
    const deltaX = next.x - previous.x;
    const deltaY = next.y - previous.y;
    const speed = Math.hypot(deltaX, deltaY);
    if (speed < 0.01 || speed > 90) return;

    for (const column of this.columns) {
      for (let index = 1; index < column.length; index += 1) {
        const point = column[index];
        const distance = Math.hypot(point.x - previous.x, point.y - previous.y);
        if (distance >= this.physics.radius) continue;
        const influence = 1 - distance / this.physics.radius;
        point.x += deltaX * this.physics.strength * influence;
        point.y += deltaY * this.physics.strength * influence;
      }
    }
  }
}

let importedSource = readStoredManuscript();
let sourceMode = importedSource ? 'imported' : 'default';
let currentTokens = tokenizeManuscript(importedSource || DEFAULT_MANUSCRIPT);

if (!currentTokens.length) {
  importedSource = '';
  sourceMode = 'default';
  currentTokens = tokenizeManuscript(DEFAULT_MANUSCRIPT);
  clearStoredManuscript();
}

const curtain = new TextCurtain(elements.canvas, elements.stage, updateCopyMetrics);
curtain.resize();
curtain.setTokens(currentTokens);
curtain.start();

window.addEventListener('resize', () => curtain.resize());

elements.panelToggle.addEventListener('click', () => {
  const opening = elements.panel.hidden;
  elements.panel.hidden = !opening;
  elements.panelToggle.setAttribute('aria-expanded', String(opening));
});

elements.importButton.addEventListener('click', () => elements.fileInput.click());

elements.fileInput.addEventListener('change', async () => {
  const file = elements.fileInput.files?.[0];
  if (!file) return;

  try {
    const source = await file.text();
    const tokens = tokenizeManuscript(source);
    if (!tokens.length) {
      setStatus('文稿中没有可绘制字符，请选择其他文件。', true);
      return;
    }
    importedSource = source;
    sourceMode = 'imported';
    currentTokens = tokens;
    storeManuscript(source);
    curtain.setTokens(tokens);
  } catch (error) {
    setStatus('文稿读取失败，请确认文件为 UTF-8 文本。', true);
  } finally {
    elements.fileInput.value = '';
  }
});

elements.restoreButton.addEventListener('click', () => {
  importedSource = '';
  sourceMode = 'default';
  currentTokens = tokenizeManuscript(DEFAULT_MANUSCRIPT);
  clearStoredManuscript();
  curtain.setTokens(currentTokens);
});

bindRange(elements.strengthInput, elements.strengthValue, value => curtain.setStrength(value / 100));
bindRange(elements.reachInput, elements.reachValue, value => curtain.setRadius(value));
bindRange(elements.inertiaInput, elements.inertiaValue, value => curtain.setDamping(value / 100));
elements.resetButton.addEventListener('click', () => curtain.rebuild());

if (document.fonts) {
  document.fonts.load(FONT_STACK, '我是一凡YvanAIGC').then(() => curtain.rebuild()).catch(() => {});
}

function updateCopyMetrics(metrics) {
  elements.characterCount.value = String(metrics.characters);
  elements.capacityCount.value = String(metrics.capacity);
  const overflow = Math.max(0, metrics.characters - metrics.visible);

  if (overflow) {
    setStatus(`超出 ${overflow} 个字符，当前显示前 ${metrics.visible} 个；需要分页。`, true);
    return;
  }

  const label = sourceMode === 'imported' ? '已导入文稿' : '默认文稿';
  setStatus(`${label}可完整显示；剩余约 ${Math.max(0, metrics.capacity - metrics.characters)} 个字符位。`, false);
}

function setStatus(message, warning) {
  elements.copyStatus.textContent = message;
  elements.copyStatus.classList.toggle('warning', warning);
}

function bindRange(input, output, update) {
  input.addEventListener('input', () => {
    const value = Number(input.value);
    output.value = String(value);
    update(value);
  });
}

function readStoredManuscript() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || '';
  } catch (error) {
    return '';
  }
}

function storeManuscript(source) {
  try {
    window.localStorage.setItem(STORAGE_KEY, source);
  } catch (error) {
    // The imported copy remains active for the current session.
  }
}

function clearStoredManuscript() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    // Storage may be unavailable in restricted preview environments.
  }
}
