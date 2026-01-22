const results = document.getElementById("results");

function addResult(name, pass, details) {
  const item = document.createElement("li");
  item.dataset.pass = pass ? "true" : "false";
  item.textContent = `${pass ? "PASS" : "FAIL"}: ${name}`;

  if (details) {
    const note = document.createElement("small");
    note.textContent = details;
    item.appendChild(note);
  }

  results?.appendChild(item);
}

function assert(condition, name, details) {
  addResult(name, Boolean(condition), condition ? "" : details || "");
}

function stubMatchMedia() {
  const original = window.matchMedia;
  window.matchMedia = (query) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  });

  return () => {
    window.matchMedia = original;
  };
}

async function run() {
  const restoreMatchMedia = stubMatchMedia();

  await import("../main.js");
  await customElements.whenDefined("pixel-spinner");

  const Spinner = customElements.get("pixel-spinner");
  assert(Spinner, "custom element is defined", "custom element not registered");

  const host = document.createElement("div");
  document.body.appendChild(host);

  const spinner = document.createElement("pixel-spinner");
  host.appendChild(spinner);

  assert(spinner.shadowRoot, "shadow root is attached", "shadow root missing");
  assert(
    spinner.getAttribute("role") === "img",
    "role defaults to img",
    "role attribute missing"
  );
  assert(
    spinner.getAttribute("aria-label") === "Loading",
    "aria-label defaults to Loading",
    "aria-label missing or incorrect"
  );
  assert(
    spinner.speed === 40,
    "speed defaults to 40ms",
    `expected 40, received ${spinner.speed}`
  );

  spinner.setAttribute("speed", "60");
  assert(
    spinner.speed === 60,
    "speed updates from attribute",
    `expected 60, received ${spinner.speed}`
  );

  spinner.setAttribute("pixel-color", "#ff0000");
  spinner.setAttribute("background-color", "#00ff00");
  assert(
    spinner.style.getPropertyValue("--pixel-color") === "#ff0000",
    "pixel-color sets CSS variable",
    "pixel-color did not update"
  );
  assert(
    spinner.style.getPropertyValue("--pixel-bg") === "#00ff00",
    "background-color sets CSS variable",
    "background-color did not update"
  );

  spinner.drawShape("exclamation");
  await Promise.resolve();

  const pixels = spinner.shadowRoot.querySelectorAll(".pixel");
  assert(pixels.length > 0, "exclamation draws pixels", "no pixels rendered");
  assert(
    pixels.length <= 256,
    "pixel count stays within grid",
    "pixel count exceeds grid size"
  );

  spinner.setAttribute("aria-label", "Custom label");
  assert(
    spinner.getAttribute("aria-label") === "Custom label",
    "aria-label keeps custom value",
    "aria-label was overwritten"
  );

  host.remove();
  restoreMatchMedia();
}

run().catch((error) => {
  addResult("test runner", false, error.message);
  console.error(error);
});
