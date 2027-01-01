// Read-only probe: logs what exists on this device. Modifies nothing.
function safe(label, fn) {
  try { return fn(); } catch (e) { log(label, "ERROR", String(e)); return null; }
}

log("device", JSON.stringify(device));

const classes = [
  "SBDockView", "SBDockIconListView", "SBFloatingDockController", "SBFloatingDockView",
  "SBFloatingDockPlatterView", "SBRootFolderView", "SBRootFolderController",
  "SBHIconManager", "SBIconListView", "SBHomeScreenMaterialView"
];
for (const n of classes) {
  safe(n, () => {
    const c = cls(n);
    const vs = c ? views(n) : [];
    log("class", n, c ? "EXISTS" : "missing", "views:", vs.length);
    for (const v of vs.slice(0, 3)) {
      safe(n + ".frame", () => log("  frame", n, JSON.stringify(v.frame())));
    }
  });
}

for (const n of ["SBDockView", "SBFloatingDockView"]) {
  safe(n + ".subviews", () => {
    for (const v of views(n).slice(0, 1)) {
      for (const s of v.subviews()) {
        log("  subview of", n, String(s.class()), JSON.stringify(s.frame()));
      }
    }
  });
}

const re = /dock|edge|vertical|side|axis|orientation|gridsize|columns|rows/i;
for (const n of ["SBFloatingDockController", "SBRootFolderView", "SBDockView", "SBFloatingDockView"]) {
  safe(n + ".methods", () => {
    const c = cls(n);
    if (!c) return;
    const lines = String(c._shortMethodDescription()).split("\n").filter(l => re.test(l));
    log("methods", n, "(" + lines.length + " match)");
    for (const l of lines.slice(0, 40)) log("  ", l.trim());
  });
}
log("probe done");
