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
  const candidates = ["./main.js", "../main.js"];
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
