---
name: design-audit-v0-2-0
type: orc-plan
status: COMPLETED
source_brainstorm: none
planner: claude-sonnet-5-6/medium
implementer: claude claude-sonnet-5-6/medium
created: 2026-12-23
phases: 4/4
size: L
files: 18
plan_time: n/a
plan_usage: n/a
---
# Plan: design-audit v0.2.0

## Plan (draft)

Not approved. Written unattended. An Antigravity Helium reviewer checks it next, then Claude Sonnet 5.6 builds it.

### Summary

v0.2.0 adds `design-audit init`, fixes what a trial on a third React project showed, prepares the repository for going public (without making it public), and sets the version to 0.2.0.

Not authorized: push, tag, release, making the repo public, reinstalling the global command (the installed v0.1.0 stays), and commits or changes in any other project. Workers do not commit.

Placeholders: `<DA>` = this repo, `<TRIAL>` = the CM Modding Tools checkout (`cm-modding-tools`, `0df17cc`), `<PP>` / `<TT>` = the PlankPlan Studio and Travel Toolkit checkouts, `<TMP>` = a new empty folder under the system temp folder. This file uses no personal local paths.

### Owner decisions to check

Each takes the conservative option. None blocks the build.

1. **`init` writes two files only** (`design/specimen.config.json`, `design/specimen-content.json`). No package.json, `.gitignore`, scripts, installs or generated page.
2. **No `--force`.** An existing file is always kept. To regenerate one, delete it first.
3. **Page changes apply only where the old page was empty or wrong,** and Tailwind weight reading is opt-in (`sources.tailwindWeightClasses`), so `<PP>` and `<TT>` pages stay byte-identical.
4. **Docs that name other projects and helper bots stay** (`docs/plans/design-audit/`, this file, `docs/SPEC.md`, the two template plans). Before going public, decide whether to delete them. Deleting leaves them in history; this plan never rewrites history.
5. **The README install command names `#v0.2.0`,** a tag that does not exist until the release.
6. **No major dependency upgrades** (`@babel/parser` 8, `commander` 15). `npm audit` reports 0 vulnerabilities today.
7. **`scripts/parity.mjs` is deleted.** It imports the project copies of the old tool, which no longer exist.

### Findings the plan rests on (checked 2026-12-23)

**Trial.** The v0.1.0 code (working tree) ran on a throwaway copy of `<TRIAL>` with a hand-written config. `build` and `verify` passed: 38 tokens, 3/3 measured. `<TRIAL>`'s `git status` was the same before and after; the copy was then deleted.

Why `<TRIAL>`: a different app from the two existing users, with the common shadcn stack (Tailwind 4, Radix, lucide-react, a `@fontsource` font, class-based dark theme, OKLCH tokens), already built, and with `playwright` as a devDependency, so measurement works without installing anything. Its only uncommitted item is an untracked plan folder. Not picked: `mooon-gen` (uncommitted source changes, no `playwright`), `cm-ui-library` (no direct `playwright`).

| # | Seen on the trial page | Fix |
|---|------------------------|-----|
| F1 | "Weights in use 400 to 700" with an empty weight ramp. Weights come only from `font-weight` and `fontWeight`; the app uses `font-medium`, `font-semibold`, `font-bold` classes. The stat is a made-up default. | P1: opt-in class reading; `n/a` and no ramp when no weights |
| F2 | 4 "undefined" variables, all `--radix-*`, set by Radix at run time | P2: `init` adds the ignore prefix |
| F3 | An empty yellow findings box, `Checked .`, and a "Decisions" chapter with only a "Copy decisions" button | P1: omit each when empty |
| F4 | Without typography rows the Typography chapter is nearly empty | P2: `init` writes starter rows |
| F5 | 8 icons marked "unverified" (sized by class, not by a `size` prop) | Not fixed: honestly labelled. Listed in "Later" |
| F6 | `--radius` appears in the colour table with an empty swatch | Not fixed: fixing changes existing pages. Listed in "Later" |

`init` does not exist yet, so its trial is P3.

**Public readiness.**

- History of `main`, `origin/main` and `v0.1.0`: a pattern scan (tokens, keys, private-key blocks, passwords, e-mail addresses, local user paths) found no secrets and no personal details. Authors and tagger are GitHub `noreply` addresses.
- 10 `refs/orca/checkpoints/*` refs exist locally and are not on `origin`. A scan for the owner's name, user paths and GitHub tokens found nothing. Still, never push with `--mirror`.
- `origin` has `main` at `442752a` (the tagged commit) and tag `v0.1.0`; local `main` is one docs commit ahead.
- Tracked docs name PlankPlan Studio, Travel Toolkit, "Captain Holt", "Amy Santiago", an internal item number and other projects' commit ids. Not secrets; see decision 4.
- Licence: MIT, `2026 ChefMooon`. Runtime dependencies are MIT (`@babel/*`, `commander`) and ISC (`picocolors`); dev dependencies are Apache-2.0 (`playwright`). Nothing third-party is vendored in `src/`.
- CI uses `actions/checkout@v4` and `actions/setup-node@v4`. Latest today: `v7.0.1` and `v7.2.0`, both on `node24`.
- `CHANGELOG.md` says `0.1.0 (unreleased)`; the `v0.1.0` tag is dated 2026-12-23.

### Overview

| id | goal | files | parallel_safe | effort | size |
|----|------|-------|---------------|--------|------|
| P1 | Fix the trial's page problems (F1, F3) | 4 | no | medium | M |
| P2 | `design-audit init` with `--dry-run` and tests | 4 | no | heavy | L |
| P3 | Trial `init` on `<TRIAL>`, fix what it shows, confirm no change to existing pages | as found | no | medium | M |
| P4 | Public readiness, docs, CI, version 0.2.0 | 10 | no | medium | M |

Chain P1 → P2 → P3 → P4. Risk: medium (detection guesses; byte parity).

### `init` design

`design-audit init [--root <dir>] [--output <file>] [--dry-run]`, plus the global flags.

**Writes**

| Choice | Why |
|--------|-----|
| Only `design/specimen.config.json` and `design/specimen-content.json` (2-space JSON, LF, final newline), creating `design/` | They are exactly what `build` needs. Everything else is the project's to decide. |
| The default paths, with no `--config` / `--content` | `build` then works with no flags. |
| `output` defaults to `docs/design-specimen.generated.html`; `--output` changes it and must stay inside the project | It is the name both existing users have. |

**Never overwrites**

- Each file is created with the exclusive `wx` flag, not with `atomicWrite` (its rename replaces files). A file or link already there is kept and reported as `kept`.
- A missing file is still written when the other exists. When the config already exists, the content file has no typography rows, since their ids might not match it.
- Both present: nothing is written, exit 0. This makes re-running safe.
- If a write fails, only a file this run created is removed.

**Refuses (exit 1, nothing written):** no `package.json`; `react` in neither `dependencies` nor `devDependencies`; no code folder; `design` exists and is not a folder; `--output` outside the project.

**Detection** reads files only. It runs no project code (no import of `vite.config`), no network, no install. Lists are sorted and paths use `/`, so the same project gives the same output. Anything not detected gets the safe default and a printed note.

| Item | How | Why |
|------|-----|-----|
| Title, storage prefix | `<title>` in `index.html`, else the package name | The name the app already shows |
| Code folders | `src`; else those of `app`, `pages`, `components`, `lib` that exist | Vite layout first, then Next without `src` |
| CSS files | every `.css` under the code folders, without test folders | Undefined variables need all definitions |
| Token file | the CSS file with the most custom properties in `:root`; ties: `index.css`, `globals.css`, then path order | Where tokens really are, not a fixed name |
| Theme | in the token file, `[data-theme="dark"]` → attribute mode; else `.dark` → class mode; else defaults, with a note | The two conventions the tool supports. Also sets `lightSelector` / `darkSelector` |
| Tailwind | `tailwindcss` is a dependency | Sets `sources.tailwindWeightClasses`, `css.preflightPath` (only if `node_modules/tailwindcss/preflight.css` exists) and ignores `--tw-` |
| Radix | `radix-ui` or any `@radix-ui/*` dependency | Ignores `--radix-` (F2) |
| Built app folder | a literal `outDir` string in `vite.config.*`; else `react-scripts` → `build`, `next` → `out`, `electron-vite` → `out/renderer`; else `dist` | Note when the folder has no `index.html` |
| `specimenLinks` | `[]` | The tool then inlines the built CSS |
| Measurement | only if the project lists `playwright`: route `/`, required target `body`, optional `h1`, `h2`, `button`, `input`, `a` | The tool resolves `playwright` from the project. Optional targets cannot fail a build. Without it, omit `measure` and print how to add it |
| Icon packages | a dependency that the source imports, from: `lucide-react`, `@phosphor-icons/react`, `@radix-ui/react-icons`, `@tabler/icons-react`, and each imported subpath of `react-icons` and `@heroicons/react` | Only named imports are read; unused packages add empty sections |
| SVG folders | `src/assets/icons`, `src/icons`, when they hold `.svg` | Conventional places; `public/` is mostly favicons and brand art |
| Inline SVGs | `inlineSvgDirs` = code folders; every `.tsx` / `.jsx` there with `<svg` goes in `inlineAutoExtractFiles` | The first `verify` passes, and a new inline SVG later is flagged |
| Logo, favicon | `public/favicon.svg`, relative to the output folder | The only reliable asset name |
| Contrast pairs | shadcn names, only when both tokens exist: foreground/background, card-foreground/card, primary-foreground/primary, muted-foreground/background; else `[]` | No guessed pairs |

**Content file:** title, one-line lead, `checkedDate` = today (local, `YYYY-MM-DD`), a `checkedNote` naming `design-audit verify`, nav (Typography, Colours, Icons), conditional findings (contrast failures, undefined variables, hard-coded colours), `decisions.items: []`, one "Base elements" typography section with a row per measure target, and headings for colours and icons. Decisions are the owner's to write.

**Output:** one line per file (`wrote`, `kept`, or with `--dry-run` `would write`), the detected values, the notes, and the next steps (`npm run build`, `da build`). `--dry-run` also prints each file it would write and writes nothing, not even `design/`. `--quiet` keeps only errors.

### Phases

#### P1 · Page fixes from the trial

- **depends_on:** none. **effort:** medium. **size:** M
- **Files:** modify `src/core/css-extract.mjs`, `src/core/index.mjs`, `src/core/render.mjs`; create `test/empty-states.test.mjs`.
- **Steps:**
  1. `extractWeightsUsed` takes an option; `buildSpecimen` passes `config.sources.tailwindWeightClasses`. When true, count `font-thin` … `font-black` class names (100–900) in comment-stripped JS/TS, also after variants (`hover:font-bold`). `font-sans`, `font-mono` and `font-[...]` are not weights. Off by default.
  2. In `render.mjs`, omit: the findings box with no findings; the "Checked" line with neither `checkedDate` nor `checkedNote` (with only a note, print the note alone); the Decisions chapter with no items. With no weights, the stat reads `n/a` and the Weight Ramp section is omitted.
  3. Non-empty branches must emit the same bytes as before, whitespace included. The page scripts must run without errors when the omitted elements are absent.
- **Acceptance:** tests cover each empty case, its non-empty counterpart, the flag on and off, and a browser load of an all-empty page with no console errors. All existing tests pass unchanged.
- **Checks:** `npm test`.

#### P2 · `init`

- **depends_on:** P1. **effort:** heavy. **size:** L
- **Files:** create `src/core/init.mjs` (detection and file text; no writes), `src/commands/init.js` (writing and messages), `test/init.test.mjs`; modify `src/cli.js`.
- **Steps:** as "`init` design". `src/` keeps no project-specific names; the existing test that scans `src/core` for them must pass.
- **Acceptance (`test/init.test.mjs`, fixtures in temp folders):**
  - `--help` lists `init`; unknown flags and extra arguments exit 2.
  - A Vite + Tailwind + lucide fixture: expected values; then `build` and `verify` exit 0 with no edits (with `--skip-measure` on both; one more case measures, when Edge is available).
  - `data-theme` fixture → attribute mode; no `playwright` → no `measure` and a note; no dark selector → note; `react-icons` subpaths; a fixture without `src`.
  - `--dry-run` leaves the folder tree identical and prints both files.
  - Existing config, existing content, and both: existing bytes unchanged; the other file written; exit 0; a second run changes nothing.
  - Each refusal exits 1 and creates nothing.
  - Two runs on copies of one fixture give identical files (date fixed or ignored).
  - No file outside `design/` is created or changed by `init`.
- **Checks:** `npm test`.

#### P3 · Trial on the third project

- **depends_on:** P2. **effort:** medium. **size:** M
- **Files:** as the trial shows, in `<DA>` only.
- **Steps:**
  1. Save `git -C <TRIAL> status --porcelain` and `rev-parse HEAD`.
  2. Copy `<TRIAL>` to `<TMP>` **without** `.git` and `overview-video`, not following junctions or links (robocopy `/XJ`). Copy `node_modules` too; do not link it. Keep any scripts outside the copy.
  3. In the copy: `npm run build`; `node <DA>/bin/index.js init --dry-run`, then `init`, `build`, `verify`, each with `--root <TMP>`.
  4. Open the page in Edge, light and dark: no console errors, no `?` icon cards, tokens match the source, no empty chapters, weights listed.
  5. For each problem in design-audit, add a failing test, then fix it. Record what is not fixed under "Later". Repeat from a fresh copy.
  6. Parity for existing users: in fresh copies (same way) of `<PP>` and `<TT>`, run `npm run build`, then `node <DA>/bin/index.js verify --root <copy>` must pass against their committed pages. If it fails, run the installed `da verify` on the same copy: a failure there too is existing drift (report it), otherwise fix `<DA>`.
  7. Confirm step 1's output is unchanged, then delete the copies.
- **Acceptance:** `init`, `build`, `verify` pass on the copy without hand edits; `<TRIAL>` is unchanged; `<PP>` and `<TT>` copies verify. The Run log lists each finding, fixed or not.
- **Checks:** `npm test`; the commands above.

#### P4 · Public readiness, docs, CI, version

- **depends_on:** P3. **effort:** medium. **size:** M
- **Files:** modify `README.md`, `CHANGELOG.md`, `AGENTS.md`, `package.json`, `package-lock.json`, `.github/workflows/ci.yml`, `test/cli.test.js`; delete `scripts/parity.mjs`; create `docs/plans/design-audit-v0-2-0/public-readiness.md`.
- **Steps:**
  1. Version `0.2.0` in `package.json` and the lockfile (`npm version 0.2.0 --no-git-tag-version`); update the version test. Keep `"private": true`.
  2. CHANGELOG: `## 0.2.0` with **no date** (`init`, the page fixes, CI update); `## 0.1.0 - 2026-12-23` (date from the tag).
  3. README: add `init` (what it writes, never overwrites, `--dry-run`, detection, then edit the two files) and `sources.tailwindWeightClasses`; install and upgrade name `#v0.2.0`; reword "the repository is private" so it stays true before and after going public; add a short note that the generated page embeds the project's CSS, fonts and icons, so their licences apply to it.
  4. AGENTS.md: add `init`; drop `scripts/` from the layout.
  5. CI: `actions/checkout@v7`, `actions/setup-node@v7` (re-check the latest majors and their release notes first), add top-level `permissions: contents: read`. Keep `cache: npm`.
  6. Repeat the history and file scan (all of `git log -p` on branches and tags, the checkpoint refs, and the working tree) and `npm audit`. Write `public-readiness.md`: what was scanned and how, findings, dependency licence table, and a checklist for the owner (decision 4; enable secret scanning and push protection; old Actions logs become visible; push branches and tags only, never `--mirror`). No personal details or local paths in it.
- **Acceptance:** `node bin/index.js --version` prints `0.2.0`; every command and option in the README exists in `--help`; `git log` and tags are unchanged by this run; `da --version` (installed) still prints `0.1.0`.
- **Checks:** `npm ci && npm test`; `npm pack --dry-run`; `npm audit`.

### Acceptance criteria (overall)

- `init` writes a config and content that `build` and `verify` accept unchanged, never overwrites, and `--dry-run` writes nothing.
- The trial project and both existing users are unchanged; their copies verify.
- Version 0.2.0 with an undated changelog entry; nothing pushed, tagged, released, published or reinstalled.

### Checks (overall)

`DESIGN_AUDIT_REQUIRE_BROWSER=1 npm test`; `npm pack --dry-run`; `git diff --check`.

### Manual checks (owner)

1. After pushing, CI is green on all four cells with the new action versions. This cannot be checked before a push.
2. Open a page made by `init` once in a browser.

### Risks

- Detection is heuristic. It is bounded: files are never replaced, notes say what was guessed, and `--dry-run` shows everything first.
- A project with a dependency listed only in a workspace root is not detected.
- Byte parity depends on the same `dist/`, `node_modules` and Edge.
- Until the `v0.2.0` tag exists, the README install command fails.

### Later (not planned here)

Icon sizes from Tailwind `size-*` classes (F5); non-colour tokens out of the colour table (F6); CSS nesting and `!important`; `extractUndefinedVars` comment handling and unreported missing imports in `fontCssFiles` (open from v0.1.0); unsupported JS syntax falls back to the regex stripper; monorepo detection in `init`; newer major dependencies; listing design-audit as a pinned dev dependency.

## Run log

### 1. Implementation (2026-12-23, task_e2b80db016f6)

- **Status:** done, 4/4 phases. Uncommitted; HEAD is still `0892d0a`, tag list still `v0.1.0`, installed `da` still `0.1.0`.
- **Implementer:** claude sonnet medium; one `orc-phase-implementer` (sonnet) per phase, in order. P1 done, P2 done, P3 done, P4 done.

**Checks**

| Check | Result |
|-------|--------|
| `DESIGN_AUDIT_REQUIRE_BROWSER=1 node --test --test-concurrency=2` (after all changes) | 115 pass, 0 fail, 0 skipped |
| `npm ci` | pass |
| `npm pack --dry-run` | pass, 22 files, includes both `init` files |
| `npm audit` | 0 vulnerabilities |
| `git diff --check`; line endings | clean; LF |
| `node bin/index.js --version` | `0.2.0` |
| New tests seen failing without their change | P1, P2, P3 fixes and P4 version test |

**Review fixes from the Helium review** (the saved review file is cut off after finding 1; the rest came from the task summary): symlink/junction `design/` refused and `--output` checked by real path; both dependency lists read; CSS comments stripped for theme detection; six starter rows without `measureId` when `playwright` is absent; `extractPackageIconImports` reused; Tailwind weight regex treats `-` as part of a name; extra P2 edge tests; robocopy exit codes and repo paths given to P3. No finding turned out wrong.

**`init` as built**

- As the "`init` design" section, except for the P3 changes below.
- `css.preflightPath` is **not** written (the design table says to write it): layered over the built CSS it replaced the app font in the samples.
- `specimenThemeMap` (16 `--spec-*` entries) **is** written when `--background` and `--foreground` are usable colours: without it the dark page was unreadable.
- Smaller choices: test folders also go to `sources.excludePatterns`; `sources.rootDir` is the first code folder; measurement uses `measure.scenarios` with route `/`; theme selectors are written as the token file writes them; a kept config adds a note; the containment check applies to `--output` only, not to a default `docs/` that is a link.

**Third-project trial** (`<TRIAL>` at `0df17cc`, fresh copy, no hand edits)

- `npm run build`, `init --dry-run` (wrote nothing), `init`, `build`, `verify` all exit 0.
- Edge light and dark: no console errors, no `?` cards, no broken links, no text under 4:1, tokens match `src/index.css`, weights 500-800 listed.
- 38 tokens, 5/6 targets measured (no `input` on `/`, optional), 34 icons (8 size unverified), 1 finding (23 hard-coded colours in code).
- Found and fixed: unreadable dark page frame; sample font overridden by preflight.
- Source project `HEAD` and status unchanged.

**Byte parity** (`<PP>` 96b0eca, `<TT>` c11ebe8, copies): v0.1.0 code and new code give identical bytes, both match the committed pages; `verify` passes (23/23 and 14/14 measured). `<PP>` had an uncommitted source change of its own, left as it was. Both source projects unchanged.

**Public readiness** (`public-readiness.md`): all refs, tags, identities and working tree scanned; no tokens, keys, secrets or local paths; only noreply addresses; licences MIT, ISC, Apache-2.0. Blockers: none. GitHub-held data (Actions logs, issues, pull requests), reflogs and unreachable objects were not scanned.

**Files deleted**

- `scripts/parity.mjs` (named by the plan).
- Temp only: the P3 copies and work folder (`da2-p3-pp`, `da2-p3-tt`, `da2-p3-trial`, `da2-p3-work`), the pre-change tool copy `da2-baseline-0892d0a`, and a saved review transcript `da2rev.txt`.

**Deviations**

- `init` changes from P3 above (no `preflightPath`, added `specimenThemeMap`).
- `test/cli.test.js` version assertions updated to 0.2.0.

**Owner decisions to check** (in addition to the list above)

8. Accept dropping `css.preflightPath` from `init`. Without a built app, samples show browser defaults.
9. Accept the `--spec-*` token mapping in `specimenThemeMap`.
10. A nav or finding link to an omitted section (Decisions, Weight Ramp) now points at nothing; nav comes from the content file, so it was left as is.

**Open issues**

- Manual checks pending: CI on all four cells with `checkout@v7` and `setup-node@v7` after a push; open an `init` page once in a browser. Only Windows was run.
- Later: empty "drift check" and "icon notes" disclosures (hiding them would change `<TT>`'s page); dark projects with other token names or bare colour channels keep the light frame; a hand-written `preflightPath` with built CSS has the same font override; bare HSL triplets give "could not be computed" contrast pairs; F5 and F6.

### 2. Review fixes (2026-12-23, task_3c29d41734af)

Helium review (`ctx_463bb602aeb0`): approve, no blockers, four low notes.

1. **Fixed.** The default `docs/` output now goes through the same containment check as `--output`; a `docs/` link that leads outside (existing or dangling target) is refused. New test seen failing first; README refusal list updated. This replaces the "not to a default `docs/`" choice in entry 1.
2. **Fixed.** `public-readiness.md` counts updated after a rescan of all refs and working-tree files (18 commits, 14 checkpoint refs, 43 files; no hits, noreply identities only). Checkpoint counts keep growing, and the document now says so.
3. **Left.** The `design/` race needs another local process with write access to the project swapping the folder within milliseconds.
4. **Left.** `verify` looks for unlisted `<svg` in raw text, so stripping comments in `init` alone would make the first `verify` fail; a comment-only listing extracts nothing, and changing `verify` would change behaviour for existing projects.

**Checks:** `DESIGN_AUDIT_REQUIRE_BROWSER=1 node --test --test-concurrency=2` 116 pass, 0 fail, 0 skipped; `git diff --check` clean; line endings LF. Byte parity: only `init` code, its test and docs changed, so the P3 comparison for `build` and `verify` still stands (not rerun). Uncommitted, HEAD `0892d0a`.

<!-- run-log-end -->
