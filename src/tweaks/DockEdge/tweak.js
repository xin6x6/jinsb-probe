// dockEdge is a UIRectEdge: 2 = left, 4 = bottom, 8 = right.
function safe(label, fn) {
  try { return fn(); } catch (e) { log("DockEdge", label, "ERROR", String(e)); return null; }
}

let orig = null;
function readOrig() {
  if (orig !== null) return;
  const r = views("SBRootFolderView")[0];
  if (!r) return;
  safe("read", () => { orig = Number(r.dockEdge()); log("DockEdge original edge =", orig); });
}

function want(on) {
  if (!on) return orig === null ? 4 : orig;
  return String(pref("edge")) === "Left" ? 2 : 8;
}

function apply(on) {
  readOrig();
  const w = want(on);
  for (const root of views("SBRootFolderView")) {
    safe("root", () => {
      if (Number(root.dockEdge()) !== w) {
        root.setDockEdge_(w);
        root.updateDockViewOrientation();
        root.setNeedsLayout();
        root.layoutIfNeeded();
        log("DockEdge root ->", w, "now", Number(root.dockEdge()));
      }
    });
  }
  for (const dock of views("SBDockView")) {
    safe("dock", () => {
      if (Number(dock.dockEdge()) !== w) {
        dock.setDockEdge_(w);
        dock.setNeedsLayout();
        log("DockEdge dock ->", w, "now", Number(dock.dockEdge()));
      }
    });
    safe("frame", () => log("DockEdge dock frame", JSON.stringify(dock.frame())));
  }
}

let on = true;
apply(on);
onPrefs(() => apply(on));
onSwitch(state => { on = state; apply(on); });
every(3, () => apply(on));
log("DockEdge started");
