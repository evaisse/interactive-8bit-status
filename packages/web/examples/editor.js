// Editor-specific JavaScript
const statusLine = null; // Not used in editor page
const spinners = Array.from(document.querySelectorAll("pixel-spinner"));
const primarySpinner =
  spinners.find((node) => !node.hasAttribute("aria-hidden")) || spinners[0];

async function loadComponent() {
  try {
    await import("../src/index.js");
    return;
  } catch (err) {
    // ignore
  }
  throw new Error("Pixel Spinner module could not be loaded.");
}

function setActiveShape(shape) {
  if (spinners.length === 0) {
    return;
  }

  spinners.forEach((node) => {
    node.setAttribute("shape", shape);
  });
}

(async () => {
  try {
    await loadComponent();
    await customElements.whenDefined("pixel-spinner");

    const initialShape = primarySpinner?.getAttribute("shape") || "loading";
    setActiveShape(initialShape);
  } catch (error) {
    console.error("Failed to load component:", error);
  }
})();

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

  // Event listeners for mouse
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

  // Event listeners for touch devices
  editorGrid.addEventListener("touchstart", (e) => {
    const touch = e.touches[0];
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    if (!target || !target.classList.contains("cell")) return;
    e.preventDefault();
    isDrawing = true;
    drawState = !target.classList.contains("active");
    toggleCell(target, drawState);
  });

  editorGrid.addEventListener("touchmove", (e) => {
    if (!isDrawing) return;
    const touch = e.touches[0];
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    if (!target || !target.classList.contains("cell")) return;
    e.preventDefault();
    toggleCell(target, drawState);
  });

  document.addEventListener("touchend", () => {
    isDrawing = false;
  });

  btnClear?.addEventListener("click", () => {
    const cells = editorGrid.querySelectorAll(".cell");
    cells.forEach((cell) => cell.classList.remove("active"));
    updateCodeOutput([], "custom");
  });

  btnInvert?.addEventListener("click", () => {
    const cells = editorGrid.querySelectorAll(".cell");
    cells.forEach((cell) => cell.classList.toggle("active"));
    const coords = generateCoordsFromGrid();
    updateCodeOutput(coords, "custom");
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
  chkNoFade.addEventListener("change", (e) => {
    const noFade = e.target.checked;
    spinners.forEach((s) => {
      s.noFade = noFade;
    });
  });
}

const savedList = document.getElementById("saved-shapes-list");
const btnSave = document.getElementById("editor-save");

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

  if (Object.keys(shapes).length === 0) {
    return;
  }

  Object.keys(shapes).forEach((name) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "saved-shape-btn";
    btn.dataset.shape = `custom:${name}`;
    
    // Button content with name and delete icon
    const nameSpan = document.createElement("span");
    nameSpan.textContent = name;
    btn.appendChild(nameSpan);
    
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-shape-btn";
    deleteBtn.textContent = "×";
    deleteBtn.setAttribute("aria-label", `Delete ${name}`);
    deleteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (confirm(`Delete shape "${name}"?`)) {
        const s = getSavedShapes();
        delete s[name];
        localStorage.setItem("pixel-spinner-shapes", JSON.stringify(s));
        renderSavedShapes();
      }
    });
    btn.appendChild(deleteBtn);

    btn.addEventListener("click", () => {
      const coords = shapes[name];
      applyNamedCustomShape(name, coords);
      // Also load into grid
      loadShapeIntoGrid(coords);
    });

    savedList.appendChild(btn);
  });
}

function loadShapeIntoGrid(coords) {
  if (!editorGrid) return;
  
  // Clear grid first
  const cells = editorGrid.querySelectorAll(".cell");
  cells.forEach((cell) => cell.classList.remove("active"));

  // Load coordinates
  coords.forEach(({ x, y }) => {
    const index = y * 16 + x;
    if (cells[index]) {
      cells[index].classList.add("active");
    }
  });

  updateCodeOutput(coords, "loaded");
}

async function applyNamedCustomShape(name, coords) {
  try {
    const module = await import("../src/index.js");
    const PixelSpinner = module.PixelSpinner;

    const regName = `user-${name}`;
    PixelSpinner.addShape(regName, coords);
    setActiveShape(regName);

    const allButtons = [...savedList.querySelectorAll("button")];
    allButtons.forEach((btn) => {
      const isActive = btn.dataset.shape === `custom:${name}` || btn.dataset.shape === regName;
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });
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

    const rawName = shapeNameInput.value.trim();
    if (!rawName) {
      alert("Please enter a name for your shape.");
      shapeNameInput.focus();
      return;
    }

    const name = rawName.toUpperCase();

    const existing = getSavedShapes();
    if (existing[name]) {
      if (!confirm(`A shape named "${name}" already exists. Overwrite it?`)) {
        shapeNameInput.focus();
        shapeNameInput.select();
        return;
      }
    }

    saveShape(name, coords);
    shapeNameInput.value = "";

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
        coords.push({ x, y });
      }
    }
  }
  return coords;
}

async function applyCustomShape() {
  const coords = generateCoordsFromGrid();

  if (coords.length === 0) {
    alert("Draw a pattern first!");
    return;
  }

  try {
    const module = await import("../src/index.js");
    const PixelSpinner = module.PixelSpinner;

    PixelSpinner.addShape("custom", coords);

    primarySpinner.drawShape("custom", { force: true });

    spinners.forEach((s) => {
      if (s !== primarySpinner) s.drawShape("custom", { force: true });
    });

    // Deselect saved list
    if (savedList) {
      Array.from(savedList.children).forEach((b) => b.setAttribute("aria-pressed", "false"));
    }

    updateCodeOutput(coords, "custom");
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

  if (coords.length === 0) {
    shapeCodeEl.innerHTML = `<code>// Draw a pattern to see the code</code>`;
    return;
  }

  const tuples = coords.map((p) => {
    if (p.c !== undefined && p.c !== null) {
      return [p.x, p.y, p.c];
    }
    return [p.x, p.y];
  });

  const formatted =
    tuples.length <= 10 ? JSON.stringify(tuples) : JSON.stringify(tuples, null, 2);

  const code = `// Shape: ${shapeName} (${tuples.length} pixels)
// Usage: PixelSpinner.addShape("${shapeName.toLowerCase()}", coords);
const coords = ${formatted};`;

  shapeCodeEl.innerHTML = `<code>${escapeHtml(code)}</code>`;
}

function escapeHtml(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

// Wire Copy button
if (copyCodeBtn) {
  copyCodeBtn.addEventListener("click", () => {
    const code = shapeCodeEl?.textContent || "";
    navigator.clipboard
      .writeText(code)
      .then(() => {
        copyCodeBtn.textContent = "Copied!";
        setTimeout(() => {
          copyCodeBtn.textContent = "Copy to Clipboard";
        }, 1500);
      })
      .catch((err) => {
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
