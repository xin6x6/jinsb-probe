// dockEdge is a UIRectEdge: 2 = left, 4 = bottom, 8 = right.
function safe(label, fn) {
  try { return fn(); } catch (e) { log("DockEdge", label, "ERROR", String(e)); return null; }
}

let origEdge = null;
let origCfg = null;
let modelProbed = false;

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
        log("DockEdge STEP set root edge", w);
        root.setDockEdge_(w);
        root.updateDockViewOrientation();
        root.setNeedsLayout();
        root.layoutIfNeeded();
        log("DockEdge STEP root edge done, now", Number(root.dockEdge()));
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
    log("DockEdge", tag, "cols", Number(l.iconColumnsForCurrentOrientation()),
      "rows", Number(l.iconRowsForCurrentOrientation()), "list", JSON.stringify(l.frame()));
    let i = 0;
    for (const s of l.subviews()) { if (i++ >= 8) break; log("DockEdge", tag, "icon", JSON.stringify(s.frame())); }
  });
}

// Read-only: the dock's model also holds a grid size (Dock5 changes both the config and the model).
function probeModel() {
  if (modelProbed) return;
  const l = dockList();
  if (!l) return;
  modelProbed = true;
  safe("model", () => {
    const m = l.model();
    log("DockEdge model", String(m.class()), "maxNumberOfIcons", Number(m.maxNumberOfIcons()));
    const re = /grid|capacity|maxnumber|size/i;
    const lines = String(cls(String(m.class()))._shortMethodDescription()).split("\n").filter(x => re.test(x));
    for (const x of lines.slice(0, 40)) log("DockEdge MM", x.trim().slice(0, 170));
    const iv = String(m._ivarDescription()).split("\n").filter(x => re.test(x));
    for (const x of iv.slice(0, 20)) log("DockEdge MV", x.trim().slice(0, 170));
  });
}

function stageNum() {
  const s = String(pref("gridStage"));
  return s === "Off" ? 0 : Number(s.charAt(0));
}

// Capacity never drops below 4: grow first, then shrink.
function applyGrid(on) {
  const l = dockList();
  if (!l) return;
  const st = on ? stageNum() : 0;
  safe("grid", () => {
    const c = l.layout().layoutConfiguration();
    if (origCfg === null) { origCfg = readCfg(c); log("DockEdge original grid", JSON.stringify(origCfg)); }
    const vertical = st > 0;
    const want = vertical ? { pc: 1, pr: 4, lc: 1, lr: 4 } : origCfg;
    const cur = readCfg(c);
    const same = cur.pc === want.pc && cur.pr === want.pr && cur.lc === want.lc && cur.lr === want.lr;
    if (same) return;
    log("DockEdge STEP set grid config", JSON.stringify(want), "stage", st);
    if (vertical) {
      c.setNumberOfPortraitRows_(want.pr); c.setNumberOfLandscapeRows_(want.lr);
      c.setNumberOfPortraitColumns_(want.pc); c.setNumberOfLandscapeColumns_(want.lc);
    } else {
      c.setNumberOfPortraitColumns_(want.pc); c.setNumberOfLandscapeColumns_(want.lc);
      c.setNumberOfPortraitRows_(want.pr); c.setNumberOfLandscapeRows_(want.lr);
    }
    log("DockEdge STEP config set", JSON.stringify(readCfg(c)));
    if (st >= 2 || !vertical) { log("DockEdge STEP setIconsNeedLayout"); l.setIconsNeedLayout(); log("DockEdge STEP setIconsNeedLayout done"); }
    if (st >= 3 || !vertical) { log("DockEdge STEP layoutIconsNow"); l.layoutIconsNow(); log("DockEdge STEP layoutIconsNow done"); }
    after(1, () => report("grid+1"));
    after(4, () => report("grid+4"));
  });
}

function applyGlass(on) {
  for (const d of views("SBDockView")) {
    safe("glass", () => {
      const bg = d.backgroundView();
      if (!bg) return;
      const hide = on && !!pref("hideGlass");
      if (bg.isHidden() !== hide) {
        log("DockEdge STEP glass hidden ->", hide, String(bg.class()), JSON.stringify(bg.frame()));
        bg.setHidden_(hide);
      }
    });
  }
}

let on = true;
function apply() { applyEdge(on); applyGrid(on); applyGlass(on); }
apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(3, apply);
after(1, () => { probeModel(); report("t+1"); });
log("DockEdge started v0.5");
