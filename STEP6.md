# H.A.S. Monitor Step 6: Forced Simulations and UI/UX Enhancements
Status: Implemented; awaiting researcher browser verification. Step 7 not started.

## Development baseline
Built on the latest Step 5.5 Stress Test demonstration project. The approved Step 3 validation, classification, hysteresis, freshness, severity and alert-management rules are preserved. No ESP32, MQTT, database, Cloudflare, or feeding automation.

## Six forced modes
Buttons HIGH TEMP, LOW TEMP, ACIDIC, ALKALINE, EC HIGH and EC LOW are enabled in the existing SIMULATE popup. All share the single SimulationController timer and submit JS_SIMULATION measurements through the existing Step 3 processor. Each starts with an immediate normal baseline reading, remains at baseline for 5 simulated seconds, ramps smoothly over 15 simulated seconds, and holds the abnormal condition indefinitely until stopped or replaced. Measurements continue every 5 real seconds. Forced offsets are +7 C, -7 C, -1.2 pH, +1.2 pH, +1200 uS/cm, -700 uS/cm respectively, all software-testing values. Unrelated parameters remain on the realistic baseline. Fixed seed HAS-001 is retained. Fast Forward x2 advances only simulated environmental time. Selecting the active mode again stops it, preserves the final accepted reading, and resets speed to 1x. Switching modes cancels the previous timer and resets speed.

## Theme
A compact LIGHT/DARK button was added to the existing header on both dashboard and About pages. CSS variables preserve the dark theme and define a neutral light palette. Theme is stored under localStorage key HAS_MONITOR_THEME and restored on refresh and navigation. The theme button changes only presentation, not the monitoring processor or simulation timer. Accessible labels and aria-pressed indicate theme state. Theme-related dashboard condition colors refresh on toggle. Actual WCAG 2.2 AA contrast measurement in browsers remains unverified.

## BETA watermarks
CSS-only decorative pseudo-elements on .app-shell, one near the upper-left and one near the lower-right, render repeated BETA text at -43 degrees. They use theme-aware low opacity and pointer-events:none. No external assets, network dependencies or accessible announcement.

## Multi-condition presentation
The action manager's severity order and messages remain unchanged, but numbering was removed. The action panel displays one problem and instruction per condition. CSS gives the action panel a responsive 122-178px height for multiple alerts, while Recent Logs takes the remaining vertical space and scrolls independently. Short-height media queries compact the layout. The header, three cards, Auto Feeding, and bottom status note remain in place. These CSS changes have not been visually verified at 320/375/430px widths and 568/667/800px heights; those checks are required before approval.

## Tests
Run `node --test tests/*.test.js` from HAS-Monitor. Actual executed result: 69 passed, 0 failed. Tests cover all six forced classifications and actions, baseline/ramp/hold, timer and mode management, Fast Forward, reproducibility, theme storage, unnumbered alerts, watermark markup and existing monitoring/stress regressions. No browser-level test was executed because a browser engine was unavailable in this environment. Tests of CSS presence do not prove visual fit or contrast.

## Local testing
1. Extract ZIP, open a terminal inside HAS-Monitor, run `python -m http.server 8000`.
2. Open `http://localhost:8000`. Select SIMULATE and one forced mode. Watch for about 20-30 seconds until abnormal condition confirms; check timestamps every ~5 real seconds.
3. Click the same mode to stop; switch between modes and verify exclusive highlighting. Toggle FAST FORWARD x2 while active and verify normal five-second update frequency.
4. Use LIGHT/DARK, refresh, navigate to About and back, verify persistence. Check contrast and status labels in both themes.
5. Inspect diagonal BETA strips near opposite corners; confirm buttons and Recent Logs remain usable.
6. Run Stress Test to view two and three simultaneous conditions. Check all seven lines fit at 320, 375, 430px and heights 568, 667, 800px, with no page scroll and independently scrolling logs.
7. Optional development diagnostics: `window.HASDiagnostics.getSnapshot()`.

## Files
New: `js/simulation/forced-model.js`, `js/ui/theme.js`, `tests/step6.test.js`, `STEP6.md`.
Updated: `js/simulation/simulation-controller.js`, `js/app.js`, `index.html`, `about.html`, `js/monitoring/alert-manager.js`, `js/ui/dashboard.js`, `css/style.css`, `tests/realistic.test.js`, `tests/stress.test.js`, `TEST-RESULTS-STEP6.txt`.

## Known limitations
- Forced disturbances are synthetic and not biologically calibrated.
- The forced mode baseline uses the approved realistic generator, whose small noise persists on unrelated parameters.
- CSS responsive fit, true WCAG contrast, watermark positioning and touch behavior need actual browser/mobile inspection.
- Very short screens may leave a small visible Recent Logs area; it remains internally scrollable.
