const NS = 'http://www.w3.org/2000/svg';
const $ = (selector) => document.querySelector(selector);
const colors = ['#d77f66', '#e3b75d', '#879e7c', '#9faec1', '#c5a1a0', '#657e6c', '#e6caa7'];
const defaultText = `The sun finds the garden, and the garden finds the light.
Soft petals open to the morning, shadows dance in the light.
The wind carries a song through the garden.
The moon finds the ocean, and the ocean finds the sky.
Blue waves dance under the moon, blue dreams drift through the night.
The wind carries a dream across the ocean.
We gather light, we gather dreams, we find a place to bloom.`;
const builtins = [
  { id: 'sunburst', name: 'Sunburst', markup: '<path d="M0-48 7-25 23-42 22-18 44-24 30-7 49 1 29 8 43 26 21 19 22 43 7 26 0 49-7 26-23 42-21 19-44 25-30 7-49 0-29-8-43-25-21-19-22-43-7-26Z"/>' },
  { id: 'flower', name: 'Bloom', markup: '<path d="M0-13C-17-44-44-24-20-4-48 4-36 35-10 20-6 49 25 48 20 18 47 28 51-5 22-9 37-34 10-46 0-13Z"/>' },
  { id: 'circle', name: 'Full circle', markup: '<circle r="42"/>' },
  { id: 'arch', name: 'Half moon', markup: '<path d="M-43 0a43 43 0 0 1 86 0v38h-86Z"/>' },
  { id: 'diamond', name: 'Diamond', markup: '<path d="M0-48 39 0 0 48-39 0Z"/>' },
  { id: 'asterisk', name: 'Asterisk', markup: '<path d="M-8-46h16l-2 28 19-21 12 11-22 20 30-2V7l-30-2 22 20-12 12L6 15l2 31H-8l2-31-19 22-12-12L-15 5l-30 2V-10l30 2-22-20 12-11 19 21Z"/>' },
  { id: 'leaf', name: 'Leaf', markup: '<path d="M-40 39C-43-16-16-43 40-40 43 15 15 43-40 39Z"/>' },
  { id: 'cross', name: 'Plus', markup: '<path d="M-13-43h26v30h30v26H13v30h-26V13h-30v-26h30Z"/>' },
  { id: 'spark', name: 'Spark', markup: '<path d="M0-49C4-18 18-4 49 0 18 4 4 18 0 49-4 18-18 4-49 0-18-4-4-18 0-49Z"/>' },
  { id: 'ring', name: 'Orbit', markup: '<path fill-rule="evenodd" d="M0-44a44 44 0 1 0 0 88 44 44 0 0 0 0-88Zm0 17a27 27 0 1 1 0 54 27 27 0 0 1 0-54Z"/>' },
  { id: 'wave', name: 'Ripple', markup: '<path d="M-45-26c22-24 35 24 55 0s32 3 35 0v20c-4 3-16-24-35 0S-23-30-45-6Zm0 31c22-24 35 24 55 0s32 3 35 0v20c-4 3-16-24-35 0s-33-24-55 0Z"/>' },
  { id: 'petals', name: 'Four petals', markup: '<path d="M0 0C-37-2-36-43-15-43-2-43 0-22 0 0 2-37 43-36 43-15 43-2 22 0 0 0c37 2 36 43 15 43C2 43 0 22 0 0c-2 37-43 36-43 15C-43 2-22 0 0 0Z"/>' }
];

const defaultEmbeddingOptions = { model: 'ppmi', decomposition: 'pca', window: 3, vocabulary: 180, corpusOnly: true };
let state = { corpus: defaultText, items: [], uploads: [], folders: ['Default', 'Unfiled'], removedShapes: [], shapeFolders: {}, selected: [], showWords: true, embeddingOptions: { ...defaultEmbeddingOptions }, supplementalCorpus: '', viewBox: { x: 0, y: 0, width: 800, height: 600 } };
let shapes = builtins.map((shape) => ({ ...shape, folder: state.shapeFolders[shape.id] || 'Default' }));
let panGesture = null;
const svgElement = (name, attributes = {}) => {
  const el = document.createElementNS(NS, name);
  Object.entries(attributes).forEach(([key, value]) => el.setAttribute(key, value));
  return el;
};

function save() {
  try {
    localStorage.setItem('form-field-studio', JSON.stringify({ corpus: state.corpus, items: state.items, uploads: state.uploads, folders: state.folders, removedShapes: state.removedShapes, shapeFolders: state.shapeFolders, showWords: state.showWords, embeddingOptions: state.embeddingOptions, supplementalCorpus: state.supplementalCorpus, viewBox: state.viewBox }));
    setSaveStatus('Saved locally');
    $('#save-status').title = `Saved ${new Date().toLocaleTimeString()}`;
    return true;
  } catch {
    setSaveStatus('Save failed');
    $('#save-status').title = 'Could not save to this browser. Check available storage.';
    return false;
  }
}

function setSaveStatus(message) {
  const status = $('#save-status');
  const indicator = document.createElement('span');
  indicator.textContent = '●';
  status.replaceChildren(indicator, document.createTextNode(` ${message}`));
}

function shapeById(id) { return shapes.find((shape) => shape.id === id) || null; }
function shapeNode(shape, color) {
  if (!shape) return null;
  const node = svgElement('g', { fill: color, color });
  const parsed = new DOMParser().parseFromString(`<svg xmlns="${NS}">${shape.markup}</svg>`, 'image/svg+xml');
  [...parsed.documentElement.children].forEach((child) => node.appendChild(document.importNode(child, true)));
  return node;
}

function tokenize(text) {
  return text.toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || [];
}

function pmiVectors(tokens, words, window) {
  const index = new Map(words.map((word, i) => [word, i]));
  const n = words.length;
  const matrix = Array.from({ length: n }, () => new Float64Array(n));
  tokens.forEach((word, position) => {
    const i = index.get(word);
    if (i === undefined) return;
    for (let offset = -window; offset <= window; offset++) {
      if (!offset) continue;
      const j = index.get(tokens[position + offset]);
      if (j !== undefined && i !== j) matrix[i][j] += 1 / Math.abs(offset);
    }
  });
  const totals = matrix.map((row) => row.reduce((sum, value) => sum + value, 0));
  const total = totals.reduce((sum, value) => sum + value, 0);
  const vectors = matrix.map((row, i) => Float64Array.from(row, (value, j) => value && totals[i] && totals[j] ? Math.max(0, Math.log(value * total / (totals[i] * totals[j]))) : 0));
  return centerVectors(vectors);
}

function centerVectors(vectors) {
  if (!vectors.length) return vectors;
  const dimensions = vectors[0].length;
  const means = Array.from({ length: dimensions }, (_, j) => vectors.reduce((sum, row) => sum + row[j], 0) / vectors.length);
  vectors.forEach((row) => row.forEach((value, j) => { row[j] = value - means[j]; }));
  return vectors;
}

function trainSkipGram(tokens, words, window) {
  const index = new Map(words.map((word, i) => [word, i]));
  const sequence = tokens.map((word) => index.get(word)).filter((word) => word !== undefined);
  const dimensions = 32, seed = words.join('|').length + tokens.length;
  let randomState = seed >>> 0;
  const random = () => { randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0; return randomState / 4294967296; };
  const input = words.map(() => Float64Array.from({ length: dimensions }, () => (random() - .5) / dimensions));
  const output = words.map(() => new Float64Array(dimensions));
  const pairs = [];
  let pairCount = 0;
  for (let position = 0; position < sequence.length; position++) {
    for (let offset = -window; offset <= window; offset++) {
      if (offset && sequence[position + offset] !== undefined && sequence[position] !== sequence[position + offset]) {
        const pair = [sequence[position], sequence[position + offset]];
        pairCount++;
        if (pairs.length < 50000) pairs.push(pair);
        else {
          const replacement = Math.floor(random() * pairCount);
          if (replacement < pairs.length) pairs[replacement] = pair;
        }
      }
    }
  }
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1)); [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  for (let epoch = 0; epoch < 4; epoch++) {
    const rate = .025 * (1 - epoch / 5);
    for (const [center, context] of pairs) {
      for (let sample = 0; sample < 3; sample++) {
        const target = sample === 0 ? context : Math.floor(random() * words.length);
        const label = sample === 0 ? 1 : 0;
        const inputVector = input[center], outputVector = output[target];
        const dot = inputVector.reduce((sum, value, dimension) => sum + value * outputVector[dimension], 0);
        const probability = dot > 12 ? 1 : dot < -12 ? 0 : 1 / (1 + Math.exp(-dot));
        const gradient = (label - probability) * rate;
        for (let dimension = 0; dimension < dimensions; dimension++) {
          const inputValue = inputVector[dimension];
          inputVector[dimension] += gradient * outputVector[dimension];
          outputVector[dimension] += gradient * inputValue;
        }
      }
    }
  }
  return centerVectors(input);
}

function pcaProjection(vectors) {
  const dimensions = vectors[0].length;
  const axes = [];
  for (let axis = 0; axis < 2; axis++) {
    let direction = Float64Array.from({ length: dimensions }, (_, i) => Math.sin((i + 1) * (axis + 1) * 1.7));
    for (let iteration = 0; iteration < 45; iteration++) {
      const next = new Float64Array(dimensions);
      vectors.forEach((row) => {
        const dot = row.reduce((sum, value, j) => sum + value * direction[j], 0);
        row.forEach((value, j) => { next[j] += value * dot; });
      });
      axes.forEach((previous) => {
        const dot = next.reduce((sum, value, j) => sum + value * previous[j], 0);
        next.forEach((value, j) => { next[j] = value - dot * previous[j]; });
      });
      const length = Math.hypot(...next);
      if (length < 1e-10) { direction = new Float64Array(dimensions); break; }
      direction = Float64Array.from(next, (value) => value / length);
    }
    axes.push(direction);
  }
  return vectors.map((row) => axes.map((axis) => row.reduce((sum, value, j) => sum + value * axis[j], 0)));
}

function tsneProjection(vectors) {
  const n = vectors.length;
  if (n < 3) return pcaProjection(vectors);
  const distances = Array.from({ length: n }, () => new Float64Array(n));
  vectors.forEach((a, i) => vectors.forEach((b, j) => {
    if (i !== j) distances[i][j] = a.reduce((sum, value, k) => sum + (value - b[k]) ** 2, 0);
  }));
  const probabilities = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    let low = -Infinity, high = Infinity, beta = 1;
    for (let attempt = 0; attempt < 30; attempt++) {
      let sum = 0, weighted = 0;
      for (let j = 0; j < n; j++) if (i !== j) {
        const p = Math.exp(-distances[i][j] * beta);
        probabilities[i][j] = p; sum += p; weighted += distances[i][j] * p;
      }
      if (!sum) break;
      const entropy = Math.log(sum) + beta * weighted / sum;
      if (Math.abs(entropy - Math.log(Math.min(12, n - 1))) < 1e-4) break;
      if (entropy > Math.log(Math.min(12, n - 1))) { low = beta; beta = Number.isFinite(high) ? (beta + high) / 2 : beta * 2; }
      else { high = beta; beta = Number.isFinite(low) ? (beta + low) / 2 : beta / 2; }
    }
    const sum = probabilities[i].reduce((total, value) => total + value, 0) || 1;
    probabilities[i].forEach((value, j) => { probabilities[i][j] = value / sum; });
  }
  const embedding = Array.from({ length: n }, (_, i) => [Math.sin(i * 12.9898) * .01, Math.cos(i * 78.233) * .01]);
  const velocity = Array.from({ length: n }, () => [0, 0]);
  for (let iteration = 0; iteration < 250; iteration++) {
    const qNumerator = Array.from({ length: n }, () => new Float64Array(n));
    let qTotal = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = embedding[i][0] - embedding[j][0], dy = embedding[i][1] - embedding[j][1];
      const q = 1 / (1 + dx * dx + dy * dy);
      qNumerator[i][j] = q; qNumerator[j][i] = q; qTotal += 2 * q;
    }
    const gradient = Array.from({ length: n }, () => [0, 0]);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) {
      const q = qNumerator[i][j] / qTotal;
      const force = 4 * (probabilities[i][j] + probabilities[j][i] - 2 * q) * qNumerator[i][j];
      gradient[i][0] += force * (embedding[i][0] - embedding[j][0]);
      gradient[i][1] += force * (embedding[i][1] - embedding[j][1]);
    }
    const momentum = iteration < 50 ? .5 : .8;
    for (let i = 0; i < n; i++) for (let d = 0; d < 2; d++) {
      velocity[i][d] = momentum * velocity[i][d] - .35 * gradient[i][d];
      embedding[i][d] += velocity[i][d];
    }
    const means = [0, 1].map((d) => embedding.reduce((sum, point) => sum + point[d], 0) / n);
    embedding.forEach((point) => { point[0] -= means[0]; point[1] -= means[1]; });
  }
  return embedding;
}

// Train a local context model and project the resulting word vectors to 2D.
function embed(text, options = defaultEmbeddingOptions) {
  const tokens = (text.toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || []);
  const counts = new Map();
  tokens.forEach((word) => counts.set(word, (counts.get(word) || 0) + 1));
  const words = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a)).slice(0, Number(options.vocabulary) || 180);
  if (words.length < 2) throw new Error('Please enter at least two different words.');
  const window = Number(options.window) || 3;
  const vectors = options.model === 'skipgram' ? trainSkipGram(tokens, words, window) : pmiVectors(tokens, words, window);
  const coordinates = options.decomposition === 'tsne' ? tsneProjection(vectors) : pcaProjection(vectors);
  const max = Math.max(...coordinates.flat().map(Math.abs), 1e-10);
  return words.map((word, i) => ({ word, x: coordinates[i][0] / max, y: coordinates[i][1] / max, shape: shapes.length ? shapes[i % shapes.length].id : null, color: colors[i % colors.length], scale: 100, rotation: 0, opacity: 100 }));
}

function generate() {
  try {
    state.embeddingOptions = {
      model: $('#embedding-model').value,
      decomposition: $('#decomposition').value,
      window: Number($('#context-window').value),
      vocabulary: Number($('#vocabulary-limit').value),
      corpusOnly: $('#corpus-only').checked
    };
    state.supplementalCorpus = state.embeddingOptions.corpusOnly ? '' : $('#supplemental-corpus').value;
    const trainingText = [$('#corpus').value, state.supplementalCorpus].filter(Boolean).join('\n');
    const items = embed(trainingText, state.embeddingOptions);
    state.corpus = $('#corpus').value;
    state.items = items;
    state.viewBox = { x: 0, y: 0, width: 800, height: 600 };
    state.selected = [];
    $('#text-status').textContent = '';
    save(); render();
    $('#text-dialog').close();
  } catch (error) { $('#text-status').textContent = error.message; }
}

function point(item) { return { x: 400 + item.x * 295, y: 300 - item.y * 215 }; }
function select(index, additive = false) {
  if (additive) state.selected = state.selected.includes(index) ? state.selected.filter((i) => i !== index) : [...state.selected, index];
  else state.selected = [index];
  render();
}

function renderPlot() {
  const plot = $('#plot'); plot.replaceChildren();
  plot.setAttribute('viewBox', `${state.viewBox.x} ${state.viewBox.y} ${state.viewBox.width} ${state.viewBox.height}`);
  $('#zoom-level').textContent = `${Math.round(800 / state.viewBox.width * 100)}%`;
  const mini = $('#mini-map'); mini.replaceChildren();
  state.items.forEach((item, index) => {
    const p = point(item);
    const shape = shapeById(item.shape);
    const group = svgElement('g', { class: `plot-shape${state.selected.includes(index) ? ' selected' : ''}`, transform: `translate(${p.x} ${p.y})`, tabindex: '0', role: 'button', 'aria-label': `${item.word}: ${shape?.name || 'No shape assigned'}` });
    const art = svgElement('g', { transform: `rotate(${item.rotation}) scale(${item.scale / 100 * 0.75})`, opacity: item.opacity / 100 });
    const artwork = shapeNode(shape, item.color);
    if (artwork) { art.appendChild(artwork); group.appendChild(art); }
    group.appendChild(svgElement('circle', { class: 'selection-ring', r: Math.max(23, item.scale * .4) + 6 }));
    const label = svgElement('text', { class: 'word-label', x: '0', y: Math.max(23, item.scale * .4) + 17, 'text-anchor': 'middle' });
    label.textContent = item.word;
    if (state.showWords) group.appendChild(label);
    group.addEventListener('click', (event) => { event.stopPropagation(); select(index, event.shiftKey || event.metaKey || event.ctrlKey); });
    group.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(index, event.shiftKey); } });
    plot.appendChild(group);
    const dot = svgElement('circle', { class: 'mini-dot', cx: 120 + item.x * 98, cy: 65 - item.y * 50, r: state.selected.includes(index) ? 4 : 2.5, fill: item.color, tabindex: '0', 'aria-label': item.word });
    dot.addEventListener('click', () => select(index));
    dot.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') select(index); });
    mini.appendChild(dot);
  });
  $('#pair-count').textContent = `${String(state.items.length).padStart(2, '0')} WORDS`;
  $('#canvas-count').textContent = `${state.items.length} WORDS PLACED`;
  $('#sidebar-word-count').textContent = state.items.length;
  $('#toggle-word-labels').textContent = state.showWords ? 'Hide words' : 'Show words';
  $('#toggle-word-labels').setAttribute('aria-pressed', String(state.showWords));
  const modelName = state.embeddingOptions.model === 'skipgram' ? 'Skip-gram' : 'PPMI';
  const decompositionName = state.embeddingOptions.decomposition === 'tsne' ? 't-SNE' : 'PCA';
  $('#embedding-model-label').textContent = ` / ${modelName} · ${decompositionName} · ${state.embeddingOptions.corpusOnly ? 'corpus only' : 'corpus + supplemental text'}`;
}

function renderMappings() {
  const renderList = (list) => {
    list.replaceChildren();
    state.items.forEach((item, index) => {
      const row = document.createElement('div'); row.className = `mapping-row${state.selected.includes(index) ? ' selected' : ''}`;
      const thumb = document.createElement('span'); thumb.className = 'mapping-thumb';
      const preview = svgElement('svg', { viewBox: '-50 -50 100 100' });
      const artwork = shapeNode(shapeById(item.shape), item.color); if (artwork) preview.appendChild(artwork); thumb.appendChild(preview);
      const word = document.createElement('button'); word.className = 'mapping-word'; word.type = 'button'; word.textContent = item.word;
      word.setAttribute('aria-label', `Select ${item.word}`);
      word.addEventListener('click', (event) => { event.stopPropagation(); select(index, event.shiftKey || event.metaKey || event.ctrlKey); });
      const arrow = document.createElement('span'); arrow.className = 'mapping-arrow'; arrow.textContent = '→';
      const shapeSelect = document.createElement('select'); shapeSelect.className = 'mapping-shape-select';
      shapeSelect.setAttribute('aria-label', `Shape for ${item.word}`);
      if (!shapes.length) {
        const option = document.createElement('option'); option.value = ''; option.textContent = 'No shapes in library'; shapeSelect.appendChild(option); shapeSelect.disabled = true;
      }
      shapes.forEach((shape) => {
        const option = document.createElement('option'); option.value = shape.id; option.textContent = shape.name;
        shapeSelect.appendChild(option);
      });
      shapeSelect.value = item.shape;
      shapeSelect.addEventListener('click', (event) => event.stopPropagation());
      shapeSelect.addEventListener('change', () => { item.shape = shapeSelect.value; save(); render(); });
      row.append(thumb, word, arrow, shapeSelect);
      list.appendChild(row);
    });
  };
  renderList($('#mapping-list'));
  renderList($('#mapping-list-expanded'));
  $('#expanded-pair-count').textContent = `${state.items.length} words`;
}

function renderProperties() {
  const items = state.selected.map((index) => state.items[index]).filter(Boolean);
  const first = items[0];
  $('#randomize-appearance').disabled = !state.items.length;
  $('#selection-title').textContent = items.length > 1 ? `${items.length} shapes selected` : first ? first.word : 'No shape selected';
  $('#property-body').style.opacity = first ? '1' : '.45';
  $('#property-body').querySelectorAll('input, select, button').forEach((el) => { el.disabled = !first || (el.id === 'shape-select' && !shapes.length); });
  $('#select-same-shape').disabled = !first?.shape;
  const selectBox = $('#shape-select'); selectBox.replaceChildren();
  if (!shapes.length) { const option = document.createElement('option'); option.value = ''; option.textContent = 'No shapes in library'; selectBox.appendChild(option); }
  shapes.forEach((shape) => { const option = document.createElement('option'); option.value = shape.id; option.textContent = shape.name; selectBox.appendChild(option); });
  if (first) {
    selectBox.value = first.shape;
    ['scale', 'rotation', 'opacity'].forEach((key) => { $(`#${key}`).value = first[key]; $(`#${key}-value`).textContent = `${first[key]}${key === 'rotation' ? '°' : '%'}`; });
    $('#color').value = first.color;
  }
  const palette = $('#palette'); palette.replaceChildren();
  colors.forEach((color) => {
    const swatch = document.createElement('button'); swatch.className = `swatch${first && first.color === color ? ' active' : ''}`;
    swatch.style.background = color; swatch.disabled = !first; swatch.setAttribute('aria-label', `Set color to ${color}`);
    swatch.addEventListener('click', () => updateSelected('color', color)); palette.appendChild(swatch);
  });
}

function renderLibrary() {
  const grid = $('#library-grid'); grid.replaceChildren();
  const randomFolder = $('#random-folder');
  const previousFolder = randomFolder.value;
  randomFolder.replaceChildren();
  const allOption = document.createElement('option'); allOption.value = '*'; allOption.textContent = 'All folders'; randomFolder.appendChild(allOption);
  state.folders.forEach((folder) => { const option = document.createElement('option'); option.value = folder; option.textContent = folder; randomFolder.appendChild(option); });
  if ([...randomFolder.options].some((option) => option.value === previousFolder)) randomFolder.value = previousFolder;
  state.folders.forEach((folder) => {
    const heading = document.createElement('h3'); heading.className = 'library-folder-heading'; heading.textContent = `${folder} (${shapes.filter((shape) => (shape.folder || 'Unfiled') === folder).length})`; grid.appendChild(heading);
    shapes.filter((shape) => (shape.folder || 'Unfiled') === folder).forEach((shape) => {
      const item = document.createElement('div'); item.className = 'library-item';
      const preview = svgElement('svg', { viewBox: '-50 -50 100 100' }); const artwork = shapeNode(shape, '#849b7c'); if (artwork) preview.appendChild(artwork);
      const name = document.createElement('span'); name.className = 'library-shape-name'; name.textContent = shape.name;
      const folderSelect = document.createElement('select'); folderSelect.className = 'library-folder-select'; folderSelect.setAttribute('aria-label', `Folder for ${shape.name}`);
      state.folders.forEach((value) => { const option = document.createElement('option'); option.value = value; option.textContent = value; folderSelect.appendChild(option); });
      folderSelect.value = shape.folder || 'Unfiled';
      folderSelect.addEventListener('change', () => {
        shape.folder = folderSelect.value; state.shapeFolders[shape.id] = shape.folder;
        const upload = state.uploads.find((entry) => entry.id === shape.id); if (upload) upload.folder = shape.folder;
        save(); renderLibrary();
      });
      const remove = document.createElement('button'); remove.textContent = '×'; remove.setAttribute('aria-label', `Remove ${shape.name}`);
      remove.addEventListener('click', () => {
        if (builtins.some((builtin) => builtin.id === shape.id)) state.removedShapes.push(shape.id);
        else state.uploads = state.uploads.filter((upload) => upload.id !== shape.id);
        shapes = shapes.filter((entry) => entry.id !== shape.id);
        state.items.forEach((entry) => { if (entry.shape === shape.id) entry.shape = shapes[0]?.id || null; });
        save(); render();
      });
      item.append(preview, name, folderSelect, remove); grid.appendChild(item);
    });
  });
}

function renderSimilarity() {
  ['word-a', 'word-b'].forEach((id, position) => {
    const selectBox = $(`#${id}`); const previous = selectBox.value;
    selectBox.replaceChildren();
    state.items.forEach((item) => { const option = document.createElement('option'); option.value = item.word; option.textContent = item.word; selectBox.appendChild(option); });
    if (state.items.some((item) => item.word === previous)) selectBox.value = previous;
    else selectBox.selectedIndex = Math.min(position, state.items.length - 1);
  });
  const a = state.items.find((item) => item.word === $('#word-a').value), b = state.items.find((item) => item.word === $('#word-b').value);
  const denominator = a && b ? Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y) : 0;
  $('#similarity-value').textContent = denominator > 1e-10 ? Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / denominator)).toFixed(2) : 'Undefined';
}
function render() { renderPlot(); renderMappings(); renderProperties(); renderLibrary(); renderSimilarity(); }
function updateSelected(key, value) { state.selected.forEach((index) => { state.items[index][key] = value; }); save(); render(); }

function syncEmbeddingControls() {
  $('#embedding-model').value = state.embeddingOptions.model;
  $('#decomposition').value = state.embeddingOptions.decomposition;
  $('#context-window').value = state.embeddingOptions.window;
  $('#context-value').textContent = `${state.embeddingOptions.window} ${state.embeddingOptions.window === 1 ? 'word' : 'words'}`;
  $('#vocabulary-limit').value = String(state.embeddingOptions.vocabulary);
  $('#corpus-only').checked = state.embeddingOptions.corpusOnly;
  $('#supplemental-wrap').hidden = state.embeddingOptions.corpusOnly;
  $('#supplemental-corpus').value = state.supplementalCorpus;
  $('#model-description').textContent = state.embeddingOptions.model === 'skipgram'
    ? 'Learns 32-dimensional word vectors from nearby words with a local skip-gram training loop.'
    : 'Builds positive-PMI word vectors from weighted co-occurrences in your training text.';
}

function setZoom(nextWidth, anchorX = state.viewBox.x + state.viewBox.width / 2, anchorY = state.viewBox.y + state.viewBox.height / 2) {
  const width = Math.min(1600, Math.max(267, nextWidth));
  const height = width * .75;
  const relativeX = (anchorX - state.viewBox.x) / state.viewBox.width;
  const relativeY = (anchorY - state.viewBox.y) / state.viewBox.height;
  state.viewBox = { x: anchorX - width * relativeX, y: anchorY - height * relativeY, width, height };
  save(); renderPlot();
}

function resetViewport() {
  state.viewBox = { x: 0, y: 0, width: 800, height: 600 };
  save(); renderPlot();
}

function sanitizeSvg(text, name) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('Invalid SVG file.');
  let viewBox = root.getAttribute('viewBox');
  if (!viewBox) {
    const width = parseFloat(root.getAttribute('width')), height = parseFloat(root.getAttribute('height'));
    if (!(width > 0 && height > 0)) throw new Error('SVG needs a viewBox or dimensions.');
    viewBox = `0 0 ${width} ${height}`;
  }
  const values = viewBox.trim().split(/[\s,]+/).map(Number);
  if (values.length !== 4 || values.some((value) => !Number.isFinite(value)) || values[2] <= 0 || values[3] <= 0) throw new Error('Invalid SVG viewBox.');
  const allowed = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']);
  const attributes = new Set(['viewBox', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'width', 'height', 'points', 'transform', 'fill-rule', 'clip-rule', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity']);
  function clean(element) {
    if (!allowed.has(element.localName)) return null;
    const result = svgElement(element.localName);
    [...element.attributes].forEach((attribute) => {
      if (attributes.has(attribute.name) && !/url\s*\(|[<>]/i.test(attribute.value)) result.setAttribute(attribute.name, attribute.value);
    });
    if (element.getAttribute('fill') === 'none') result.setAttribute('fill', 'none');
    if (element.hasAttribute('stroke') && element.getAttribute('stroke') !== 'none') result.setAttribute('stroke', 'currentColor');
    [...element.children].forEach((child) => { const safe = clean(child); if (safe) result.appendChild(safe); });
    return result;
  }
  const nested = clean(root);
  Object.entries({ x: '-50', y: '-50', width: '100', height: '100', viewBox: values.join(' ') }).forEach(([key, value]) => nested.setAttribute(key, value));
  if (!nested.children.length) throw new Error('No supported shapes found in SVG.');
  return { id: `upload-${crypto.randomUUID()}`, name: name.replace(/\.svg$/i, '').slice(0, 32) || 'Uploaded shape', markup: new XMLSerializer().serializeToString(nested) };
}

function exportArtwork(format) {
  const clone = $('#plot').cloneNode(true);
  clone.setAttribute('xmlns', NS); clone.setAttribute('width', '1600'); clone.setAttribute('height', '1200');
  clone.querySelectorAll('.word-label, .selection-ring').forEach((element) => element.remove());
  clone.querySelectorAll('[tabindex], [role], [aria-label]').forEach((element) => { element.removeAttribute('tabindex'); element.removeAttribute('role'); element.removeAttribute('aria-label'); });
  const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  function download(href, extension) { const link = document.createElement('a'); link.href = href; link.download = `poem-portraiture.${extension}`; link.click(); }
  if (format === 'svg') { download(url, 'svg'); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  else {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas'); canvas.width = 1600; canvas.height = 1200;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((png) => { if (png) { const pngUrl = URL.createObjectURL(png); download(pngUrl, 'png'); setTimeout(() => URL.revokeObjectURL(pngUrl), 1000); } URL.revokeObjectURL(url); }, 'image/png');
    };
    image.onerror = () => { URL.revokeObjectURL(url); alert('Could not export this artwork as PNG.'); };
    image.src = url;
  }
  $('#export-dialog').close();
}

document.querySelectorAll('.step').forEach((button) => button.addEventListener('click', () => {
  if (button.dataset.panel === 'text') $('#text-dialog').showModal();
  if (button.dataset.panel === 'library') $('#library-dialog').showModal();
}));
document.querySelectorAll('.close-dialog').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
const narrowScreen = window.matchMedia('(max-width: 850px)');
function setPanel(side, open) {
  const panel = $(`#${side}-panel`);
  const toggle = $(`#toggle-${side}`);
  panel.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  const reopen = $(`#reopen-${side}`);
  reopen.hidden = open;
  reopen.setAttribute('aria-expanded', String(open));
  $('.workspace').classList.toggle(`${side}-collapsed`, !open);
}
['left', 'right'].forEach((side) => {
  if (narrowScreen.matches) setPanel(side, false);
  $(`#toggle-${side}`).addEventListener('click', () => {
    setPanel(side, false);
    $(`#reopen-${side}`).focus();
  });
  $(`#reopen-${side}`).addEventListener('click', () => {
    if (narrowScreen.matches) setPanel(side === 'left' ? 'right' : 'left', false);
    setPanel(side, true);
    $(`#toggle-${side}`).focus();
  });
});
narrowScreen.addEventListener('change', (event) => {
  if (event.matches) ['left', 'right'].forEach((side) => setPanel(side, false));
});
$('#text-shortcut').addEventListener('click', () => $('#text-dialog').showModal());
$('#embedding-model').addEventListener('change', () => {
  $('#model-description').textContent = $('#embedding-model').value === 'skipgram'
    ? 'Learns 32-dimensional word vectors from nearby words with a local skip-gram training loop.'
    : 'Builds positive-PMI word vectors from weighted co-occurrences in your training text.';
});
$('#corpus-only').addEventListener('change', (event) => { $('#supplemental-wrap').hidden = event.target.checked; });
$('#context-window').addEventListener('input', (event) => {
  const value = Number(event.target.value);
  $('#context-value').textContent = `${value} ${value === 1 ? 'word' : 'words'}`;
});
$('#generate').addEventListener('click', generate);
$('#save-btn').addEventListener('click', save);
$('#export-open').addEventListener('click', () => $('#export-dialog').showModal());
$('#similarity-open').addEventListener('click', () => $('#similarity-dialog').showModal());
$('#export-svg').addEventListener('click', () => exportArtwork('svg'));
$('#export-png').addEventListener('click', () => exportArtwork('png'));
$('#toggle-word-labels').addEventListener('click', () => { state.showWords = !state.showWords; save(); renderPlot(); });
$('#zoom-in').addEventListener('click', () => setZoom(state.viewBox.width / 1.2));
$('#zoom-out').addEventListener('click', () => setZoom(state.viewBox.width * 1.2));
$('#zoom-reset').addEventListener('click', resetViewport);
$('#plot').addEventListener('wheel', (event) => {
  event.preventDefault();
  const rect = $('#plot').getBoundingClientRect();
  const anchorX = state.viewBox.x + ((event.clientX - rect.left) / rect.width) * state.viewBox.width;
  const anchorY = state.viewBox.y + ((event.clientY - rect.top) / rect.height) * state.viewBox.height;
  setZoom(state.viewBox.width * (event.deltaY < 0 ? .9 : 1.1), anchorX, anchorY);
}, { passive: false });
$('#plot').addEventListener('pointerdown', (event) => {
  if (event.target !== $('#plot')) return;
  panGesture = { x: event.clientX, y: event.clientY };
  $('#plot').classList.add('panning');
  $('#plot').setPointerCapture(event.pointerId);
});
$('#plot').addEventListener('pointermove', (event) => {
  if (!panGesture) return;
  const rect = $('#plot').getBoundingClientRect();
  const deltaX = (event.clientX - panGesture.x) * state.viewBox.width / rect.width;
  const deltaY = (event.clientY - panGesture.y) * state.viewBox.height / rect.height;
  state.viewBox.x -= deltaX; state.viewBox.y -= deltaY;
  panGesture = { x: event.clientX, y: event.clientY };
  $('#plot').setAttribute('viewBox', `${state.viewBox.x} ${state.viewBox.y} ${state.viewBox.width} ${state.viewBox.height}`);
});
function finishPan() {
  if (!panGesture) return;
  panGesture = null;
  $('#plot').classList.remove('panning');
  save();
}
$('#plot').addEventListener('pointerup', finishPan);
$('#plot').addEventListener('pointercancel', finishPan);
$('#word-a').addEventListener('change', renderSimilarity); $('#word-b').addEventListener('change', renderSimilarity);
$('#plot').addEventListener('click', () => { state.selected = []; render(); });
$('#clear-selection').addEventListener('click', () => { state.selected = []; render(); });
$('#select-all').addEventListener('click', () => { state.selected = state.items.map((_, index) => index); render(); });
$('#select-same-shape').addEventListener('click', () => {
  const shapeId = state.items[state.selected[0]]?.shape;
  if (!shapeId) return;
  state.selected = state.items.flatMap((item, index) => item.shape === shapeId ? [index] : []);
  render();
});
function randomizePairings() {
  const folder = $('#random-folder').value;
  const candidates = shapes.filter((shape) => folder === '*' || (shape.folder || 'Unfiled') === folder);
  if (!candidates.length) return;
  state.items.forEach((item) => { item.shape = candidates[Math.floor(Math.random() * candidates.length)].id; });
  save(); render();
}
function randomizeAppearance() {
  state.items.forEach((item) => {
    item.scale = Math.round(50 + Math.random() * 100);
    item.rotation = Math.round(-180 + Math.random() * 360);
  });
  save(); render();
}
$('#folder-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = $('#folder-name');
  const folder = input.value.trim();
  if (!folder) return;
  if (state.folders.some((existing) => existing.toLocaleLowerCase() === folder.toLocaleLowerCase())) {
    $('#folder-status').textContent = 'A folder with that name already exists.';
    return;
  }
  state.folders.push(folder);
  input.value = '';
  $('#folder-status').textContent = `Created “${folder}”.`;
  save(); renderLibrary();
});
$('#randomize').addEventListener('click', randomizePairings);
$('#expanded-randomize').addEventListener('click', randomizePairings);
$('#randomize-appearance').addEventListener('click', randomizeAppearance);
$('#expand-pairings').addEventListener('click', () => {
  $('#pairings-dialog').showModal();
  $('#pairings-dialog').querySelector('.mapping-shape-select')?.focus();
});
$('#shape-select').addEventListener('change', (event) => updateSelected('shape', event.target.value));
['scale', 'rotation', 'opacity'].forEach((key) => $(`#${key}`).addEventListener('input', (event) => updateSelected(key, Number(event.target.value))));
$('#color').addEventListener('input', (event) => updateSelected('color', event.target.value));
$('#reset-btn').addEventListener('click', () => {
  if (!confirm('Reset the composition to the sample text? Your uploaded shapes will be kept.')) return;
  state.corpus = defaultText; state.embeddingOptions = { ...defaultEmbeddingOptions }; state.supplementalCorpus = '';
  state.items = embed(defaultText, state.embeddingOptions); state.selected = []; $('#corpus').value = state.corpus;
  state.viewBox = { x: 0, y: 0, width: 800, height: 600 };
  syncEmbeddingControls(); save(); render();
});
$('#upload').addEventListener('change', async (event) => {
  const errors = [];
  for (const file of event.target.files) {
    try {
      if (file.size > 1024 * 1024) throw new Error('File must be smaller than 1 MB.');
      state.uploads.push({ ...sanitizeSvg(await file.text(), file.name), folder: 'Unfiled' });
    } catch (error) { errors.push(`${file.name}: ${error.message}`); }
  }
  shapes = [...builtins.filter((shape) => !state.removedShapes.includes(shape.id)).map((shape) => ({ ...shape, folder: state.shapeFolders[shape.id] || 'Default' })), ...state.uploads]; save(); render(); $('#upload-status').textContent = errors.length ? errors.join(' ') : 'Shapes added to your library.';
  event.target.value = '';
});

try {
  const stored = JSON.parse(localStorage.getItem('form-field-studio'));
  if (stored && Array.isArray(stored.items) && stored.items.length && typeof stored.corpus === 'string') {
    state.corpus = stored.corpus; state.items = stored.items;
    state.folders = [...new Set(['Default', 'Unfiled', ...(Array.isArray(stored.folders) ? stored.folders.filter((folder) => typeof folder === 'string' && folder.trim()) : [])])];
    state.removedShapes = Array.isArray(stored.removedShapes) ? stored.removedShapes.filter((id) => builtins.some((shape) => shape.id === id)) : [];
    state.shapeFolders = stored.shapeFolders && typeof stored.shapeFolders === 'object' ? stored.shapeFolders : {};
    state.showWords = stored.showWords !== false;
    if (stored.embeddingOptions && typeof stored.embeddingOptions === 'object') {
      state.embeddingOptions = {
        model: ['ppmi', 'skipgram'].includes(stored.embeddingOptions.model) ? stored.embeddingOptions.model : defaultEmbeddingOptions.model,
        decomposition: ['pca', 'tsne'].includes(stored.embeddingOptions.decomposition) ? stored.embeddingOptions.decomposition : defaultEmbeddingOptions.decomposition,
        window: [1, 2, 3, 4, 5].includes(Number(stored.embeddingOptions.window)) ? Number(stored.embeddingOptions.window) : defaultEmbeddingOptions.window,
        vocabulary: [60, 120, 180].includes(Number(stored.embeddingOptions.vocabulary)) ? Number(stored.embeddingOptions.vocabulary) : defaultEmbeddingOptions.vocabulary,
        corpusOnly: stored.embeddingOptions.corpusOnly !== false
      };
    }
    state.supplementalCorpus = typeof stored.supplementalCorpus === 'string' ? stored.supplementalCorpus : '';
    if (stored.viewBox && ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(stored.viewBox[key])) && stored.viewBox.width >= 267 && stored.viewBox.width <= 1600 && stored.viewBox.height > 0) state.viewBox = stored.viewBox;
    // Re-sanitize stored uploads before inserting them into the document.
    state.uploads = (Array.isArray(stored.uploads) ? stored.uploads : []).flatMap((upload) => {
      try {
        const safe = sanitizeSvg(upload.markup, upload.name);
        const folder = state.folders.includes(upload.folder) ? upload.folder : 'Unfiled';
        return [{ ...safe, id: upload.id, folder }];
      } catch { return []; }
    });
    shapes = [...builtins.filter((shape) => !state.removedShapes.includes(shape.id)).map((shape) => ({ ...shape, folder: state.folders.includes(state.shapeFolders[shape.id]) ? state.shapeFolders[shape.id] : 'Default' })), ...state.uploads];
  }
} catch { /* Start with the sample if saved data is unavailable. */ }
if (!state.items.length) state.items = embed(defaultText);
$('#corpus').value = state.corpus;
syncEmbeddingControls();
render();
