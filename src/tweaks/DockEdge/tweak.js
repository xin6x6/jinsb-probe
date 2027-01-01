// dockEdge is a UIRectEdge: 2 = left, 4 = bottom, 8 = right.
function safe(label, fn) {
  try { return fn(); } catch (e) { log("DockEdge", label, "ERROR", String(e)); return null; }
}

let origEdge = null;
let origCfg = null;
let modelProbed = false;
let patched = false;
let origInsets = null;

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

// The dock's model keeps its own grid size (ivar _gridSize, struct {uint16 w, h}); Dock5 changes it together with the config.
function probeModel() {
  if (modelProbed) return;
  const l = dockList();
  if (!l) return;
  modelProbed = true;
  const m = safe("model", () => l.model());
  if (!m) return;
  safe("model.info", () => log("DockEdge model maxNumberOfIcons", Number(m.maxNumberOfIcons())));
  safe("model.methods", () => {
    const re = /grid|capacity|maxnumber|size/i;
    const lines = String(cls("SBIconListModel")._shortMethodDescription()).split("\n").filter(x => re.test(x));
    for (const x of lines.slice(0, 40)) log("DockEdge MM", x.trim().slice(0, 170));
  });
  safe("model.ivars", () => {
    const re = /grid|capacity|maxnumber|size/i;
    const iv = String(m._ivarDescription()).split("\n").filter(x => re.test(x));
    for (const x of iv.slice(0, 20)) log("DockEdge MV", x.trim().slice(0, 170));
  });
}

function stageNum() {
  const s = String(pref("gridStage"));
  return s === "Off" ? 0 : Number(s.charAt(0));
}

function setCfg(c, cols, rows) {
  c.setNumberOfPortraitRows_(rows); c.setNumberOfLandscapeRows_(rows);
  c.setNumberOfPortraitColumns_(cols); c.setNumberOfLandscapeColumns_(cols);
}

// Returns true when the model's _gridSize can be written by KVC; an unknown KVC key would end SpringBoard.
function modelWritable(m) {
  const ok = safe("ivar-check", () => String(m._ivarDescription()).includes("_gridSize"));
  const direct = safe("direct-check", () => cls("SBIconListModel").accessInstanceVariablesDirectly());
  return ok === true && !!direct;
}

// Config and model are changed together; the new model value is read from the list view, which follows the config.
function setGrid(l, c, m, cols, rows) {
  setCfg(c, cols, rows);
  const g = l.gridSizeForCurrentOrientation();
  if (!Array.isArray(g) || Number(g[0]) !== cols || Number(g[1]) !== rows) {
    log("DockEdge unexpected grid size", JSON.stringify(g), "- reverting config");
    setCfg(c, origCfg.pc, origCfg.pr);
    return false;
  }
  m.setValue_forKey_(l.valueForKey_("gridSizeForCurrentOrientation"), "_gridSize");
  return true;
}

// The dock's left/right layout insets (29 pt) are sized for a wide bottom dock; in the narrow side strip they push the icons
// to one side. Equal insets of (width - icon) / 2 centre them.
function centerIcons(l, c) {
  safe("center", () => {
    if (origInsets === null) {
      origInsets = { p: c.portraitLayoutInsets(), l: c.landscapeLayoutInsets() };
      log("DockEdge original insets", JSON.stringify(origInsets));
    }
    const w = Number(l.bounds()[2]);
    const first = l.subviews()[0];
    const iw = first ? Number(first.frame()[2]) : 75;
    const side = Math.max(0, (w - iw) / 2);
    log("DockEdge STEP centre icons: list width", w, "icon", iw, "side inset", side);
    c.setPortraitLayoutInsets_([origInsets.p[0], side, origInsets.p[2], side]);
    c.setLandscapeLayoutInsets_([origInsets.l[0], side, origInsets.l[2], side]);
  });
}

function restoreInsets(c) {
  if (origInsets === null) return;
  safe("restore-insets", () => {
    log("DockEdge STEP restore insets");
    c.setPortraitLayoutInsets_(origInsets.p);
    c.setLandscapeLayoutInsets_(origInsets.l);
  });
}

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
    if (same && !(vertical === false && patched)) return;
    const m = l.model();
    if (!modelWritable(m)) { log("DockEdge model _gridSize not writable - grid left alone"); return; }
    if (vertical) {
      log("DockEdge STEP set grid config + model", JSON.stringify(want), "stage", st);
      if (!setGrid(l, c, m, 1, 4)) return;
      patched = true;
      centerIcons(l, c);
    } else {
      log("DockEdge STEP restore grid config + model", JSON.stringify(origCfg));
      if (!setGrid(l, c, m, origCfg.pc, origCfg.pr)) return;
      patched = false;
      restoreInsets(c);
    }
    log("DockEdge STEP grid done", JSON.stringify(readCfg(c)), "max", Number(m.maxNumberOfIcons()));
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
let traceOn = false;
let guardOn = false;
// Switching off: jinsb stops running the hooks (so the guard is gone), and a bottom dock laid out with the 1-column grid
// gets the same infinite metrics. So the grid goes back to 4 x 1 first, while the dock is still on the side, then the edge.
function apply() {
  traceOn = on && !!pref("trace");
  guardOn = on && !!pref("guard");
  if (on) { applyEdge(on); applyGrid(on); } else { applyGrid(on); applyEdge(on); }
  applyGlass(on);
}
apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(3, apply);
after(1, () => { probeModel(); report("t+1"); });
log("DockEdge started v0.9.1");

// ---- v0.7: read-only trace of every dock icon layout update (last lines before a crash show the numbers) ----
let traceSeq = 0;
let mFields = null;
function fmt(v) { return Array.isArray(v) ? "[" + v.map(x => String(x)).join(",") + "]" : String(v); }

function loadMetricFields() {
  if (mFields) return;
  mFields = [];
  safe("mfields", () => {
    const lines = String(cls("SBIconListViewLayoutMetrics")._shortMethodDescription()).split("\n");
    for (const ln of lines) {
      const m = /@property \(([^)]*)\) (.+?) (\w+);/.exec(ln);
      if (!m) continue;
      const type = m[2].trim(), name = m[3];
      if (/^(double|struct CGSize|struct CGPoint|struct UIEdgeInsets|unsigned long|long)$/.test(type)) mFields.push({ name: name, type: type });
    }
    log("DockEdge TRACE metric fields", mFields.map(f => f.name + ":" + f.type).join(" "));
  });
}

function traceCall(l, iv) {
  const n = ++traceSeq;
  safe("trace", () => {
    const o = Number(l.orientation());
    let s = "#" + n + " o=" + o + " list=" + fmt(l.frame()) + " bounds=" + fmt(l.bounds()) +
      " iv=" + fmt(iv.frame()) + " c=" + fmt(iv.center());
    const d = views("SBDockView")[0];
    if (d) s += " dock=" + fmt(d.frame()) + " edge=" + Number(d.dockEdge());
    s += " cols=" + Number(l.iconColumnsForCurrentOrientation()) + " rows=" + Number(l.iconRowsForCurrentOrientation());
    log("DockEdge TRACE", s);
    if ((n - 1) % 4 === 0) {
      loadMetricFields();
      const mt = l.layoutMetricsForOrientation_(o);
      if (mt) {
        const out = [];
        for (const f of mFields) out.push(f.name + "=" + fmt(safe("mf", () => mt[f.name]())));
        log("DockEdge TRACE metrics", out.join(" "));
      }
    }
  });
}

let guardCount = 0;
function ivKey(iv) { return safe("ivkey", () => String(iv.icon().nodeIdentifier())); }

// SpringBoard's own layout at page-scroll time computes infinite spacing/insets for a 1-column dock (seen in the trace);
// setCenter: with those numbers raises and ends SpringBoard, so such updates are skipped and the icon stays where it is.
function metricsBad(l) {
  const r = safe("metrics", () => {
    const mt = l.layoutMetricsForOrientation_(Number(l.orientation()));
    if (!mt) return false;
    return [].concat(mt.iconSpacing(), mt.iconInsets()).some(x => !Number.isFinite(Number(x)));
  });
  return r === true;
}

safe("layout-hook", () => {
  hook("SBIconListView", "performDefaultAnimatedLayoutUpdateForIconView:withParameters:", (self, orig, iv, params) => {
    if (!(traceOn || guardOn)) return orig();
    if (safe("cls", () => String(self.class()) === "SBDockIconListView") !== true) return orig();
    if (traceOn) traceCall(self, iv);
    if (guardOn && metricsBad(self)) {
      if (guardCount++ < 20) log("DockEdge GUARD skipped a layout update, count", guardCount, ivKey(iv));
      return;
    }
    return orig();
  });
});
