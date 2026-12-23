---
name: design-audit
type: orc-plan
status: COMPLETED
source_brainstorm: none
planner: claude-sonnet-5-6/high
implementer: claude claude-sonnet-5-6/medium
dispatch: ctx_7ee97adb993d
created: 2026-12-23
phases: 7/7
size: L
files: 55
plan_time: n/a
plan_usage: n/a
review: clean
reviewer: antigravity/gemini-helium
review_rounds: 1
findings: 0
fixed: 0
dropped: 0
fix_cats: {}
fix_roots: {}
impl_time: 17m52s
impl_usage: n/a session, +1% weekly
models: [claude/claude-sonnet-5-6, claude/sonnet, antigravity/gemini-helium]
---
# Plan: design-audit

## Plan (approved)

Approved by the owner on 2026-12-23. This run covers P1–P5 only; gate G, P6 and P7 are not started.

### Summary

design-audit v0.1.0 moves `tools/design-specimen/` (copied into PlankPlan Studio and Travel Toolkit) into this repo as a CLI (`design-audit`, `da`) with `build` and `verify`, and fixes four known bugs. It is installed **once on the owner's machine** from the `v0.1.0` tag and run inside a project. The two projects drop their copied folder and do not list design-audit in `package.json` or lockfiles. `init` waits for v0.2.0.

Roles: Sonnet 5.6 builds, Antigravity Helium reviews, Captain Holt runs the build, Amy Santiago does the version release. Pushing and tagging need the owner's approval. Workers never commit, stage, push or tag.

Placeholders used below: `<DA>` = this repo, `<PP>` = the PlankPlan Studio checkout (`dev`, `841aeaa`), `<TT>` = the Travel Toolkit checkout (`dev`, `10565e3`). This file uses no personal local paths because it becomes public with the repo.

### Owner decisions

- **D1, decided (item 583, "Yes, local install"):** design-audit is installed once on the owner's machine from the `v0.1.0` tag and run as `da` or `design-audit` inside a project. It is not listed in either project's `package.json` or lockfile, so Cloudflare builds are untouched. The repo stays private, with no token. It becomes public at v0.2.0 and may then be a pinned dev dependency.
- **D2, default unless the owner says otherwise:** a dark query inside `@layer` against an unlayered light `:root` is **documented** as a known limit in v0.1.0, not fixed. A browser keeps the light value; the tool reports the dark one, and an existing test expects that.
- No npm publishing. React web apps only. Each project keeps its `design/` folder and generated page; PlankPlan keeps `docs/design-specimen.html` and `design:check`.

### Findings the plan rests on (checked 2026-12-23)

- The tool is 9 files and identical in both projects. Its 45 tests pass (0 skipped) in `<PP>`.
- `verify` passes today in both projects, measurements included (PlankPlan 23/23, Travel Toolkit 14/14). The committed generated pages are a valid "before" baseline.
- **The tool already works from outside a project.** A copy of it in a temp folder, run inside each project, reported that project's committed page up to date. React, Playwright and the icon packages were resolved from the project.
- **Global git install works** (tried with the current template commit, into a temporary `--prefix`): with npm 10.9.8 the installed package is a real folder that keeps working after the npm cache is deleted. With npm 12.2.3, the install fails with `EALLOWGIT` unless `--allow-git=root` is passed; with it, install, reinstall and uninstall work. A tag ref (`#v0.1.0`) is not tried yet (no tag exists).
- The owner's global npm folder is the Node install folder, is writable without elevation, and has no `da` or `design-audit` command today.
- Why not a dependency now: both projects are public repos built by Cloudflare Pages on `main` and `dev`, and `npm ci` with this private repo as a git dependency fails without credentials.
- There is no `AGENTS.md` in this repo (P5 adds one).

### Overview

| id | goal | where | files | steps | parallel_safe | effort | size |
|----|------|-------|-------|-------|---------------|--------|------|
| P1 | Move the tool verbatim, tests and parity script | `<DA>` | 13 | 5 | no | medium | L |
| P2 | CLI, packaging for a global install, CI | `<DA>` | 16 | 6 | no | heavy (cross-cutting, more than 6 files) | L |
| P3 | Fix layered dark rules, CSS strings, import attribution | `<DA>` | 2 | 4 | no | medium | M |
| P4 | Fix comment reading in JS/JSX | `<DA>` | 4 | 3 | no | medium | M |
| P5 | Docs and licence | `<DA>` | 4 | 4 | yes | low | M |
| G | Release and install on the owner's machine (not a worker phase) | GitHub, owner machine | 0 | 4 | | | |
| P6 | Switch PlankPlan Studio | `<PP>` | 12 | 6 | yes | medium | L |
| P7 | Switch Travel Toolkit | `<TT>` | 12 | 6 | yes | medium | L |

Size L · 7 phases · 55 files (a shared file is counted once) · 3 parallel_safe · longest chain P1 → P2 → P3 → P4 → G → P6 · risk medium (parity depends on local Edge measurement; the global install depends on the owner's Node setup).

### Design decisions

- **Move the `.mjs` modules unchanged into `src/core/`.** Blob hashes then prove the move, and fixes show as small diffs afterwards.
- **The template fits, with removals.** Keep `bin/`, `src/cli.js`, `src/commands/`, the logger, error, cleanup and atomic-write helpers, and `node:test`. Remove `greet` and the `.toolnamerc.json` / `env-paths` configuration: the project's `design/specimen.config.json` is the only configuration.
- **Both bin names point to one file:** `"design-audit": "bin/index.js"`, `"da": "bin/index.js"`; shebang `#!/usr/bin/env node`; LF line endings. npm creates the Windows `.cmd` and `.ps1` shims.
- **Where packages come from.** design-audit's own dependencies (`commander`, `picocolors`, `@babel/parser`) come from its global install. Everything that belongs to the app comes from the **target project** (`--root`, default the current folder), resolved from its `package.json` as the source code already does: `react`, `react-dom/server`, `playwright`, the icon packages named in the config, and preflight and font CSS under `node_modules/`. The tool never falls back to its own or the global copy. So a project needs `npm ci` (with `playwright` as a devDependency), a built app and Microsoft Edge.
- **Optional peers:** `react >=18`, `react-dom >=18`, `playwright >=1.40`, all `optional: true`. A global install does not install them. They record what a project must provide and are ready for the v0.2.0 dev-dependency form. Icon packages are not declared: their names come from each project's config, and versions differ.
- **Install contents:** the `files` list (`bin`, `src`, `README.md`, `LICENSE`, plus `package.json`). No `build`, `prepare`, `prepack`, `preinstall`, `install` or `postinstall` script, because any of these makes npm install devDependencies and run it during a git install. `"private": true` blocks accidental npm publishing.
- **Node `>=22`**, CI on 22 and 24, Ubuntu and Windows. Travel Toolkit already requires `>=22.12`; 18 and 20 are past end of life.
- **`.gitattributes` with `* text=auto eol=lf`.** `render.mjs` builds the page from multi-line template literals, so a CRLF checkout of the tool would change the generated page.
- **The `design:build`, `design:verify` and `design:test` scripts are removed, not rewired.** `design:build` becomes `design-audit build` (or `da build`), `design:verify` becomes `design-audit verify`, and `design:test` goes away because the tests live in `<DA>`. Neither `package.json` then names design-audit, and no script fails on a machine without it. The page text that says `npm run design:verify` is updated to `design-audit verify`. (The alternative, keeping wrapper scripts that call the global command, would leave the page text alone; it is not taken.)
- **CSS nesting and `!important`: documented, not handled, in v0.1.0.** Observed: a nested rule is read as a top-level rule or as a garbled selector; `!important` is ignored when picking the winning value, including its reversed order across layers. A search found no nesting in either project; both use `!important`, but not inside `@layer`. Handling them needs a real CSS parser; that is a later change.

### Install and upgrade (owner's machine)

| Action | Command |
|--------|---------|
| Install | `npm install -g --allow-git=root "github:ChefMooon/design-audit#v0.1.0"` |
| Check | `da --version`, `npm ls -g design-audit` |
| Upgrade | the install command with the new tag (it replaces the old version) |
| Roll back | the install command with the older tag |
| Remove | `npm uninstall -g design-audit` |

- The private repo is fetched with the owner's existing GitHub credentials; no token is added anywhere.
- `--allow-git=root` is required by npm 12 and accepted by npm 10.9.8.
- Global packages belong to one Node installation. After switching Node versions with a version manager, run the install command again.
- Tags are never moved; a fix gets a new tag.
- `npm link` in `<DA>` is for developing design-audit only: it runs whatever is in the working tree.

Daily use, inside a project: `npm run build`, then `da build` or `da verify`.

### Phases

#### P1 · Move the tool verbatim

- **depends_on:** none. **parallel_safe:** no. **effort:** medium. **size:** L
- **Files:** create `src/core/{built-css,contrast,css-extract,diff,icons-extract,index,measure,render}.mjs`, `test/specimen.test.mjs`, `scripts/parity.mjs`, `.gitattributes`; modify `package.json`, `package-lock.json`.
- **Steps:**
  1. Add `.gitattributes`.
  2. Write the 8 modules from `git -C <PP> show 841aeaa:tools/design-specimen/<file>` (exact bytes, no edits).
  3. Port `specimen.node-test.mjs` to `test/specimen.test.mjs`. Only change import paths and `toolsDir` (now `src/core`).
  4. `package.json`: add `devDependencies.playwright ^1.65.2` (the browser tests resolve it from the test file) and the optional peers.
  5. Add `scripts/parity.mjs <projectRoot>`: import `buildSpecimen` from `<projectRoot>/tools/design-specimen/index.mjs` and from `../src/core/index.mjs`, build both **in memory** (writes nothing), print `IDENTICAL` and exit 0, or print `diffLines` and exit 1.
- **Acceptance:**
  - For each of the 8 files, `git hash-object src/core/<file>` equals `git -C <PP> rev-parse 841aeaa:tools/design-specimen/<file>`.
  - `npm test`: all pass, 0 skipped, including the 45 ported tests (needs Edge).
  - After `npm run build` in each project, `node scripts/parity.mjs <PP>` and `node scripts/parity.mjs <TT>` print `IDENTICAL`.
  - `git -C <PP> status --short` and `git -C <TT> status --short` show nothing new apart from `dist/` (ignored).
- **Checks:** `npm test`; the two parity commands.
- **docs:** none.

#### P2 · CLI, packaging, CI

- **depends_on:** P1. **parallel_safe:** no. **effort:** heavy (cross-cutting). **size:** L
- **Files:** modify `bin/index.js`, `src/cli.js`, `src/core/index.mjs`, `test/specimen.test.mjs`, `test/cli.test.js`, `test/runtime.test.js`, `package.json`, `package-lock.json`, `.github/workflows/ci.yml`; create `src/commands/{build,verify,report}.js`, `test/package.test.js`; delete `src/commands/example.js`, `src/utils/config.js`, `test/example.test.js`.
- **Steps:**
  1. `package.json`: name `design-audit`, version `0.1.0`, `private: true`, both bins, `engines.node >=22`, drop `main` and `env-paths`, keep `files`.
  2. `build` and `verify` subcommands with `--root`, `--config`, `--content`, `--output`, `--skip-measure`; `--dry-run` on `build`. Keep the source behaviour and output, written through `atomicWrite`. `report.js` holds the diagnostics printing. Message prefixes become `design-audit build` / `design-audit verify`.
  3. Remove `parseCliArgs`, `main` and `isMainModule` from `core/index.mjs`. `buildSpecimen` and `verifySpecimen` stay unchanged.
  4. Global flags `-h -V -v -d -q`; `DESIGN_AUDIT_DEBUG`; exit 0 success, 1 drift or failure, 2 usage, 130 interrupted. Unknown flags now exit 2 (the old tool ignored them).
  5. Tests: the `parseCliArgs` case and the junction case move to `cli.test.js` (flags parse on both subcommands; the CLI runs through a junction). `greet` and config-precedence cases retire with their code.
  6. CI: matrix `ubuntu-latest` and `windows-latest` × Node 22 and 24; `DESIGN_AUDIT_REQUIRE_BROWSER=1`, and `findBrowser` in the tests fails instead of skipping when it is set.
- **Acceptance:**
  - `cli.test.js` covers: `--help` lists `build` and `verify`; `--version` prints `0.1.0`; `verify` exits 1 on a stale page and 0 after `build`; `build --dry-run` writes nothing; an unknown command or flag exits 2.
  - `package.test.js` covers: both bin names; the packed file list has nothing outside `bin/`, `src/`, `README.md`, `LICENSE`, `package.json`; none of the six forbidden scripts exist; all peers are optional; no CR bytes in `bin/` or `src/`.
  - `package.test.js` also installs the packed tarball with `npm install -g --prefix <tmp>` and, from that install, runs `build` then `verify` inside a fixture project outside the prefix. The fixture's own fake `react`, `react-dom` and icon package (and a stand-in `playwright`, for one measuring case) are the ones used; `react` and `playwright` are absent from the prefix. A fixture without `playwright` fails with the "Could not resolve" message naming the project.
  - `node scripts/parity.mjs` is still `IDENTICAL` for both projects.
- **Checks:** `npm test`; `npm pack --dry-run`.
- **docs:** none (P5).

#### P3 · CSS extraction fixes

- **depends_on:** P2. **parallel_safe:** no. **effort:** medium. **size:** M
- **Files:** modify `src/core/css-extract.mjs`; create `test/css-cascade.test.mjs`.
- **Reproduced today:**
  - `extractTokens` lifts every `prefers-color-scheme: dark` block out before ordering layers, so an unlayered dark query followed by a layered one reports the layered value, and `@layer a, b` order is ignored between queries.
  - `applyLayerOrder` treats `@layer` inside a string as a real rule and scrambles the CSS. `/*` inside a string also swallows the rules after it.
  - `a.css` → `b.css` → missing `gone.css` is reported as "imported from src/a.css".
- **Steps:**
  1. Order dark rules by layer: walk `@layer` blocks and dark queries together, keeping for each layer bucket its normal rules and its dark-query rules. Build the dark map bucket by bucket, lowest first: the bucket's dark queries, then its explicit dark selectors. Unlayered-only CSS must behave as before.
  2. Make comment stripping string-aware, and protect `{ } ; @ / *` inside quoted strings while `applyLayerOrder`, `removeMediaPrint`, `removeMediaBlocks`, `parseCssRules` and `extractTokens` scan; restore them in returned values. Attribute selectors such as `[data-theme="dark"]` must still match.
  3. Pass the importing file through `expandCssImports` to `onMissing`.
  4. Add the tests.
- **Acceptance (new tests):**
  - `:root{--a:white} @media (prefers-color-scheme: dark){:root{--a:unlayered}} @layer base{@media (prefers-color-scheme: dark){:root{--a:layered}}}` → dark `unlayered`.
  - `@layer a, b;` with b's dark query written before a's → dark is b's value.
  - An unlayered dark query `:root` beats `@layer base { .dark {…} }`.
  - `.x{content:"@layer q {";color:red} .y{color:blue}` keeps `.x` content intact and reads both colours; `.y{content:"/*"} .x{color:green}` reads `green`.
  - A transitive missing import reports `./gone.css (imported from src/b.css)`.
  - Every existing test passes unchanged.
- **Checks:** `npm test`; parity is `IDENTICAL` for both projects (neither has a dark query or `@layer` text in a string).
- **docs:** none (P5).

#### P4 · Comments in JS/JSX

- **depends_on:** P3 (same file). **parallel_safe:** no. **effort:** medium. **size:** M
- **Files:** modify `src/core/css-extract.mjs`, `package.json`, `package-lock.json`; create `test/comments.test.mjs`.
- **Reproduced today:** `findAncestorClassNames` is given text from a regex comment stripper. `accept="image/*"` deletes real markup up to the next `*/`; `href="//…"` deletes the rest of the line, losing all ancestors; a comment written after a `:` survives and adds a ghost class.
- **Steps:**
  1. Add `@babel/parser ^7.29.0` as a runtime dependency.
  2. `stripComments` removes the comment ranges the parser reports (try TypeScript with JSX, then TypeScript), keeping newlines. If parsing fails, fall back to the current regex. `.css` callers keep the current regex path.
  3. Add the tests.
- **Acceptance (new tests, run through the same path as `extractStaticInlineSvgs`):** only real enclosing classes are returned for: a commented-out `<div>` in `{/* */}`; one in a `//` line; `accept="image/*"` before a later comment; `href="//x.test/y"`; a `//` comment directly after `:`. A file that does not parse does not throw.
- **Checks:** `npm test`; parity is `IDENTICAL` for both projects (a trial with a parser-based stripper gave identical pages today).
- **docs:** none (P5).

#### P5 · Docs and licence

- **depends_on:** P2, P3, P4 (content). **parallel_safe:** yes (only docs files). **effort:** low. **size:** M
- **Files:** modify `README.md`, `LICENSE`; create `AGENTS.md`, `CHANGELOG.md`.
- **Steps:**
  1. README: requirements; the "Install and upgrade" table above; `build` / `verify` / `da`; what the target project must provide (`design/` files, `react`, `react-dom`, icon packages, `playwright`, a built app, Edge); testing. Replace the template sections. Do not document a dev-dependency install yet.
  2. README "Known limits": CSS nesting; `!important`; a dark query inside a layer still beats an unlayered light `:root` (D2); tags written inside JS string literals are read as elements.
  3. `AGENTS.md`: commands, layout, and the rule that `src/` stays free of project-specific names.
  4. `CHANGELOG.md` 0.1.0 entry; fill `LICENSE` with `2026 ChefMooon`.
- **Acceptance:** `rg -n "tool-name|TOOLNAME|greet|\[year\]|\[copyright" README.md LICENSE AGENTS.md CHANGELOG.md bin src test package.json` finds nothing; every command in the README exists in `design-audit --help`.
- **Checks:** that `rg` command; `npm test`.
- **docs:** this phase.

#### G · Release and install (not a worker phase)

1. Helium review of P1–P5 done; owner approves commit and push; CI green on all four matrix cells.
2. Amy Santiago releases `v0.1.0`; the owner approves the tag push. The repo stays private.
3. With the owner's approval, run the install command from "Install and upgrade".
4. `da --version` and `design-audit --version` print `0.1.0`. Then `da verify` passes in `<PP>` and `<TT>` (after `npm run build`), while the copied folders are still there. If not, do not start P6 or P7.

#### P6 · Switch PlankPlan Studio

- **depends_on:** G. **parallel_safe:** yes (separate repo). **effort:** medium. **size:** L
- **Files (in `<PP>`):** modify `package.json`, `design/specimen-content.json`, `docs/design-specimen.generated.html`; delete the 9 files in `tools/design-specimen/`. `package-lock.json`, `design/specimen.config.json`, `docs/design-specimen.html`, `scripts/check-design-specimen.mjs` and `design:check` stay untouched.
- **Steps:**
  1. Leave unrelated uncommitted work alone (there is one modified planner file today).
  2. **Baseline, before any change:** `npm run build`; `npm run design:verify` passes; copy the generated page outside the repo as `before.html`. If verify fails, stop and report.
  3. **Same page from the installed tool:** `da build`, then `cmp docs/design-specimen.generated.html before.html` succeeds. If it differs, stop and report.
  4. Delete `tools/design-specimen/`; remove the `design:build`, `design:verify` and `design:test` scripts; `da verify` passes.
  5. In `design/specimen-content.json`, replace `npm run design:verify` with `design-audit verify` (3 places). Leave `npm run design:check`. Run `da build`.
  6. Run the proof and the checks.
- **Acceptance (page):**
  - `sed 's/npm run design:verify/design-audit verify/g' before.html | cmp - docs/design-specimen.generated.html` succeeds. **The command text is the only named difference.**
  - `da verify` passes with 23/23 measured.
- **Acceptance (works without design-audit):**
  - `git diff --exit-code -- package-lock.json` succeeds, and `package.json` differs only by the three removed scripts.
  - `rg -n "design-audit|tools/design-specimen|design:(build|verify|test)" package.json package-lock.json scripts src` finds nothing.
  - A clean copy of `HEAD` plus this change installs and builds:
    ```sh
    T=$(mktemp -d)
    git clone -q --local . "$T"
    git diff HEAD --binary -- package.json design tools docs/design-specimen.generated.html | git -C "$T" apply
    cd "$T" && npm ci && npm run build
    ```
    Nothing in `npm ci` or `npm run build` calls design-audit. If this fails, run the same without the `git diff` line to see whether `HEAD` fails too, and report.
- **Checks:** `da verify`, `npm run design:check`, `npm run check:deps`, `npm run lint`, `npm test`, `npm run build`, the clean-copy command.
- **docs:** none beyond the page text above (no other project doc names the removed scripts).

#### P7 · Switch Travel Toolkit

- **depends_on:** G; run after P6 succeeds. **parallel_safe:** yes (separate repo). **effort:** medium. **size:** L
- **Files (in `<TT>`):** as P6.
- **Steps:** as P6, with 1 place to replace in the content file. Leave the untracked `docs/plans/power-hour/` alone.
- **Acceptance:** as P6, with 14/14 measured. The 13 "Unverified icon sizes" notices appear today and should be unchanged.
- **Checks:** `da verify`, `npm run typecheck`, `npm test -- --run`, `npm run build`, the clean-copy command.
- **docs:** none.

### Acceptance criteria (overall)

- `da` and `design-audit`, installed globally from the `v0.1.0` tag, run in both projects; nothing is published to npm; the repo is still private.
- Each generated page is byte-identical from the installed tool before any edit, and afterwards differs only by the command text.
- Neither project lists design-audit in `package.json` or its lockfile, and each still passes a clean `npm ci` and build.
- The four bugs have regression tests; nesting, `!important` and D2 are listed as known limits.
- Neither project keeps a copy of the tool; both keep their `design/` folder and page; PlankPlan keeps `design:check`.

### Checks (overall)

In `<DA>`: `npm ci && npm test && npm pack --dry-run`, then `node scripts/parity.mjs <PP>` and `<TT>` (only works before P6/P7, which remove the old tool). In each project: the P6/P7 check lists.

### Manual checks (owner)

1. When each project's `dev` is pushed, confirm the Cloudflare Pages preview build succeeds before merging to `main`. It is a build on a machine without design-audit.
2. Open each generated page once in a browser.

### Risks

- **Publishing the old copy.** `tools/design-specimen/` is not on `origin` in either project yet, but it is in unpushed `dev` commits. Pushing them publishes that code in two public repos, even after P6/P7 remove the folder and although `<DA>` stays private. If it must stay unpublished until v0.2.0, those commits need rewriting before the push; this plan does not do that. Owner's call.
- A page can only be regenerated or verified on a machine with design-audit installed. Project CI does not run these commands today.
- The installed version is not pinned per project. After an upgrade, a changed page shows up as `da verify` drift; `da --version` says which version ran.
- CI browser tests assume the hosted runners include Microsoft Edge (unverified). If one does not, set the test browser channel rather than allowing skips.
- Parity depends on both runs using the same `dist/` and `node_modules`. Measurement needs Edge.
- Found while planning, not in the four bugs: `extractUndefinedVars` has its own comment handling with the same `image/*` flaw, and a missing `@import` inside a `fontCssFiles` entry is never reported (read from the code, not reproduced). Not changed in this plan; candidates for v0.2.0.

### Later (v0.2.0, not planned here)

`init`; making the repo public; optionally listing design-audit as a pinned dev dependency (`allow-git=root` in each project's `.npmrc` for npm 12).

## Run log
### 1. Approved and implementer started (2026-12-23)
Owner approved the plan. Scope of this run: P1–P5 only.
Implementer: claude claude-sonnet-5-6, medium (owner choice). Dispatch ctx_7ee97adb993d, run run_84cc1c17e98b. Reviewer chosen: antigravity helium, medium.
Usage before start: claude session 27%, weekly 74%.

### 2. Implementer report (2026-12-23)
STATUS: done (P1–P5). G, P6, P7 not started. Uncommitted on main @ 61a17f9.
DELEGATION: delegated; P1–P5 each one orc-phase-implementer (sonnet), one at a time.
CHECKS RUN: npm ci pass; npm test (--test-concurrency=2, browser required) 76/76, 0 skipped; npm pack --dry-run pass (20 files); parity PP IDENTICAL, TT IDENTICAL; git diff --check pass; PP and TT status unchanged.
DELETIONS: src/commands/example.js, src/utils/config.js, test/example.test.js.
DEVIATIONS: (1) icons-extract.mjs also changed in P4 (callers pass the file path to stripComments); (2) bare `da` prints help, exit 2 (old script built by default); (3) extra arguments exit 2; package.json description replaced; (4) @babel/parser range set to ^7.29.0 by hand; (5) removeMediaPrint/removeMediaBlocks reuse extractMatchingBlocks; one CSS test input extended so it could fail on old code; (6) README says slightly more than the plan.
OPEN ISSUES: CI matrix not run (Edge on ubuntu unverified); tag install untested; v0.2.0 candidates not in Known limits (extractUndefinedVars and `/*` in strings, unlisted inline SVG check reads raw text, @import/font-face/selector-list scanning ignores strings, unsupported JS syntax falls back to regex); NODE_PATH/legacy global folders could still be searched; manual checks pending.
MODELS: claude-sonnet-5-6 medium; subagents sonnet.
cost: stage=implement harness=claude model=claude-sonnet-5-6/medium time=17m52s usage=session n/a (window reset), +1% weekly

### 3. Review 1 (2026-12-23)
Reviewer: antigravity gemini-helium, medium, read-only. Verdict: clean, no findings. Its checks: npm test 76/76, 0 skipped; npm pack --dry-run pass (20 files); parity PP and TT IDENTICAL; --help matches README. Not reviewed: CI matrix, tag install, G/P6/P7.
cost: stage=review harness=antigravity model=gemini-helium/medium time=2m30s usage=+0% session, +0% weekly

### 4. Run end: P1–P5 complete, waiting on gate G (2026-12-23)
Built P1–P5, uncommitted on main; Captain Holt commits after checking. No fixes needed. Status BLOCKED only because gate G (owner-approved push, tag, global install) precedes P6 and P7.
Open: CI matrix not run; tag install untested; owner may confirm that bare `da` prints help and exits 2 (recommended: keep); manual checks pending after P6/P7; v0.2.0 candidates listed in entry 2.
Cost summary: plan n/a (claude-sonnet-5-6/high); implement claude claude-sonnet-5-6/medium 17m52s, session n/a, +1% weekly; review antigravity gemini-helium/medium 2m30s, +0%; total 20m22s. Size L.

### 5. Implementer report: P6 and P7 (2026-12-23)
STATUS: done (P6, P7). Nothing staged or committed. `<PP>` on dev @ 841aeaa, `<TT>` on dev @ 10565e3.
DELEGATION: delegated; P6 then P7, each one orc-phase-implementer.
GATE G (before any change): `da --version` 0.1.0; `npm run build` and `da verify` pass with the copied folders present: PP 23/23, TT 14/14.
CHECKS P6 (PP): baseline build and design:verify pass; `da build` cmp with before.html identical before any edit; sed-then-cmp proof pass (command text is the only difference); da verify 23/23; design:check, check:deps, lint (0 errors, 1 warning in an unchanged file), npm test 705/705 (88 files, 2 workers), build, git diff --check pass; package-lock unchanged; reference search empty (Grep tool, not rg); clean copy npm ci and build pass.
CHECKS P7 (TT): baseline pass; identical before any edit; sed-then-cmp proof pass; da verify 14/14, the same 13 unverified-icon notices; typecheck, npm test 1889/1889 (166 files, 2 workers), build, git diff --check pass; package-lock unchanged; rg search empty; clean copy npm ci and build pass.
FILES (each project): modified package.json (three design:* scripts removed), design/specimen-content.json (PP 3 places, TT 1), docs/design-specimen.generated.html.
DELETIONS (each project): the 9 files in tools/design-specimen/.
DEVIATIONS: the phase subagents did not read the projects' VISION.md / STRATEGY.md, which their AGENTS.md files ask for.
OPEN ISSUES: manual checks pending (Cloudflare Pages preview after dev is pushed; open each page in a browser). Plan risk still applies: pushing the unpushed dev commits publishes the old tool code; owner's call. The clean-copy npm ci printed npm audit advice; no dependencies changed. before.html baselines and clean clones are left in the system temp folder, outside all repos. Frontmatter `phases` not updated (only status was in scope).
MODELS: claude sonnet, medium; subagents orc-phase-implementer.
cost: stage=implement harness=claude model=sonnet/medium time=subagents 18m03s usage=n/a

<!-- run-log-end -->
