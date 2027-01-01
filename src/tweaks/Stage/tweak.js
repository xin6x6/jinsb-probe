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

// ---- MilkyWay's theme: no title bar height (the app fills the window to the top), clear colours, Apple's traffic lights
const BAR = 32, DOT = 13;
function applyTheme(t) {
  if (!on) return;
  const y = (BAR - DOT) / 2;
  t.setCloseButtonColor_(color(1.0, 0.373, 0.341, 1)); t.setMinButtonColor_(color(0.996, 0.737, 0.18, 1)); t.setMaxButtonColor_(color(0.157, 0.784, 0.251, 1));
  t.setCloseButtonFrame_([14, y, DOT, DOT]); t.setMinButtonFrame_([35, y, DOT, DOT]); t.setMaxButtonFrame_([56, y, DOT, DOT]);
  t.setCloseButtonCornerRadius_(DOT / 2); t.setMinButtonCornerRadius_(DOT / 2); t.setMaxButtonCornerRadius_(DOT / 2);
  t.setCloseButtonAnchor_(5); t.setMinButtonAnchor_(5); t.setMaxButtonAnchor_(5);
  t.setTitleBarHeight_(0);
  t.setTitleBarColor_(color(0, 0, 0, 0)); t.setTitleLabelColor_(color(0, 0, 0, 0)); t.setStretchButtonColor_(color(0, 0, 0, 0));
}

// ---- hooks: theme reload, minimize -> hide, and the two routes for this script's own gestures
const mine = {};               // hash of a gesture made here -> { kind: "icon", bid } | { kind: "dock" }
let hooked = false, selOK = null;
function isGesture(a) { return !!a && can(a, "locationInView:") && can(a, "state"); }
function hookAll() {
  if (hooked || !cls("MWThemeManager") || !cls("MWWindowView")) return; hooked = true;
  attempt("theme hook", () => hook("MWThemeManager", "reload", (self, orig) => { orig(); attempt("theme", () => applyTheme(self)); }));
  attempt("min hook", () => hook("MWWindowView", "minButtonAction:", (self, orig, sender) => {
    if (!on) return orig();
    attempt("hide", () => { self.setHidden_(1); refresh(true); });
  }));
  // taps on Dock icons arrive as -[MWThemeManager setTitleLabelColor:] with the gesture, pans of the Dock as setStretchButtonColor:
  attempt("tap route", () => hook("MWThemeManager", "setTitleLabelColor:", (self, orig, a) => {
    if (!isGesture(a)) return orig();
    const g = mine[String(a.hash())]; if (g && g.kind === "icon") attempt("icon tap", () => front(g.bid));
  }));
  attempt("pan route", () => hook("MWThemeManager", "setStretchButtonColor:", (self, orig, a) => {
    if (!isGesture(a)) return orig();
    attempt("dock pan", () => dockPan(a));
  }));
  attempt("theme now", () => cls("MWThemeManager").sharedInstance().reload());
}
// A gesture whose action arrived as a real selector says so in its description; if not, it is removed before it can fire.
function gesture(kind, info) {
  const t = cls("MWThemeManager").sharedInstance();
  const sel = kind === "UITapGestureRecognizer" ? "setTitleLabelColor:" : "setStretchButtonColor:";
  const g = cls(kind).alloc().initWithTarget_action_(t, sel);
  const ok = String(g.description()).indexOf(sel) >= 0;
  if (selOK === null) { selOK = ok; say("gesture actions", ok ? "work" : "do not arrive as selectors: the Dock cannot take taps"); }
  if (!ok) return null;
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
const HS = 40;
function makeArc(w) {
  const r = set.radius, inset = 5, d = 2 * r;
  const box = cls("UIView").alloc().initWithFrame_([0, 0, HS, HS]);
  box.setClipsToBounds_(1); box.setAutoresizingMask_(1 | 8);
  const sc = w.sizeChanger();
  if (sc) { sc.setBackgroundColor_(color(0, 0, 0, 0)); sc.setHidden_(0); box.addSubview_(sc); sc.setFrame_([8, 8, 30, 30]); }
  const arc = cls("UIView").alloc().initWithFrame_([HS - inset - d, HS - inset - d, d, d]);
  arc.setUserInteractionEnabled_(0);
  const l = arc.layer(); l.setCornerRadius_(r - inset); if (can(l, "setCornerCurve:")) l.setCornerCurve_("continuous");
  l.setBorderWidth_(5); l.setBorderColor_(color(0.62, 0.62, 0.66, 0.95).CGColor());
  box.addSubview_(arc);
  return box;
}
function place(w, st) { const b = w.bounds(); if (st.arc) st.arc.setFrame_([b[2] - HS, b[3] - HS, HS, HS]); const bar = w.titleBar(); if (bar) { bar.setFrame_([0, 0, b[2], BAR]); w.bringSubviewToFront_(bar); } if (st.arc) w.bringSubviewToFront_(st.arc); }
function style(w, st) {
  corners(w, set.radius);
  const bar = w.titleBar(); if (bar) { bar.setBackgroundColor_(color(0, 0, 0, 0)); bar.setAutoresizingMask_(2); }
  const label = w.titleLabel(); if (label) label.setHidden_(1);
  for (const b of [w.closeButton(), w.minButton(), w.maxButton()]) if (b) { b.layer().setCornerRadius_(b.bounds()[2] / 2); b.setAutoresizingMask_(4); }
  st.arc = makeArc(w); w.addSubview_(st.arc);
  place(w, st);
  st.styled = true;
}
function unstyle(w, st) {
  const l = w.layer(); l.setCornerRadius_(5); l.setBorderWidth_(0);
  const sc = w.sizeChanger(), bar = w.titleBar();
  if (sc && bar) { bar.addSubview_(sc); sc.setFrame_([bar.bounds()[2] - 24, 0, 24, 24]); sc.setAutoresizingMask_(1); sc.setBackgroundColor_(color(0.5, 0.5, 0.5, 0.25)); }
  if (st.arc) { st.arc.removeFromSuperview(); st.arc = null; }
  const label = w.titleLabel(); if (label) label.setHidden_(0);
  if (bar) bar.setBackgroundColor_(color(0.91, 0.91, 0.91, 1));
  if (w.isHidden()) w.setHidden_(0);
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
function buildDock(host, bids) {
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
  const list = windows(), bids = [];
  let host = null;
  for (const w of list) {
    const bid = String(w.bundleIdentifier()); if (bids.indexOf(bid) < 0) bids.push(bid);
    if (!host) host = w.superview();
  }
  const key = bids.join(",") + "|" + edge + "|" + set.icon + "|" + set.dock;
  if (!on || !host) { if (dock) { dock.removeFromSuperview(); dock = null; dockKey = ""; } return; }
  if (force || key !== dockKey || !dock || !dock.superview()) { dockKey = key; buildDock(host, bids); }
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
let warned = false;
function check() {
  if (cls("MWWindowView")) { warned = false; return; }
  if (!warned) { warned = true; say("MilkyWay is not running: switch it on in jinsb's Tweaks, then open an app in a window"); }
}
function restyleAll() {
  for (const w of windows()) { const st = state[String(w.hash())]; if (st && st.styled) attempt("unstyle", () => unstyle(w, st)); }
  if (cls("MWThemeManager")) attempt("theme reload", () => cls("MWThemeManager").sharedInstance().reload());
  dockKey = "";
}
readSettings();
edge = ["left", "right", "top", "bottom"].indexOf(String(pref("dockEdge"))) >= 0 ? String(pref("dockEdge")) : "left";
check();
every(0.5, () => attempt("tick", tick));
every(5, check);
onPrefs(() => {                 // the Dock's own edge is saved as a setting too: that alone needs no restyle
  const before = JSON.stringify(set); readSettings();
  if (JSON.stringify(set) !== before) restyleAll();
});
onSwitch(v => { on = v; readSettings(); attempt("tick", tick); restyleAll(); });
say("started 0.2");
