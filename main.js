const GRID_SIZE = 16;
const DEFAULT_STEP_MS = 40;
const DEFAULT_IDLE_MS = 250;
const FADE_MS = 200;
const MIN_STEP_MS = 10;

const SHAPE_PATTERNS = {
  exclamation: [
    "................",
    "................",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    ".......##.......",
    "................",
    ".......##.......",
    ".......##.......",
    "................",
    "................",
  ],
  question: [
    "................",
    ".....######.....",
    "....##....##....",
    "........##......",
    ".......##.......",
    "......##........",
    "......##........",
    "................",
    "......##........",
    "......##........",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  arrow: [
    "................",
    "................",
    "................",
    "................",
    "............##..",
    "...........###..",
    "..###########...",
    "..###########...",
    "...........###..",
    "............##..",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  coffee: [
    "................",
    "................",
    "................",
    "................",
    "................",
    "....######......",
    "...##....##.....",
    "...##....##..##.",
    "...##....##..##.",
    "...##....##.....",
    "....######......",
    ".....####.......",
    "................",
    "................",
    "................",
    "................",
  ],
};

const SHAPE_ALIASES = {
  loading: "loading",
  idle: "loading",
  "!": "exclamation",
  exclamation: "exclamation",
  "?": "question",
  question: "question",
  arrow: "arrow",
  right: "arrow",
  coffee: "coffee",
  cup: "coffee",
};

const SHAPES = Object.fromEntries(
  Object.entries(SHAPE_PATTERNS).map(([name, lines]) => [
    name,
    buildShape(lines),
  ])
);

function buildShape(lines) {
  const coords = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    const line = lines[y] || "";
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (line[x] === "#") {
        coords.push({ x, y });
      }
    }
  }
  return coords;
}

function normalizeShapeName(value) {
  const raw = String(value || "loading").trim().toLowerCase();
  return SHAPE_ALIASES[raw] || "loading";
}

function keyFromCoord(x, y) {
  return `${x},${y}`;
}

function parseKey(key) {
  const parts = key.split(",");
  return {
    x: Number(parts[0]),
    y: Number(parts[1]),
  };
}

function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function buildPath(start, end) {
  const path = [];
  let x = start.x;
  let y = start.y;
  while (x !== end.x) {
    x += x < end.x ? 1 : -1;
    path.push({ x, y });
  }
  while (y !== end.y) {
    y += y < end.y ? 1 : -1;
    path.push({ x, y });
  }
  return path;
}

function shapeLabel(shapeName) {
  switch (shapeName) {
    case "loading":
      return "Loading";
    case "exclamation":
      return "Exclamation mark";
    case "question":
      return "Question mark";
    case "arrow":
      return "Arrow";
    case "coffee":
      return "Coffee cup";
    default:
      return "Pixel spinner";
  }
}

class PixelSpinner extends HTMLElement {
  static get observedAttributes() {
    return ["shape", "aria-label", "speed", "pixel-color", "background-color"];
  }

  constructor() {
    super();
    this._container = null;
    this._pixelByKey = new Map();
    this._tasks = [];
    this._shape = "loading";
    this._idleTimer = null;
    this._stepMs = DEFAULT_STEP_MS;
    this._idleIntervalMs = DEFAULT_IDLE_MS;
    this._animationFrameId = null;
    this._lastStepTime = 0;
    this._pendingShape = null;

    this._reduceMotionQuery =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    this._reduceMotion = this._reduceMotionQuery
      ? this._reduceMotionQuery.matches
      : false;
    this._handleReduceMotionChange = (event) => {
      this._reduceMotion = event.matches;
    };

    this._runAnimation = (timestamp) => {
      if (!this.isConnected) {
        this._animationFrameId = null;
        return;
      }

      if (this._tasks.length === 0) {
        this._animationFrameId = null;
        return;
      }

      if (this._lastStepTime === 0) {
        this._lastStepTime = timestamp;
      }

      if (timestamp - this._lastStepTime >= this._stepMs) {
        const remaining = [];
        for (const task of this._tasks) {
          if (task.path.length === 0) {
            if (task.onDone) {
              task.onDone();
            }
            continue;
          }

          const next = task.path.shift();
          this._setPixelPosition(task.pixel, next.x, next.y);

          if (task.path.length === 0) {
            if (task.onDone) {
              task.onDone();
            }
          } else {
            remaining.push(task);
          }
        }
        this._tasks = remaining;
        this._lastStepTime = timestamp;
      }

      this._animationFrameId = requestAnimationFrame(this._runAnimation);
    };
  }

  connectedCallback() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this._render();
    }

    if (this._reduceMotionQuery) {
      this._reduceMotionQuery.addEventListener(
        "change",
        this._handleReduceMotionChange
      );
    }

    this._syncAppearanceFromAttributes();

    const initialShape = normalizeShapeName(this.getAttribute("shape"));
    this._applyShape(initialShape);

    if (this._pendingShape) {
      this._applyShape(this._pendingShape);
      this._pendingShape = null;
    }
  }

  disconnectedCallback() {
    this._stopIdle();
    this._cancelAnimation();

    if (this._reduceMotionQuery) {
      this._reduceMotionQuery.removeEventListener(
        "change",
        this._handleReduceMotionChange
      );
    }
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) {
      return;
    }

    if (name === "shape") {
      this._applyShape(normalizeShapeName(newValue));
    }

    if (name === "aria-label") {
      this._syncAriaLabel();
    }

    if (name === "speed") {
      this._updateSpeedFromAttribute();
    }

    if (name === "pixel-color" || name === "background-color") {
      this._syncColorsFromAttributes();
    }
  }

  get speed() {
    return this._stepMs;
  }

  set speed(value) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("speed");
      return;
    }
    this.setAttribute("speed", String(value));
  }

  get pixelColor() {
    return this.getAttribute("pixel-color") || "";
  }

  set pixelColor(value) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("pixel-color");
      return;
    }
    this.setAttribute("pixel-color", String(value));
  }

  get backgroundColor() {
    return this.getAttribute("background-color") || "";
  }

  set backgroundColor(value) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("background-color");
      return;
    }
    this.setAttribute("background-color", String(value));
  }

  drawShape(shapeName) {
    this._applyShape(normalizeShapeName(shapeName));
  }

  _render() {
    const style = document.createElement("style");
    style.textContent = `
      :host {
        --grid-size: ${GRID_SIZE};
        --pixel-size: 8px;
        --pixel-gap: 1px;
        --pixel-color: #000;
        --pixel-bg: #fff;
        display: inline-block;
        overflow: hidden;
      }

      .container {
        position: relative;
        width: calc(var(--grid-size) * (var(--pixel-size) + var(--pixel-gap)) - var(--pixel-gap));
        height: calc(var(--grid-size) * (var(--pixel-size) + var(--pixel-gap)) - var(--pixel-gap));
        background: var(--pixel-bg);
      }

      .pixel {
        position: absolute;
        width: var(--pixel-size);
        height: var(--pixel-size);
        background: var(--pixel-color);
        transform: translate(
          calc(var(--x) * (var(--pixel-size) + var(--pixel-gap))),
          calc(var(--y) * (var(--pixel-size) + var(--pixel-gap)))
        );
        transition: opacity ${FADE_MS}ms linear;
      }
    `;

    this._container = document.createElement("div");
    this._container.className = "container";

    this.shadowRoot.append(style, this._container);

    this._syncAriaLabel();
  }

  _syncAppearanceFromAttributes() {
    this._updateSpeedFromAttribute();
    this._syncColorsFromAttributes();
  }

  _syncColorsFromAttributes() {
    this._updateColorFromAttribute("pixel-color", "--pixel-color");
    this._updateColorFromAttribute("background-color", "--pixel-bg");
  }

  _updateColorFromAttribute(attributeName, cssVariable) {
    if (!this.hasAttribute(attributeName)) {
      this.style.removeProperty(cssVariable);
      return;
    }

    const value = this.getAttribute(attributeName);
    if (!value) {
      this.style.removeProperty(cssVariable);
      return;
    }

    this.style.setProperty(cssVariable, value);
  }

  _updateSpeedFromAttribute() {
    const raw = this.getAttribute("speed");
    const parsed = Number(raw);
    const nextStep = Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_STEP_MS;

    this._stepMs = Math.max(MIN_STEP_MS, nextStep);
    this._idleIntervalMs = Math.max(120, Math.round(this._stepMs * 6));

    if (this._idleTimer) {
      this._restartIdle();
    }
  }

  _syncAriaLabel() {
    if (!this.hasAttribute("role")) {
      this.setAttribute("role", "img");
    }

    if (!this.hasAttribute("aria-label")) {
      this.setAttribute("aria-label", shapeLabel(this._shape));
    }
  }

  _applyShape(shapeName) {
    if (!this._container) {
      this._pendingShape = shapeName;
      return;
    }

    if (shapeName === this._shape && this._tasks.length === 0) {
      if (shapeName !== "loading" || this._idleTimer) {
        return;
      }
    }

    this._shape = shapeName;
    this._syncAriaLabel();

    this._cancelAnimation();

    if (shapeName === "loading") {
      this._startIdle();
      return;
    }

    this._stopIdle();

    if (this._reduceMotion) {
      this._applyShapeInstant(shapeName);
      return;
    }

    this._startTransition(shapeName);
  }

  _applyShapeInstant(shapeName) {
    const target = SHAPES[shapeName];
    if (!target) {
      return;
    }

    const targetKeys = new Set(target.map((coord) => keyFromCoord(coord.x, coord.y)));

    for (const [key, pixel] of this._pixelByKey.entries()) {
      if (!targetKeys.has(key)) {
        this._removePixel(pixel);
      }
    }

    for (const coord of target) {
      const key = keyFromCoord(coord.x, coord.y);
      if (!this._pixelByKey.has(key)) {
        this._createPixel(coord.x, coord.y, { opacity: 1 });
      }
    }
  }

  _startTransition(shapeName) {
    const target = SHAPES[shapeName];
    if (!target) {
      return;
    }

    const currentKeys = new Set(this._pixelByKey.keys());
    const targetKeys = new Set(target.map((coord) => keyFromCoord(coord.x, coord.y)));

    const available = [];
    for (const [key, pixel] of this._pixelByKey.entries()) {
      if (!targetKeys.has(key)) {
        const coord = parseKey(key);
        available.push({ pixel, x: coord.x, y: coord.y });
      }
    }

    const missing = [];
    for (const coord of target) {
      const key = keyFromCoord(coord.x, coord.y);
      if (!currentKeys.has(key)) {
        missing.push(coord);
      }
    }

    const tasks = [];
    const remainingMissing = [];

    for (const targetCoord of missing) {
      if (available.length === 0) {
        remainingMissing.push(targetCoord);
        continue;
      }

      const nearestIndex = this._findNearestIndex(targetCoord, available);
      const chosen = available.splice(nearestIndex, 1)[0];
      const path = buildPath(chosen, targetCoord);

      if (path.length > 0) {
        tasks.push({ pixel: chosen.pixel, path, onDone: null });
      }
    }

    const blockedEntries = new Set(currentKeys);
    for (const targetCoord of remainingMissing) {
      const entry = this._findNearestEdge(targetCoord, blockedEntries);
      blockedEntries.add(keyFromCoord(entry.x, entry.y));

      const pixel = this._createPixel(entry.x, entry.y, { opacity: 0 });
      this._fadeIn(pixel);

      const path = buildPath(entry, targetCoord);
      if (path.length > 0) {
        tasks.push({ pixel, path, onDone: null });
      } else {
        this._setPixelPosition(pixel, targetCoord.x, targetCoord.y);
      }
    }

    const blockedExits = new Set(blockedEntries);
    for (const extra of available) {
      const exit = this._findNearestEdge(extra, blockedExits);
      blockedExits.add(keyFromCoord(exit.x, exit.y));

      const path = buildPath(extra, exit);
      if (path.length > 0) {
        tasks.push({
          pixel: extra.pixel,
          path,
          onDone: () => this._fadeOutAndRemove(extra.pixel),
        });
      } else {
        this._fadeOutAndRemove(extra.pixel);
      }
    }

    this._tasks = tasks;
    this._lastStepTime = 0;

    if (this._tasks.length > 0) {
      this._ensureAnimation();
    }
  }

  _startIdle() {
    if (this._idleTimer) {
      return;
    }

    this._idleTimer = setInterval(() => this._tickIdle(), this._idleIntervalMs);
  }

  _stopIdle() {
    if (!this._idleTimer) {
      return;
    }

    clearInterval(this._idleTimer);
    this._idleTimer = null;
  }

  _restartIdle() {
    this._stopIdle();
    this._startIdle();
  }

  _tickIdle() {
    const total = GRID_SIZE * GRID_SIZE;
    const currentFill = this._pixelByKey.size / total;
    const targetFill = 0.18;
    const shouldAdd =
      currentFill < targetFill
        ? true
        : currentFill > targetFill
          ? false
          : Math.random() > 0.5;

    const changes = 4;
    for (let i = 0; i < changes; i += 1) {
      if (shouldAdd) {
        this._addRandomPixel();
      } else {
        this._removeRandomPixel();
      }
    }
  }

  _addRandomPixel() {
    if (this._pixelByKey.size >= GRID_SIZE * GRID_SIZE) {
      return;
    }

    for (let attempts = 0; attempts < 10; attempts += 1) {
      const x = Math.floor(Math.random() * GRID_SIZE);
      const y = Math.floor(Math.random() * GRID_SIZE);
      const key = keyFromCoord(x, y);
      if (!this._pixelByKey.has(key)) {
        const pixel = this._createPixel(x, y, { opacity: 0 });
        this._fadeIn(pixel);
        return;
      }
    }
  }

  _removeRandomPixel() {
    if (this._pixelByKey.size === 0) {
      return;
    }

    const pixels = Array.from(this._pixelByKey.values());
    const pixel = pixels[Math.floor(Math.random() * pixels.length)];
    this._fadeOutAndRemove(pixel);
  }

  _ensureAnimation() {
    if (this._animationFrameId !== null) {
      return;
    }

    this._animationFrameId = requestAnimationFrame(this._runAnimation);
  }

  _cancelAnimation() {
    if (this._animationFrameId !== null) {
      cancelAnimationFrame(this._animationFrameId);
      this._animationFrameId = null;
    }
    this._tasks = [];
    this._lastStepTime = 0;
  }

  _findNearestIndex(targetCoord, candidates) {
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < candidates.length; i += 1) {
      const distance = manhattan(targetCoord, candidates[i]);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = i;
      }
    }

    return bestIndex;
  }

  _findNearestEdge(coord, blocked) {
    const max = GRID_SIZE - 1;
    const candidates = [
      { x: coord.x, y: 0 },
      { x: 0, y: coord.y },
      { x: max, y: coord.y },
      { x: coord.x, y: max },
    ];

    const edges = [];
    for (let x = 0; x <= max; x += 1) {
      edges.push({ x, y: 0 });
      edges.push({ x, y: max });
    }
    for (let y = 1; y < max; y += 1) {
      edges.push({ x: 0, y });
      edges.push({ x: max, y });
    }

    const primary = this._pickClosestEdge(coord, candidates, blocked);
    if (primary) {
      return primary;
    }

    const fallback = this._pickClosestEdge(coord, edges, blocked);
    return fallback || candidates[0];
  }

  _pickClosestEdge(coord, candidates, blocked) {
    let best = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const candidate of candidates) {
      const key = keyFromCoord(candidate.x, candidate.y);
      if (blocked && blocked.has(key)) {
        continue;
      }

      const distance = manhattan(coord, candidate);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = candidate;
      }
    }

    return best;
  }

  _createPixel(x, y, { opacity }) {
    const pixel = document.createElement("span");
    pixel.className = "pixel";
    pixel.style.opacity = opacity !== undefined ? String(opacity) : "1";

    this._container.append(pixel);
    this._pixelByKey.set(keyFromCoord(x, y), pixel);
    this._setPixelPosition(pixel, x, y);

    return pixel;
  }

  _setPixelPosition(pixel, x, y) {
    const oldX = Number(pixel.dataset.x || 0);
    const oldY = Number(pixel.dataset.y || 0);
    const oldKey = keyFromCoord(oldX, oldY);
    const newKey = keyFromCoord(x, y);

    if (oldKey !== newKey) {
      if (this._pixelByKey.get(oldKey) === pixel) {
        this._pixelByKey.delete(oldKey);
      }
      this._pixelByKey.set(newKey, pixel);
    }

    pixel.dataset.x = String(x);
    pixel.dataset.y = String(y);
    pixel.style.setProperty("--x", x);
    pixel.style.setProperty("--y", y);
  }

  _fadeIn(pixel) {
    requestAnimationFrame(() => {
      if (!pixel.isConnected) {
        return;
      }
      pixel.style.opacity = "1";
    });
  }

  _fadeOutAndRemove(pixel) {
    if (!pixel.isConnected) {
      return;
    }

    pixel.style.opacity = "0";
    setTimeout(() => {
      if (pixel.isConnected) {
        this._removePixel(pixel);
      }
    }, FADE_MS);
  }

  _removePixel(pixel) {
    const x = Number(pixel.dataset.x || 0);
    const y = Number(pixel.dataset.y || 0);
    const key = keyFromCoord(x, y);
    if (this._pixelByKey.get(key) === pixel) {
      this._pixelByKey.delete(key);
    }
    pixel.remove();
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get("pixel-spinner")) {
    customElements.define("pixel-spinner", PixelSpinner);
  }
}

export { PixelSpinner };
