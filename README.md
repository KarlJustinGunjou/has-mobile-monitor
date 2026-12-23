# H.A.S. Monitor

A static, mobile-friendly dashboard prototype for monitoring water-quality readings.

The simulation modes generate synthetic test data in the browser. This prototype does not connect to sensors, control hardware, or provide operational aquaponics safety guidance.

## Run locally

From this directory, start a static web server:

```powershell
python -m http.server 8765
```

Open <http://localhost:8765/> in a browser. The simulation controls are in the dashboard header.

## Tests

The unit tests use Node.js:

```powershell
npm test
```

## Publish with GitHub Pages

1. Create a GitHub repository and push this project to its `main` branch.
2. In the repository, open **Settings → Pages** and set the build and deployment source to **GitHub Actions**.
3. The included workflow deploys the static app on each push to `main`.
4. Open **Settings → Pages** to find the published URL; visit it on your phone.

The Pages workflow publishes only the dashboard runtime files (`index.html`, `about.html`, `css/`, and `js/`), not tests or project notes.
