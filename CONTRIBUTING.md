# Contributing

Use Node 22+ and run `npm ci`, `npm test`, then `npm start`.
For browser tests install Python Playwright and Chromium. Run `python smoke.py`
in another terminal with CHROMIUM set to your browser executable.
Use a fresh local checkout with synthetic sessions.

## Starter issues

- **Keyboard controls** — implement Space to toggle playback. Skip focused form controls and test that Space activates a focused button only once.
- **Filter requests** — add a requests-only view. Preserve current playback time and restore all markers when cleared.
- **Empty session list** — add a browser test that deletes the sole recording and checks the demo call to action.

Open a small pull request with reproduction steps, tests and a description of the change.
Keep session files, credentials and real customer data out of issues and commits.
Tagging a version such as v0.3.0 runs CI and prepares a draft GitHub release.
Review the archive and release notes before publication.
