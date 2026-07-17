const STOP_MARKS = new Set(['，', '。', '？', '！', '、', '；', '：', ',', '.', '?', '!', ';', ':']);
const OPENING_MARKS = new Set(['“', '‘', '（', '(', '［', '[', '【', '〔', '｛', '{']);
const CLOSING_MARKS = new Set(['”', '’', '）', ')', '］', ']', '】', '〕', '｝', '}', ...STOP_MARKS]);
const ROTATED_MARKS = new Set(['/', '／', '\\', '＼']);

const VERTICAL_FORMS = new Map([
  ['—', '︱'], ['–', '︲'], ['-', '︲'], ['…', '︙'],
  ['“', '﹃'], ['”', '﹄'], ['‘', '﹁'], ['’', '﹂'],
  ['（', '︵'], ['）', '︶'], ['(', '︵'], [')', '︶'],
  ['［', '︹'], ['］', '︺'], ['[', '︹'], [']', '︺'],
  ['【', '︻'], ['】', '︼'], ['〔', '︗'], ['〕', '︘'],
  ['｛', '︷'], ['｝', '︸'], ['{', '︷'], ['}', '︸']
]);

export function tokenizeManuscript(source) {
  const tokens = [];
  let titleDepth = 0;

  for (const character of Array.from(source)) {
    if (/\s/u.test(character)) continue;
    if (character === '《' || character === '〈') {
      titleDepth += 1;
      continue;
    }
    if (character === '》' || character === '〉') {
      titleDepth = Math.max(0, titleDepth - 1);
      continue;
    }
    tokens.push({ character, bookTitle: titleDepth > 0 });
  }

  return tokens;
}

export function fontSizeForViewport(width) {
  if (width < 720) return 18;
  return Math.max(20, Math.min(28, width / 60));
}

export function createLayout(tokens, width, height) {
  const fontSize = fontSizeForViewport(width);
  const columnGap = fontSize * 1.45;
  const rowGap = fontSize * 1.5;
  const horizontalMargin = width < 720 ? 18 : Math.max(28, Math.min(56, width * 0.035));
  const verticalMargin = width < 720 ? 20 : 28;
  const maxColumns = Math.max(1, Math.floor((width - horizontalMargin * 2) / columnGap) + 1);
  const maxRows = Math.max(1, Math.floor((height - verticalMargin * 2) / rowGap) + 1);
  const grid = chooseGrid(tokens, maxColumns, maxRows);
  const blockWidth = Math.max(0, (grid.columns - 1) * columnGap);
  const blockHeight = Math.max(0, (grid.rows - 1) * rowGap);

  return {
    ...grid,
    fontSize,
    columnGap,
    rowGap,
    capacity: maxColumns * maxRows,
    left: (width - blockWidth) / 2,
    top: (height - blockHeight) / 2,
    blockWidth,
    blockHeight
  };
}

function chooseGrid(tokens, maxColumns, maxRows) {
  if (!tokens.length) {
    return { columns: 1, rows: 1, cells: [null], visibleCount: 0 };
  }

  let columns = Math.min(maxColumns, Math.max(1, Math.floor(Math.sqrt(tokens.length))));
  let rows = Math.max(1, Math.ceil(tokens.length / columns));

  while (rows > maxRows && columns < maxColumns) {
    columns += 1;
    rows = Math.ceil(tokens.length / columns);
  }
  rows = Math.min(rows, maxRows);

  let composition = composeColumns(tokens, columns, rows);
  while (composition.visibleCount < tokens.length && (columns < maxColumns || rows < maxRows)) {
    if (rows < maxRows) rows += 1;
    else columns += 1;
    composition = composeColumns(tokens, columns, rows);
  }

  return { columns, rows, ...composition };
}

function composeColumns(tokens, columns, rows) {
  const cells = new Array(columns * rows).fill(null);
  let tokenIndex = 0;

  for (let column = 0; column < columns; column += 1) {
    let row = 0;
    while (row < rows && tokenIndex < tokens.length) {
      const token = tokens[tokenIndex];

      if (OPENING_MARKS.has(token.character) && row === rows - 1) break;

      if (CLOSING_MARKS.has(token.character) && row === 0 && column > 0) {
        let previousRow = rows - 1;
        while (previousRow >= 0 && !cells[(column - 1) * rows + previousRow]) previousRow -= 1;
        if (previousRow >= 0) {
          cells[column * rows] = cells[(column - 1) * rows + previousRow];
          cells[(column - 1) * rows + previousRow] = null;
          row = 1;
        }
      }

      if (row >= rows) break;
      cells[column * rows + row] = token;
      tokenIndex += 1;
      row += 1;
    }
  }

  return { cells, visibleCount: tokenIndex };
}

export function verticalGlyph(character) {
  return VERTICAL_FORMS.get(character) || character;
}

export function glyphPlacement(character, fontSize) {
  return {
    offsetX: STOP_MARKS.has(character) ? fontSize * 0.28 : 0,
    offsetY: STOP_MARKS.has(character) ? fontSize * 0.28 : 0,
    rotation: ROTATED_MARKS.has(character) ? Math.PI / 2 : 0
  };
}
