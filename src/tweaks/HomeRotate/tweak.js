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
allowRotation("SpringBoard", "homeScreenSupportsRotation", () => true);
allowRotation("SBIconController", "allowsRotation", () => true);
