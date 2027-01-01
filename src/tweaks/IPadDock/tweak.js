// iPad Dock for jinsb (iOS 27), by Lumid, from https://repo.ya-ebal.mom/ (package local.ipaddock 0.3).
// Derived from iPad Dock of Larp (AGPL-3.0; Cyanide by kolbicz, floating dock by Banana), so this file is AGPL-3.0 as well:
// see LICENSE in this tweak's folder and https://github.com/xin6x6/jinsb-probe. It is published here as plain source.
// Changes in 0.3.1 (ApexT): optional pause of the gates while an app is in front, optional skip of the open-folder Dock
// assertion (dropped again in 0.3.3: it closes the open folder), and an optional state trace, all off by default, to track down the shifted folder / jumping status bar after an
// app is opened from a folder. The rest is unchanged.
// iPad Dock for jinsb (iOS 27), after iPad Dock of Larp (AGPL-3.0; Cyanide by kolbicz, floating dock by Banana): SpringBoard's own
// floating Dock of the iPad with recent apps and the App Library, on an iPhone. The steps are Larp's, in Larp's order.
const CTL = "SBFloatingDockController", KEY = "SBAppLibraryInDockEnabled";
const say = (...a) => log("iPadDock:", ...a);
const attempt = (what, fn, otherwise) => { try { return fn(); } catch (e) { say(what, "failed:", String(e)); return otherwise; } };
const flag = (key, d) => { const v = pref(key); return v === null || v === undefined ? d : !!v; };
const can = (o, sel) => !!o && !!o.respondsToSelector_(sel);
const get = (o, sel) => can(o, sel) ? o.call(sel) : null;
let set = {}, active = true, gates = null, state = null, tries = 0, control = null, missing = "";
let watcher = null, paused = false, lastHome = true, lastLine = "", lines = 0, probed = false, warned = false, hooked = false, t0 = Date.now();
function readSettings() { set = { on: flag("enabled", true), recent: flag("recent", true), library: flag("library", true), pause: flag("pause", false), trace: flag("trace", false) }; }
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
  control = c; if (!before) ctx.call("setFloatingDockController:", c); const mine = !!before && old.isHidden();   // (made by an earlier run: SpringBoard keeps the Dock when jinsb is closed)
  state = { controller: c, ctx, old, had: had && !mine, before: mine ? null : before, library: attempt("App Library", () => library(home, s, ctx), false) };
  old.call("setHidden:", true); const w = get(c, "floatingDockWindow"); if (w) { w.call("setHidden:", false); }
  options(); old.setNeedsLayout(); startWatch(); const now = state; for (const t of [1, 3]) after(t, () => attempt("layout", () => { if (state === now) { options(); shown(t); } })); say("on, App Library", state.library, "recents", set.recent); return true;
}
// Made while the home screen is already in view, the Dock can stay below the edge: it is asked to come up, and if it has no view the old one returns.
function shown(t) {
  const c = state.controller, dock = dockOf(c), w = get(c, "floatingDockWindow"), v = get(dock, "dockView") || get(dock, "view"), up = can(c, "isFloatingDockPresented") ? !!c.isFloatingDockPresented() : null, r = v && w ? v.call("convertRect:toView:", v.bounds(), null) : null;
  say("after", t, "s: presented", up, "window", w ? (w.isHidden() ? "hidden" : "visible") + " " + w.bounds().map(Math.round).join(",") : "none", "Dock", r ? r.map(Math.round).join(",") : "no view", "below the edge", get(dock, "dockOffscreenProgress"));
  if (!v) { if (t > 2) { say("no Dock appeared, the old one is back"); restore(); } return; }
  const up2 = "presentFloatingDockIfDismissedAnimated:completionHandler:"; if (up === false && atHome() && can(c, up2)) { c.call(up2, true, null); say("asked it to come up"); }
}
function atHome() { const app = cls("UIApplication").sharedApplication(); return !get(app, "_accessibilityFrontMostApplication"); }
function restore() {
  if (!state) { stopWatch(); return; } const s = state; state = null; tries = 0; stopWatch();
  attempt("old dock", () => { s.ctx.call("setFloatingDockController:", s.before); s.old.call("setHidden:", false); s.old.setNeedsLayout(); }); attempt("window", () => { const w = get(s.controller, "floatingDockWindow"); if (w) w.call("setHidden:", true); });
  attempt("defaults", () => { if (!s.had) defaults().call("setBool:forKey:", false, KEY); }); attempt("gate", () => gate(false)); say("off");
}
function boot() {
  if (typeof always !== "function") { say("this jinsb is too old: the iPad Dock needs jinsb 2.0 or newer. Nothing was changed."); return true; }
  if (!cls("UIApplication") || !cls("SBIconController")) return false; if (!cls(CTL)) { say("no", CTL); return true; }
  readSettings(); if (!active || !set.on) { restore(); return true; } return apply();
}
let errors = 0; const tryBoot = () => { try { return boot(); } catch (e) { say("start failed:", String(e)); return ++errors >= 4; } };        // (an error is tried again, three times)
function begin() { if (!tryBoot()) { say("waiting for the home screen"); const stop = every(3, () => { if (tryBoot()) stop(); }); } }
const again = () => { errors = 0; begin(); };
begin(); onPrefs(() => attempt("settings", again)); onSwitch(on => { active = on; attempt("switch", again); });

// ---- 0.3.3: bug hunt for "open a folder, open an app: the folder is shifted down and the status bar keeps moving" ----
const stamp = () => ((Date.now() - t0) / 1000).toFixed(2);
const grab = (name, fn) => { try { return fn(); } catch (e) { return "?"; } };
const rect = v => v ? v.frame().map(Math.round).join(",") : "-";
function probeFront() {                                   // which "front app" selectors exist on this iOS (read only)
  if (probed) return; probed = true;
  const app = cls("UIApplication").sharedApplication();
  for (const sel of ["_accessibilityFrontMostApplication", "frontMostApplication", "_frontMostApplication"]) say("probe UIApplication", sel, can(app, sel));
  const re = /front ?most|foreground|topapplication|isapplaunched|visible/i;
  for (const n of ["SBMainWorkspace", "SBWorkspace", "SBApplicationController", "SBSceneManagerCoordinator", "SBUIController", "SBIconController", "SBHomeScreenViewController"]) attempt("probe " + n, () => {
    const c = cls(n); if (!c) { say("probe", n, "missing"); return; }
    const lines = String(c._shortMethodDescription()).split("\n").filter(x => re.test(x)).map(x => x.trim().slice(0, 140));
    say("probe", n, lines.length, "matches"); for (const x of lines.slice(0, 12)) say("  ", x);
  });
}
function snapshot() {
  const c = state.controller, dock = dockOf(c), root = views("SBRootFolderView")[0], icons = cls("SBIconController").sharedInstance(), row = [];
  row.push("presented", grab("p", () => can(c, "isFloatingDockPresented") ? !!c.isFloatingDockPresented() : "?"), "dockOff", grab("d", () => get(dock, "dockOffscreenProgress")),
    "gates", paused ? "off" : "on", "openFolder", grab("f", () => get(icons, "hasOpenFolder")));
  if (root) row.push("rootOff", grab("r", () => get(root, "currentDockOffscreenFraction")), "root", grab("rf", () => rect(root)), "rootWin", grab("rw", () => rect(root.window())));
  for (const n of ["SBFloatyFolderView", "_UIStatusBar", "UIStatusBar_Modern", "SBFloatingDockView"]) { if (!cls(n)) continue; const v = views(n)[0]; if (v) row.push(n, grab(n, () => rect(v))); }
  grab("wins", () => { const ws = cls("UIApplication").sharedApplication().windows(); let i = 0; for (const w of ws) { if (i++ >= 8) break; row.push("w" + i, String(w.class()).replace(/^SB|Window$/g, ""), rect(w), Math.round(Number(w.windowLevel()))); } });
  return row.join(" ");
}
function follow() {
  if (!state) return;
  const home = atHome();
  if (home !== lastHome) { lastHome = home; say(home ? "home screen in front" : "an app is in front"); }
  if (set.pause && !home && !paused) { gate(false); paused = true; say("gates off while the app is open"); }
  else if (paused && (home || !set.pause)) { gate(true); paused = false; say("gates on again"); }
  if (set.trace && lines < 150) { const now = snapshot(); if (now !== lastLine) { lastLine = now; lines++; say("trace#" + lines, "t=" + stamp(), now); } }
}
// Who presents and dismisses the floating Dock, and when (the trace showed it flipping between presented and dismissed).
function hookEvents() {
  if (hooked) return; hooked = true;
  for (const sel of ["presentFloatingDockIfDismissedAnimated:presentationSource:completionHandler:", "presentFloatingDockIfDismissedAnimated:completionHandler:", "dismissFloatingDockIfPresentedAnimated:completionHandler:", "_configureFloatingDockBehaviorAssertionForOpenFolder:atLevel:"]) attempt("hook " + sel, () => {
    if (!cls(CTL).instancesRespondToSelector_(sel)) { say("no", sel); return; }
    hook(CTL, sel, (self, orig, ...args) => { if (set.trace && state) say("event t=" + stamp(), sel.split(":")[0], args.filter(a => typeof a !== "object" && typeof a !== "function").join(",")); return orig(); });
  });
}
function startWatch() { if (watcher) return; attempt("probe", probeFront); attempt("events", hookEvents); watcher = every(0.25, () => attempt("watch", follow)); }
function stopWatch() { if (watcher) { watcher(); watcher = null; } paused = false; lines = 0; lastLine = ""; }
