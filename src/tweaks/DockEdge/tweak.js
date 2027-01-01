// dockEdge is a UIRectEdge: 2 = left, 4 = bottom, 8 = right.
function safe(label, fn) {
  try { return fn(); } catch (e) { log("DockEdge", label, "ERROR", String(e)); return null; }
}

let origEdge = null;
let origCfg = null;

function dockList() { return views("SBDockIconListView")[0]; }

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
        log("DockEdge root ->", w, "now", Number(root.dockEdge()));
      }
    });
  }
  for (const dock of views("SBDockView")) {
    safe("dock", () => {
      if (Number(dock.dockEdge()) !== w) { dock.setDockEdge_(w); dock.setNeedsLayout(); }
    });
  }
}

function readCfg(c) {
  return {
    pc: Number(c.numberOfPortraitColumns()), pr: Number(c.numberOfPortraitRows()),
    lc: Number(c.numberOfLandscapeColumns()), lr: Number(c.numberOfLandscapeRows())
  };
}

function report(tag) {
  const l = dockList();
  if (!l) return;
  safe("report", () => {
    log("DockEdge", tag, "isVertical", l.isVertical(), "cols", Number(l.iconColumnsForCurrentOrientation()),
      "rows", Number(l.iconRowsForCurrentOrientation()), "list", JSON.stringify(l.frame()));
    let i = 0;
    for (const s of l.subviews()) { if (i++ >= 8) break; log("DockEdge", tag, "icon", JSON.stringify(s.frame())); }
  });
}

// Capacity never drops below 4: grow first, then shrink.
function applyGrid(on) {
  const l = dockList();
  if (!l) return;
  safe("grid", () => {
    const c = l.layout().layoutConfiguration();
    if (origCfg === null) { origCfg = readCfg(c); log("DockEdge original grid", JSON.stringify(origCfg)); }
    const vertical = on && !!pref("vertical");
    const want = vertical ? { pc: 1, pr: 4, lc: 1, lr: 4 } : origCfg;
    const cur = readCfg(c);
    if (cur.pc === want.pc && cur.pr === want.pr && cur.lc === want.lc && cur.lr === want.lr) return;
    if (vertical) {
      c.setNumberOfPortraitRows_(want.pr); c.setNumberOfLandscapeRows_(want.lr);
      c.setNumberOfPortraitColumns_(want.pc); c.setNumberOfLandscapeColumns_(want.lc);
    } else {
      c.setNumberOfPortraitColumns_(want.pc); c.setNumberOfLandscapeColumns_(want.lc);
      c.setNumberOfPortraitRows_(want.pr); c.setNumberOfLandscapeRows_(want.lr);
    }
    const o = Number(l.orientation());
    l.setOrientation_(o === 1 ? 3 : 1);
    l.setOrientation_(o);
    l.layoutIconsNow();
    log("DockEdge grid ->", JSON.stringify(readCfg(c)));
    after(1, () => report("grid+1"));
    after(4, () => report("grid+4"));
  });
}

let on = true;
function apply() { applyEdge(on); applyGrid(on); }
apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(3, apply);
after(1, () => report("t+1"));
log("DockEdge started v0.4");
