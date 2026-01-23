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
    PixelSpinner.addShape("custom", coords);
    setActiveShape("custom");

    // Deselect other buttons
    buttons.forEach(btn => btn.setAttribute("aria-pressed", "false"));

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
