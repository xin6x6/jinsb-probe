// iPad Dock Plus for jinsb (iOS 27). Based on iPad Dock 0.3 by Lumid (https://repo.ya-ebal.mom/, package local.ipaddock),
// which is derived from iPad Dock of Larp (AGPL-3.0; Cyanide by kolbicz, floating dock by Banana). This file is AGPL-3.0 as
// well: see LICENSE in this tweak's folder and https://github.com/xin6x6/jinsb-probe.
// Changes (ApexT): an option to remove the App Library page (after Cyanide's Disable App Library), a folder / Dock trace, and an
// fix that holds back the Dock SpringBoard presents while a folder comes back after an app closes (the folder shift).
// Lumid's code below is unchanged except where marked "ApexT".
// iPad Dock for jinsb (iOS 27), after iPad Dock of Larp (AGPL-3.0; Cyanide by kolbicz, floating dock by Banana): SpringBoard's own
// floating Dock of the iPad with recent apps and the App Library, on an iPhone. The steps are Larp's, in Larp's order.
const CTL = "SBFloatingDockController", KEY = "SBAppLibraryInDockEnabled";
const say = (...a) => log("iPadDock:", ...a);
const attempt = (what, fn, otherwise) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return otherwise; } };
const flag = (key, d) => { const v = pref(key); return v === null || v === undefined ? d : !!v; };
const can = (o, sel) => !!o && !!o.respondsToSelector_(sel);
const get = (o, sel) => can(o, sel) ? o.call(sel) : null;
let set = {}, active = true, gates = null, state = null, tries = 0, control = null, missing = "";
function readSettings() { set = { on: flag("enabled", true), recent: flag("recent", true), library: flag("library", true), hidePage: flag("hidePage", true), keepDown: false, hold: parseFloat(String(pref("holdDelay") || "0.8")) || 0.8, alphaHide: flag("alphaHide", true), trace: flag("trace", false) }; }   // ApexT: three more
const defaults = () => cls("NSUserDefaults").call("standardUserDefaults");
function gate(on) {
  if (!gates) { if (!on) return; const c = cls(CTL); gates = ["isFloatingDockSupported", "isFloatingDockUtilitiesSupported"].filter(s => can(c, s)).map(s => always("+" + CTL, s, 1)).filter(Boolean); if (!gates.length) throw new Error("no gate"); }
  for (const g of gates) g(on);
}
function scene() {
  const app = cls("UIApplication").sharedApplication();
  for (const s of app.connectedScenes().allObjects()) if (can(s, "isMainDisplayWindowScene") && s.isMainDisplayWindowScene() && can(s, "homeScreenController")) return s; return null;
}
function context(s) { for (const sel of ["_abstractWindowSceneDelegate", "delegate"]) { const c = get(get(s, sel), "_sbWindowSceneContext"); if (can(c, "setFloatingDockController:")) return c; } return null; }
function stock() {
  const icons = cls("SBIconController").sharedInstance(), manager = get(icons, "iconManager"), list = get(get(manager, "rootFolderController"), "dockListView") || get(manager, "dockListView") || get(icons, "dockListView");
  return get(list, "superview");
}
function create(home, s) {
  const icons = cls("SBIconController").sharedInstance();
  for (const maker of [icons, home]) for (const sel of ["createFloatingDockControllerIfSupportedForWindowScene:", "createFloatingDockControllerForWindowScene:"]) if (can(maker, sel)) { const c = maker.call(sel, s); if (c) return c; }
  const init = "initWithWindowScene:homeScreenContextProvider:applicationController:";
  const apps = get(home, "applicationController") || get(cls("SBApplicationController"), "sharedInstance"); say("making it by hand:", "init", cls(CTL).instancesRespondToSelector_(init), "home", !!home, "apps", !!apps);
  if (!home || !apps || !cls(CTL).instancesRespondToSelector_(init)) return null; const c = cls(CTL).alloc().call(init, s, home, apps); if (!c) return null;
  for (const [sel, ...a] of [["_configureFloatingDockController:forWindowScene:", c, s], ["updateHomeScreenTraitOverridesForWindowScene:", s]]) if (can(home, sel)) home.call(sel, ...a); else say("no", sel); const more = get(home, "additionalFloatingDockControllers"); if (can(more, "addObject:")) more.call("addObject:", c); return c;
}
const dockOf = c => get(c, "floatingDockViewController") || get(c, "viewController");
function library(home, s, ctx) {                                  // the App Library as a sheet, for the Dock's last icon
  const wire = m => { const dock = dockOf(control), lib = get(m, "libraryViewController"); if (lib && can(dock, "configureForPresentingLibraryViewController:")) dock.call("configureForPresentingLibraryViewController:", lib); return true; };
  const have = get(ctx, "modalLibraryController") || get(s, "modalLibraryController"); if (have) return wire(have); if (!can(ctx, "setModalLibraryController:")) return false;
  const maker = [cls("SBIconController").sharedInstance(), home].find(m => can(m, "createModalLibraryControllerForWindowScene:")); if (!maker) return false;
  const g = cls("SBSystemGestureManager"); if (!g || !g.instancesRespondToSelector_("addGestureRecognizer:withType:")) return false;
  const still = always("SBSystemGestureManager", "addGestureRecognizer:withType:", 0); let m = null;    // its gesture is taken already: adding it twice would end SpringBoard
  try { m = maker.call("createModalLibraryControllerForWindowScene:", s); } finally { still(false); }
  if (!m) return false; ctx.call("setModalLibraryController:", m); return wire(m);
}
function options() {
  if (state) attempt("iPhone Dock", () => { const want = set.alphaHide; if (want !== !state.old.isHidden()) hideStock(state.old, true); });
  const dock = dockOf(state.controller); if (!dock) return; const side = get(dock, "suggestionsViewController"), model = get(side, "suggestionsModel") || get(dock, "suggestionsModel"), d = get(model, "floatingDockDefaults");
  if (can(d, "setRecentsEnabled:")) d.call("setRecentsEnabled:", set.recent); if (can(d, "setAppLibraryEnabled:")) d.call("setAppLibraryEnabled:", set.library); if (can(model, "_reloadRecentsAndSuggestions")) model.call("_reloadRecentsAndSuggestions");
  const lib = set.library && state.library; if (can(dock, "setLibraryPodIconEnabled:")) dock.call("setLibraryPodIconEnabled:", lib); if (lib && can(dock, "_rebuildLibraryPodIcon")) dock.call("_rebuildLibraryPodIcon"); if (can(dock, "setLibraryPodIconVisible:")) dock.call("setLibraryPodIconVisible:", lib);
  if (can(dock, "_resizeDockForChangedNumberOfIconsAnimated:")) dock.call("_resizeDockForChangedNumberOfIconsAnimated:", false); if (can(dock, "layoutUserControlledIconListsWithAnimationType:forceRelayout:")) dock.call("layoutUserControlledIconListsWithAnimationType:forceRelayout:", 0, true);
}
function apply() {
  if (state) { options(); return true; } const s = scene(), ctx = context(s), old = attempt("stock dock", stock, null);
  if (!s || !ctx || !old) { const now = "scene " + !!s + ", context " + !!ctx + ", stock Dock " + !!old; if (now !== missing) { missing = now; say("not yet:", now); } return false; }
  if (++tries > 3) { say("gave up"); return true; } gate(true); const d = defaults(), had = !!d.call("boolForKey:", KEY), before = get(ctx, "floatingDockController"), home = s.homeScreenController();
  if (set.library && !had) d.call("setBool:forKey:", true, KEY);
  const c = before || control || create(home, s); if (!c) { gate(false); if (!had) d.call("setBool:forKey:", false, KEY); say("no Dock controller on this iOS"); return true; }
  control = c; if (!before) ctx.call("setFloatingDockController:", c); const mine = !!before && (old.isHidden() || Number(old.alpha()) < 0.01);   // (made by an earlier run: SpringBoard keeps the Dock when jinsb is closed)
  state = { controller: c, ctx, old, had: had && !mine, before: mine ? null : before, library: attempt("App Library", () => library(home, s, ctx), false) };
  hideStock(old, true); const w = get(c, "floatingDockWindow"); if (w) { w.call("setHidden:", false); }
  options(); old.setNeedsLayout(); const now = state; for (const t of [1, 3]) after(t, () => attempt("layout", () => { if (state === now) { options(); shown(t); } })); say("on, App Library", state.library, "recents", set.recent); return true;
}
// Made while the home screen is already in view, the Dock can stay below the edge: it is asked to come up, and if it has no view the old one returns.
function shown(t) {
  const c = state.controller, dock = dockOf(c), w = get(c, "floatingDockWindow"), v = get(dock, "dockView") || get(dock, "view"), up = can(c, "isFloatingDockPresented") ? !!c.isFloatingDockPresented() : null, r = v && w ? v.call("convertRect:toView:", v.bounds(), null) : null;
  say("after", t, "s: presented", up, "window", w ? (w.isHidden() ? "hidden" : "visible") + " " + w.bounds().map(Math.round).join(",") : "none", "Dock", r ? r.map(Math.round).join(",") : "no view", "below the edge", get(dock, "dockOffscreenProgress"));
  if (!v) { if (t > 2) { say("no Dock appeared, the old one is back"); restore(); } return; }
  const up2 = "presentFloatingDockIfDismissedAnimated:completionHandler:"; if (up === false && atHome() && can(c, up2)) { c.call(up2, true, null); say("asked it to come up"); }
}
function atHome() { const app = cls("UIApplication").sharedApplication(); return !get(app, "_accessibilityFrontMostApplication"); }
// ApexT: the iPhone Dock stays in place under the floating one. Hidden (Lumid's way), a folder that sits in the Dock comes back
// from an app at the wrong place (only Dock folders shift, user test 0.4; their icon views are in this hidden Dock, probe 0.5).
// Invisible instead (alpha 0: still laid out, still not touchable) is the experiment.
function hideStock(old, hide) {
  if (hide && set.alphaHide) { old.call("setHidden:", false); old.call("setAlpha:", 0); say("iPhone Dock: invisible (alpha 0)"); }
  else if (hide) { old.call("setAlpha:", 1); old.call("setHidden:", true); say("iPhone Dock: hidden"); }
  else { old.call("setAlpha:", 1); old.call("setHidden:", false); }
}
function restore() {
  if (!state) return; const s = state; state = null; tries = 0;
  attempt("old dock", () => { s.ctx.call("setFloatingDockController:", s.before); hideStock(s.old, false); s.old.setNeedsLayout(); }); attempt("window", () => { const w = get(s.controller, "floatingDockWindow"); if (w) w.call("setHidden:", true); });
  attempt("defaults", () => { if (!s.had) defaults().call("setBool:forKey:", false, KEY); }); attempt("gate", () => gate(false)); say("off");
}
function boot() {
  if (typeof always !== "function") { say("this jinsb is too old: the iPad Dock needs jinsb 2.0 or newer. Nothing was changed."); return true; }
  if (!cls("UIApplication") || !cls("SBIconController")) return false; if (!cls(CTL)) { say("no", CTL); return true; }
  readSettings(); page(active && set.on && set.hidePage); tracing(active && set.trace); if (!active || !set.on) { restore(); return true; } return apply();   // ApexT: page, tracing
}

// ---- ApexT additions ----
const T0 = Date.now(), ms = () => String(Date.now() - T0).padStart(7);

// The App Library page past the last home screen. Preferred: SpringBoard's own answers about the trailing page (reversible, as
// Cyanide does on iOS 17). Otherwise the trailing page controllers are emptied, as Cyanide does from iOS 18 on; that way back
// needs a respring.
let pageGates = null, pageEmptied = false;
function rootParts() {
  const m = get(cls("SBIconController").sharedInstance(), "iconManager"), rfc = get(m, "rootFolderController");
  return { rfc, rfv: get(rfc, "rootFolderView") || get(rfc, "folderView") };
}
function relayout(p) { attempt("page layout", () => { for (const v of [get(p.rfc, "view"), p.rfv]) if (v) v.setNeedsLayout(); }); }
function page(hide) {
  // iOS 27 (probe 2027-01-01): SBRootFolderView -trailingCustomPageCount is the number of pages past the last home screen (the
  // App Library). Answering 0 hides it; turning the answer off brings it back. The controllers themselves are left alone.
  if (pageGates === null && hide) {
    const v = cls("SBRootFolderView"), sel = "trailingCustomPageCount";
    pageGates = v && v.instancesRespondToSelector_(sel) ? [always("SBRootFolderView", sel, 0)].filter(Boolean) : [];
    say("App Library page:", pageGates.length ? "hidden by answering 0 to " + sel : "no " + sel + " on this iOS, left as it is");
  }
  if (!pageGates || !pageGates.length) return;
  for (const g of pageGates) g(hide);
  relayout(rootParts());
}

// Present / dismiss of the floating Dock, with a timestamp; and, if asked, the Dock coming up without animation.
let hooksDone = false, bypass = false, held = 0, lastOpen = 0;
// When a folder was last seen open (checked every 0.2 s while the fix is on).
// "pending": a folder has been open since the Dock last came up and stayed up. Coming back from an app opened in a folder,
// SpringBoard presents the Dock and then brings the folder back (seen in the 0.3.1 trace and the 17:23 recording: the folder sits
// lower while the Dock is up). A present while pending is held back and made only if the folder has not come back by then.
let seenOpen = 0, pending = false;
function watchFolder() {
  if (!set.keepDown) return;
  if (folderOpen() === true) { pending = true; lastOpen = Date.now(); if (seenOpen++ === 0) say("fix: folder watch works, saw a folder open"); }
}
every(0.25, () => attempt("folder watch", watchFolder));
const PRESENT = "presentFloatingDockIfDismissedAnimated:presentationSource:completionHandler:", DISMISS = "dismissFloatingDockIfPresentedAnimated:completionHandler:";
function hooks() {
  if (hooksDone) return; hooksDone = true;
  const c = cls(CTL);
  if (c && c.instancesRespondToSelector_(PRESENT)) attempt("present hook", () => hook(CTL, PRESENT, (self, orig, animated, source, handler) => {
    // Seen in the 0.2.1 trace: coming back from an app opened in a folder, SpringBoard briefly reports no open folder, presents the
    // Dock, then brings the folder back and dismisses the Dock again, about a second later. So a present that comes while a folder
    // was open moments ago is held back and made only if the folder has not come back by then.
    const hold = set.keepDown && !bypass && !handler && pending;
    if (set.trace) say(ms(), "Dock present animated", animated, "source", source, "folder open", folderOpen(), "pending", pending, hold ? "-> held " + set.hold + " s" : "");
    if (!hold) return orig();
    const mine = ++held;
    after(set.hold, () => attempt("held present", () => {
      if (mine !== held) return;
      if (folderOpen() === true) { if (set.trace) say(ms(), "held present: the folder came back -> dropped"); return; }
      bypass = true; try { self.call(PRESENT, animated, source, null); } finally { bypass = false; }
      // While an app is in front the Dock does not come up: then the folder may still come back later, so stay pending.
      after(0.4, () => attempt("held check", () => {
        const up = can(self, "isFloatingDockPresented") && !!self.isFloatingDockPresented();
        if (up) pending = false;
        if (set.trace) say(ms(), "held present made, Dock up", up, up ? "" : "(an app is in front: still pending)");
      }));
    }));
  }));
  if (c && c.instancesRespondToSelector_(DISMISS)) attempt("dismiss hook", () => hook(CTL, DISMISS, (self, orig, animated, handler) => {
    if (set.trace) say(ms(), "Dock dismiss animated", animated);
    return orig();
  }));
}

// Whether a folder is open on the home screen (nil-safe; null when this iOS answers neither way).
function folderOpen() {
  const m = get(cls("SBIconController").sharedInstance(), "iconManager");
  if (can(m, "hasOpenFolder")) return !!m.hasOpenFolder();
  const rfc = get(m, "rootFolderController");
  if (can(rfc, "innerFolderController")) return !!rfc.innerFolderController();
  return null;
}

// A trace of the folder's place on screen, the Dock and the front app, written when it changes (folder views looked up on every tick).
const FOLDER_CLASSES = ["SBFloatyFolderView", "SBFolderContainerView", "SBFolderView"];
let traceStop = null, tick = 0, folders = [], lastState = "";
function rect(v) { const r = v.call("convertRect:toView:", v.bounds(), null); return r.map(n => Math.round(n)).join(","); }
// Only SpringBoard's long-lived objects: folder views were read here before, and one freed between two calls ended SpringBoard
// (EXC_BAD_ACCESS in object_getClass, 17:07 and 17:19 on 2027-01-01).
function traceTick() {
  const c = state && state.controller, dock = c && dockOf(c);
  const parts = ["folder open " + folderOpen()];
  if (c) parts.push("dock presented " + (can(c, "isFloatingDockPresented") ? !!c.isFloatingDockPresented() : "?") + " offscreen " + get(dock, "dockOffscreenProgress"));
  const now = parts.join(" | ");
  if (now !== lastState) { lastState = now; say(ms(), now); }
}
function tracing(on) {
  if (on && !traceStop) { hooks(); attempt("dock probe", dockProbe); attempt("lookup hooks", lookupHook); say("trace on: open a folder, open an app from it, close the app, then export the log"); traceStop = every(0.25, () => attempt("trace", traceTick)); }
  if (!on && traceStop) { traceStop(); traceStop = null; say("trace off"); }
}


// The shift happens only for a folder that sits in the Dock (user test, 0.4). Where does SpringBoard think that folder's icon is?
// Logged: the icon views of the hidden stock Dock and of the floating Dock with their place on screen, and, while the trace is on,
// which icon view SpringBoard asks for (icon, location, the view it got and where that view is).
const ICONVIEW_SELS = ["iconViewForIcon:location:", "firstIconViewForIcon:", "bestIconViewForIcon:", "firstIconViewForIcon:inLocations:", "iconViewForIcon:inLocations:", "firstIconViewForIcon:options:"];
function iconViewsIn(list) {
  const out = [];
  if (!list) return out;
  for (const v of list.subviews()) if (can(v, "icon")) out.push(v);
  return out;
}
function describe(v) {
  const icon = get(v, "icon");
  return String(v.class()) + " " + attempt("id", () => String(icon.nodeIdentifier()), "?") + " @" + attempt("rect", () => rect(v), "?") + (v.isHidden() ? " hidden" : "") + " loc " + attempt("loc", () => String(get(v, "location")), "?");
}
let dockProbed = false;
function dockProbe() {
  if (dockProbed) return; dockProbed = true;
  const icons = cls("SBIconController").sharedInstance(), m = get(icons, "iconManager"), rfc = get(m, "rootFolderController");
  const stockList = get(rfc, "dockListView") || get(m, "dockListView");
  say("dock probe: stock Dock list", stockList ? String(stockList.class()) + " @" + rect(stockList) : "none");
  for (const v of iconViewsIn(stockList)) say("dock probe:  stock", describe(v));
  const dock = state && dockOf(state.controller);
  let fl = null;
  for (const sel of ["userIconListView", "dockListView", "iconListView"]) { fl = get(dock, sel); if (fl) { say("dock probe: floating Dock list via", sel, String(fl.class()), "@" + rect(fl)); break; } }
  if (!fl) {
    say("dock probe: no floating Dock list found; list-view methods of", dock ? String(dock.class()) : "no Dock controller", ":");
    if (dock) attempt("list methods", () => { for (const x of String(dock.class()._shortMethodDescription()).split("\n").filter(x => /listview|iconlist/i.test(x)).slice(0, 25)) say("dock probe:   ", x.trim().slice(0, 150)); });
  }
  for (const v of iconViewsIn(fl)) say("dock probe:  floating", describe(v));
  for (const [n, o] of [["SBHIconManager", m], ["SBIconController", icons]]) say("dock probe:", n, "has", ICONVIEW_SELS.filter(x => can(o, x)).join(", ") || "none of the icon-view lookups");
}
let lookups = 0, lookupHooks = false;
function lookupHook() {
  if (lookupHooks) return; lookupHooks = true;
  const m = get(cls("SBIconController").sharedInstance(), "iconManager"); if (!m) return;
  const n = String(m.class());
  for (const sel of ["iconViewForIcon:location:", "firstIconViewForIcon:", "bestIconViewForIcon:"]) {
    if (!can(m, sel)) continue;
    attempt("lookup hook " + sel, () => hook(n, sel, (self, orig, icon, where) => {
      const r = orig();
      if (set.trace && lookups < 80) {
        const id = attempt("icon id", () => String(icon.nodeIdentifier()), "?");
        if (/folder/i.test(id)) { lookups++; say(ms(), "lookup", sel, id, sel.indexOf("location") > 0 ? "at " + String(where) : "", "->", r ? attempt("lookup view", () => describe(r), "?") : "nil"); }
      }
      return r;
    }));
  }
}

let errors = 0; const tryBoot = () => { try { return boot(); } catch (e) { say("start failed:", String(e)); return ++errors >= 4; } };        // (an error is tried again, three times)
function begin() { if (!tryBoot()) { say("waiting for the home screen"); const stop = every(3, () => { if (tryBoot()) stop(); }); } }
const again = () => { errors = 0; begin(); };
attempt("hooks", hooks); begin(); onPrefs(() => attempt("settings", again)); onSwitch(on => { active = on; attempt("switch", again); });
