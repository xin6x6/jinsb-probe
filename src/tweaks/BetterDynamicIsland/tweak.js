// Better Dynamic Island for jinsb (iOS 27).
// Glass part: Glass Island 0.8 by Lumid (https://repo.ya-ebal.mom/, package local.glassisland), after LiquidGlassDynamicIsland by
// khanhduytran0 (MIT). Used with its credit kept; changed by ApexT only where marked (the "only the two holes" option and the
// camera test are removed: on iOS 27 that black is drawn below SpringBoard).
// Notifications part: written from scratch by ApexT.
// The two parts run in their own scopes; their settings and switch callbacks are collected and registered once.
const BDI_PREFS = [], BDI_SWITCH = [];

// ======== Glass (Lumid) ========
(function () {
const onPrefs = f => BDI_PREFS.push(f), onSwitch = f => BDI_SWITCH.push(f);
// Glass Island for jinsb (iOS 27): the Dynamic Island as clear Liquid Glass. After LiquidGlassDynamicIsland by khanhduytran0
// (github.com/khanhduytran0/aintuitweaks, MIT). The black fill goes, and the island's own edge view, which already follows its
// size and corners, gets the system's clear glass. Nothing is done per frame.
const HOST = "SBSystemApertureContainerView", MARK = "local.glassisland", DECOY = 712701;
const say = (...a) => log("GlassIsland:", ...a);
const attempt = (what, fn, otherwise) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return otherwise; } };
const num = (key, lo, hi, d) => { const v = pref(key); return Math.min(hi, Math.max(lo, typeof v === "number" && isFinite(v) ? v : d)); };
const flag = (key, d) => { const v = pref(key); return v === null || v === undefined ? d : !!v; };
const can = (o, sel) => !!o && !!o.respondsToSelector_(sel);
const UIColor = () => cls("UIColor"), black = a => UIColor().call("colorWithWhite:alpha:", 0, a);
let set = {}, active = true, hooked = false, ivars = null, sizes = {}, seen = {};
function readSettings() { set = { on: active && flag("enabled", true) && flag("glass", true), dim: num("dim", 0, 0.9, 0.25), inside: flag("inside", true), melt: flag("melt", false), bare: false }; }   // ApexT: "only the two holes" removed (the black is drawn below SpringBoard on iOS 27)
// private variables of the view: asked for only once they are known to be there
function part(host, name) { if (ivars === null) ivars = can(host, "_ivarDescription") ? String(host.call("_ivarDescription")) : ""; return ivars.indexOf("_" + name + " ") >= 0 ? host.call("valueForKey:", name) : null; }
const glassy = dark => dark.layer().call("valueForKey:", MARK) !== null;
const busy = host => !!host.call("elementViewController");
function look(host, dark) {                                       // after the system has set its edge: the glass shows whenever the island has content
  dark.call("setBackgroundColor:", black(set.dim)); dark.call("setAlpha:", busy(host) ? 1 : 0);
  const light = part(host, "lightBkgKeyLineView"); if (light) light.call("setAlpha:", 0);
  melt(host);
}
// The camera cutout melts into the glass. Only in the expanded island: BAND, black that turns into a soft picture, comes down from the top edge over the whole width. It lies
// in RIM, right above the glass and under the content: as big and as round as the glass and one pixel more, so the bright edge goes black too. It shows and hides inside the system's
// own animation of the size, so it moves with the same spring. The small island stays as it is. The curve is the one of Spotlight's search field in iOS 27:
// black as far as the cutout reaches, then a long soft way to clear. In a low island only the soft part gets shorter.
const FADES = {"band": "iVBORw0KGgoAAAANSUhEUgAAAAQAAAEUCAQAAACmWV/aAAAAaklEQVR42t2WwQ6AIAxDH+r/f/L0amJcgHVO5dTQ13GBlMYOAAtMiG0k3gM7zNUKws6OCu6xhhhV6gvC8uMmGmhpcZVVMicI//Ws2jm19/mBdyqPv1Tk9YWq44LwXNGvtDvYsU7MwP+nZB0m3ta9PmsbTgAAAABJRU5ErkJggg=="}, BAND = 712703, RIM = 712705, PIXEL = 1 / 3, BAND_H = 129, BLACK = 37, tall = h => h > 60, reach = h => Math.round(Math.min(BAND_H, h)); let pictures = {}, big = {}, round = {}, edge = 2;
function fade(name) { if (!pictures[name]) { const d = cls("NSData").alloc().call("initWithBase64EncodedString:options:", FADES[name], 0), i = d && cls("UIImage").call("imageWithData:scale:", d, 3); if (!i) throw new Error("no picture " + name); pictures[name] = i; } return pictures[name]; }
function rim(host) { const dark = part(host, "darkBkgKeyLineView"), around = dark ? dark.call("superview") : null; return around ? around.call("viewWithTag:", RIM) : null; }
function curve(host, view) {                                      // the glass is rounder than the island by the width of its edge
  const dark = part(host, "darkBkgKeyLineView"), own = can(dark, "IDCornerRadius") && can(view, "setIDCornerRadius:");
  if (own) view.call("setIDCornerRadius:", dark.call("IDCornerRadius") + PIXEL); else { view.layer().call("setCornerCurve:", "continuous"); view.layer().call("setCornerRadius:", dark.layer().call("cornerRadius") + PIXEL); }
}
function melt(host) {
  const dark = part(host, "darkBkgKeyLineView"), around = dark ? dark.call("superview") : null; if (!around) return;
  let view = around.call("viewWithTag:", RIM); if (!set.melt || !set.on) { if (view) view.call("removeFromSuperview"); return; }
  const f = dark.call("frame"), frame = [f[0] - PIXEL, f[1] - PIXEL, f[2] + 2 * PIXEL, f[3] + 2 * PIXEL], w = frame[2], up = tall(host.bounds()[3]), show = up && busy(host) && !dark.call("isHidden") ? 1 : 0, h = up ? reach(frame[3]) : BAND_H;
  edge = (frame[3] - host.bounds()[3]) / 2;
  if (!view) {
    const add = (v, at, sizing) => { v.call("setFrame:", at); v.call("setAutoresizingMask:", sizing); v.call("setUserInteractionEnabled:", false); return v; }, plain = () => cls("UIView").call("alloc").call("init");
    view = add(plain(), frame, 2 | 16); view.call("setTag:", RIM); view.call("setClipsToBounds:", true); view.call("setAlpha:", show);
    const band = add(plain(), [0, 0, w, h], 2); band.call("setTag:", BAND); view.call("addSubview:", band);
    const top = add(plain(), [0, 0, w, BLACK + 1], 2);   // (one point over the picture: no line between them while the island moves)
    top.call("setBackgroundColor:", UIColor().call("blackColor")); band.call("addSubview:", top);
    band.call("addSubview:", add(cls("UIImageView").call("alloc").call("initWithImage:", fade("band")), [0, BLACK, w, h - BLACK], 2 | 16)); around.call("insertSubview:aboveSubview:", view, dark);
  }
  view.call("setFrame:", frame); curve(host, view); if (up) view.call("viewWithTag:", BAND).call("setFrame:", [0, 0, w, h]); view.call("setAlpha:", show);
}
function sized(self, rect) {                                      // called inside the system's animation, often: nothing is asked unless the kind of size changes
  const id = String(self.call("hash")), up = tall(rect[3]) ? reach(rect[3] + 2 * edge) : 0; if (big[id] === up) return; if (Object.keys(big).length > 40) big = {}; big[id] = up;
  const view = rim(self); if (!view) return; const band = view.call("viewWithTag:", BAND); if (up) band.call("setFrame:", [0, 0, band.bounds()[2], up]);   // (the width follows the glass)
  view.call("setAlpha:", up && busy(self) ? 1 : 0);
}
function rounded(self, radius) {
  const id = String(self.call("hash")); if (round[id] === radius) return; if (Object.keys(round).length > 40) round = {}; round[id] = radius; const view = rim(self); if (view) curve(self, view);
}
let follows = false; function follow() {
  if (follows || !set.melt) return; follows = true; const on = (what, fn) => (self, orig, value) => { orig(); if (set.on && set.melt) attempt(what, () => fn(self, value)); };
  for (const sel of ["setBounds:", "setFrame:"]) hook(HOST, sel, on("size", sized)); if (cls(HOST).call("instancesRespondToSelector:", "setIDCornerRadius:")) hook(HOST, "setIDCornerRadius:", on("corners", rounded));
}
function decoy(fill, on) {                                        // an unseen gain map in place of the hidden one
  let top = fill; for (let i = 0; i < 3 && top; i++) top = top.call("superview"); if (!top) return;
  const old = top.call("viewWithTag:", DECOY); if (!on) { if (old) old.call("removeFromSuperview"); return; } if (old || !cls("_SBGainMapView")) return;
  const v = cls("_SBGainMapView").call("alloc").call("initWithFrame:", [0, 0, 1, 1]); v.call("setTag:", DECOY); v.call("setUserInteractionEnabled:", false); top.call("addSubview:", v);
  if (can(v.layer(), "setDisableUpdateMask:")) v.layer().call("setDisableUpdateMask:", 0);
}
// The iPhone has two holes, and the screen between them works. The system covers both and the part between with black "curtains", one in the island's own
// window and one above everything. Without them the display paints the black by itself, unless a window has a gain map layer of its own: the system does the
// same when it turns the island off (-_reevaluateSystemApertureCompleteSuppression). It has to be in the window: the island's views are shown through a
// portal and do not count. The dots for camera and microphone are views of their own and stay.
const CURTAIN = "_SBSystemApertureMagiciansCurtainView", HOLES = "local.glassisland.holes";
function spot(win, on) {
  const layer = win.layer(), old = layer.call("valueForKey:", HOLES); if (!on) { if (old) { old.call("removeFromSuperlayer"); layer.call("setValue:forKey:", null, HOLES); } return false; }
  if (old && old.call("superlayer")) return true; const own = cls("_SBGainMapView"), kind = cls("CAGainMapLayer") || (own ? own.call("layerClass") : null); if (!kind) { say("no gain map layer"); return false; }
  const l = kind.call("alloc").call("init"); layer.call("addSublayer:", l); l.call("setFrame:", [0, 0, 1, 1]); if (can(l, "setRenderMode:")) l.call("setRenderMode:", "gainBorder"); layer.call("setValue:forKey:", l, HOLES); return true;
}
function curtain(view) {
  const layer = view.layer(), off = layer.call("valueForKey:", MARK) !== null, want = set.on && set.bare, win = view.call("window");
  if (want && win && spot(win, true)) { if (!off) layer.call("setValue:forKey:", 1, MARK); view.call("setHidden:", true); return true; }
  if (!want && off) { view.call("setHidden:", false); layer.call("setValue:forKey:", null, MARK); } if (!want && win) spot(win, false); return false;
}
// A third cover, new in iOS 27: the window of the recording indicator has a gain map view as large as the camera area. Only an empty one is hidden, so the
// dots for camera and microphone can never go with it.
const COVER = "_SBRecordingIndicatorGainMapView";
function cover(view) {
  const layer = view.layer(), off = layer.call("valueForKey:", MARK) !== null, want = set.on && set.bare;
  if (want) { if (view.call("subviews").length) { say("the cover of the recording indicator has something inside: left alone"); return false; } if (!off) layer.call("setValue:forKey:", view.call("isHidden") ? 2 : 1, MARK); view.call("setHidden:", true); return true; }
  if (off) { view.call("setHidden:", Number(layer.call("valueForKey:", MARK)) === 2); layer.call("setValue:forKey:", null, MARK); } return false;
}
function covers() { if (!cls(COVER)) { if (set.on && set.bare) say("no", COVER); return; } const all = views(COVER); let n = 0; for (const v of all) attempt("cover", () => { if (cover(v)) n++; }); if (set.on && set.bare) say("covers away:", n, "of", all.length); }
function everyCurtain() {                                         // both of them, also when views() should miss a window: through the controller of the island
  const found = {}, take = v => { if (v) found[String(v.call("hash"))] = v; };
  for (const v of views(CURTAIN)) {
    take(v); let r = v; for (let n = 0; r && n < 30 && !/ApertureViewController$/.test(String(r.call("class"))); n++) r = r.call("nextResponder");
    if (!r || !can(r, "_ivarDescription")) continue; const has = String(r.call("_ivarDescription")); for (const name of ["magiciansCurtainView", "highLevelMagiciansCurtainView"]) if (has.indexOf("_" + name + " ") >= 0) take(r.call("valueForKey:", name));
  }
  return Object.keys(found).map(k => found[k]);
}
function tree(v, depth, lines) {
  if (lines.length >= 24) return; lines.push("  ".repeat(depth) + String(v.call("class")) + " " + v.call("frame").map(Math.round).join(",") + (v.call("isHidden") ? " hidden" : "") + (v.call("alpha") < 0.01 ? " clear" : "")); if (depth < 6) for (const s of v.call("subviews")) tree(s, depth + 1, lines);
}
function curtains() {
  if (!cls(CURTAIN)) { if (set.bare) say("no", CURTAIN); return; } const all = everyCurtain(); let n = 0; for (const v of all) attempt("curtain", () => { if (curtain(v)) n++; }); if (!set.on || !set.bare) return;
  attempt("curtain list", () => say("curtains away:", n, "of", all.length, all.map(v => { const w = v.call("window"); return w ? String(w.call("class")) + " level " + w.call("windowLevel") : "no window"; }).join(" + ")));
  if (!seen.tree) after(1, () => attempt("what is left", () => { if (seen.tree || !set.on || !set.bare) return; seen.tree = true; for (const w of views("UIWindow")) { const name = String(w.call("class")), lines = []; say("window:", name, "level", w.call("windowLevel"), w.call("isHidden") ? "hidden" : "", w.call("alpha") < 0.01 ? "clear" : ""); if (/Recording|Indicator/.test(name)) tree(w, 0, lines); for (const l of lines) say("|", l); } }));
}
// The camera test: one way after the other to get rid of the black, with its number on the screen. Everything is put back after each step.
const TRIAL_KEEP = "local.glassisland.trial"; let trial = null;
const now = () => new Date().toTimeString().slice(0, 8);
function trialSteps() {
  const undo = [], curtainsNow = everyCurtain(), hide = o => { if (!o) return; const was = o.call("isHidden"); undo.push(() => o.call("setHidden:", was)); o.call("setHidden:", true); };
  const away = () => { for (const v of curtainsNow) hide(v); if (cls(COVER)) for (const v of views(COVER)) if (!v.call("subviews").length) hide(v); };
  const wins = names => views("UIWindow").filter(w => names.test(String(w.call("class"))));
  const spots = () => { for (const v of curtainsNow) { const w = v.call("window"); if (w && spot(w, true)) undo.push(() => spot(w, false)); } };
  const real = () => { let n = 0; for (const w of wins(/^(UIRootSceneWindow|SBHomeScreenWindow|SBStatusBarWindow)$/)) { const v = cls("_SBGainMapView").call("alloc").call("initWithFrame:", [-1.3, -0.9, 1, 1]), l = v.layer(); v.call("setUserInteractionEnabled:", false); if (can(l, "setDisableUpdateMask:")) l.call("setDisableUpdateMask:", 18); w.call("addSubview:", v); undo.push(() => v.call("removeFromSuperview")); n++; } say("test: real views in", n, "windows"); };
  const mode = name => () => { if (cls(COVER)) for (const v of views(COVER)) if (!v.call("subviews").length) hide(v); for (const v of curtainsNow) { const g = below(v, /^_SBGainMapView$/), l = g ? g.layer() : null; if (!l || !can(l, "setRenderMode:")) { say("test: no gain map in a curtain"); continue; } const was = l.call("renderMode"); undo.push(() => l.call("setRenderMode:", was)); say("test: mode", String(was), "to", name); l.call("setRenderMode:", name); } };
  const windowsOff = () => { for (const w of wins(/^(SBSystemApertureWindow|SBRecordingIndicator\w*)$/)) hide(w.layer()); real(); };
  const apple = () => {
    let o = cls("UIApplication").call("sharedApplication"); for (const s of ["windowSceneManager", "embeddedDisplayWindowScene", "systemApertureController"]) { if (!can(o, s)) { say("test: no", s); return; } o = o.call(s); }
    if (!can(o, "suppressSystemApertureCompletelyWithReason:")) { say("test: no off switch"); return; } const a = o.call("suppressSystemApertureCompletelyWithReason:", TRIAL_KEEP); if (!a) return;
    undo.push(() => { if (can(a, "invalidateWithReason:")) a.call("invalidateWithReason:", TRIAL_KEEP); else a.call("invalidate"); });
  };
  const steps = [["as iOS", () => {}], ["both covers away, layer in the window", () => { away(); spots(); }], ["both covers away, no layer", away], ["both covers away, real views", () => { away(); real(); }], ["curtains: gainBorder", mode("gainBorder")], ["curtains: gainFill", mode("gainFill")], ["curtains: none", mode("none")], ["whole windows away", windowsOff], ["Apple's off switch", apple]];
  return { steps, back: () => { while (undo.length) attempt("test, putting back", undo.pop()); } };
}
function trialEnd(why) {
  const t = trial; if (!t) return; trial = null; t.back(); attempt("number", () => t.label.call("removeFromSuperview")); readSettings(); all(); say("test", why, now()); if (why === "done") attempt("layers", layersLeft);
}
function trialStart() {
  const host = views("UIWindow").filter(w => String(w.call("class")) === "SBStatusBarWindow")[0] || (everyCurtain()[0] || { call: () => null }).call("window"); if (!host) { say("test: no window for the number"); return; }
  set.bare = false; curtains(); covers();
  const label = cls("UILabel").call("alloc").call("initWithFrame:", [96, 130, 200, 130]); label.call("setFont:", cls("UIFont").call("boldSystemFontOfSize:", 110)); label.call("setTextAlignment:", 1); label.call("setTextColor:", UIColor().call("redColor")); label.call("setUserInteractionEnabled:", false); host.call("addSubview:", label);
  const s = trialSteps(), me = trial = { label, back: s.back }, time = num("trialTime", 0.05, 30, 7); let n = 0;
  const next = () => { if (trial !== me) return; if (!set.on || n >= s.steps.length) { trialEnd(set.on ? "done" : "stopped"); return; } s.back(); const [name, run] = s.steps[n++]; label.call("setText:", String(n)); say("test", n, name, now()); attempt("test " + n, run); after(time, next); };
  next();
}
function trialCheck() { const want = false;   // ApexT: camera test removed
  void want; if (want && !trial) attempt("test", trialStart); else if (!want && trial) trialEnd("stopped"); return !!trial; }
// After the test: every layer tree of SpringBoard, also the ones without a window. In small pieces, so nothing stutters.
function layersLeft() {
  const C = cls("CAContext"); if (!C || !can(C, "allContexts")) { say("no list of contexts"); return; } const jobs = []; let found = 0, n = 0;
  for (const c of C.call("allContexts") || []) { const root = c.call("layer"); if (root) { jobs.push({ id: c.call("contextId") + " level " + c.call("level"), queue: [root], n: 0 }); } }
  const count = jobs.length, piece = () => attempt("layers", () => {
    for (let k = 0; k < 25; k++) {
      while (jobs.length && (!jobs[0].queue.length || jobs[0].n >= 250)) jobs.shift(); if (!jobs.length || found >= 40) { say("layer trees:", count, "layers seen:", n, "found:", found); return; }
      const j = jobs[0], l = j.queue.shift(); j.n++; n++; if (l.call("isHidden") || l.call("opacity") < 0.01) continue; const b = l.bounds(), name = String(l.call("class"));
      if (/GainMap/.test(name) || (Math.abs(b[2] - 125) < 3 && Math.abs(b[3] - 37) < 3)) { found++; const o = l.call("delegate"); say("layer in", j.id + ":", name, b.map(Math.round).join(","), o ? String(o.call("class")) : "", can(l, "renderMode") ? String(l.call("renderMode")) : ""); }
      for (const s of l.call("sublayers") || []) j.queue.push(s);
    }
    after(0.1, piece);
  }); piece();
}
function glass(host) {
  const dark = part(host, "darkBkgKeyLineView"), fill = part(host, "blobEnablingBlackFillView"), gain = part(host, "gainMapView");
  if (!dark || !fill || !gain || !can(dark, "sbh_applyClearGlass")) { if (!seen.parts) { seen.parts = true; say("this iOS is different: edge", !!dark, "fill", !!fill, "gain map", !!gain, "glass", can(dark, "sbh_applyClearGlass")); } return false; }
  const layer = dark.layer();
  if (!glassy(dark)) {
    dark.call("sbh_applyClearGlass");                             // first: if it fails, the island stays black
    layer.call("setValue:forKey:", layer.call("filters") || [], MARK); layer.call("setFilters:", []);
  }
  decoy(fill, true); fill.call("setBackgroundColor:", UIColor().call("clearColor")); gain.call("setHidden:", true); look(host, dark); return true;
}
function solid(host) {                                            // everything back as the system had it
  const dark = part(host, "darkBkgKeyLineView"); if (!dark || !glassy(dark)) return; const fill = part(host, "blobEnablingBlackFillView"), gain = part(host, "gainMapView"), layer = dark.layer();
  melt(host); fill.call("setBackgroundColor:", UIColor().call("blackColor")); gain.call("setHidden:", false); decoy(fill, false);
  attempt("glass off", () => { if (can(dark, "sbh_removeGlass")) dark.call("sbh_removeGlass"); });
  layer.call("setFilters:", layer.call("valueForKey:", MARK)); layer.call("setValue:forKey:", null, MARK);
  dark.call("setBackgroundColor:", can(host, "_validatedKeyLineTintColor") ? host.call("_validatedKeyLineTintColor") : null);
  const mode = host.call("keyLineMode"); dark.call("setAlpha:", 0); host.call("setKeyLineMode:", mode ? 0 : 1); host.call("setKeyLineMode:", mode);   // (it sets its edge only when the mode changes)
}
// Black boxes that the content itself brings along (behind the sound bars of the player): only what SpringBoard draws can be reached.
function inside(host, clear) {
  const c = host.call("elementViewController"), root = can(c, "view") ? c.call("view") : null; if (!root) return;
  const queue = [root], names = []; let n = 0, done = 0;
  while (queue.length && n < 150) {
    const v = queue.shift(), layer = v.layer(); n++;
    if (clear) {
      const color = v.call("backgroundColor"), b = v.bounds();
      if (color && b[2] >= 8 && b[3] >= 8 && /^UIExtended(Gray|SRGB)ColorSpace 0( 0 0)? 1$/.test(String(color))) { layer.call("setValue:forKey:", 1, MARK); v.call("setOpaque:", false); v.call("setBackgroundColor:", UIColor().call("clearColor")); done++; }
    } else if (layer.call("valueForKey:", MARK)) { layer.call("setValue:forKey:", null, MARK); v.call("setBackgroundColor:", UIColor().call("blackColor")); }
    const name = String(v.call("class")); if (names.indexOf(name) < 0) names.push(name);
    for (const s of v.call("subviews")) queue.push(s);
  }
  const text = names.join(" "); if (clear && !seen[text] && Object.keys(seen).length < 12) { seen[text] = true; say("content:", n, "views, black boxes", done, "-", text.slice(0, 900)); }
}
// The sound bars of the player stand on a black plate, and another process draws both: no view of it can be changed from here. So the picture is
// filtered: how bright a point is decides how solid it is, and black becomes clear. (The colors are made for black: in the expanded player they get brighter.) The small island shows the bars in a view of their own. The
// expanded player is one picture: there the place of the bars is cut out and shown again through the filter, and the rest stays as it is.
const CUT = 712702, BARS = { right: 29.3, top: 36, size: 28, room: 3 };   // (points, measured on the expanded player of iOS 27.0.1)
function clearing(k) { const f = cls("CAFilter").call("filterWithType:", "colorMatrix"); f.call("setValue:forKey:", cls("NSValue").call("valueWithCAColorMatrix:", [k, 0, 0, 0, 0, 0, k, 0, 0, 0, 0, 0, k, 0, 0, 2 * k, 2 * k, 2 * k, 0, 0]), "inputColorMatrix"); return f; }
function below(root, test) { const queue = [root]; for (let n = 0; queue.length && n < 60; n++) { const v = queue.shift(); if (test.test(String(v.call("class")))) return v; for (const s of v.call("subviews")) queue.push(s); } return null; }
function player(c) {                                              // the element of the player, or null
  const e = can(c, "elementViewProvider") ? c.call("elementViewProvider") : null; if (!e || !can(e, "trailingView")) return null;
  const name = [can(e, "clientIdentifier") ? e.call("clientIdentifier") : "", can(e, "elementIdentifier") ? e.call("elementIdentifier") : ""].join(" "), yes = /MediaRemote|NowPlaying|com\.apple\.Music/i.test(name);
  if (!seen["id " + name] && Object.keys(seen).length < 24) { seen["id " + name] = true; say("element:", name, yes ? "(player)" : ""); } return yes ? e : null;
}
// ApexT: the same black-to-clear filter on the leading, trailing and minimal views of every element, so icons from any app or
// alert lose the black plate they are drawn on (their own dark parts get lighter too). The player's trailing view keeps its own.
function icons(host, clear) {
  const c = host.call("elementViewController"), e = c && can(c, "elementViewProvider") ? c.call("elementViewProvider") : null; if (!e) return;
  const isPlayer = !!player(c);
  for (const sel of ["leadingView", "trailingView", "minimalView"]) {
    if (isPlayer && sel === "trailingView") continue;
    const v = can(e, sel) ? e.call(sel) : null, layer = v ? v.layer() : null; if (!layer) continue;
    const marked = layer.call("valueForKey:", MARK) !== null;
    if (clear && !marked) { layer.call("setFilters:", [clearing(1)]); layer.call("setValue:forKey:", 2, MARK); }
    if (!clear && marked && Number(layer.call("valueForKey:", MARK)) === 2) { layer.call("setFilters:", []); layer.call("setValue:forKey:", null, MARK); }
  }
}
function uncut(root) { const old = root.call("viewWithTag:", CUT); if (!old) return; old.call("removeFromSuperview"); const host = below(root, /_UIContextLayerHostView$/), stage = host ? host.call("superview") : null; if (stage) stage.call("setMaskView:", null); }
function bars(host, clear) {
  const c = host.call("elementViewController"), e = c ? player(c) : null; if (!e) return; const small = e.call("trailingView"), layer = small ? small.layer() : null, root = c.call("view");
  if (layer && clear && layer.call("valueForKey:", MARK) === null) { layer.call("setFilters:", [clearing(1)]); layer.call("setValue:forKey:", 1, MARK); }
  if (layer && !clear && layer.call("valueForKey:", MARK) !== null) { layer.call("setFilters:", []); layer.call("setValue:forKey:", null, MARK); }
  const b = host.bounds(), big = b[2] > 300 && b[3] > 110 && host.call("effectiveUserInterfaceLayoutDirection") === 0; if (!clear || !big) { uncut(root); return; }
  const show = below(root, /ScenePresenterView$/), pic = show ? below(show, /_UIContextLayerHostView$/) : null, stage = pic ? pic.call("superview") : null;
  if (!stage || !cls("_UIPortalView")) { if (!seen.stage) { seen.stage = true; say("the expanded player is built differently: presenter", !!show, "picture", !!pic); } return; }
  const size = BARS.size + 2 * BARS.room, spot = [b[0] + b[2] - BARS.right - BARS.size - BARS.room, b[1] + BARS.top - BARS.room, size, size], at = stage.call("convertRect:fromView:", spot, host), [x, y, w, h] = at, far = 3000;
  let cut = show.call("viewWithTag:", CUT), mask = stage.call("maskView");
  if (!cut) {
    cut = cls("UIView").call("alloc").call("initWithFrame:", [0, 0, 1, 1]); cut.call("setTag:", CUT); cut.call("setUserInteractionEnabled:", false); cut.call("setClipsToBounds:", true); cut.layer().call("setFilters:", [clearing(1.5)]);
    const p = cls("_UIPortalView").call("alloc").call("initWithSourceView:", pic); p.call("setMatchesPosition:", true); p.call("setMatchesTransform:", true); cut.call("addSubview:", p); show.call("addSubview:", cut);
  }
  if (!mask || mask.call("tag") !== CUT) { mask = cls("UIView").call("alloc").call("initWithFrame:", [0, 0, 1, 1]); mask.call("setTag:", CUT); for (let i = 0; i < 4; i++) { const v = cls("UIView").call("alloc").call("initWithFrame:", [0, 0, 1, 1]); v.call("setBackgroundColor:", UIColor().call("blackColor")); mask.call("addSubview:", v); } stage.call("setMaskView:", mask); }
  const sides = [[-far, -far, 2 * far, far + y], [-far, y + h, 2 * far, far], [-far, y, far + x, h], [x + w, y, far, h]], four = mask.call("subviews"); sides.forEach((r, i) => four[i].call("setFrame:", r));
  cut.call("setFrame:", show.call("convertRect:fromView:", spot, host)); const p = cut.call("subviews")[0]; p.call("setFrame:", cut.bounds());
  if (!seen.cut) { seen.cut = true; say("bars cut out at", at.map(Math.round).join(","), "of", stage.bounds().map(Math.round).join(",")); }
}
// views() goes through every view of every window, so the islands it finds are kept: a new one reports itself (didMoveToWindow), and the long way is gone
// only once in a while.
let islands = [], searched = 0; const LONG = 15000;
function find() { islands = views(HOST); searched = Date.now(); return islands; }
function meet(host) { const id = String(host.call("hash")); if (!islands.some(h => String(h.call("hash")) === id)) islands.push(host); }
function known() { islands = islands.filter(h => !!h.call("window")); return Date.now() - searched > (islands.length ? LONG : 3000) ? find() : islands; }
function scan() {                                                 // only when an island has another size or other content than last time
  for (const host of known()) attempt("content", () => {
    const c = host.call("elementViewController"), id = String(host.call("hash")), b = host.bounds(), now = c ? String(c.call("hash")) + " " + Math.round(b[2]) + "x" + Math.round(b[3]) : "";
    if (sizes[id] === now) return; sizes[id] = now; if (Object.keys(sizes).length > 40) sizes = {}; glass(host); if (c && set.inside) { attempt("bars", () => bars(host, true)); attempt("icons", () => icons(host, true)); inside(host, true); }
  });
}
function all() { let n = 0; big = {}; round = {}; if (set.on) attempt("follow", follow); for (const h of find()) attempt("island", () => { if (!set.on) solid(h); else if (glass(h)) n++; if (!set.on || !set.inside) { attempt("bars", () => bars(h, false)); attempt("icons", () => icons(h, false)); inside(h, false); } }); sizes = {}; curtains(); covers(); return n; }
function boot() {
  if (!cls("UIApplication")) return false; if (!cls(HOST)) { say("no", HOST); return true; } readSettings();
  if (!hooked) {
    hooked = true;
    const again = (self, orig) => { orig(); if (set.on) attempt("edge", () => { const dark = part(self, "darkBkgKeyLineView"); if (dark && glassy(dark)) look(self, dark); }); };
    for (const sel of ["setKeyLineMode:", "setKeyLineTintColor:"]) hook(HOST, sel, again);
    hook(HOST, "setElementViewController:", (self, orig) => { again(self, orig); after(0.1, () => attempt("look", () => { if (set.on) scan(); })); });
    if (cls(CURTAIN)) hook(CURTAIN, "didMoveToWindow", (self, orig) => { orig(); if (set.on && set.bare) attempt("new curtain", () => { if (self.window()) curtain(self); }); });
    if (cls(COVER)) hook(COVER, "didMoveToWindow", (self, orig) => { orig(); if (set.on && set.bare) after(0.2, () => attempt("new cover", () => { if (self.window()) cover(self); })); });
    hook(HOST, "didMoveToWindow", (self, orig) => { orig(); if (set.on) attempt("new island", () => { if (self.window()) { meet(self); glass(self); } }); });
  }
  const n = all(); say("ready,", device.model, device.system, "glass on", n, "of", islands.length); return true;
}
const tryBoot = () => attempt("start", boot, false);
if (!tryBoot()) { say("waiting for SpringBoard"); const stop = every(3, () => { if (tryBoot()) stop(); }); }
every(0.5, () => attempt("look", () => { if (hooked && set.on) scan(); }));
onPrefs(() => attempt("settings", () => { if (!hooked) return; readSettings(); if (trialCheck()) return; all(); }));
onSwitch(on => attempt("switch", () => { active = on; if (hooked) { readSettings(); if (!on && trial) trialEnd("stopped"); else all(); } }));

})();

// ======== Notifications (ApexT) ========
(function () {
const onPrefs = f => BDI_PREFS.push(f), onSwitch = f => BDI_SWITCH.push(f);

// ---- Notifications in the island: ApexT, written from scratch (0.2: reads each banner and watches how SpringBoard registers
// its own island elements, to build ours on the same path in the next version).
const say = (...a) => log("BDI:", ...a);
const tryDo = (what, fn, d) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return d; } };
const onOff = (k, d) => { const v = pref(k); return v === null || v === undefined ? d : !!v; };
const responds = (o, s) => !!o && !!o.respondsToSelector_(s);
let notifyOn = true, running = true, hooked = false, elementsSeen = 0, probed = false;
const str = o => o === null || o === undefined ? "" : String(o);

function readBanner(dest, p) {
  const req = responds(dest, "_requestFromPresentable:") ? dest._requestFromPresentable_(p) : null;
  if (!req) return null;
  const c = req.content();
  return { app: str(responds(req, "sectionIdentifier") ? req.sectionIdentifier() : ""), title: str(responds(c, "title") ? c.title() : ""),
           subtitle: str(responds(c, "subtitle") ? c.subtitle() : ""), message: str(responds(c, "message") ? c.message() : "") };
}

function methods(name, max) {
  const c = cls(name); if (!c) { say("map", name, "missing"); return; }
  const lines = String(c._shortMethodDescription()).split("\n").map(x => x.trim()).filter(x => /^[-+@]/.test(x));
  say("map", name, lines.length, "lines");
  for (const x of lines.slice(0, max || 80)) say("map", name, x.slice(0, 200));
}
function probe() {
  if (probed) return; probed = true;
  for (const n of ["SBAlertProvidedContentElement", "SBSystemApertureProvidedContentElement", "SBUISystemApertureContentProvider",
                   "SBUISystemApertureTextContentProvider", "SBUISystemApertureImageContentProvider", "SBUISystemApertureCAPackageContentProvider",
                   "SBUISystemApertureViewContentProvider", "SBUISystemApertureContentViewProvider"]) methods(n);
}
// ---- showing one on the island ----
// Built like SpringBoard's own ringer alert (seen 2027-01-01): an SBAlertProvidedContentElement with an
// SBUISystemApertureContentProvider; an image provider on the leading side and in the minimal view, a text provider trailing.
const ELEMENT = "SBAlertProvidedContentElement";
const INITS = ["initWithIdentifier:contentProvider:", "initWithElementIdentifier:contentProvider:", "initWithClientIdentifier:elementIdentifier:contentProvider:",
               "initWithIdentifier:clientIdentifier:contentProvider:", "initWithContentProvider:elementIdentifier:", "initWithContentProvider:"];
let initSel = undefined, shown = null, serial = 0, trailInfo = null;
function findInit() {
  if (initSel !== undefined) return initSel;
  const E = cls(ELEMENT); initSel = null;
  if (!E) { say("no", ELEMENT); return null; }
  for (const s of INITS) if (E.instancesRespondToSelector_(s)) { initSel = s; break; }
  say("element init:", initSel || "none of " + INITS.join(" "));
  if (!initSel) tryDo("inits", () => {
    for (const n of [ELEMENT, "SBSystemApertureProvidedContentElement"]) {
      const lines = String(cls(n)._shortMethodDescription()).split("\n").map(x => x.trim()).filter(x => /init|\+ \(id\)/.test(x));
      for (const l of lines) say("init of", n, l.slice(0, 200));
    }
  });
  return initSel;
}
// The element's "identifier" is not a string: it is an object that answers elementIdentifier (and clientIdentifier), seen in the
// 0.4 log. Made here from whichever identification class this iOS has.
const IDS = ["SAElementIdentification", "SBSAElementIdentification", "SAUIElementIdentification", "SBSystemApertureElementIdentification", "SAElementIdentity"];
const ID_INITS = ["initWithClientIdentifier:elementIdentifier:", "initWithElementIdentifier:clientIdentifier:"];
let idMaker = undefined;
function identity(id) {
  if (idMaker === undefined) {
    idMaker = null;
    for (const n of IDS) { const c = cls(n); if (!c) continue;
      for (const s of ID_INITS) if (c.instancesRespondToSelector_(s)) { idMaker = { n, s }; break; }
      if (idMaker) break;
      tryDo("id map", () => { for (const l of String(c._shortMethodDescription()).split("\n").map(x => x.trim()).filter(x => /^[-+@]/.test(x)).slice(0, 30)) say("id class", n, l.slice(0, 180)); });
    }
    say("identity:", idMaker ? idMaker.n + " " + idMaker.s : "no class among " + IDS.join(" "));
  }
  if (!idMaker) return null;
  const o = cls(idMaker.n).alloc();
  return idMaker.s === ID_INITS[0] ? o.call(idMaker.s, "com.apext.betterisland", id) : o.call(idMaker.s, id, "com.apext.betterisland");
}
function controller() {
  // Elements are registered with the island's coordinator (UIApplication -systemApertureCoordinator), which lays them out;
  // the controller below it takes them but never shows them (0.4.x).
  const app = cls("UIApplication").sharedApplication();
  if (responds(app, "systemApertureCoordinator")) { const c = app.systemApertureCoordinator(); if (responds(c, "registerElement:")) return c; }
  say("no coordinator, trying the controller");
  let o = app;
  for (const s of ["windowSceneManager", "embeddedDisplayWindowScene", "systemApertureController"]) { if (!responds(o, s)) { say("no", s); return null; } o = o.call(s); }
  return responds(o, "registerElement:") ? o : null;
}
const fmtWidth = [0, 0, 0];
function appIcon(bundle, pt) {
  const I = cls("UIImage"), sel = "_applicationIconImageForBundleIdentifier:format:scale:";
  if (!bundle || !responds(I, sel)) return I.systemImageNamed_("bell.fill");
  const scale = Number(cls("UIScreen").mainScreen().scale()) || 3;
  if (fmtWidth[0] + fmtWidth[1] + fmtWidth[2] < 1) { for (let f = 0; f <= 2; f++) tryDo("icon size", () => { const im = I.call(sel, bundle, f, scale); if (im) fmtWidth[f] = Number(im.size()[0]); }); say("icon formats", fmtWidth.join(" ")); }
  let best = -1, largest = 0;
  for (let f = 0; f <= 2; f++) { if (fmtWidth[f] > fmtWidth[largest]) largest = f; if (fmtWidth[f] >= pt && (best < 0 || fmtWidth[f] < fmtWidth[best])) best = f; }
  return I.call(sel, bundle, best >= 0 ? best : largest, scale) || I.systemImageNamed_("bell.fill");
}
function hide() {
  const h = shown; shown = null; if (!h) return;
  tryDo("large off", () => { if (h.large && responds(h.large, "invalidate")) h.large.invalidate(); });
  tryDo("hide", () => {
    if (h.token && responds(h.token, "invalidateWithReason:")) h.token.invalidateWithReason_("BDI");
    else if (h.token && responds(h.token, "invalidate")) h.token.invalidate();
    else if (responds(h.ctl, "relinquishElement:forReason:")) h.ctl.relinquishElement_forReason_(h.el, "BDI");
    say("hidden");
  });
}
function elementState(el) {
  const out = [];
  for (const k of ["layoutMode", "preferredLayoutMode", "isSuppressed", "isUrgent", "isProminent", "isPreviewing", "isExpanding"]) if (responds(el, k)) out.push(k + "=" + String(el.call(k)));
  for (const k of ["elementHost", "layoutHost", "platformElementHost", "alertHost"]) if (responds(el, k)) { const h = el.call(k); out.push(k + "=" + (h ? String(h.class()) : "nil")); }
  return out.join(" ");
}
// Large: the element's alert host is asked to prefer layout mode 3 (SAUILayoutModePreference), with the change reason its
// current preference already carries. The host exists only once the coordinator has taken the element, so it is waited for.
function openLarge(el, n) {
  const host = responds(el, "alertHost") ? el.alertHost() : null;
  if (!host) { if (n < 15) after(0.05, () => tryDo("large", () => openLarge(el, n + 1))); else say("large: no alert host"); return; }
  const cur = responds(host, "layoutModePreference") ? host.layoutModePreference() : null;
  const reason = cur && responds(cur, "layoutModeChangeReason") ? Number(cur.layoutModeChangeReason()) : -1;
  const P = cls("SAUILayoutModePreference");
  if (!P || reason < 0 || !responds(host, "_updatePreferredLayoutModeAssertionWithPreference:")) { say("large: cannot ask (reason", reason, ")"); return; }
  const want = P.alloc().initWithPreferredLayoutMode_reason_(3, reason);
  if (shown && shown.el === el) shown.large = host._updatePreferredLayoutModeAssertionWithPreference_(want);
  say("large: asked, reason", reason);
}
function appName(bundle) {
  const P = cls("LSApplicationProxy"), p = bundle && P ? P.applicationProxyForIdentifier_(bundle) : null;
  const n = p && responds(p, "localizedName") ? p.localizedName() : null;
  return n ? String(n) : String(bundle || "");
}
// The banner is kept (SpringBoard's queue goes on) but not seen while ours shows.
function hideBanner(p, hide) { tryDo("banner alpha", () => { const v = responds(p, "view") ? p.view() : null; if (v) v.setAlpha_(hide ? 0 : 1); }); }
function watchMode(el, trail, n) {
  if (!shown || shown.el !== el || n > 80 || !trailInfo) return;
  const m = responds(el, "layoutMode") ? Number(el.layoutMode()) : 0;
  if (m !== shown.lastMode && (m === 2 || m === 3)) {
    shown.lastMode = m;
    tryDo("trail", () => trailInfo.trail.swapInText_textColor_(m === 3 ? trailInfo.now : trailInfo.name, m === 3 ? trailInfo.grey : trailInfo.white));
  }
  after(0.1, () => watchMode(el, trail, n + 1));
}
function show(n) {
  const sel = findInit(), ctl = controller(); if (!sel || !ctl) { say("cannot show: init", sel, "controller", !!ctl); return false; }
  hide();
  const T = cls("SBUISystemApertureTextContentProvider"), IP = cls("SBUISystemApertureImageContentProvider");
  const cp = cls("SBUISystemApertureContentProvider").alloc().init();
  // The image providers draw the image at its own size, so the icon is taken in the app icon format closest to the wanted
  // points: a small one for compact and minimal, a large one for the expanded island. Sizes and fonts: small, as the system's.
  const C = cls("UIColor"), F = cls("UIFont"), white = C.whiteColor(), faded = C.colorWithWhite_alpha_(1, 0.7), grey = C.colorWithWhite_alpha_(1, 0.5);
  const big = onOff("big", true), name = appName(n.app);
  const iconS = appIcon(n.app, number("iconSmall", 16, 32, 20)), iconB = appIcon(n.app, number("iconBig", 24, 56, 30));
  cp.setLeadingContentViewProvider_(IP.alloc().initWithImage_(big ? iconB : iconS));
  cp.setMinimalContentViewProvider_(IP.alloc().initWithImage_(iconS));
  const text3 = (t, f, c, lines) => { const x = T.alloc().initWithText_style_font_textColor_(String(t), 0, f, c); if (lines !== 1 && responds(x, "setNumberOfLines:")) x.setNumberOfLines_(lines); return x; };
  const semibold = sz => F.systemFontOfSize_weight_(sz, 0.3), regular = sz => F.systemFontOfSize_(sz);
  const tSize = number("titleSize", 12, 20, 14), bSize = number("bodySize", 11, 18, 13), nowText = String(pref("nowText") || "now");
  const shortName = name.length > 10 ? name.slice(0, 9) + "…" : name;
  // opening large, the time text comes at once: the name would show while the island grows
  const trail = text3(big ? nowText : shortName, semibold(bSize), big ? grey : white, 1);
  cp.setTrailingContentViewProvider_(trail);
  cp.setPrimaryContentViewProvider_(text3(String(n.title || name).slice(0, 60), semibold(tSize), white, 1));
  cp.setSecondaryContentViewProvider_(text3(String(n.message || " ").replace(/\s*\n+\s*/g, " ").slice(0, 160), regular(bSize), faded, 2));
  trailInfo = { trail, name: shortName, now: nowText, white, grey };
  const id = "com.apext.betterisland." + (++serial), E = cls(ELEMENT).alloc();
  const el = sel === "initWithClientIdentifier:elementIdentifier:contentProvider:" ? E.call(sel, "com.apext.betterisland", id, cp)
           : sel === "initWithIdentifier:clientIdentifier:contentProvider:" ? E.call(sel, id, "com.apext.betterisland", cp)
           : sel === "initWithContentProvider:elementIdentifier:" ? E.call(sel, cp, id)
           : sel === "initWithContentProvider:" ? E.call(sel, cp) : (() => { const ident = identity(id); if (!ident) return null; return E.call(sel, ident, cp); })();
  if (!el) { say("element init returned nil"); return false; }
  if (responds(el, "setMinimumSupportedLayoutMode:")) el.setMinimumSupportedLayoutMode_(1);
  if (responds(el, "setMaximumSupportedLayoutMode:")) el.setMaximumSupportedLayoutMode_(3);
  if (responds(el, "setPreferredLayoutMode:")) el.setPreferredLayoutMode_(2);
  // 0.4.1: registered and given an assertion, but never on screen. Alerts of SpringBoard ask to be seen: urgent and prominent.
  if (responds(el, "setUrgent:")) el.setUrgent_(true);
  if (responds(el, "setProminent:")) el.setProminent_(true);
  const token = ctl.registerElement_(el);
  // 0.4.2: hosted (elementHost, layoutHost and alertHost are set) but layoutMode stays 0. The host decides the mode when it is
  // told the element's preference changed: its invalidate / update methods that take the element or nothing are called.
  if (onOff("big", true)) openLarge(el, 0);
  watchMode(el, trail, 0);
  for (const t of [0.5, 1.5]) after(t, () => tryDo("state", () => say("state after", t, "s:", elementState(el))));
  shown = { el, ctl, token }; const me = shown;
  say("shown:", text, "token", token ? String(token.class()) : "nil");
  after(number("hold", 2, 10, 4), () => { if (shown === me) hide(); });
  return !!token;
}
const number = (k, lo, hi, d) => { const v = Number(pref(k)); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
let testWas = false;
function testCheck() {
  const t = notifyOn && onOff("test", false);
  if (t && !testWas) tryDo("test", () => show({ app: "com.apple.mobilephone", title: "Better Dynamic Island", message: "test" }));
  testWas = t;
}
function describeElement(e) {
  const out = [String(e.class())];
  for (const s of ["elementIdentifier", "clientIdentifier", "contentProvider", "preferredLayoutMode", "maximumLayoutMode"])
    if (responds(e, s)) tryDo(s, () => out.push(s + "=" + str(e.call(s))));
  return out.join(" ");
}

function hooks() {
  if (hooked) return; hooked = true;
  const D = "SBNotificationBannerDestination", S = "presentableWillAppearAsBanner:";
  if (cls(D) && cls(D).instancesRespondToSelector_(S)) hook(D, S, (self, orig, p) => {
    if (notifyOn) tryDo("banner", () => { const b = readBanner(self, p); say("banner", b ? JSON.stringify(b) : "no request for " + String(p.class())); if (b) { hideBanner(p, true); after(0, () => { if (!tryDo("show", () => show(b), false)) hideBanner(p, false); }); } });
    return orig();
  }); else say("no", D, S);
  const C = "SBSystemApertureController", R = "registerElement:";
  if (cls(C) && cls(C).instancesRespondToSelector_(R)) hook(C, R, (self, orig, e) => {
    if (notifyOn && elementsSeen++ < 4) tryDo("element", () => {
      say("element registered:", describeElement(e));
      if (elementsSeen <= 3) tryDo("ivars", () => { for (const l of String(e._ivarDescription()).split("\n").slice(0, 25)) say("  ivar", l.trim().slice(0, 160)); });
    });
    return orig();
  }); else say("no", C, R);
}
function apply() { notifyOn = running && onOff("enabled", true) && onOff("notify", true); tryDo("hooks", hooks); if (!notifyOn) hide(); testCheck(); }
apply();
onPrefs(apply);
onSwitch(s => { running = s; apply(); });
say("notifications part started 0.5.2");

})();
onPrefs(() => { for (const f of BDI_PREFS) try { f(); } catch (e) { log("BDI: settings failed:", String(e)); } });
onSwitch(s => { for (const f of BDI_SWITCH) try { f(s); } catch (e) { log("BDI: switch failed:", String(e)); } });
