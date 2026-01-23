const statusLine = document.querySelector("[data-status]");
const spinners = Array.from(document.querySelectorAll("pixel-spinner"));
const primarySpinner =
  spinners.find((node) => !node.hasAttribute("aria-hidden")) || spinners[0];
const buttons = Array.from(document.querySelectorAll("[data-shape]"));

const shapeLabels = {
  loading: "Loading",
  exclamation: "Exclamation",
  question: "Question",
  arrow: "Arrow",
  coffee: "Coffee",
};

async function loadComponent() {
  try {
    // Try importing source directly (Vite/Dev)
    // using static string for bundler analysis
    await import("../src/index.js");
    return;
  } catch (err) {
    // ignore
  }

  // Fallback or other candidates can be added here if needed
  // checking functionality
  throw new Error("Pixel Spinner module could not be loaded.");
}

function setActiveShape(shape) {
  if (spinners.length === 0) {
    return;
  }

  spinners.forEach((node) => {
    node.setAttribute("shape", shape);
  });
  buttons.forEach((button) => {
    button.setAttribute(
      "aria-pressed",
      button.dataset.shape === shape ? "true" : "false"
    );
  });

  if (statusLine) {
    statusLine.textContent = `Current shape: ${shapeLabels[shape] || shape}`;
  }
}

(async () => {
  try {
    await loadComponent();
    await customElements.whenDefined("pixel-spinner");

    const initialShape = primarySpinner?.getAttribute("shape") || "loading";
    setActiveShape(initialShape);

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        const shape = button.dataset.shape || "loading";
        setActiveShape(shape);
      });
    });
  } catch (error) {
    if (statusLine) {
      statusLine.textContent = "Failed to load the component.";
    }
    console.error(error);
  }
})();

/* Catalog Loader */
const btnLoadCatalog = document.getElementById("btn-load-catalog");
if (btnLoadCatalog) {
  btnLoadCatalog.addEventListener("click", async () => {
    try {
      const { Catalog } = await import("@interactive-8bit/core/catalog");
      if (!Catalog) throw new Error("Catalog export missing");

      const { PixelSpinner } = await import("../src/index.js");

      // Add shapes to engine
      Object.entries(Catalog).forEach(([name, data]) => {
        PixelSpinner.addShape(name, data);
      });

      // Append buttons if not exists
      const container = document.querySelector(".controls");
      if (container) {
        // Clear existing except defaults? No, just append.
        // Or create a new "Catalog" section?
        // Let's create a new section for them to avoid cluttering the main one too much
        // or just append them.

        // Let's use the 'saved-shapes-list' container or a new one?
        // Let's use a new one or append to savedList.
        // Actually, let's create a collapsible section or just a big list.

        const catalogContainer = document.createElement("div");
        catalogContainer.className = "controls";
        catalogContainer.style.marginTop = "1rem";
        catalogContainer.style.borderTop = "1px solid #eee";
        catalogContainer.style.paddingTop = "1rem";
        catalogContainer.setAttribute("aria-label", "Catalog Shapes");

        // Sort keys
        const keys = Object.keys(Catalog).sort();

        keys.forEach(key => {
          // Skip if already present in main controls?
          if (document.querySelector(`[data-shape="${key}"]`)) return;

          const btn = document.createElement("button");
          btn.textContent = key;
          btn.dataset.shape = key;
          btn.addEventListener("click", () => setActiveShape(key));
          catalogContainer.appendChild(btn);
        });

        container.parentNode.insertBefore(catalogContainer, container.nextSibling);

        // Update buttons list global
        const newBtns = Array.from(catalogContainer.querySelectorAll("button"));
        buttons.push(...newBtns);

        alert(`Loaded ${keys.length} shapes from Catalog.`);
        btnLoadCatalog.disabled = true;
        btnLoadCatalog.textContent = "Catalog Loaded";
      }

    } catch (err) {
      console.error(err);
      alert("Failed to load catalog: " + err.message);
    }
  });
}

/* Editor Module */

const editorGrid = document.getElementById("editor-grid");
const btnClear = document.getElementById("editor-clear");
const btnInvert = document.getElementById("editor-invert");
const btnRun = document.getElementById("editor-run");

let isDrawing = false;
let drawState = true; // true = add, false = remove

function initEditor() {
  if (!editorGrid) return;

  // Generate grid cells
  for (let i = 0; i < 16 * 16; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.index = i;
    editorGrid.appendChild(cell);
  }

  // Event listeners
  editorGrid.addEventListener("mousedown", (e) => {
    if (!e.target.classList.contains("cell")) return;
    isDrawing = true;
    drawState = !e.target.classList.contains("active");
    toggleCell(e.target, drawState);
  });

  editorGrid.addEventListener("mouseover", (e) => {
    if (!isDrawing || !e.target.classList.contains("cell")) return;
    toggleCell(e.target, drawState);
  });

  document.addEventListener("mouseup", () => {
    isDrawing = false;
  });

  btnClear?.addEventListener("click", () => {
    const cells = editorGrid.querySelectorAll(".cell");
    cells.forEach(cell => cell.classList.remove("active"));
  });

  btnInvert?.addEventListener("click", () => {
    const cells = editorGrid.querySelectorAll(".cell");
    cells.forEach(cell => cell.classList.toggle("active"));
  });

  btnRun?.addEventListener("click", applyCustomShape);
}

function toggleCell(cell, isActive) {
  if (isActive) {
    cell.classList.add("active");
  } else {
    cell.classList.remove("active");
  }
}


const chkNoFade = document.getElementById("chk-no-fade");

if (chkNoFade) {
  chkNoFade.addEventListener('change', (e) => {
    const noFade = e.target.checked;
    spinners.forEach(s => {
      s.noFade = noFade;
    });
  });
}

/* Settings Wiring */
const settingSpeed = document.getElementById("setting-speed");
const settingDensity = document.getElementById("setting-density");
const settingMonochrome = document.getElementById("setting-monochrome");
const settingRounded = document.getElementById("setting-rounded");
const settingMorph = document.getElementById("setting-morph");

if (settingSpeed) {
  settingSpeed.addEventListener("input", (e) => {
    spinners.forEach(s => s.speed = e.target.value);
  });
}

if (settingDensity) {
  settingDensity.addEventListener("input", (e) => {
    spinners.forEach(s => s.density = e.target.value);
  });
}

if (settingMonochrome) {
  settingMonochrome.addEventListener("change", (e) => {
    const val = e.target.checked;
    spinners.forEach(s => s.monochrome = val);
  });
}

if (settingRounded) {
  settingRounded.addEventListener("change", (e) => {
    const val = e.target.checked;
    spinners.forEach(s => s.rounded = val);
  });
}

if (settingMorph) {
  settingMorph.addEventListener("change", (e) => {
    spinners.forEach(s => s.morphStrategy = e.target.value);
  });
}


const settingBg = document.getElementById("setting-bg");
const savedList = document.getElementById("saved-shapes-list");
const btnSave = document.getElementById("editor-save");

// --- Background Color ---
if (settingBg) {
  settingBg.addEventListener("input", (e) => {
    document.body.style.setProperty("--bg", e.target.value);
    // Also update spinner bg if desired, or let it be transparent/derived? 
    // The simple demo uses --bg for body. 
    // We might want to sync it to spinner background-color too if we want opacity effect?
    // Let's just set the CSS var as requested.
    spinners.forEach(s => s.backgroundColor = e.target.value);
  });
}

// --- Persistence ---

function getSavedShapes() {
  try {
    return JSON.parse(localStorage.getItem("pixel-spinner-shapes") || "{}");
  } catch {
    return {};
  }
}

function saveShape(name, coords) {
  const shapes = getSavedShapes();
  shapes[name] = coords;
  localStorage.setItem("pixel-spinner-shapes", JSON.stringify(shapes));
  renderSavedShapes();
}

function renderSavedShapes() {
  if (!savedList) return;
  const shapes = getSavedShapes();
  savedList.innerHTML = "";

  // Add header or clear if empty
  if (Object.keys(shapes).length === 0) {
    savedList.style.display = 'none';
    return;
  }
  savedList.style.display = 'flex';

  Object.keys(shapes).forEach(name => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = name;
    btn.dataset.shape = `custom:${name}`;

    btn.addEventListener("click", () => {
      // Load custom shape coordinates
      const coords = shapes[name];
      applyNamedCustomShape(name, coords);
    });

    // Delete on right click
    btn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (confirm(`Delete shape "${name}"?`)) {
        const s = getSavedShapes();
        delete s[name];
        localStorage.setItem("pixel-spinner-shapes", JSON.stringify(s));
        renderSavedShapes();
      }
    });

    savedList.appendChild(btn);
  });
}

async function applyNamedCustomShape(name, coords) {
  try {
    const module = await import("../src/index.js");
    const PixelSpinner = module.PixelSpinner;

    // Register with unique name or reuse 'custom' with forced update?
    // Using a unique name allows caching but 'custom' is easier to manage as a single slot.
    // Let's use 'custom' but update it. 
    // ACTUALLY, if we use real names, we can have multiple custom shapes!

    // Check if we can register dynamic names?
    // The engine stores shapes globally in SHAPES.
    // So if we name it "user-foo", we can switch to it.

    const regName = `user-${name}`;
    PixelSpinner.addShape(regName, coords);
    setActiveShape(regName);

    // Update buttons state
    const allButtons = [...document.querySelectorAll('[data-shape]'), ...savedList.querySelectorAll('button')];
    allButtons.forEach(btn => {
      const isActive = (btn.dataset.shape === `custom:${name}`) || (btn.dataset.shape === regName);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    if (statusLine) {
      statusLine.textContent = `Current shape: ${name}`;
    }

  } catch (err) {
    console.error(err);
  }
}

// Wire Save Button
const shapeNameInput = document.getElementById("shape-name");

if (btnSave && shapeNameInput) {
  btnSave.addEventListener("click", () => {
    const coords = generateCoordsFromGrid();
    if (coords.length === 0) {
      alert("Draw something first!");
      return;
    }

    // Get and validate name
    const rawName = shapeNameInput.value.trim();
    if (!rawName) {
      alert("Please enter a name for your shape.");
      shapeNameInput.focus();
      return;
    }

    // Normalize to uppercase
    const name = rawName.toUpperCase();

    // Check uniqueness
    const existing = getSavedShapes();
    if (existing[name]) {
      alert(`A shape named "${name}" already exists. Choose a different name.`);
      shapeNameInput.focus();
      shapeNameInput.select();
      return;
    }

    // Save
    saveShape(name, coords);
    shapeNameInput.value = "";

    // Feedback
    alert(`Shape "${name}" saved to library!`);
  });
}

// Initial Render
renderSavedShapes();

function generateCoordsFromGrid() {
  const cells = Array.from(editorGrid.querySelectorAll(".cell"));
  const coords = [];

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const index = y * 16 + x;
      if (cells[index].classList.contains("active")) {
        // Future: read color from cell if implemented
        coords.push({ x, y });
      }
    }
  }
  return coords;
}

async function applyCustomShape() {
  const coords = generateCoordsFromGrid();

  // Generate Code Snippet
  const codeSnippet = JSON.stringify(coords, null, 2);
  console.log("Generated Pattern Code:", codeSnippet);

  try {
    const module = await import("../src/index.js");
    const PixelSpinner = module.PixelSpinner;

    // Use coordinate based API
    // BUG FIX: Pass force: true options via a hack or update registration?
    // PixelSpinner.addShape doesn't take options, it just registers data.
    // The setShape call takes options.
    // We update the shape data for "custom".
    PixelSpinner.addShape("custom", coords);

    // Now switch to it. Pass force: true to ensure rerender even if already "custom"
    // We need to implement drawShape(name, options) on the element.
    primarySpinner.drawShape("custom", { force: true });

    // We also need to update other spinners if any?
    spinners.forEach(s => {
      if (s !== primarySpinner) s.drawShape("custom", { force: true });
    });

    // Deselect other buttons
    buttons.forEach(btn => btn.setAttribute("aria-pressed", "false"));
    // Deselect saved list
    if (savedList) {
      Array.from(savedList.children).forEach(b => b.setAttribute("aria-pressed", "false"));
    }

    if (statusLine) {
      statusLine.textContent = "Current shape: Custom Pattern";
    }

  } catch (err) {
    console.error("Failed to register custom shape:", err);
  }
}

// Initialize
if (editorGrid) {
  initEditor();
}

// --- Code Export ---

const shapeCodeEl = document.getElementById("shape-code");
const copyCodeBtn = document.getElementById("copy-code");

function updateCodeOutput(coords, shapeName = "myShape") {
  if (!shapeCodeEl) return;

  // Convert to compact tuple format: [x, y] or [x, y, c] if color present
  const tuples = coords.map(p => {
    if (p.c !== undefined && p.c !== null) {
      return [p.x, p.y, p.c];
    }
    return [p.x, p.y];
  });

  // Format as JS - compact single line for small shapes, multi for large
  const formatted = tuples.length <= 10
    ? JSON.stringify(tuples)
    : JSON.stringify(tuples, null, 2);

  const code = `// Shape: ${shapeName} (${tuples.length} pixels)
// Usage: PixelSpinner.addShape("${shapeName.toLowerCase()}", coords);
const coords = ${formatted};`;

  shapeCodeEl.innerHTML = `<code>${escapeHtml(code)}</code>`;
}

function escapeHtml(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return text.replace(/[&<>"']/g, m => map[m]);
}

// Wire Copy button
if (copyCodeBtn) {
  copyCodeBtn.addEventListener("click", () => {
    const code = shapeCodeEl?.textContent || "";
    navigator.clipboard.writeText(code).then(() => {
      copyCodeBtn.textContent = "Copied!";
      setTimeout(() => { copyCodeBtn.textContent = "Copy to Clipboard"; }, 1500);
    }).catch(err => {
      console.error("Failed to copy:", err);
      alert("Failed to copy to clipboard.");
    });
  });
}

// Update code when drawing
if (editorGrid) {
  editorGrid.addEventListener("mouseup", () => {
    const coords = generateCoordsFromGrid();
    updateCodeOutput(coords, "custom");
  });
}
