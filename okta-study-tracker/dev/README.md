# Tracker source

You don't need anything in this folder to use the tracker. Open `../okta-study-tracker.html` in Chrome or Edge.

This folder rebuilds and tests that HTML file:

- `build.mjs` reads `../../okta-developer-study-checklist.md` and inlines `app.css`, `core.js`, `app.js`, and sql.js 1.17.0 (`vendor/`, MIT license) into the HTML. It also writes `seed.json` for the tests.
- `test-core.mjs` tests the database logic against sql.js in Node.
- `test-browser.mjs` drives the built page in headless Chrome from disk. The native file picker can't be automated, so this test swaps it for a fake file.

```sh
node dev/build.mjs
node --test dev/test-core.mjs
node dev/test-browser.mjs
```

Run these from the `okta-study-tracker` folder. They need Node 22 or later and Google Chrome in `/Applications`, and nothing from npm.
