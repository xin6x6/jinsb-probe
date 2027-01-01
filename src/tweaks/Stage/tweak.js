// Stage for jinsb (iOS 27), by ApexT: app windows in the manner of iPadOS 26 / Stage Manager. The windows themselves are hosted
// by jinsb's built-in MilkyWay (MilkyWay Reborn, a rewrite of MilkyWay2 by akusio): a script cannot host another app's scene.
// Everything the user sees of MilkyWay is hidden or replaced here.
// A script cannot receive calls, so every gesture made here has itself as target and -setName: as action: a recognised gesture
// calls [gesture setName:gesture], which the hook below takes. (jinsb passes the selector through: "gesture actions work".)
// Touches over a hosted app go to that app whatever lies above it in SpringBoard, so the controls sit in a strip above the app
// and the resize grabber outside the window, never over the app itself (seen in 0.3 and 0.4: dragging and the lights failed).
const say = (...a) => log("Stage:", ...a);
const attempt = (what, fn, otherwise) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return otherwise; } };
const isObj = o => !!o && typeof o === "object" && typeof o.respondsToSelector_ === "function";
const can = (o, sel) => isObj(o) && !!o.respondsToSelector_(sel);
const num = (k, d) => { const v = Number(pref(k)); return isFinite(v) && v > 0 ? v : d; };
const flag = (k, d) => { const v = pref(k); return v === null || v === undefined ? d : !!v; };
const color = (r, g, b, a) => cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
const view = f => cls("UIView").alloc().initWithFrame_(f);
const curve = l => { if (can(l, "setCornerCurve:")) l.setCornerCurve_("continuous"); };
let on = true, set = {};
function readSettings() { set = { radius: num("radius", 26), greenFull: flag("greenFull", true), dock: flag("dock", true), icon: num("dockSize", 44) }; }

// ---- geometry of the iPadOS 26 controls (points)
const BAR = 38;                          // strip above the app: drag area and controls
const SMALL = 8, SMALL_GAP = 6;          // collapsed: three small dots
const BIG = 14, BIG_GAP = 9, CARD_PAD = 8, CARD_H = 30;   // expanded: glass card with full-size lights and glyphs
const LIGHT = () => [color(1.0, 0.373, 0.341, 1), color(0.996, 0.737, 0.18, 1), color(0.157, 0.784, 0.251, 1)];
const GLYPHS = ["xmark", "minus", "arrow.up.left.and.arrow.down.right"];

// ---- gestures made here, and the hooks
const mine = {};                         // gesture hash -> handler(gesture)
let hooked = false, selOK = null;
function gesture(kind, handler, taps) {
  const g = cls(kind).alloc().init();
  if (taps && can(g, "setNumberOfTapsRequired:")) g.setNumberOfTapsRequired_(taps);
  g.addTarget_action_(g, "setName:");
  const ok = String(g.description()).indexOf("setName:") >= 0;
  if (selOK === null) { selOK = ok; say("gesture actions", ok ? "work" : "do not arrive as selectors"); }
  if (!ok) { g.removeTarget_action_(g, null); return null; }
  mine[String(g.hash())] = handler;
  return g;
}
function hookAll() {
  if (hooked || !cls("MWWindowView")) return; hooked = true;
  attempt("gesture route", () => hook("UIGestureRecognizer", "setName:", (self, orig, a) => {
    if (!isObj(a)) return orig();                    // UIKit's own names are strings
    const h = mine[String(a.hash())]; if (!h) return orig();
    attempt("gesture", () => h(a));
  }));
  attempt("min hook", () => hook("MWWindowView", "minButtonAction:", (self, orig) => { if (!on) return orig(); attempt("hide", () => hideWin(self)); }));
  attempt("max hook", () => hook("MWWindowView", "maxButtonAction:", (self, orig) => { if (!on) return orig(); attempt("green", () => green(self)); }));
}

// ---- window look
const state = {};                        // window hash -> per-window views
function windows() { return attempt("windows", () => views("MWWindowView"), []) || []; }
function keyOf(w) { return String(w.hash()); }
function topConstraint(w) {
  const mv = w.mainView(); if (!mv) return null; const mh = String(mv.hash());
  for (const c of w.constraints()) if (Number(c.firstAttribute()) === 3 && c.firstItem() && String(c.firstItem().hash()) === mh) return c;
  return null;
}
function style(w, st) {
  const r = set.radius, dark = color(0.13, 0.13, 0.14, 1);
  // the window no longer clips: the strip and the app clip themselves (top and bottom corners), so the window can cast a shadow
  w.setClipsToBounds_(0); w.setBackgroundColor_(color(0, 0, 0, 0));
  const wl = w.layer(); wl.setCornerRadius_(r); curve(wl); wl.setBorderWidth_(0);
  wl.setShadowColor_(color(0, 0, 0, 1).CGColor()); wl.setShadowOpacity_(0.28); wl.setShadowRadius_(22); wl.setShadowOffset_([0, 10]);
  const bar = w.titleBar();
  if (bar) { bar.setBackgroundColor_(dark); const bl = bar.layer(); bl.setCornerRadius_(r); curve(bl); bl.setMaskedCorners_(1 | 2); bar.setClipsToBounds_(1); bar.setAutoresizingMask_(2); }
  const mv = w.mainView();
  if (mv) { const ml = mv.layer(); ml.setCornerRadius_(r); curve(ml); ml.setMaskedCorners_(4 | 8); mv.setClipsToBounds_(1); }
  const tc = topConstraint(w); if (tc) { if (st.top === undefined) st.top = Number(tc.constant()); tc.setConstant_(BAR); }
  const label = w.titleLabel(); if (label) label.setHidden_(1);
  for (const b of [w.closeButton(), w.minButton(), w.maxButton(), w.sizeChanger()]) if (b) b.setHidden_(1);
  st.controls = makeControls(w, st); if (bar) bar.addSubview_(st.controls);
  st.grabber = makeGrabber(w); const host = w.superview(); if (host) host.addSubview_(st.grabber);
  place(w, st);
  st.styled = true;
}
function unstyle(w, st) {
  w.setClipsToBounds_(1); const wl = w.layer(); wl.setCornerRadius_(5); wl.setShadowOpacity_(0);
  const bar = w.titleBar(); if (bar) { bar.layer().setCornerRadius_(0); bar.setBackgroundColor_(color(0.91, 0.91, 0.91, 1)); }
  const mv = w.mainView(); if (mv) mv.layer().setCornerRadius_(0);
  const tc = topConstraint(w); if (tc && st.top !== undefined) tc.setConstant_(st.top);
  const label = w.titleLabel(); if (label) label.setHidden_(0);
  for (const b of [w.closeButton(), w.minButton(), w.maxButton(), w.sizeChanger()]) if (b) b.setHidden_(0);
  for (const v of [st.controls, st.grabber]) if (v) v.removeFromSuperview();
  st.controls = st.grabber = null;
  if (w.isHidden()) w.setHidden_(0);
  st.styled = false;
}
function place(w, st) {
  const b = w.bounds(), bar = w.titleBar();
  if (bar) { bar.setFrame_([0, 0, b[2], BAR]); w.bringSubviewToFront_(bar); }
  placeGrabber(w, st);
}

// ---- iPadOS 26 window controls: small dots; a tap opens a glass card with full-size lights; a tap on one of them acts
function makeControls(w, st) {
  const box = view([12, (BAR - CARD_H) / 2, 3 * BIG + 2 * BIG_GAP + 2 * CARD_PAD, CARD_H]);
  const small = view([CARD_PAD, 0, 3 * SMALL + 2 * SMALL_GAP, CARD_H]);
  LIGHT().forEach((c, i) => { const d = view([i * (SMALL + SMALL_GAP), (CARD_H - SMALL) / 2, SMALL, SMALL]); d.setBackgroundColor_(c); d.layer().setCornerRadius_(SMALL / 2); d.setUserInteractionEnabled_(0); small.addSubview_(d); });
  box.addSubview_(small);
  const card = cls("UIVisualEffectView").alloc().initWithEffect_(cls("UIBlurEffect").effectWithStyle_(8));      // system material
  card.setFrame_(box.bounds());
  const cl = card.layer(); cl.setCornerRadius_(CARD_H / 2); curve(cl); card.setClipsToBounds_(1);
  cl.setBorderWidth_(0.5); cl.setBorderColor_(color(1, 1, 1, 0.22).CGColor());
  card.setHidden_(1);
  const lights = [];
  LIGHT().forEach((c, i) => {
    const hit = view([CARD_PAD + i * (BIG + BIG_GAP) - 4, 0, BIG + 8, CARD_H]);
    const dot = view([4, (CARD_H - BIG) / 2, BIG, BIG]); dot.setBackgroundColor_(c); dot.layer().setCornerRadius_(BIG / 2); dot.setUserInteractionEnabled_(0);
    const img = attempt("glyph", () => cls("UIImage").systemImageNamed_(GLYPHS[i]), null);
    if (img) { const iv = cls("UIImageView").alloc().initWithImage_(img); iv.setFrame_([3, 3, BIG - 6, BIG - 6]); iv.setContentMode_(1); iv.setTintColor_(color(0, 0, 0, 0.55)); dot.addSubview_(iv); }
    hit.addSubview_(dot);
    const t = gesture("UITapGestureRecognizer", () => { collapse(st); act(w, i); }); if (t) hit.addGestureRecognizer_(t);
    card.contentView().addSubview_(hit); lights.push(hit);
  });
  box.addSubview_(card);
  st.small = small; st.card = card;
  const open = gesture("UITapGestureRecognizer", () => expand(st)); if (open) small.addGestureRecognizer_(open);
  return box;
}
function expand(st) {
  if (!st.card) return; st.small.setHidden_(1); st.card.setHidden_(0);
  const mine2 = st.openCount = (st.openCount || 0) + 1;
  after(4, () => { if (st.openCount === mine2) collapse(st); });          // closes again by itself
}
function collapse(st) { if (st.card) { st.card.setHidden_(1); st.small.setHidden_(0); } }
function act(w, i) {
  if (i === 0) w.closeButtonAction_(null);
  else if (i === 1) hideWin(w);
  else green(w);
}

// ---- green: the app leaves its window and opens full screen, as a normal app (or fills the screen as a window)
function green(w) {
  const bid = String(w.bundleIdentifier());
  if (!set.greenFull) {
    const s = w.superview(); if (!s) return; const b = s.bounds();
    w.setFrame_([8, 56, b[2] - 16, b[3] - 56 - 24]); return;         // below the status bar, so the controls stay reachable
  }
  w.closeButtonAction_(null);
  after(0.35, () => attempt("open " + bid, () => {
    const app = cls("UIApplication").sharedApplication();
    if (can(app, "launchApplicationWithIdentifier:suspended:")) { app.launchApplicationWithIdentifier_suspended_(bid, 0); return; }
    const ctl = cls("SBApplicationController").sharedInstance(), sbapp = ctl.applicationWithBundleIdentifier_(bid), ui = cls("SBUIController").sharedInstance();
    if (can(ui, "activateApplication:")) ui.activateApplication_(sbapp); else say("no way to open", bid, "full screen here");
  }));
}
function hideWin(w) { w.setHidden_(1); const st = state[keyOf(w)]; if (st && st.grabber) st.grabber.setHidden_(1); refresh(true); }
function front(bid) {
  for (const w of windows()) if (String(w.bundleIdentifier()) === bid) {
    w.setHidden_(0); const s = w.superview(); if (!s) continue;
    s.bringSubviewToFront_(w); const st = state[keyOf(w)]; if (st && st.grabber) { st.grabber.setHidden_(0); s.bringSubviewToFront_(st.grabber); }
    if (dock) s.bringSubviewToFront_(dock);
  }
  refresh(true);
}

// ---- Apple's resize grabber: a thick rounded arc just outside the bottom-right corner, following the corner's curve
const GS = 44, GAP = 5, GW = 6;          // box size, distance from the window's edge, line width
function makeGrabber(w) {
  // the arc: the border of a rounded square concentric with the window's corner, its inner edge GAP outside the window
  const r = set.radius, R = r + GAP + GW, d = 2 * R;
  const box = view([0, 0, GS, GS]); box.setClipsToBounds_(1);
  const arc = view([GS - d, GS - d, d, d]);
  arc.setUserInteractionEnabled_(0);
  const l = arc.layer(); l.setCornerRadius_(R); curve(l); l.setBorderWidth_(GW); l.setBorderColor_(color(0.55, 0.55, 0.58, 0.9).CGColor());
  box.addSubview_(arc);
  const pan = gesture("UIPanGestureRecognizer", g => resize(w, g)); if (pan) box.addGestureRecognizer_(pan);
  return box;
}
function placeGrabber(w, st) {
  if (!st.grabber) return;
  const f = w.frame(), x = f[0] + f[2] + GAP + GW - GS, y = f[1] + f[3] + GAP + GW - GS;
  st.grabber.setFrame_([x, y, GS, GS]); st.grabber.setHidden_(w.isHidden() ? 1 : 0);
}
function resize(w, g) {
  const host = w.superview(); if (!host) return;
  const st = state[keyOf(w)], s = Number(g.state()), p = g.locationInView_(host);
  if (s === 1) st.rs = { p, f: w.frame() };
  if (!st.rs) return;
  const hb = host.bounds(), f = st.rs.f;
  const wd = Math.min(Math.max(f[2] + p[0] - st.rs.p[0], 180), hb[2] - f[0]), ht = Math.min(Math.max(f[3] + p[1] - st.rs.p[1], 260), hb[3] - f[1]);
  w.setFrame_([f[0], f[1], wd, ht]); w.layoutIfNeeded(); placeGrabber(w, st);
  if (s >= 3) st.rs = null;
}

// ---- the Dock: a glass capsule of app icons, dragged anywhere, snapped to the nearest edge
let dock = null, dockKey = "", edge = "left", along = 0.5;
function iconImage(bid) {
  const I = cls("UIImage"); if (!can(I, "_applicationIconImageForBundleIdentifier:format:scale:")) return null;
  return I.call("_applicationIconImageForBundleIdentifier:format:scale:", bid, 2, device.scale || 3);
}
function buildDock(host, bids, shown) {
  if (dock) { dock.removeFromSuperview(); dock = null; }
  if (!bids.length || !set.dock) return;
  const s = set.icon, pad = 9, gap = 10, vertical = edge === "left" || edge === "right";
  const len = pad * 2 + bids.length * s + (bids.length - 1) * gap, thick = s + pad * 2;
  const frame = vertical ? [0, 0, thick, len] : [0, 0, len, thick];
  dock = view(frame);
  const blur = cls("UIVisualEffectView").alloc().initWithEffect_(cls("UIBlurEffect").effectWithStyle_(7));
  blur.setFrame_(frame); blur.setUserInteractionEnabled_(0);
  const bl = blur.layer(); bl.setCornerRadius_(thick / 2); curve(bl); blur.setClipsToBounds_(1);
  dock.addSubview_(blur);
  const dl = dock.layer(); dl.setShadowOpacity_(0.25); dl.setShadowRadius_(12); dl.setShadowOffset_([0, 4]);
  const pan = gesture("UIPanGestureRecognizer", g => dockPan(g)); if (pan) dock.addGestureRecognizer_(pan);
  bids.forEach((bid, i) => {
    const o = pad + i * (s + gap), f = vertical ? [pad, o, s, s] : [o, pad, s, s];
    const iv = cls("UIImageView").alloc().initWithFrame_(f);
    const img = attempt("icon " + bid, () => iconImage(bid), null); if (img) iv.setImage_(img);
    iv.setUserInteractionEnabled_(1);
    const tap = gesture("UITapGestureRecognizer", () => front(bid)); if (tap) iv.addGestureRecognizer_(tap);
    dock.addSubview_(iv);
    if (shown[bid]) {
      const dv = view(vertical ? [pad + s + 2, o + s / 2 - 2, 4, 4] : [o + s / 2 - 2, pad + s + 2, 4, 4]);
      dv.setUserInteractionEnabled_(0); dv.setBackgroundColor_(color(1, 1, 1, 0.85)); dv.layer().setCornerRadius_(2); dock.addSubview_(dv);
    }
  });
  host.addSubview_(dock);
  snap(host);
}
function snap(host) {
  const hb = host.bounds(), f = dock.frame(), m = 10, w = f[2], h = f[3];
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
  const hb = host.bounds(), c = dock.center();
  const d = { left: c[0], right: hb[2] - c[0], top: c[1], bottom: hb[3] - c[1] };
  const next = Object.keys(d).sort((a, b) => d[a] - d[b])[0];
  along = next === "left" || next === "right" ? c[1] / hb[3] : c[0] / hb[2];
  panStart = null;
  if (next !== edge) { edge = next; dockKey = ""; refresh(true); } else snap(host);
}

// ---- keep everything in step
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
    const k = keyOf(w); seen[k] = true;
    const st = state[k] || (state[k] = { styled: false });
    if (!on) { if (st.styled) attempt("unstyle", () => unstyle(w, st)); continue; }
    if (!st.styled) attempt("style", () => style(w, st)); else attempt("place", () => place(w, st));
  }
  for (const k of Object.keys(state)) if (!seen[k]) { const st = state[k]; if (st.grabber) attempt("drop grabber", () => st.grabber.removeFromSuperview()); delete state[k]; }
  attempt("dock", () => refresh(false));
}
// the grabber follows a window being dragged more often than the rest is checked
function follow() {
  for (const w of windows()) { const st = state[keyOf(w)]; if (st && st.styled && !st.rs) placeGrabber(w, st); }
}

// ---- iOS's own window controls and Stage Manager: read only (0.4 found SBSwitcherController -windowControlsViewController,
// -isChamoisMultitaskingEnabled and SBAppSwitcherSettings -windowingSettings on this iPhone)
let smDone = false;
function lines(n, re, max) {
  const c = cls(n); if (!c) return ["(no class " + n + ")"];
  return String(c._shortMethodDescription()).split("\n").map(x => x.trim()).filter(x => re.test(x)).slice(0, max);
}
function smProbe() {
  if (smDone || !flag("probe", false)) return; smDone = true;
  for (const [n, re] of [["SBSwitcherWindowingSettings", /./], ["SBMedusaSettings", /chamois|window|stage|enhanced/i],
    ["SBSwitcherController", /\+|shared|chamois|windowing|windowControls/i], ["SBWindowControlsViewController", /./],
    ["SBAppSwitcherSettings", /chamois|windowing|stage|medusa/i], ["SBPlatformController", /chamois|windowing|medusa|multitask/i]])
    attempt("probe " + n, () => { for (const x of lines(n, re, 60)) say("probe", n, x.slice(0, 170)); });
  attempt("probe values", () => {
    const set0 = cls("SBAppSwitcherDomain") ? cls("SBAppSwitcherDomain").rootSettings() : null;
    say("probe values: switcher settings", set0 ? String(set0.class()) : "none", "windowing", set0 && can(set0, "windowingSettings") ? String(set0.windowingSettings()).slice(0, 160) : "?");
  });
}


// ---- EXPERIMENT: iOS's own windowing. Not MobileGestalt (the user found that changing it breaks a lot): answers inside
// SpringBoard only, reversible and gone at the next respring. 0.6 showed that isMedusaCapable YES alone changes nothing and that
// medusaCapabilities stays 0. 0.7 also reports a chosen medusaCapabilities, and counts how often SpringBoard asks each question:
// if it never asks after the start, the mode is decided when SpringBoard starts and cannot be switched on from a script.
let nativeOn = false, nativeHooked = false, switcher = null;
const asked = { medusa: 0, caps: 0, chamois: 0 };
function capsValue() { const v = parseInt(String(pref("caps") || "7"), 10); return isFinite(v) ? v : 7; }
function platformValues(tag) {
  attempt("platform values", () => {
    const P = cls("SBPlatformController"), pc = P && can(P, "sharedInstance") ? P.sharedInstance() : null;
    say(tag, "isMedusaCapable", pc ? pc.isMedusaCapable() : "?", "medusaCapabilities", pc ? pc.medusaCapabilities() : "?");
  });
}
function describeSwitcher(tag) {
  if (!switcher) { say(tag, "SpringBoard has not asked the switcher yet"); return; }
  attempt("switcher", () => {
    say(tag, "switcher", String(switcher.class()), "chamois (real)", nativeOn ? "(forced)" : switcher.isChamoisMultitaskingEnabled());
    if (can(switcher, "_windowingConfiguration")) say(tag, "windowing configuration:", String(switcher._windowingConfiguration()).slice(0, 600));
  });
}
function hookNative() {
  if (nativeHooked) return; nativeHooked = true;
  if (cls("SBPlatformController")) {
    attempt("hook medusa", () => hook("SBPlatformController", "isMedusaCapable", (self, orig) => { asked.medusa++; return nativeOn ? 1 : orig(); }));
    attempt("hook caps", () => hook("SBPlatformController", "medusaCapabilities", (self, orig) => { asked.caps++; return nativeOn ? capsValue() : orig(); }));
  }
  if (cls("SBSwitcherController")) attempt("hook chamois", () => hook("SBSwitcherController", "isChamoisMultitaskingEnabled", (self, orig) => {
    asked.chamois++;
    if (!switcher) { switcher = self; after(0.1, () => describeSwitcher("first ask:")); }
    return nativeOn ? 1 : orig();
  }));
}
let askTimer = null;
function nativeWindowing(want) {
  if (want === nativeOn) return;
  if (want) {
    platformValues("native before:");
    hookNative(); nativeOn = true;
    platformValues("native after:");
    say("native: on, medusaCapabilities reported as", capsValue(), "- open apps, use the app switcher, then export the log");
    describeSwitcher("native:");
    if (!askTimer) askTimer = every(5, () => { if (nativeOn) say("native: SpringBoard asked isMedusaCapable", asked.medusa, "medusaCapabilities", asked.caps, "isChamoisMultitaskingEnabled", asked.chamois, "times so far"); });
  } else {
    nativeOn = false;
    say("native: off again; respring if multitasking still looks wrong");
  }
}

let warned = false;
function check() {
  if (cls("MWWindowView")) { warned = false; return; }
  if (!warned) { warned = true; say("MilkyWay is not running: switch it on in jinsb's Tweaks, then open an app in a window"); }
}
function restyleAll() { for (const w of windows()) { const st = state[keyOf(w)]; if (st && st.styled) attempt("unstyle", () => unstyle(w, st)); } dockKey = ""; }
readSettings();
check();
after(2, () => attempt("probe", smProbe));
after(1, () => { platformValues("platform:"); attempt("native", () => nativeWindowing(on && flag("native", false))); });
every(0.5, () => attempt("tick", tick));
every(0.2, () => attempt("follow", follow));
every(5, check);
onPrefs(() => { attempt("native", () => nativeWindowing(on && flag("native", false))); const before = JSON.stringify(set); readSettings(); if (JSON.stringify(set) !== before) restyleAll(); });
onSwitch(v => { on = v; readSettings(); attempt("native", () => nativeWindowing(on && flag("native", false))); attempt("tick", tick); restyleAll(); });
say("started 0.7");
