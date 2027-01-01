// Leave orientation changes and icon layout to SpringBoard.
function allowRotation(name, selector, transform) {
  let reported = false;
  try {
    hook(name, selector, (self, orig) => {
      const original = orig();
      const result = transform(original);
      if (!reported) {
        reported = true;
        log("HomeRotate", name, selector, original, "->", result);
      }
      return result;
    });
  } catch (error) {
    log("HomeRotate", name, selector, String(error));
  }
}

allowRotation("SBHomeScreenViewController", "shouldAutorotate", () => true);
// UIInterfaceOrientationMaskLandscapeLeft | LandscapeRight
allowRotation("SBHomeScreenViewController", "supportedInterfaceOrientations",
  mask => Number(mask) | 0x18);

// Only override explicit Home Screen policy getters present on this build.
function inspect(name) {
  try {
    const type = cls(name);
    if (!type) {
      log("HomeRotate missing", name);
      return;
    }
    const methods = String(type._shortMethodDescription()).split("\n")
      .filter(line => /orient|rotat|landscape/i.test(line));
    for (const line of methods) {
      log("HomeRotate API", name, line.trim());
      const match = line.trim().match(/^-\s*\(BOOL\)\s*(homeScreenSupportsRotation|supportsHomeScreenRotation|allowsHomeScreenRotation|isHomeScreenRotationEnabled|allowsRotation|supportsRotation)\s*;/);
      if (!match) continue;
      if (name === "SpringBoard" && !/HomeScreen/i.test(match[1])) continue;
      allowRotation(name, match[1], () => true);
    }
  } catch (error) {
    log("HomeRotate inspect", name, String(error));
  }
}

["SpringBoard", "SBHomeScreenController", "SBHomeScreenViewController",
 "SBIconController", "SBRootFolderController", "SBRootFolderControllerConfiguration",
 "SBHomeScreenWindow", "SBHomeScreenManager"].forEach(inspect);

const device = cls("UIDevice").currentDevice();
const app = cls("UIApplication").sharedApplication();
let previous = "";
function sample() {
  const state = [];
  for (const read of [() => device.orientation(), () => app.statusBarOrientation()]) {
    try { state.push(String(read())); }
    catch (error) { state.push(String(error)); }
  }
  const stamp = state.join("/");
  if (stamp !== previous) log("HomeRotate device/interface", stamp);
  previous = stamp;
}

let stop = null;
function monitor(enabled) {
  if (stop) stop();
  stop = null;
  if (!enabled) return;
  previous = "";
  sample();
  let remaining = 240;
  stop = every(0.5, () => {
    sample();
    if (--remaining === 0) monitor(false);
  });
}
onSwitch(monitor);
monitor(true);
