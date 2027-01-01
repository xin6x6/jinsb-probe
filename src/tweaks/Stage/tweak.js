// Stage for jinsb (iOS 27), by ApexT: app windows in the manner of Stage Manager. The windows themselves are hosted by jinsb's
// built-in MilkyWay (MilkyWay Reborn, a rewrite of MilkyWay2 by akusio): a script cannot host another app's scene, since that
// needs blocks and new classes. Everything the user sees of MilkyWay is hidden or replaced here: its title bar becomes a clear
// drag strip with traffic lights, its corners and resize view are restyled, and its minimize becomes "hide into the Dock".
// Gestures made here aim at existing methods that this script hooks (a script cannot receive calls any other way).
const say = (...a) => log("Stage:", ...a);
const attempt = (what, fn, otherwise) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return otherwise; } };
const can = (o, sel) => !!o && !!o.respondsToSelector_(sel);
const num = (k, d) => { const v = Number(pref(k)); return isFinite(v) && v > 0 ? v : d; };
const flag = (k, d) => { const v = pref(k); return v === null || v === undefined ? d : !!v; };
const color = (r, g, b, a) => cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
let on = true, set = {};
function readSettings() { set = { radius: num("radius", 26), dock: flag("dock", true), icon: num("dockSize", 44) }; }

// MilkyWay's theme object cannot be reached from a script here (cls("MWThemeManager") is null in SpringBoard although
// MWWindowView is there; seen 2027-01-01 18:14), so each window is restyled directly instead.
const BAR = 40, DOT = 14, HIT = 28;      // lights: 14 pt dots centred at y 20, each in a 28 pt touch area
const RED = () => color(1.0, 0.373, 0.341, 1), YELLOW = () => color(0.996, 0.737, 0.18, 1), GREEN = () => color(0.157, 0.784, 0.251, 1);

// ---- hooks: minimize -> hide into the Dock, and the route for this script's own gestures. A gesture made here has itself as
// target and -setName: as action, so a recognised gesture calls [gesture setName:gesture], which the hook below takes.
const mine = {};               // hash of a gesture made here -> { kind: "icon", bid } | { kind: "dock" }
let hooked = false, selOK = null;
function isGesture(a) { return !!a && can(a, "locationInView:") && can(a, "state"); }
function hookAll() {
  if (hooked || !cls("MWWindowView")) return; hooked = true;
  attempt("min hook", () => hook("MWWindowView", "minButtonAction:", (self, orig, sender) => {
    if (!on) return orig();
    attempt("hide", () => { self.setHidden_(1); refresh(true); });
  }));
  attempt("gesture route", () => hook("UIGestureRecognizer", "setName:", (self, orig, a) => {
    if (!isGesture(a)) return orig();
    const g = mine[String(a.hash())];
    if (!g) return orig();
    if (g.kind === "icon") attempt("icon tap", () => front(g.bid)); else attempt("dock pan", () => dockPan(a));
  }));
}
function gesture(kind, info) {
  const g = cls(kind).alloc().init();
  g.addTarget_action_(g, "setName:");
  const ok = String(g.description()).indexOf("setName:") >= 0;
  if (selOK === null) { selOK = ok; say("gesture actions", ok ? "work" : "do not arrive as selectors: the Dock cannot take taps"); }
  if (!ok) { g.removeTarget_action_(g, null); return null; }
  mine[String(g.hash())] = info;
  return g;
}

// ---- windows
const state = {};              // window hash -> { styled, arc }
function windows() { return attempt("windows", () => views("MWWindowView"), []) || []; }
function corners(w, r) {
  const l = w.layer(); l.setCornerRadius_(r); if (can(l, "setCornerCurve:")) l.setCornerCurve_("continuous");
  l.setBorderWidth_(r > 6 ? 0.5 : 0); if (r > 6) l.setBorderColor_(color(1, 1, 1, 0.18).CGColor());
}
// Apple's resize arc: a short curved line on the bottom-right corner. MilkyWay's own resize view (with its pan gesture) sits
// under it in a clipping box; MilkyWay re-centres that view in its parent at each layout, which keeps it inside the box.
const HS = 60;
function makeArc(w) {
  const r = set.radius, inset = 4, d = 2 * r;
  const box = cls("UIView").alloc().initWithFrame_([0, 0, HS, HS]);
  box.setClipsToBounds_(1); box.setAutoresizingMask_(1 | 8);
  const sc = w.sizeChanger();
  if (sc) { sc.setBackgroundColor_(color(0, 0, 0, 0)); sc.setHidden_(0); box.addSubview_(sc); sc.setFrame_([HS - 56, BAR / 2 - 28, 56, 56]); }
  const arc = cls("UIView").alloc().initWithFrame_([HS - inset - d, HS - inset - d, d, d]);
  arc.setUserInteractionEnabled_(0);
  const l = arc.layer(); l.setCornerRadius_(r - inset); if (can(l, "setCornerCurve:")) l.setCornerCurve_("continuous");
  l.setBorderWidth_(5); l.setBorderColor_(color(0.62, 0.62, 0.66, 0.95).CGColor());
  box.addSubview_(arc);
  return box;
}
function place(w, st) { const b = w.bounds(); if (st.arc) st.arc.setFrame_([b[2] - HS, b[3] - HS, HS, HS]); const bar = w.titleBar(); if (bar) { bar.setFrame_([0, 0, b[2], BAR]); w.bringSubviewToFront_(bar); } if (st.arc) w.bringSubviewToFront_(st.arc); }
function topConstraint(w) {
  const mv = w.mainView(); if (!mv) return null;
  const mh = String(mv.hash());
  for (const c of w.constraints()) if (Number(c.firstAttribute()) === 3 && c.firstItem() && String(c.firstItem().hash()) === mh) return c;
  return null;
}
function style(w, st) {
  corners(w, set.radius);
  const bar = w.titleBar(); if (bar) { bar.setBackgroundColor_(color(0, 0, 0, 0)); bar.setAutoresizingMask_(2); }
  const label = w.titleLabel(); if (label) label.setHidden_(1);
  const y = (BAR - DOT) / 2, cols = [RED(), YELLOW(), GREEN()];
  // MilkyWay's buttons become clear 28 pt touch areas with the coloured dot drawn inside them; MilkyWay keeps them centred
  // vertically in the 40 pt strip, which puts the dots well inside the window's rounded corner
  [w.closeButton(), w.minButton(), w.maxButton()].forEach((b, i) => { if (!b) return;
    b.setAutoresizingMask_(4); b.setFrame_([12 + i * 24, (BAR - HIT) / 2, HIT, HIT]);
    b.setBackgroundColor_(color(0, 0, 0, 0)); b.layer().setCornerRadius_(0);
    const dot = cls("UIView").alloc().initWithFrame_([(HIT - DOT) / 2, (HIT - DOT) / 2, DOT, DOT]);
    dot.setUserInteractionEnabled_(0); dot.setBackgroundColor_(cols[i]); dot.layer().setCornerRadius_(DOT / 2);
    dot.layer().setBorderWidth_(0.5); dot.layer().setBorderColor_(color(0, 0, 0, 0.12).CGColor());
    b.addSubview_(dot); (st.dots = st.dots || []).push(dot); });
  const tc = topConstraint(w); if (tc) { st.top = Number(tc.constant()); tc.setConstant_(0); }
  st.arc = makeArc(w); w.addSubview_(st.arc);
  place(w, st);
  st.styled = true;
}
function unstyle(w, st) {
  const l = w.layer(); l.setCornerRadius_(5); l.setBorderWidth_(0);
  const sc = w.sizeChanger(), bar = w.titleBar();
  if (sc && bar) { bar.addSubview_(sc); sc.setFrame_([bar.bounds()[2] - 24, 0, 24, 24]); sc.setAutoresizingMask_(1); sc.setBackgroundColor_(color(0.5, 0.5, 0.5, 0.25)); }
  if (st.arc) { st.arc.removeFromSuperview(); st.arc = null; }
  for (const dv of st.dots || []) dv.removeFromSuperview(); st.dots = [];
  const mw = [color(1.0, 0.38, 0.38, 1), color(1.0, 0.91, 0.38, 1), color(0.38, 1.0, 0.38, 1)];      // MilkyWay's own look
  [w.closeButton(), w.minButton(), w.maxButton()].forEach((b, i) => { if (b) { b.setFrame_([4 + 24 * i, 4, 16, 16]); b.setBackgroundColor_(mw[i]); b.layer().setCornerRadius_(8); } });
  const label = w.titleLabel(); if (label) label.setHidden_(0);
  if (bar) bar.setBackgroundColor_(color(0.91, 0.91, 0.91, 1));
  if (w.isHidden()) w.setHidden_(0);
  const tc = topConstraint(w); if (tc && st.top !== undefined) tc.setConstant_(st.top);
  st.styled = false;
}
function front(bid) {
  for (const w of windows()) if (String(w.bundleIdentifier()) === bid) { w.setHidden_(0); const s = w.superview(); if (s) { s.bringSubviewToFront_(w); if (dock) s.bringSubviewToFront_(dock); } }
}

// ---- the Dock: a glass capsule of app icons, dragged anywhere, snapped to the nearest edge
let dock = null, dockKey = "", edge = "left", along = 0.5, iconsByBid = {};
function iconImage(bid) {
  const I = cls("UIImage"), sc = device.scale || 3;
  if (can(I, "_applicationIconImageForBundleIdentifier:format:scale:")) return I.call("_applicationIconImageForBundleIdentifier:format:scale:", bid, 2, sc);
  return null;
}
function buildDock(host, bids, shown) {
  if (dock) { dock.removeFromSuperview(); dock = null; }
  for (const k of Object.keys(mine)) delete mine[k];
  if (!bids.length || !set.dock) return;
  const s = set.icon, pad = 9, gap = 10, vertical = edge === "left" || edge === "right";
  const len = pad * 2 + bids.length * s + (bids.length - 1) * gap, thick = s + pad * 2;
  const frame = vertical ? [0, 0, thick, len] : [0, 0, len, thick];
  dock = cls("UIView").alloc().initWithFrame_(frame);
  const blur = cls("UIVisualEffectView").alloc().initWithEffect_(cls("UIBlurEffect").effectWithStyle_(7));
  blur.setFrame_(frame); blur.setUserInteractionEnabled_(0);
  const bl = blur.layer(); bl.setCornerRadius_(thick / 2); if (can(bl, "setCornerCurve:")) bl.setCornerCurve_("continuous"); blur.setClipsToBounds_(1);
  dock.addSubview_(blur);
  const dl = dock.layer(); dl.setShadowOpacity_(0.25); dl.setShadowRadius_(12); dl.setShadowOffset_([0, 4]);
  const pan = gesture("UIPanGestureRecognizer", { kind: "dock" }); if (pan) dock.addGestureRecognizer_(pan);
  iconsByBid = {};
  bids.forEach((bid, i) => {
    const o = pad + i * (s + gap), f = vertical ? [pad, o, s, s] : [o, pad, s, s];
    const iv = cls("UIImageView").alloc().initWithFrame_(f);
    const img = attempt("icon " + bid, () => iconImage(bid), null); if (img) iv.setImage_(img);
    iv.setUserInteractionEnabled_(1);
    const tap = gesture("UITapGestureRecognizer", { kind: "icon", bid }); if (tap) iv.addGestureRecognizer_(tap);
    dock.addSubview_(iv); iconsByBid[bid] = iv;
    if (shown[bid]) {
      const dv = cls("UIView").alloc().initWithFrame_(vertical ? [pad + s + 2, o + s / 2 - 2, 4, 4] : [o + s / 2 - 2, pad + s + 2, 4, 4]);
      dv.setUserInteractionEnabled_(0); dv.setBackgroundColor_(color(1, 1, 1, 0.85)); dv.layer().setCornerRadius_(2); dock.addSubview_(dv);
    }
  });
  host.addSubview_(dock);
  snap(host);
}
function snap(host) {
  const hb = host.bounds(), f = dock.frame(), m = 10;
  const w = f[2], h = f[3];
  let x, y;
  if (edge === "left" || edge === "right") { x = edge === "left" ? m : hb[2] - w - m; y = Math.min(Math.max(along * hb[3] - h / 2, 60), hb[3] - h - 40); }
  else { y = edge === "top" ? 60 : hb[3] - h - 24; x = Math.min(Math.max(along * hb[2] - w / 2, m), hb[2] - w - m); }
  dock.setFrame_([x, y, w, h]);
}
let panStart = null;
function dockPan(g) {
  const host = dock && dock.superview(); if (!host) return;
  const st = Number(g.state()), p = g.locationInView_(host);
  if (st === 1) { const c = dock.center(); panStart = [p[0] - c[0], p[1] - c[1]]; }
  if (!panStart) return;
  if (st === 1 || st === 2) { dock.setCenter_([p[0] - panStart[0], p[1] - panStart[1]]); return; }
  // ended: the nearest edge wins, and the Dock turns to run along it
  const hb = host.bounds(), c = dock.center();
  const d = { left: c[0], right: hb[2] - c[0], top: c[1], bottom: hb[3] - c[1] };
  const next = Object.keys(d).sort((a, b) => d[a] - d[b])[0];
  along = next === "left" || next === "right" ? c[1] / hb[3] : c[0] / hb[2];
  panStart = null;
  if (next !== edge) { edge = next; setPref("dockEdge", edge); dockKey = ""; refresh(true); } else snap(host);
}

// ---- every half second: style new windows, keep the strip and arc in place, keep the Dock in step with the windows
function refresh(force) {
  const list = windows(), bids = [], shown = {};
  let host = null;
  for (const w of list) {
    const bid = String(w.bundleIdentifier()); if (bids.indexOf(bid) < 0) bids.push(bid);
    if (!w.isHidden()) shown[bid] = true;
    if (!host) host = w.superview();
  }
  const key = bids.map(b => b + (shown[b] ? "+" : "-")).join(",") + "|" + edge + "|" + set.icon + "|" + set.dock;
  if (!on || !host) { if (dock) { dock.removeFromSuperview(); dock = null; dockKey = ""; } return; }
  if (force || key !== dockKey || !dock || !dock.superview()) { dockKey = key; buildDock(host, bids, shown); }
  else host.bringSubviewToFront_(dock);
}
function tick() {
  if (!cls("MWWindowView")) return;
  hookAll();
  const seen = {};
  for (const w of windows()) {
    const k = String(w.hash()); seen[k] = true;
    const st = state[k] || (state[k] = { styled: false, arc: null });
    if (!on) { if (st.styled) attempt("unstyle", () => unstyle(w, st)); continue; }
    if (!st.styled) attempt("style", () => style(w, st)); else attempt("place", () => place(w, st));
  }
  for (const k of Object.keys(state)) if (!seen[k]) delete state[k];
  attempt("dock", () => refresh(false));
}

// ---- iOS's own Stage Manager (iPad "Chamois"): read only. Which of its classes SpringBoard has on this iPhone, and the
// settings methods that name it. If they are all there, a later version can try to switch it on instead of MilkyWay.
const SM_CLASSES = ["SBChamoisSettings", "SBSwitcherChamoisSettings", "SBChamoisWindowingUIController", "SBWindowingModeSettings",
  "SBMedusaSettings", "SBAppSwitcherSettings", "SBSwitcherSettings", "SBFloatingDockController", "SBMainSwitcherViewController",
  "SBSwitcherController", "SBChamoisSwitcherModifier", "SBChamoisRootModifier", "SBStageManagerSettings", "SBWindowingSettings",
  "SBDisplayItemLayoutAttributes", "SBStripViewController", "SBChamoisStripViewController", "SBChamoisResizeGrabberView",
  "SBSceneResizeGrabberView", "SBWindowControlsView", "SBAppWindowControlsView", "SBSystemApertureController"];
const SM_RE = /chamois|windowing|stagemanager|stage manager|enhancedmultitask|strip|resizegrabber|windowcontrol/i;
let smDone = false;
function smProbe() {
  if (smDone || !flag("probe", true)) return; smDone = true;
  const found = SM_CLASSES.filter(n => !!cls(n)), missing = SM_CLASSES.filter(n => !cls(n));
  say("stage manager probe: has", found.join(", ") || "none");
  say("stage manager probe: missing", missing.join(", ") || "none");
  for (const n of found) attempt("sm " + n, () => {
    const lines = String(cls(n)._shortMethodDescription()).split("\n").map(x => x.trim()).filter(x => SM_RE.test(x)).slice(0, 30);
    for (const x of lines) say("stage manager probe:", n, x.slice(0, 170));
  });
}

let warned = false;
function check() {
  if (cls("MWWindowView")) { warned = false; return; }
  if (!warned) { warned = true; say("MilkyWay is not running: switch it on in jinsb's Tweaks, then open an app in a window"); }
}
function restyleAll() {
  for (const w of windows()) { const st = state[String(w.hash())]; if (st && st.styled) attempt("unstyle", () => unstyle(w, st)); }
  dockKey = "";
}
readSettings();
edge = ["left", "right", "top", "bottom"].indexOf(String(pref("dockEdge"))) >= 0 ? String(pref("dockEdge")) : "left";
check();
after(2, () => attempt("sm probe", smProbe));
every(0.5, () => attempt("tick", tick));
every(5, check);
onPrefs(() => {                 // the Dock's own edge is saved as a setting too: that alone needs no restyle
  const before = JSON.stringify(set); readSettings();
  if (JSON.stringify(set) !== before) restyleAll();
});
onSwitch(v => { on = v; readSettings(); attempt("tick", tick); restyleAll(); });
say("started 0.4");
