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

// ---- v0.2: layout probe and orientation experiment ----
let origOri = null;
function applyOrientation(on) {
  const l = views("SBDockIconListView")[0];
  if (!l) return;
  safe("ori-read", () => {
    if (origOri === null) { origOri = Number(l.orientation()); log("DockEdge list orientation orig =", origOri); }
  });
  if (origOri === null) return;
  const mode = String(pref("listOrientation"));
  const w = (on && mode !== "Off") ? Number(mode) : origOri;
  safe("ori", () => {
    if (Number(l.orientation()) !== w) {
      l.setOrientation_(w);
      l.layoutIconsNow();
      log("DockEdge list orientation ->", w, "now", Number(l.orientation()));
    }
  });
}

function dumpTree(v, d, maxD) {
  log("DockEdge tree", "  ".repeat(d) + String(v.class()), JSON.stringify(v.frame()));
  if (d >= maxD) return;
  const subs = v.subviews();
  let n = 0;
  for (const s of subs) { if (n++ >= 8) break; safe("sub", () => dumpTree(s, d + 1, maxD)); }
}

const re2 = /orient|grid|column|row|axis|vertical|horizontal|layoutconfig|iconlayout|edge/i;
function probeOnce() {
  for (const dock of views("SBDockView")) safe("tree", () => dumpTree(dock, 0, 3));
  for (const n of ["SBDockIconListView", "SBIconListGridLayoutConfiguration", "SBHIconGridSizeClassSet"]) {
    safe(n, () => {
      const c = cls(n);
      log("DockEdge class", n, c ? "EXISTS" : "missing");
      if (!c) return;
      const lines = String(c._shortMethodDescription()).split("\n").filter(l => re2.test(l));
      for (const l of lines.slice(0, 60)) log("DockEdge m", n, l.trim().slice(0, 200));
    });
  }
  safe("iv", () => {
    const l = views("SBDockIconListView")[0];
    if (l) log("DockEdge ivars", String(l._ivarDescription()).split("\n").filter(x => re2.test(x)).slice(0, 30).join(" | "));
  });
}
probeOnce();
applyOrientation(on);
onPrefs(() => applyOrientation(on));
onSwitch(state => applyOrientation(state));
every(3, () => applyOrientation(on));
