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
  const candidates = ["../src/index.js"];
  for (const candidate of candidates) {
    try {
      await import(candidate);
      return;
    } catch (error) {
      continue;
    }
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

async function applyCustomShape() {
  const cells = Array.from(editorGrid.querySelectorAll(".cell"));
  const lines = [];

  for (let y = 0; y < 16; y++) {
    let line = "";
    for (let x = 0; x < 16; x++) {
      const index = y * 16 + x;
      line += cells[index].classList.contains("active") ? "#" : ".";
    }
    lines.push(line);
  }

  try {
    const module = await import("../src/index.js");
    const PixelSpinner = module.PixelSpinner;

    PixelSpinner.addShape("custom", lines);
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
