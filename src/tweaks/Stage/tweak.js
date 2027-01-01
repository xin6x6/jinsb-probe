// Stage for jinsb (iOS 27), by ApexT. A look in the manner of Stage Manager for the windows of jinsb's built-in MilkyWay
// (MilkyWay Reborn, a rewrite of MilkyWay2 by akusio). MilkyWay itself is native code inside jinsb and is not changed: this
// script restyles its windows from outside, through MilkyWay's own theme object, its views and its own gesture handlers.
const say = (...a) => log("Stage:", ...a);
const attempt = (what, fn, otherwise) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return otherwise; } };
const can = (o, sel) => !!o && !!o.respondsToSelector_(sel);
const num = (k, d) => { const v = Number(pref(k)); return isFinite(v) && v > 0 ? v : d; };
const flag = (k, d) => { const v = pref(k); return v === null || v === undefined ? d : !!v; };
let on = true, set = {};
function readSettings() { set = { radius: num("radius", 24), dark: String(pref("style") || "Dark") !== "Light", lights: flag("lights", true), handle: flag("handle", true), sidebar: flag("sidebar", true) }; }

const color = (r, g, b, a) => cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
const RED = () => color(1.0, 0.373, 0.341, 1), YELLOW = () => color(0.996, 0.737, 0.18, 1), GREEN = () => color(0.157, 0.784, 0.251, 1);
const BAR = 30, DOT = 12;

// ---- the theme: what MilkyWay reads when it makes a window (it reloads it from its plist each time, so this runs after that)
function applyTheme(t) {
  if (!on) return;
  if (set.lights) {
    t.setCloseButtonColor_(RED()); t.setMinButtonColor_(YELLOW()); t.setMaxButtonColor_(GREEN());
    const y = (BAR - DOT) / 2;
    t.setCloseButtonFrame_([12, y, DOT, DOT]); t.setMinButtonFrame_([32, y, DOT, DOT]); t.setMaxButtonFrame_([52, y, DOT, DOT]);
    t.setCloseButtonCornerRadius_(DOT / 2); t.setMinButtonCornerRadius_(DOT / 2); t.setMaxButtonCornerRadius_(DOT / 2);
    t.setCloseButtonAnchor_(5); t.setMinButtonAnchor_(5); t.setMaxButtonAnchor_(5);          // NSLayoutAttributeLeading
  }
  t.setTitleBarHeight_(BAR);
  t.setTitleLabelFontSize_(13);
  t.setTitleBarColor_(set.dark ? color(0.15, 0.15, 0.17, 0.96) : color(0.96, 0.96, 0.97, 0.96));
  t.setTitleLabelColor_(set.dark ? color(0.92, 0.92, 0.94, 1) : color(0.2, 0.2, 0.22, 1));
}
let themeHooked = false;
function hookTheme() {
  if (themeHooked || !cls("MWThemeManager")) return; themeHooked = true;
  attempt("theme hook", () => hook("MWThemeManager", "reload", (self, orig) => { orig(); attempt("theme", () => applyTheme(self)); }));
  attempt("theme now", () => { const t = cls("MWThemeManager").sharedInstance(); t.reload(); });
}

// ---- each window
const state = {};          // by the window's hash: { styled, handle, inSidebar, back }
function windows() { return attempt("windows", () => views("MWWindowView"), []) || []; }
function corners(w, r) { const l = w.layer(); l.setCornerRadius_(r); if (can(l, "setCornerCurve:")) l.setCornerCurve_("continuous"); l.setBorderWidth_(0); }

// The corner handle: MilkyWay's own resize view (with its own pan gesture, so no new gesture is needed) moves out of the title bar
// into a clipping box in the window's bottom-right corner, with an arc that follows the rounded corner drawn over it.
// (MilkyWay re-centres that view vertically in its parent at each layout: inside the 34 pt box it stays in the box.)
const HS = 34;
function makeHandle(w) {
  const r = set.radius, inset = 6, d = 2 * r;
  const box = cls("UIView").alloc().initWithFrame_([0, 0, HS, HS]);
  box.setClipsToBounds_(1); box.setAutoresizingMask_(1 | 8);
  const sc = w.sizeChanger();
  if (sc) { sc.setBackgroundColor_(color(0, 0, 0, 0)); sc.setHidden_(0); box.addSubview_(sc); sc.setFrame_([5, 5, 24, 24]); }
  const arc = cls("UIView").alloc().initWithFrame_([HS - inset - d, HS - inset - d, d, d]);
  arc.setUserInteractionEnabled_(0);
  const l = arc.layer(); l.setCornerRadius_(r); if (can(l, "setCornerCurve:")) l.setCornerCurve_("continuous");
  const cg = color(1, 1, 1, 0.6).CGColor();
  if (cg) { l.setBorderWidth_(4); l.setBorderColor_(cg); } else say("no CGColor: the handle has no arc");
  box.addSubview_(arc);
  return box;
}
function placeHandle(w, box) { const b = w.bounds(); box.setFrame_([b[2] - HS, b[3] - HS, HS, HS]); }
function dropHandle(w, st) {
  const sc = w.sizeChanger(), bar = w.titleBar();
  if (sc && bar) { bar.addSubview_(sc); const bw = bar.bounds()[2]; sc.setFrame_([bw - 24, 0, 24, 24]); sc.setAutoresizingMask_(1); sc.setBackgroundColor_(color(0.5, 0.5, 0.5, 0.25)); }
  if (st.handle) { st.handle.removeFromSuperview(); st.handle = null; }
}

function style(w, st) {
  corners(w, set.radius);
  if (set.lights) for (const b of [w.closeButton(), w.minButton(), w.maxButton()]) if (b) { b.layer().setCornerRadius_(b.bounds()[2] / 2); b.setAutoresizingMask_(4); }
  const label = w.titleLabel(); if (label) label.setFont_(cls("UIFont").systemFontOfSize_weight_(13, 0.3));
  if (set.handle) { st.handle = makeHandle(w); w.addSubview_(st.handle); placeHandle(w, st.handle); }
  st.styled = true;
}
function unstyle(w, st) {
  corners(w, 5);
  if (st.handle) dropHandle(w, st);
  if (st.inSidebar && st.back) { const f = w.frame(); w.setFrame_([st.back[0], st.back[1], f[2], f[3]]); }
  st.styled = false; st.inSidebar = false;
}

// ---- sidebar: minimized windows (MilkyWay's title-bar pills) line up on the left edge; tapping one opens it where it was
const SIDE_X = 10, SIDE_TOP = 140, SIDE_GAP = 12;
function tick() {
  if (!cls("MWWindowView")) return;
  hookTheme();
  const list = windows(), seen = {};
  let slot = 0;
  for (const w of list) {
    const key = String(w.hash()); seen[key] = true;
    const st = state[key] || (state[key] = { styled: false, handle: null, inSidebar: false, back: null });
    if (!on) { if (st.styled) attempt("unstyle", () => unstyle(w, st)); continue; }
    if (!st.styled) attempt("style", () => style(w, st));
    const open = !!w.isOpen();
    if (st.handle) { st.handle.setHidden_(open ? 0 : 1); if (open) placeHandle(w, st.handle); }
    if (!open) {
      corners(w, 10);
      if (set.sidebar) {
        const f = w.frame();
        if (!st.inSidebar) { st.back = [f[0], f[1]]; st.inSidebar = true; }
        const y = SIDE_TOP + slot * (f[3] + SIDE_GAP); slot++;
        if (Math.abs(f[0] - SIDE_X) > 0.5 || Math.abs(f[1] - y) > 0.5) w.setFrame_([SIDE_X, y, f[2], f[3]]);
      }
    } else {
      if (st.inSidebar) {          // opened from the sidebar: back to where it was once MilkyWay's 0.2 s animation is done
        st.inSidebar = false; const back = st.back;
        if (back) after(0.3, () => attempt("back", () => { for (const v of windows()) if (String(v.hash()) === key && v.isOpen()) { const f = v.frame(); v.setFrame_([back[0], back[1], f[2], f[3]]); } }));
      }
      corners(w, set.radius);
    }
  }
  for (const k of Object.keys(state)) if (!seen[k]) delete state[k];
}

let warned = false;
function start() {
  readSettings();
  if (!cls("MWWindowView")) { if (!warned) { warned = true; say("MilkyWay is not running: switch it on in jinsb's Tweaks, then open an app in a window"); } return; }
  warned = false;
}
function restyleAll() {              // settings changed: redo every window
  for (const w of windows()) { const st = state[String(w.hash())]; if (st && st.styled) attempt("unstyle", () => unstyle(w, st)); }
  if (cls("MWThemeManager")) attempt("theme reload", () => cls("MWThemeManager").sharedInstance().reload());
}
start();
every(0.5, () => attempt("tick", tick));
every(5, () => attempt("start", start));
onPrefs(() => { readSettings(); restyleAll(); });
onSwitch(v => { on = v; readSettings(); if (!on) { attempt("tick", tick); restyleAll(); } });
say("started 0.1");
