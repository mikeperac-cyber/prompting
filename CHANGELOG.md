# Changelog

All notable changes to Prompt Forge are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-01

### Added
- ESLint and Prettier configuration for consistent code quality and formatting.
- Security headers (`X-Frame-Options`, `X-XSS-Protection`, `Referrer-Policy`) on all static responses in both servers.
- Configurable in-memory rate limiting on `/api/enhance` and `/api/evren` (`PROMPT_FORGE_RATE_MAX`, `PROMPT_FORGE_RATE_WINDOW`).
- Detailed health check payloads with version, uptime, and memory (Node) or timestamp (Python).
- Input validation in the local engine's `analyze()` function.
- Settings validation in the UI before API requests are made.
- A structured logging system and performance monitoring in `app.js`.
- Error boundaries around the `enhance()` flow with graceful fallback to the local draft.
- Backup/restore: save sessions to browser storage, and export/import sessions as JSON.
- Keyboard shortcuts: `Ctrl+S` save, `Ctrl+E` export, `Ctrl+I` import (in addition to the existing `Ctrl+Enter`, `Ctrl+K`, `Esc`).
- GitHub Actions CI workflow running lint, formatting checks, and all test suites on Node 18 and 20.
- `CONTRIBUTING.md` guide for new contributors.

### Changed
- Modernized parts of `js/enhancer.js`, `js/api.js`, and `js/app.js` to ES6+ syntax (`const`/`let`, arrow functions, template literals).
- Added JSDoc annotations to key functions.

## [1.0.0]

### Added
- Initial release: offline deterministic prompt engine, API layer with multiple providers, dual Python/Node servers, 25 examples, 18 playbook guide, 14-criterion QA rubric, light/dark themes, and a comprehensive test suite.
