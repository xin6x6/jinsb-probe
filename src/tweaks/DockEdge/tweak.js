// dockEdge is a UIRectEdge: 2 = left, 4 = bottom, 8 = right.
function safe(label, fn) {
  try { return fn(); } catch (e) { log("DockEdge", label, "ERROR", String(e)); return null; }
}

let origEdge = null;

function applyEdge(on) {
  if (origEdge === null) {
    const r0 = views("SBRootFolderView")[0];
    if (r0) safe("read", () => { origEdge = Number(r0.dockEdge()); log("DockEdge original edge =", origEdge); });
  }
  const w = on ? (String(pref("edge")) === "Left" ? 2 : 8) : (origEdge === null ? 4 : origEdge);
  for (const root of views("SBRootFolderView")) {
    safe("root", () => {
      if (Number(root.dockEdge()) !== w) {
        root.setDockEdge_(w);
        root.updateDockViewOrientation();
        root.setNeedsLayout();
        root.layoutIfNeeded();
        log("DockEdge edge ->", w);
      }
    });
  }
  for (const dock of views("SBDockView")) {
    safe("dock", () => {
      if (Number(dock.dockEdge()) !== w) { dock.setDockEdge_(w); dock.setNeedsLayout(); }
    });
  }
}

function applyGlass(on) {
  for (const d of views("SBDockView")) {
    safe("glass", () => {
      const bg = d.backgroundView();
      if (!bg) return;
      const hide = on && !!pref("hideGlass");
      if (bg.isHidden() !== hide) bg.setHidden_(hide);
    });
  }
}

let on = true;
function apply() { applyEdge(on); applyGlass(on); }
apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(3, apply);
log("DockEdge started 1.0");
