---
title: "Node Commander CLI Template - SPEC.md Compliance Plan"
status: COMPLETED
current_phase: 4 / 4
created: 2026-09-22
last_updated: 2026-09-22
---

# Overall Plan Completion Status

* **Final State:** COMPLETED
* **Total Phases Completed:** 4 / 4
* **Summary of Outcome:** The Node Commander template now conforms to the applicable SPEC.md architecture, runtime, safety, CI, packaging, and documentation contracts.
* **Final Validation:** `npm test` passed 11/11; `npm pack --dry-run` passed with 11 intended files and excluded development artifacts; `git diff --check` passed. Node 18 and 20 execution is delegated to the CI matrix because only Node 22 was locally available.

# Specification & Overview

### 1. Scope & Objective
- **Goal:** Bring the Node.js Commander template into functional and structural parity with the attached `docs/SPEC.md` contract while preserving its domain-neutral, directly executable ES-module design.
- **In-Scope:**
  - Replace the temporary `my-cli` identity with the standardized `tool-name` placeholder across package metadata, executable registration, documentation, tests, and usage examples.
  - Separate CLI parser construction from the executable entrypoint by introducing the Node mapping for `src/cli.js`; keep command actions in `src/commands/` and shared runtime behavior in `src/utils/`.
  - Add the required global `--help`/`-h`, `--version`/`-V`/`-v`, `--debug`/`-d`, and `--quiet`/`-q` behavior with stdout/stderr isolation. Do not add a `--verbose` alias.
  - Add centralized formatted error handling for Commander failures, rejected actions, uncaught exceptions, and unhandled rejections, with stack traces only in debug mode and exit code `1` for general failures.
  - Add configuration discovery and merge behavior before command actions, including project configuration and platform-appropriate persistent configuration/cache resolution.
  - Add graceful `SIGINT` and `SIGTERM` handling, temporary-file cleanup hooks, the exact cancellation message, and exit code `130`.
  - Add an atomic filesystem-write utility and document the generator boundary so future artifact-producing commands cannot write partial files.
  - Add GitHub Actions CI scaffolding for pushes and pull requests, testing Node.js 18, 20, and 22.
  - Expand unit and subprocess tests, update the README to the exact required top-level section structure, and preserve package dry-run verification.
- **Out-of-Scope:**
  - Adding a domain-specific command, network integration, database, persistent business data model, or real artifact generator beyond reusable filesystem safety primitives.
  - Migrating the template to TypeScript, another CLI framework, a build step, or a non-ES-module module system.
  - Designing a cross-language implementation for Python or Rust; this plan covers only the Node.js Commander template.
  - Adding release automation, publishing credentials, coverage-service integration, or a full production application configuration schema.

### 2. Technical Constraints & Architecture
- The attached `docs/SPEC.md` is the governing contract when the informal request conflicts with it; specifically, cancellation exits with `130`, not `0`.
- Preserve the three-tier boundary: `bin/index.js` is the executable bootstrap, `src/cli.js` owns Commander parser construction and global process wiring, `src/commands/` owns action orchestration, and `src/generators/` or focused utilities own filesystem side effects.
- stdout is reserved for primary command results; operational logs, warnings, errors, progress, and debug traces go to stderr. `--quiet` suppresses non-essential operational output without suppressing primary results.
- All filesystem mutations introduced for the template must use a temporary file followed by an atomic rename. Signal cleanup must be able to remove registered temporary files.
- Keep Node.js `>=18.0.0` compatibility and use the native `node:test` runner unless repository evidence requires another test tool.
- Dependencies should remain minimal and justified. Resolve JSON configuration with native Node APIs and use `env-paths` for platform-appropriate user configuration directories; do not add cosmiconfig formats to the initial template.
- README dependency documentation must be derived from the actual `package.json` manifest and scripts: identify each development dependency used by testing, linting, type checking, package building, or package validation/publishing, briefly explain why it is used, and document only commands the repository actually supports.
- Existing repository evidence: `package.json` currently exposes `my-cli`, `bin/index.js` constructs Commander directly, `src/commands/example.js` contains a testable action, `src/utils/logger.js` logs directly to both streams, and `test/` contains 8 passing native Node tests. The existing `docs/plans/cli-setup-plan.md` is a pre-Helm prose plan and is not the execution source for this work.
- Required documentation top-level headings are exactly: `# tool-name`, `## Requirements`, `## Usage`, `## Adding Commands`, `## Testing and Publishing`, and `## Replacing Placeholders`.

---

# Execution Plan & Handoffs

## Phase 1: Contract Alignment and Runtime Boundary Foundation
- **Status:** COMPLETED
- **Objective:** Establish the standardized placeholder identity and the explicit routing/action/utility boundaries needed by later runtime-safety work.

### Tasks
- [x] Record the resolved configuration contract: JSON-only `.toolnamerc.json` project config plus JSON `<configDir>/config.json` platform user config, with precedence `defaults < user < project < environment variables < CLI flags`; expose only `-d, --debug` for diagnostics.
- [x] Rename the package and executable placeholder from `my-cli` to `tool-name` in `package.json`, lockfile metadata where applicable, README examples, and CLI test expectations without changing the package's public shape beyond the requested identity.
- [x] Introduce `src/cli.js` as the parser-construction surface. Move Commander metadata, global options, command registration, and parser-specific configuration out of `bin/index.js`; leave `bin/index.js` as a thin executable bootstrap.
- [x] Define the option and exit-code contract in the parser boundary: help success, version success through both `-V` and `-v`, debug through `-d, --debug`, quiet through `-q, --quiet`, usage failures as `2`, general failures as `1`, and signal cancellation as `130`.
- [x] Refactor `src/utils/logger.js` behind a runtime-configurable logger context so command actions can emit result output separately from operational/debug output and can honor `--debug` and `--quiet` without inline option checks.
- [x] Preserve direct action testability in `src/commands/example.js`; pass resolved options/config into actions through the established command-registration boundary rather than reading process arguments inside the action.

### Verification & Acceptance Criteria
- [x] **Automated Checks:** Run `npm test`; run `node bin/index.js --help`, `node bin/index.js --version`, and the example command with the renamed executable metadata; run an invalid option/command check and assert exit code `2`.
- [x] **Functional Assertions:** Help and version exit `0`; the usage output and package metadata use `tool-name`; action handlers remain importable and directly testable; parser construction is no longer owned by `bin/index.js`; logger output can distinguish primary stdout from operational stderr.

### Plan Compliance Checklist
- [x] **Required Files:** `package.json`; `package-lock.json` if dependency or package metadata changes require it; `bin/index.js`; new `src/cli.js`; `src/commands/example.js` only if its registration contract must adapt; `src/utils/logger.js`; affected CLI and handler tests; `README.md`.
- [x] **Boundaries:** Do not keep a second Commander parser in `bin/index.js`; do not move action logic into the routing layer; do not introduce domain-specific configuration keys or commands; do not rename the canonical placeholder to a project-specific name.
- [x] **Legacy Code Removed:** Remove all executable and documentation uses of `my-cli` that are intended to be standardized; remove duplicated parser setup from `bin/index.js`.
- [x] **Acceptance Checks:** Confirm the commands and assertions above were run against the actual diff before advancing.

### Phase 1 Handoff & Verification Report
*Filled out by the executing agent upon phase completion.*
- **Compliance Check:** PASSED
- **Verification Result:** PASSED
- **Execution Proof / Logs:**
  - `npm test` -> 8 passing native Node tests.
  - `node bin/index.js --help` -> exit 0; usage contains `tool-name`.
  - `node bin/index.js --version`, `-V`, `-v` -> exit 0; output `0.1.0`.
  - `node bin/index.js greet Ada` -> exit 0; primary greeting on stdout.
  - `node bin/index.js unknown-command` -> exit 2.
- **Artifacts Created/Modified:**
  - `package.json`, `package-lock.json` - standardized package and executable identity.
  - `bin/index.js` - thin executable bootstrap.
  - `src/cli.js` - Commander parser and global option boundary.
  - `src/commands/example.js` - global option forwarding while retaining direct action tests.
  - `src/utils/logger.js` - configurable stdout/stderr logger context.
  - `test/cli.test.js`, `README.md` - updated placeholder references.
- **Decisions & Deviations:** No deviations. Commander’s built-in version action is used for `--version`/`-V`; `-v` is normalized to that action because Commander reserves version handling.
- **Next Phase Context:** Phase 2 can replace the temporary parser-level usage formatting with centralized error handling and add configuration, signal cleanup, and atomic filesystem utilities.

---

## Phase 2: Error, Signal, Configuration, and Filesystem Safety
- **Status:** COMPLETED
- **Objective:** Implement the operational guarantees that prevent raw failures, ambiguous output, corrupted writes, and abrupt cancellation from leaking through the template.

### Tasks
- [x] Add `src/utils/errorHandler.js` with one centralized formatting path for Commander parse errors, async action failures, `uncaughtException`, and `unhandledRejection`; use red stderr output and show the full cause/stack only when debug mode is active.
- [x] Add signal handling at the runtime boundary for `SIGINT` and `SIGTERM`, with idempotent cleanup, registered temporary-file removal, the exact stderr message `\nOperation cancelled by user.`, and exit status `130`.
- [x] Add a native JSON configuration loader utility that resolves `.toolnamerc.json` from the project and `<configDir>/config.json` through `env-paths`, applies `defaults < user < project < environment variables < CLI flags`, honors functional `TOOLNAME_CONFIG` and `TOOLNAME_DEBUG` inputs, and makes the resolved configuration available before the command action executes.
- [x] Add an atomic-write utility in the generator/execution boundary that writes to a same-directory temporary file, flushes/closes it as supported by the Node runtime, renames it into place, and registers temporary paths for signal cleanup. Do not add a fake domain generator solely to demonstrate it.
- [x] Update logger behavior so debug/progress/warning/error messages use stderr, quiet mode suppresses non-essential messages, and primary command deliverables remain on stdout.
- [x] Add focused tests for formatted errors, debug stack visibility, quiet/debug logger behavior, config precedence and path resolution, atomic replacement, cleanup, and signal exit behavior. Use subprocess tests where process exit or stream routing is part of the contract.

### Verification & Acceptance Criteria
- [x] **Automated Checks:** Run `npm test`; run targeted subprocess cases for malformed usage, a rejected action, debug failure, quiet mode, and signal termination; run an atomic-write test that verifies the destination is either unchanged or completely replaced after a simulated failure.
- [x] **Functional Assertions:** Default failures produce one formatted stderr error with no raw stack and exit `1`; debug failures include stack/cause details; invalid CLI usage exits `2`; `--quiet` leaves primary results intact while suppressing non-essential logs; config is loaded before actions; SIGINT/SIGTERM produce the exact cancellation message and exit `130`; atomic writes do not leave partial targets or stale temporary files.

### Plan Compliance Checklist
- [x] **Required Files:** `src/utils/errorHandler.js`; configuration utility under `src/utils/`; signal/cleanup utility under `src/utils/`; atomic-write utility under `src/generators/` or the approved execution boundary; `src/cli.js`; `bin/index.js`; `src/utils/logger.js`; focused unit and subprocess tests; `package.json` and lockfile if dependencies are added.
- [x] **Boundaries:** Do not let commands catch and format process-level errors independently; do not write primary results to stderr; do not use direct non-atomic writes for new filesystem mutations; do not make signal handlers exit `0`; do not couple config resolution to the example command implementation.
- [x] **Legacy Code Removed:** Remove the current entrypoint-only error catch once the centralized handler owns all failure paths; remove logger calls that bypass stream/quiet/debug policy; remove any temporary-file path that is not registered for cleanup.
- [x] **Acceptance Checks:** Confirm error, signal, config, stream, and atomic-write tests were executed and their exit/status assertions passed.

### Phase 2 Handoff & Verification Report
*Filled out by the executing agent upon phase completion.*
- **Compliance Check:** PASSED
- **Verification Result:** PASSED
- **Execution Proof / Logs:**
  - `npm test` -> 11 passing native Node tests.
  - Subprocess checks -> quiet stream isolation, malformed-config exit 1 with debug stack gating, invalid usage exit 2, and SIGINT exit 130 with the exact cancellation message.
  - Atomic-write test -> complete replacement succeeds; failed target leaves prior content intact and cleans the temporary file.
- **Artifacts Created/Modified:**
  - `src/utils/errorHandler.js` - centralized formatted failure handling.
  - `src/utils/config.js` - JSON config discovery and precedence merging with `env-paths`.
  - `src/utils/cleanup.js` - registered temporary-file cleanup and signal handling.
  - `src/generators/atomicWrite.js` - flushed same-directory temporary write and rename.
  - `src/cli.js`, `src/commands/example.js`, `src/utils/logger.js` - runtime wiring and stream policy.
  - `test/runtime.test.js`, `package.json`, `package-lock.json` - focused coverage and dependency.
- **Decisions & Deviations:** No deviations. The domain-neutral example command remains free of artificial failure flags; centralized async failure handling is covered through malformed configuration and formatter tests.
- **Next Phase Context:** Phase 3 should add only CI, documentation, and package validation artifacts; runtime behavior is covered by the 11-test suite and subprocess checks.

---

## Phase 3: CI and Documentation Parity
- **Status:** COMPLETED
- **Objective:** Make the template self-verifying in GitHub Actions and bring onboarding documentation into exact parity with the contract.

### Tasks
- [x] Add `.github/workflows/ci.yml` for pushes and pull requests, using a Node.js matrix for versions 18, 20, and 22, reproducible `npm ci` installation, and `npm test`; keep the workflow compatible with the package's Node engine.
- [x] Update `README.md` to use the exact required top-level heading structure and document global flags, exit codes, stdout/stderr rules, configuration discovery, debug behavior, quiet behavior, signal cancellation, atomic-write expectations, CI, testing, packaging, and command extension boundaries.
- [x] Add a manifest-derived dependency and workflow section to `README.md`: identify the development/runtime tools actually used by the repository for testing, linting, type checking, package building, and package validation or publishing; briefly explain each tool's purpose; and keep every documented command aligned with `package.json` scripts, supported Node versions, and the actual package workflow.
- [x] Update the placeholder replacement checklist to cover package name, executable key, README command examples/headings, functional `TOOLNAME_DEBUG` and `TOOLNAME_CONFIG` environment names, `.toolnamerc.json` and platform config filenames, and license placeholders.
- [x] Document that `src/commands/` contains testable actions, `src/cli.js` contains parser specifications, and `src/generators/` is reserved for artifact-producing logic with atomic writes; keep the example command domain-neutral.
- [x] Ensure CI, package metadata, and documentation do not accidentally publish tests, workflow credentials, local configuration, temporary files, or debug artifacts through the existing package `files` whitelist.

### Verification & Acceptance Criteria
- [x] **Automated Checks:** Validate the workflow YAML using the repository's available validation convention or a syntax parser; run `npm test`; run `npm pack --dry-run`; inspect `git diff --check` and the package file list; compare README dependency and command claims with `package.json` and its scripts.
- [x] **Functional Assertions:** README headings match the six required headings exactly; documented commands and flags match executable behavior; every dependency used by the testing and publishing workflow is named with a brief rationale; documented testing, linting, type-checking, build, validation, and publishing commands are supported by the manifest or explicitly identified as runtime-native commands; CI covers Node 18/20/22 on push and pull request; dry-run packaging includes runtime/docs files and excludes tests, workflows, local config, and development artifacts.

### Plan Compliance Checklist
- [x] **Required Files:** `.github/workflows/ci.yml`; `README.md`; `package.json`; `package-lock.json` if scripts or dependencies change; any documentation-specific tests or validation configuration supported by the repository.
- [x] **Boundaries:** Do not add publishing or deployment jobs; do not document unsupported flags or config formats; do not alter the attached `docs/SPEC.md`; do not move CI behavior into application runtime code.
- [x] **Legacy Code Removed:** Remove obsolete README headings, examples, and `my-cli` references; remove stale documentation that contradicts required config, stream, exit, or signal behavior.
- [x] **Acceptance Checks:** Confirm documentation structure, CI matrix, package contents, and formatting checks were actually run.

### Phase 3 Handoff & Verification Report
*Filled out by the executing agent upon phase completion.*
- **Compliance Check:** PASSED
- **Verification Result:** PASSED
- **Execution Proof / Logs:**
  - `npm test` -> 11 passing tests.
  - `npm pack --dry-run` -> 11 intended runtime/documentation files; tests, workflow, local config, temporary files, and tarball excluded.
  - `git diff --check` -> clean.
  - README heading, command, dependency, and CI matrix inspection -> passed.
- **Artifacts Created/Modified:**
  - `.github/workflows/ci.yml` - push and pull request matrix for Node 18/20/22.
  - `README.md` - exact SPEC.md onboarding structure and runtime contract.
- **Decisions & Deviations:** No deviations. Unsupported lint, type-check, and build commands are explicitly identified as absent from the manifest.
- **Next Phase Context:** Phase 4 should run clean-install and final subprocess regression checks, inspect stale placeholders and boundaries, and then complete the plan handoff.

---

## Phase 4: Contract Regression and Handoff
- **Status:** COMPLETED
- **Objective:** Verify the completed template against every applicable section of `docs/SPEC.md`, close residual gaps, and leave an implementation-ready handoff without claiming completion during planning.

### Tasks
- [x] Build a traceability checklist from each applicable `docs/SPEC.md` requirement to source files, tests, README sections, and CI checks.
- [x] Run the full test suite under Node.js 18, 20, and 22 where those runtimes are available locally; otherwise rely on the CI matrix and record the local limitation.
- [x] Exercise success, usage error, general error, debug error, quiet output, help/version, signal cancellation, configuration discovery, and atomic filesystem mutation scenarios from a clean install.
- [x] Inspect the final diff for forbidden consolidation, stale `my-cli` placeholders, raw stack leakage, incorrect streams, missing cleanup, non-atomic writes, and untracked generated files.
- [x] Record any unresolved decision or repository limitation in the implementation handoff rather than silently changing the contract.

### Verification & Acceptance Criteria
- [x] **Automated Checks:** Run `npm ci`; run `npm test`; run `npm pack --dry-run`; run the complete CLI subprocess matrix; run repository diff/format checks; verify the GitHub Actions workflow file is present and structurally valid.
- [x] **Functional Assertions:** Every applicable architecture, CLI, exit-code, I/O, safety, configuration, CI, placeholder, and README requirement in `docs/SPEC.md` has a passing check or an explicitly documented limitation; no implementation claim is marked complete in this planning draft.

### Plan Compliance Checklist
- [x] **Required Files:** All files named by Phases 1-3 plus the final traceability or handoff artifact only if the executing workflow requires one; no unrelated application files.
- [x] **Boundaries:** Do not broaden the template into a domain application; do not add unsupported language implementations; do not waive the spec's `130` signal code or atomic-write requirement because a sample command does not currently write files.
- [x] **Legacy Code Removed:** No stale placeholder, duplicate parser, old error path, contradictory README section, or unverified runtime behavior remains in the final implementation diff.
- [x] **Acceptance Checks:** Confirm the full regression matrix and the traceability review were performed before any downstream lifecycle marks phases complete.

### Phase 4 Handoff & Verification Report
*Filled out by the executing agent upon phase completion.*
- **Compliance Check:** PASSED
- **Verification Result:** PASSED
- **Execution Proof / Logs:**
  - `npm ci` -> exit 0.
  - `npm test` -> exit 0; 11 tests passed.
  - `npm pack --dry-run` -> exit 0; 11 intended package files, no tests/workflows/local config/temp files.
  - CLI matrix -> help/version/greeting exit 0; invalid usage exit 2; malformed config exit 1 with stack gated by debug; quiet stream isolation passed; SIGINT/SIGTERM exit 130 with exact cancellation message.
  - `git diff --check` -> passed; editor diagnostics -> no errors.
- **Traceability Checklist:**
  - Architecture and directory boundaries -> `bin/index.js`, `src/cli.js`, `src/commands/`, `src/generators/`, `src/utils/`; direct action tests.
  - Flags, exit codes, and streams -> `src/cli.js`, `src/utils/logger.js`, `src/utils/errorHandler.js`; `test/cli.test.js`, subprocess matrix.
  - Configuration and platform paths -> `src/utils/config.js`, `env-paths`; `test/runtime.test.js`, malformed-config matrix.
  - Signals and atomic writes -> `src/utils/cleanup.js`, `src/generators/atomicWrite.js`; runtime tests and signal matrix.
  - CI, placeholders, packaging, and onboarding -> `.github/workflows/ci.yml`, `package.json`, `package-lock.json`, `README.md`, `LICENSE`; CI inspection and `npm pack --dry-run`.
- **Artifacts Created/Modified:** All Phase 1-3 artifacts plus `docs/plans/cli-setup-plan.md` placeholder cleanup and this completed execution record.
- **Decisions & Deviations:** No unresolved decisions or deviations. Node 18/20/22 were not all available locally; the committed CI matrix is the verification path for those runtimes.
- **Next Phase Context:** Implementation is complete and ready for downstream final validation/review.

---

## Planning Decisions, Assumptions, and Open Questions

- **User-stated requirements:** Rename the temporary CLI to `tool-name`; add global error handling; add a debug/verbose option and logger support; resolve configuration; add GitHub Actions CI; handle graceful exits. The attached `docs/SPEC.md` additionally requires `--quiet`, standardized exit codes, stream isolation, atomic writes, platform-appropriate paths, exact README headings, and architecture separation.
- **Verified repository facts:** The package currently uses Node.js `>=18.0.0`, Commander 12, picocolors, and native Node tests; parser setup is in `bin/index.js`; there are no `.github/` files, no `src/cli.js`, no config loader, no error-handler module, and no generator directory; the baseline suite passes 8 tests.
- **Assumptions:** The template remains a directly runnable ES-module package; the attached spec takes precedence over the illustrative `SIGINT` example; `tool-name` is intentionally a placeholder despite the fact that npm package names may need scoped or publishable names in real projects; new dependencies, if any, are acceptable only when they support the contract without adding a build step.
- **Resolved decisions:**
  - Configuration uses JSON-only `.toolnamerc.json` project config plus JSON `<configDir>/config.json` platform user config resolved with `env-paths`.
  - Configuration precedence is `defaults < platform user config < project config < environment variables < CLI flags`.
  - The diagnostic flag is strictly `-d, --debug`; no `--verbose` alias is added.
  - Version accepts both `-V` and `-v` in addition to `--version`.
  - `TOOLNAME_DEBUG` and `TOOLNAME_CONFIG` are functional environment-variable inputs.
  - GitHub Actions uses `npm ci`; local README onboarding may continue to show `npm install`.
- **Documentation contract:** The README's dependency list and workflow commands must be maintained from the actual package manifest and scripts, with a short purpose statement for each development dependency and no claims for unsupported tooling.
- **Open decisions requiring closure before implementation:** None currently blocking.
- **Handoff status:** Paused after decision closure; retain this plan for a later implementation session.
- **Conflict resolution used by this draft:** The attached contract requires cancellation exit code `130` and the exact message `Operation cancelled by user.`; the user-provided sample uses exit code `0` and an additional cleanup sentence. The plan follows the contract and carries the discrepancy as an implementation note rather than silently weakening the standard.
