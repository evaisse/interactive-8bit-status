import { PixelSwarmEngine, GRID_SIZE } from "@interactive-8bit/core";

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
    return ["shape", "aria-label", "speed", "pixel-color", "background-color"];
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
        // In loading mode, we want to keep syncing because idle changes happen outside of 'tick' return value
        // (engine.tick returns true if movement happened).
        // But idle additions happen via setInterval in engine.
        // Wait, engine uses internal timer for idle. 
        // We need to sync whenever engine state changes.
        // If the engine changes state autonomously (idle), we need to know.
        // The engine doesn't emit events in my implementation yet except onStateChange callback.
        // Let's rely on that or polling. Polling is easier for now in rAF.
        this._syncDom();
      }

      // If we have active tasks or are in loading/idle mode, keep loop running.
      // Or if simply we want 60fps responsiveness.
      // Ideally we only run if engine says so.
      // But for now, let's keep running if there are tasks OR if shape is loading (idle).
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

  drawShape(shapeName) {
    this._applyShape(shapeName);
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

  _applyShape(shapeName) {
    if (!this._container) {
      this._pendingShape = shapeName;
      return;
    }

    this._engine.setShape(shapeName, this._reduceMotion);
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
      // Optimization: only touch DOM if changed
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
