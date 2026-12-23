# Step 6: Mobile Simulation Popup Correction
Status: Implemented; researcher browser verification pending. Step 7 not started.

## Confirmed source-level cause
The popup was `position:absolute` inside the SIMULATE wrapper in a fixed-height app shell with `overflow:hidden`, and had no viewport-aware maximum height or internal scrolling. Its buttons extended downward from the header into the dashboard; on short mobile screens lower options could become clipped or unreachable. Increasing z-index alone cannot correct clipping by a containing element. This is a UI containment and scrolling defect, not a simulation-controller defect.

## Localized correction
- On initialization, the existing `#simulationMenu` DOM element is moved to `document.body` as a portal. No buttons are recreated and their existing listeners, IDs, order, ARIA attributes and styles remain intact.
- The popup uses `position:fixed`, z-index 1000, and viewport geometry calculated from the SIMULATE button's bounding rectangle. It stays anchored below the button, with 8px side and bottom margins. Width is up to 220px, clamped to the viewport.
- The popup maximum height is calculated from the available visible viewport (`window.visualViewport` when available, otherwise `innerHeight`), and `overflow-y:auto` permits internal scrolling. It is recalculated on window/visual viewport resize and visual viewport scrolling.
- Touch scrolling uses `touch-action:pan-y`, momentum scrolling and overscroll containment. Button tap targets are at least 42px high, and Fast Forward at least 44px. No forced font shrink.
- Outside-pointer handling now checks both the original wrapper and the portaled popup. Clicking SIMULATE toggles it, selecting a mode closes it, Escape closes it and restores focus, and closing without selecting leaves simulation running.
- Dark/Light colors and active-mode highlighting remain inherited from the existing CSS. The BETA watermark pseudo-elements retain `pointer-events:none` and remain in the app shell, behind the body-level popup.

## Modified files
`js/app.js`, `css/style.css`, new `js/ui/popup-position.js`, new `tests/popup.test.js`, this documentation, and `TEST-RESULTS-POPUP.txt`.

## Executed tests
`node --test tests/*.test.js`: 81 passed, 0 failed. The added tests check calculated popup boundaries at widths 320, 375 and 430px, heights 568, 667 and 800px, narrow-width clamping, fixed positioning and source-level portal/touch-scrolling integration. Existing 69 monitoring, simulation, and theme tests still pass. Browser-level rendering and actual touch interactions were not executed because no browser engine was available in the test environment. Do not interpret these Node tests as a passed mobile acceptance test.

## Researcher browser acceptance
1. Extract ZIP, open a terminal in HAS-Monitor, run `python -m http.server 8000`, visit `http://localhost:8000`.
2. At 320x568, 375x667 and 430x800, tap SIMULATE. Verify the popup stays within the viewport and scrolls independently of the dashboard.
3. Scroll to EC LOW and FAST FORWARD x2, then select them. Verify they are not obstructed, and that scrolling alone does not activate buttons.
4. Select REALISTIC DATA ALGO, a middle forced mode and EC LOW; verify mode switching, highlighting and a single active mode.
5. Close via SIMULATE, outside tap and Escape. Verify closing does not stop an active simulation.
6. Repeat in LIGHT and DARK. Confirm text contrast, disabled state (if any), BETA watermarks and Recent Logs remain usable.

## Known limitations
Actual browser/mobile viewport screenshots and tap/scroll testing were not performed here. Visual viewport offsets under unusual browser zoom and virtual keyboard behavior should be checked on a real phone. No monitoring, scientific, timer or simulation model changes were made.
