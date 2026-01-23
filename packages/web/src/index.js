import { PixelSwarmEngine, GRID_SIZE } from "@interactive-8bit/core";
import { PALETTE } from "@interactive-8bit/core/palette";

const DEFAULT_STEP_MS = 40;
const FADE_MS = 200;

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
    return ["shape", "aria-label", "speed", "pixel-color", "background-color", "no-fade", "density", "monochrome", "rounded", "morph-strategy"];
  }

  // Helper for adding shapes globally to the engine
  static addShape(name, lines) {
    PixelSwarmEngine.addShape(name, lines);
  }

  constructor() {
    super();
    this._container = null;
    // Map<ID, HTMLElement>
    this._domPixels = new Map();

    // Instantiate Engine
    this._engine = new PixelSwarmEngine();

    this._animationFrameId = null;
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

      // Tick the engine
      const changed = this._engine.tick(timestamp);

      // Update DOM if needed
      if (changed || this._engine._tasks.length > 0) { // Keep loop running if tasks exist
        this._syncDom();
      } else if (this._engine._shape === 'loading') {
        this._syncDom();
      }

      if (this._engine._tasks.length > 0 || this._engine._shape === 'loading') {
        this._animationFrameId = requestAnimationFrame(this._runAnimation);
      } else {
        this._animationFrameId = null;
        this._syncDom(); // Final sync
      }
    };

    // Hook engine for idle updates
    this._engine.onStateChange = () => {
      this._syncDom();
      this._ensureAnimation();
    }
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

    const initialShape = this.getAttribute("shape");
    this._applyShape(initialShape);
  }

  disconnectedCallback() {
    this._cancelAnimation();
    this._engine._stopIdle();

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
      this._applyShape(newValue);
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

    if (name === "no-fade") {
      this._syncNoFade();
    }

    if (name === "density") {
      this._updateDensityFromAttribute();
    }

    if (name === "monochrome") {
      this._syncMonochrome();
    }

    if (name === "rounded") {
      this._syncRounded();
    }

    if (name === "morph-strategy") {
      this._updateMorphStrategyFromAttribute();
    }
  }

  get speed() {
    return this._engine._stepMs;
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

  get noFade() {
    return this.hasAttribute('no-fade');
  }

  set noFade(value) {
    if (value) {
      this.setAttribute('no-fade', '');
    } else {
      this.removeAttribute('no-fade');
    }
  }

  get density() {
    return this._engine.density;
  }

  set density(value) {
    this.setAttribute('density', String(value));
  }

  get monochrome() {
    return this.hasAttribute('monochrome');
  }

  set monochrome(value) {
    if (value) {
      this.setAttribute('monochrome', '');
    } else {
      this.removeAttribute('monochrome');
    }
  }

  get rounded() {
    return this.hasAttribute('rounded');
  }

  set rounded(value) {
    if (value) {
      this.setAttribute('rounded', '');
    } else {
      this.removeAttribute('rounded');
    }
  }

  get morphStrategy() {
    return this.getAttribute("morph-strategy") || "nearest";
  }

  set morphStrategy(value) {
    if (value) {
      this.setAttribute("morph-strategy", value);
    } else {
      this.removeAttribute("morph-strategy");
    }
  }

  drawShape(shapeName, options) {
    this._applyShape(shapeName, options);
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
        will-change: transform, opacity;
      }

      .container.no-fade .pixel {
          transition: none !important;
      }

      .container.rounded .pixel {
          border-radius: 50%;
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
    this._syncColorsFromAttributes();
    this._syncNoFade();
    this._updateDensityFromAttribute();
    this._syncMonochrome();
    this._syncRounded();
    this._updateMorphStrategyFromAttribute();
  }

  _syncRounded() {
    if (!this._container) return;
    if (this.hasAttribute('rounded')) {
      this._container.classList.add('rounded');
    } else {
      this._container.classList.remove('rounded');
    }
  }

  _updateMorphStrategyFromAttribute() {
    const strategy = this.getAttribute("morph-strategy");
    if (strategy) {
      this._engine.setMorphStrategy(strategy);
    } else {
      this._engine.setMorphStrategy("nearest");
    }
  }

  _syncMonochrome() {
    // Re-run syncDom to strip/restore colors
    this._syncDom();
  }

  _updateDensityFromAttribute() {
    const raw = this.getAttribute("density");
    if (raw !== null) {
      this._engine.density = raw;
    }
  }

  _syncNoFade() {
    if (!this._container) return;
    if (this.hasAttribute('no-fade')) {
      this._container.classList.add('no-fade');
    } else {
      this._container.classList.remove('no-fade');
    }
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
    this._engine.speed = nextStep;
  }

  _syncAriaLabel() {
    if (!this.hasAttribute("role")) {
      this.setAttribute("role", "img");
    }

    if (!this.hasAttribute("aria-label")) {
      this.setAttribute("aria-label", shapeLabel(this._engine._shape));
    }
  }

  _applyShape(shapeName, options = {}) {
    if (!this._container) {
      this._pendingShape = shapeName;
      return;
    }

    this._engine.setShape(shapeName, {
      reduceMotion: this._reduceMotion,
      noFade: this.noFade,
      ...options
    });
    this._syncAriaLabel();
    this._ensureAnimation();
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
  }

  // --- View Sync Logic ---

  _syncDom() {
    const pixels = this._engine.pixels; // Array of { id, x, y, opacity }
    const engineIds = new Set();
    const isMonochrome = this.hasAttribute('monochrome');

    // Update or Create
    for (const p of pixels) {
      engineIds.add(p.id);
      let domNode = this._domPixels.get(p.id);

      if (!domNode) {
        domNode = document.createElement("span");
        domNode.className = "pixel";
        this._container.append(domNode);
        this._domPixels.set(p.id, domNode);
        // Force reflow for transition? No, just set initial state
        domNode.style.opacity = String(p.opacity);
      }

      // Update Opacity
      if (domNode.style.opacity !== String(p.opacity)) {
        domNode.style.opacity = String(p.opacity);
      }

      // Update Position
      const currentX = domNode.dataset.x;
      const currentY = domNode.dataset.y;

      if (currentX !== String(p.x) || currentY !== String(p.y)) {
        domNode.dataset.x = String(p.x);
        domNode.dataset.y = String(p.y);
        domNode.style.setProperty("--x", p.x);
        domNode.style.setProperty("--y", p.y);
      }

      // Update Color
      // Support Index (Number) or Hex (String) for backward compatibility
      if (!isMonochrome && p.c !== undefined) {
        let colorValue = p.c;
        if (typeof p.c === 'number') {
          colorValue = PALETTE[p.c] || PALETTE[0];
        } else if (typeof p.c === 'string' && p.c.startsWith('#')) {
          colorValue = p.c; // Legacy Hex
        }

        if (domNode.style.background !== colorValue) {
          domNode.style.background = colorValue;
        }
      } else {
        if (domNode.style.background) {
          domNode.style.background = ''; // Revert to CSS class rule (var(--pixel-color))
        }
      }
    }

    // Remove Dead Pixels
    for (const [id, domNode] of this._domPixels.entries()) {
      if (!engineIds.has(id)) {
        domNode.remove();
        this._domPixels.delete(id);
      }
    }
  }
}

if (typeof customElements !== "undefined") {
  if (!customElements.get("pixel-spinner")) {
    customElements.define("pixel-spinner", PixelSpinner);
  }
}

export { PixelSpinner };
