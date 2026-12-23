# AGENTS.md

design-audit is a Node.js CLI (bins `design-audit` and `da`) that sets up, builds
and verifies a design specimen page for a React web project. Native ES modules,
Node.js 22 or later. Usage is in `README.md`.

## Commands

- `npm ci` installs dependencies.
- `npm test` runs the tests (`node --test`). Set `DESIGN_AUDIT_REQUIRE_BROWSER=1`
  to fail, not skip, when Microsoft Edge cannot be started.
- `node bin/index.js --help` runs the CLI from the working tree.

There are no lint, type-check or build scripts.

## Layout

- `bin/index.js`: executable entry point.
- `src/cli.js`: Commander program and process wiring.
- `src/commands/`: `init`, `build`, `verify` and diagnostic output.
- `src/core/`: project detection for `init`, extraction, measurement and page
  rendering.
- `src/generators/`: atomic file writes.
- `src/utils/`: cleanup, errors and logging.
- `test/`: `node:test` tests.

## Rules

- `src/` stays free of project-specific names. Anything specific to a consumer
  belongs in that project's `docs/design/` config and content files.
- Packages and files of the target project are resolved from the project, never
  from this package.
- Do not add package scripts that run on install (`build`, `prepare`, `prepack`,
  `preinstall`, `install`, `postinstall`).
- Use LF line endings.
