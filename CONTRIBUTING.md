# Contributing to Prompt Forge

Thanks for your interest in improving Prompt Forge. This document explains how to set up the project, run the tests, and follow the code conventions.

## Getting started

Prompt Forge has zero runtime dependencies. The page works by opening `index.html` directly, but the local API proxy requires a server:

```powershell
python server.py
# or
node server.js
```

## Development setup

Install the dev dependencies for linting and formatting:

```powershell
npm install
```

## Running tests

Before submitting a change, run the full test suite:

```powershell
npm test
```

This runs both the Node unit tests and the Python/Node server smoke tests. All tests must pass.

To run a specific suite:

```powershell
node test/enhancer.test.js
python test/smoke_server.py python
```

## Code conventions

- **Keep it dependency-free.** The runtime (browser and servers) must not require third-party packages.
- **Determinism matters.** The local engine in `js/enhancer.js` must produce identical output for identical input. Never introduce randomness or time-based output there.
- **Tests are the contract.** The suite in `test/dom.test.js` fails if markup IDs drift from `app.js`, if script order changes, or if colour contrast drops below WCAG thresholds. Do not weaken these checks.
- **Modern JS is preferred in new code.** New code in `js/enhancer.js`, `js/app.js`, and `js/api.js` may use ES6+ (`const`, `let`, arrow functions, template literals). Some modules (`js/guide.js`, `js/checklist.js`) are intentionally kept in ES5 because their content tests assert ASCII-only, ES5-only source. Keep them that way.
- **Formatting.** Run `npm run format` before committing.

## Adding a feature

1. Add the behaviour to the appropriate module in `js/`.
2. Add or update the corresponding test in `test/`.
3. Update `README.md` if the feature changes user-facing behaviour.
4. Run `npm test` and `npm run lint`.

## Reporting bugs

Please include:
- The exact input that caused the problem.
- Which engine mode and provider were selected.
- Browser and OS versions.
- Any error messages from the browser console.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
