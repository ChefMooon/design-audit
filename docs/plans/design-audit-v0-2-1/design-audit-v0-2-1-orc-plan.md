---
name: design-audit-v0-2-1
type: orc-plan
status: IN_REVIEW
source_brainstorm: none
planner: claude-sonnet-5-6/medium
implementer: claude claude-sonnet-5-6
created: 2026-12-23
phases: 3/3
size: M
files: about 17
plan_time: n/a
plan_usage: n/a
---
# Plan: design-audit v0.2.1

## Plan (draft)

Not approved. Claude Sonnet 5.6 builds it next.

### Summary

`init`, `build` and `verify` default to `docs/design/specimen.config.json` and `docs/design/specimen-content.json`. The old `design/` folder gets no fallback, detection or message. PlankPlan Studio and Travel Toolkit move their files, then CM Modding Tools gets the tool.

Owner request: "Let's update to v0.2.1. I dont want to handle the old location in the tool, users will have to move manually or delete the old versions. We can do that now, no one is using this tool yet. Once the change is verified on the two projects, you can move on the third"

**Rules**

- No push, tag, release, merge, deploy or global reinstall. Workers do not commit.
- Leave these uncommitted items alone: `<PP>` `src/lib/planner/core-adapter.ts`, `<TT>` `docs/plans/power-hour/`, `<CM>` `docs/plans/bounding-shape/`. No `git add -A`, stash, checkout or reset.
- Run the tool only as `node <DA>/bin/index.js`, never the installed `da` or `design-audit`.

| Placeholder | Repo | Branch, HEAD |
|-------------|------|--------------|
| `<DA>` | `design-audit` | `main`, `993b0af` |
| `<PP>` | `plankplan-studio` | `dev`, `96b0eca` |
| `<TT>` | `travel-toolkit` | `dev`, `c11ebe8` |
| `<CM>` | `cm-modding-tools` | `main`, `0df17cc` |

### Owner decisions to check

Each takes the conservative option. None blocks the build.

1. **`docs/SPEC.md` is not changed.** It is the generic CLI template spec and names no config location.
2. **The CHANGELOG entry `0.2.1` has no date,** since nothing is released. The README install commands name `#v0.2.1`, a tag that does not exist yet.
3. **A linked `docs/design` is refused** by `init`, as a linked `design` was. A linked `docs` is accepted only when it leads to a folder inside the project.
4. **CM Modding Tools gets no dependency and no package script.** The other two have none for design-audit (`design:check` in PlankPlan checks its own hand-kept page).
5. **Old records keep the old paths** (`docs/plans/`, the `0.2.0` changelog entry).
6. **After the commits, the installed `da` will not find the moved files** until it is updated to a released 0.2.1. Until then use the checkout.

### Findings (checked 2026-12-23)

- The default paths are in `src/core/init.mjs` (`CONFIG_PATH`, `CONTENT_PATH`), `src/core/index.mjs` (`buildSpecimen`, `verifySpecimen`) and the help text in `src/commands/build.js` and `init.js`.
- Paths inside a config are relative to the project root or to the output page, never to the config file. Moving the two files needs no value changes.
- `init` assumes one level in two places: `writeNewFiles` makes `design` with a non-recursive `mkdirSync` and removes only that folder on failure; `inspectProject` checks only that one folder with `lstat`.
- A `docs` that is a file passes the current output check, so it needs its own refusal.
- A search of `<PP>` and `<TT>` outside generated HTML found no reference to the `design/` folder. `src/components/design/`, `lib/planner/design/` and the measure id `design` are unrelated and must not change.
- `<CM>` has no design-audit files, and lists `playwright`, `tailwindcss` and `lucide-react`.

### Overview

| id | goal | files | parallel_safe | effort | size |
|----|------|-------|---------------|--------|------|
| P1 | New default location, version 0.2.1 | about 12 | no | medium | M |
| P2 | Move and verify `<PP>` and `<TT>` | 2 renames each | no | low | S |
| P3 | Add the tool to `<CM>` | 3 new | no | medium | S |

Chain P1 → P2 → P3. Risk: low.

### Phases

#### P1 · Default location `docs/design/`

- **depends_on:** none. **effort:** medium. **size:** M
- **Files:** `src/core/init.mjs`, `src/core/index.mjs`, `src/commands/init.js`, `src/commands/build.js`, `README.md`, `AGENTS.md`, `CHANGELOG.md`, `package.json`, `package-lock.json`, `test/` (`cli`, `init`, `specimen`, `package`, `empty-states`).
- **Steps:**
  1. Change the default paths and help texts to `docs/design/`.
  2. `inspectProject`: refuse, writing nothing, when `docs` exists and is not a folder inside the project (a link to one is fine), when `docs/design` exists and is not a real folder, or when `docs/design` would resolve outside the project (use `pathInside`). Do this for `--output` elsewhere too. Ignore `design/` entirely.
  3. `writeNewFiles`: create `docs/design` with its parent. On failure remove only the files and the empty folders this run created (`docs/design`, then `docs`).
  4. Update the test fixtures and assertions. The mocks of `mkdirSync` and the failed-write test in `test/init.test.mjs` must still test what they name.
  5. README: new paths and refusal list, install and upgrade `#v0.2.1`. AGENTS.md: the `design/` rule.
  6. `npm version 0.2.1 --no-git-tag-version`; update the version test. CHANGELOG `## 0.2.1`: the default location changed; move both files to `docs/design/` by hand (`git mv`) or delete them and run `init` again; `--config` / `--content` still take any path.
- **Acceptance:**
  - `init` in an empty fixture writes both files under `docs/design/`; `build` and `verify` then pass with no flags.
  - New tests: no `docs/` yet; `docs/` already holding other files; `docs` is a file; `docs/design` is a file or a link; `docs` links outside, with `--output` elsewhere; a failed write leaves the tree as it was, with and without an existing `docs/`.
  - `--dry-run` creates neither `docs/` nor `docs/design/`.
  - `git grep -nP "(?<!docs/)design/specimen" -- src test README.md AGENTS.md` finds nothing.
  - `node bin/index.js --version` prints `0.2.1`.
- **Checks:** `DESIGN_AUDIT_REQUIRE_BROWSER=1 npm test`; `npm pack --dry-run`; `git diff --check`; LF line endings.

#### P2 · PlankPlan Studio and Travel Toolkit

- **depends_on:** P1. **effort:** low. **size:** S
- **Steps,** in each of `<PP>` and `<TT>`, on `dev`:
  1. Save `git status --porcelain`. Run `npm run build`.
  2. Baseline, before moving: `node <DA>/bin/index.js verify --config design/specimen.config.json --content design/specimen-content.json`. If it fails, the drift already exists: stop and report.
  3. Make `docs/design/`, then `git mv` both files into it. Leave the renames staged.
  4. Search again for references to the old folder (tracked files, not `docs/plans/`); fix any found.
  5. `node <DA>/bin/index.js build`, then `verify`, with no flags. In `<PP>` also `npm run design:check`.
- **Acceptance:** both `verify` runs pass; `docs/design-specimen.generated.html` is byte-identical to `HEAD` (explain any difference and stop); `git diff --cached -M --stat` shows two pure renames; `git status` otherwise matches step 1.
- **Checks:** the commands above.

#### P3 · CM Modding Tools

- **depends_on:** P2, passed in **both** projects. Otherwise do not start. **effort:** medium. **size:** S
- **Files:** new `docs/design/specimen.config.json`, `docs/design/specimen-content.json`, `docs/design-specimen.generated.html`.
- **Steps:**
  1. Save `git status --porcelain`. `npm run build`.
  2. `node <DA>/bin/index.js init --dry-run`, then `init`, `build`, `verify`.
  3. Run `npm run build` again, then `verify` again: Tailwind may read class names from the new files. If it fails, run `build` and repeat once; if still failing, stop and report.
  4. Open the page in Edge, light and dark: no console errors, no `?` icon cards, readable text.
- **Acceptance:** `init`, `build`, `verify` pass without hand edits (the 0.2.0 trial did); only the three files are new; `package.json` and the lockfile are unchanged. A problem in design-audit is fixed in `<DA>` with a test, then `<PP>` and `<TT>` are verified again.
- **Checks:** the commands above; `npm run lint`; `npm test`.

### Acceptance criteria (overall)

- All three projects verify with the 0.2.1 checkout and default paths.
- The tool has no code for the old location.
- Nothing committed, pushed, tagged, released or reinstalled; the listed uncommitted items are untouched.

### Manual checks (owner)

1. Review the CM Modding Tools page and edit its two files as wanted (decisions are the owner's to write).
2. Commit each repo.

### Risks

- A project not yet moved fails with a plain "file not found" from 0.2.1. Accepted by the request.
- `<PP>`'s uncommitted source change goes into its app build. The baseline in P2 step 2 separates this from the move.
- Byte parity depends on the same `node_modules` and Edge as the committed page.

## Run log

### 1. Implementer report (2026-12-23)

STATUS: done. DELEGATION: delegated, one orc-phase-implementer (default sonnet) per phase. Nothing committed, pushed, tagged, released or reinstalled. Repos PP, TT and CM are nested one folder deeper (`general-dev/<name>/<name>`).

PHASES: P1 done; P2 done (with the deviation below); P3 done.

CHECKS RUN
- design-audit: `npm test` (browser required, 2 workers) 122 passed; `npm pack --dry-run`, `git diff --check`, LF pass; no `design/specimen` without `docs/`; `--version` 0.2.1.
- PlankPlan Studio: build, baseline verify, verify after the move, `design:check` pass; re-run after the text fix.
- Travel Toolkit: build, baseline verify, verify after the move pass; HTML byte-identical to HEAD; no stale path text.
- CM Modding Tools: init, build, verify pass without hand edits; lint and test (27) pass; package.json and lockfile unchanged; Edge light and dark: no console errors, no `?` cards. The verify after the second `npm run build` failed once on the embedded Tailwind CSS, then passed after one `build` repeat (the plan allows this).
- Final verify in all three projects: pass.

CM page: `general-dev/cm-modding-tools/cm-modding-tools/docs/design-specimen.generated.html`

FILES CHANGED
- design-audit: AGENTS.md, CHANGELOG.md, README.md, package.json, package-lock.json (version), src/commands/{build,init}.js, src/core/{index,init}.mjs, test/{cli,empty-states,init,package,specimen}.
- PP and TT: `design/specimen.config.json` and `design/specimen-content.json` renamed to `docs/design/` (staged). PP also: one path in the content file and the generated HTML (unstaged).
- CM (new): docs/design/specimen.config.json, docs/design/specimen-content.json, docs/design-specimen.generated.html.

DELETIONS: the empty `design/` folders in PP and TT; temporary files the run created. No other files.

DEVIATIONS
- PP: the notes text on the page named `design/specimen-content.json`. Coordinator chose to fix it, so the generated HTML differs from HEAD in that path only.
- P1: existing `docs` does not exist assertions in test/cli.test.js now assert `docs/` holds only `design`; the mkdirSync mock in test/init.test.mjs adapted to two calls; old `design` refusal tests replaced.

OPEN ISSUES
- CM page: "Heading 1" and "Heading 2" samples render at 16px/400 although labelled with the measured values (`init` writes unclassed `<h1>`/`<h2>`).
- CM page, light mode: 5 small labels at 4.35:1, under 4.5:1.
- CM page: 1 of 6 measure targets not measured; 8 lucide icon sizes unverified. It embeds built CSS, so CSS changes need a new `build`.
- `init` accepts a `docs` link that points at the project root itself.
- Manual checks pending (owner): review the CM page and its two files; commit each repo.

### 2. Review fixes (2026-12-23)

STATUS: done. Done directly by the implementer (two small fixes). Nothing committed or staged.

- `init` now refuses a `docs` link that points at the project root.
- CM H1/H2 samples: new opt-in typography row flag `sampleFromMeasured`, set by `init` on the h1 and h2 rows of a measured Tailwind project. The sample takes the measured size, weight, line height, tracking and case. PlankPlan Studio and Travel Toolkit do not set it; both pages verify unchanged.
- CM: added the flag to the two rows of `docs/design/specimen-content.json` (what a fresh `init` would write) and rebuilt the page. Edge light and dark: H1 48px/800, H2 24px/700, no console errors.

CHECKS RUN: `npm test` (browser required, 2 workers) pass, 124 tests; the three new or extended tests fail with the fixes disabled; `git diff --check` and LF pass; `verify` passes in all three projects, CM also after an app rebuild.

FILES CHANGED: src/core/{init,render}.mjs, src/commands/init.js, test/init.test.mjs, README.md, CHANGELOG.md; CM docs/design/specimen-content.json and docs/design-specimen.generated.html.

Screenshots (not for commit): docs/plans/design-audit-v0-2-1/screenshots/cm-typography-{light,dark}.png. DELETIONS: temporary scripts only.

OPEN ISSUES for the owner
- 4.35:1 small labels in light mode: the app's own muted token pair, left as is.
- The `input` target is not measured: the measured route has no input, left as is.
- CM Button and Link samples also differ from their labels (seen in the screenshot); not part of this task. The same flag could be added to those rows.

<!-- run-log-end -->
