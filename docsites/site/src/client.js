// Progressive enhancement for the static docs: tabs, copy buttons, theme toggle.
// Without JavaScript every tab panel shows under its own label and code stays selectable.

const KEY = "tcg-docs-mode";
const root = document.documentElement;

// ── Colour mode: auto → light → dark ───────────────────────────────────────
const MODES = ["system", "light", "dark"];
const MODE_LABEL = { system: "Auto", light: "Light", dark: "Dark" };
function applyMode(mode) {
  if (mode === "light" || mode === "dark")
    root.setAttribute("data-void-mode", mode);
  else root.removeAttribute("data-void-mode");
  for (const label of document.querySelectorAll("[data-theme-label]"))
    label.textContent = MODE_LABEL[mode];
  for (const button of document.querySelectorAll("[data-theme-toggle]"))
    button.setAttribute("aria-label", `Colour mode: ${MODE_LABEL[mode]}`);
}
let mode = "system";
try {
  mode = localStorage.getItem(KEY) ?? "system";
} catch {}
if (!MODES.includes(mode)) mode = "system";
applyMode(mode);
for (const button of document.querySelectorAll("[data-theme-toggle]")) {
  button.addEventListener("click", () => {
    mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    try {
      localStorage.setItem(KEY, mode);
    } catch {}
    applyMode(mode);
  });
}

// ── Starter theme: Totodile / Chikorita / Cyndaquil ────────────────────────
const STARTER_KEY = "tcg-docs-starter";
const picks = [...document.querySelectorAll("[data-starter-pick]")];
function applyStarter(id) {
  root.setAttribute("data-starter", id);
  for (const b of picks)
    b.setAttribute("aria-pressed", String(b.dataset.starterPick === id));
}
applyStarter(root.getAttribute("data-starter") ?? "totodile");
for (const b of picks) {
  b.addEventListener("click", () => {
    applyStarter(b.dataset.starterPick);
    try {
      localStorage.setItem(STARTER_KEY, b.dataset.starterPick);
    } catch {}
  });
}

// ── Tabs (remembers the last choice per label set, e.g. "Bun / Node.js") ──
for (const group of document.querySelectorAll("[data-tabs]")) {
  const list = group.querySelector('[role="tablist"]');
  const tabs = [...group.querySelectorAll('[role="tab"]')];
  const panels = [...group.querySelectorAll('[role="tabpanel"]')];
  const storeKey = `tcg-docs-tab:${tabs.map((t) => t.textContent).join("|")}`;
  group.classList.add("is-enhanced");
  list.hidden = false;
  const select = (index, focus) => {
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute("aria-selected", String(on));
      tab.dataset.state = on ? "active" : "inactive";
      tab.tabIndex = on ? 0 : -1;
      panels[i].hidden = !on;
      panels[i].dataset.state = on ? "active" : "inactive";
    });
    if (focus) tabs[index].focus();
  };
  let start = 0;
  try {
    start = Math.max(
      0,
      tabs.findIndex((t) => t.textContent === localStorage.getItem(storeKey)),
    );
  } catch {}
  select(start, false);
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => {
      select(i, false);
      try {
        localStorage.setItem(storeKey, tab.textContent);
      } catch {}
    });
    tab.addEventListener("keydown", (e) => {
      const n = tabs.length;
      const to = {
        ArrowRight: (i + 1) % n,
        ArrowLeft: (i - 1 + n) % n,
        Home: 0,
        End: n - 1,
      }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select(to, true);
    });
  });
}

// ── Copy buttons on code blocks ────────────────────────────────────────────
for (const pre of document.querySelectorAll("pre.docs-code")) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "docs-copy";
  button.textContent = "Copy";
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(
        pre.querySelector("code")?.textContent ?? "",
      );
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select and copy";
    }
    setTimeout(() => {
      button.textContent = "Copy";
    }, 1600);
  });
  pre.append(button);
}
