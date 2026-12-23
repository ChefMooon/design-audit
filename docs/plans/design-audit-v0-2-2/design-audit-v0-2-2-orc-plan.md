---
name: design-audit-v0-2-2
type: orc-plan
status: COMPLETED
source_brainstorm: none
planner: claude-sonnet-5-6/medium
implementer: claude sonnet/medium
dispatch: ctx_e804aeedfa29
created: 2026-12-23
phases: 4/4
size: M
files: 15
plan_time: pending
plan_usage: pending
review: none
reviewer: n/a
review_rounds: 0
findings: 0
fixed: 0
dropped: 0
fix_cats: {}
fix_roots: {}
---
# Plan: design-audit-v0-2-2

## Plan (draft)

Not approved. Claude Sonnet 5.6 builds it next, Antigravity Helium reviews.

### Summary

Version 0.2.2 fixes six faults in the generated specimen page and in `init`. PlankPlan Studio, Travel Toolkit and CM Modding Tools are then regenerated and verified with the checkout, and every page difference is reported.

**Rules**

- No push, tag, release, merge, deploy or global reinstall. Workers do not commit or stage.
- Leave these alone: `<PP>` `src/lib/planner/core-adapter.ts`, `<TT>` `docs/plans/power-hour/`, `<CM>` `docs/plans/bounding-shape/`, `<DA>` `docs/plans/design-audit-v0-2-1/screenshots/`. No `git add -A`, stash, checkout or reset.
- Run the tool only as `node <DA>/bin/index.js`, never the installed `da` or `design-audit`.
- Working files (screenshots, capture scripts, browser snapshots, notes, timing data) go only under `<DA>/docs/plans/design-audit-v0-2-2/`: `screenshots/` is kept, `scratch/` is deleted at the end. Never commit them and never write them outside the project. Scripts placed there can import `playwright` from `<DA>`; launch Edge with `channel: 'msedge'`.

| Placeholder | Repo (under `C:\Users\justi\Documents\Git\general-dev`) | Branch, HEAD |
|-------------|------|--------------|
| `<DA>` | `design-audit\design-audit` | `main`, `1ad3c76` |
| `<PP>` | `plankplan-studio\plankplan-studio` | `dev`, `aad32bd` |
| `<TT>` | `travel-toolkit\travel-toolkit` | `dev`, `7f809e6` |
| `<CM>` | `cm-modding-tools\cm-modding-tools` | `main`, `e8aa8a4` |

### Owner decisions to check

Each takes the conservative option. None blocks the build.

1. **Measured samples stay opt-in per row** (`sampleFromMeasured`). `init` now sets it on every measured row, but existing content files are not changed by the tool. CM Modding Tools' content file gets the flag on its rows by hand, which goes beyond the config edit named in the scope. PlankPlan Studio and Travel Toolkit have hand-written samples and are not touched. At least one PlankPlan sample differs from its label (`Brand & navigation title`: labelled 400, renders 750); it is reported, not changed.
2. **Only `init` adds the muted text pair** (`muted-foreground` on `muted`). `build` adds nothing to existing configs.
3. **The CM page will report 1 light-mode contrast failure.** Neither the app's tokens nor the page's own label colours are changed, so the five 4.35:1 labels stay; the page now says so.
4. **"No prefix" means `css.tokenPrefix` is unset or `--`.** A page with a prefix (PlankPlan, `--pp-`) keeps its current wording.
5. **An empty notes toggle is left out whole** (drift check, icon notes). The fonts toggle stays, because it holds live diagnostics; only its empty note box goes.
6. **Only `#...` nav links are filtered.** Other links are kept, content files are not edited, and a chapter that renders with nothing in it (for example Icons with no icons) keeps its link.
7. **The `0.2.2` CHANGELOG entry has no date,** and the README install commands name `#v0.2.2`, a tag that does not exist yet.
8. **Noticed, not fixed:** Travel Toolkit's page has labels at 3.1 to 3.4:1 in light mode; a nav link without a `#` part would make the page script's `querySelector('')` throw (none of the three pages has one).

### Findings (reproduced 2026-12-23, Edge, on the three committed pages)

Screenshots: `screenshots/before-{cm,tt}-{light,dark}.png`, `before-pp-light.png`.

| # | Point | Reproduced | Cause |
|---|-------|-----------|-------|
| 1 | Samples | CM `Button` labelled 14px 500 1.43, renders 16px 400 24px. CM `Link` labelled 16px 700 1.5 -0.4px, renders 16px 400. CM H1/H2 (flagged) match. Without Tailwind preflight, a flagged `<button>` still renders 13.33px 400 against a 14px 700 label. | `buildContent` flags only h1/h2 with Tailwind; `renderSample` styles a wrapper, which user-agent styles on the element override. |
| 2 | Muted pair | CM says "All 4 contrast pairs pass"; five light-mode labels are 4.35:1 (table headers on the raised background and one more). | `CONTRAST_TOKENS` in `src/core/init.mjs` has `muted-foreground` on `background` only; the labels are muted on `muted`. |
| 3 | Grey boxes | Empty `.specimen-note`, 26px high: CM in fonts, drift and icon notes; TT in fonts and drift. None on PP. | `render.mjs` always prints the note `div`. |
| 4 | `--*` | CM shows "38 --*", "App Tokens (--*)", "bypassing --* tokens", "var(--*)"; TT the same with 58. | `config.css.tokenPrefix \|\| '--'` in `render.mjs`. |
| 5 | Usage column | CM and TT: every "Where it is used" cell is empty. PP has 18 entries. | The column is always printed. |
| 6 | Dead nav | All three pages' links currently resolve. A synthetic render with a `#decisions` link and no decisions prints a link to nothing (the Decisions chapter has been omitted when empty since 0.2.0). | `navHtml` prints every `content.nav` entry. |

CM's `Text input` row has no label because the measured route has no input. It stays as is.

### UI spec

- **Source:** no design guide; the page's styles are the inline CSS in `src/core/render.mjs`. Desktop web, `file://`.
- **Components and tokens:** reuse existing classes and `--spec-*` variables. No new component, colour, dependency, control or motion.
- **Layout:** removed boxes and the removed column leave no placeholder. The empty `<nav>` element stays if every link is filtered, so the theme toggle does not move. Check 1440x900 and 360x640: no new horizontal page scroll (the token table already scrolls inside its wrapper).
- **Accessibility:** headings keep their ids and levels; table header and cell counts match; no link points at a missing id.
- **Avoid:** side-tab accent borders, gradients, glass effects, nested cards, emoji icons, decorative glows.

### Overview

| id | goal | files | steps | parallel_safe | effort | size |
|----|------|-------|-------|---------------|--------|------|
| P1 | Page rendering (points 1, 3, 4, 5, 6) | 4 | 6 | no | medium | M |
| P2 | `init` (points 1, 2), version 0.2.2, docs | 8 | 5 | no | medium | L |
| P3 | Regenerate and verify `<PP>` and `<TT>` | up to 2 | 4 | no | low | S |
| P4 | CM config, content, page and report | 3 | 5 | no | medium | M |

Size M · 4 phases · 15 files · 0 parallel_safe · longest chain P1 → P2 → P3 → P4 · risk low (rendering only; the one size L phase is version and docs edits).

### Phases

#### P1 · Page rendering

- **depends_on:** none. **effort:** medium. **size:** M. **ui:** yes
- **Files:** `src/core/render.mjs`, `test/empty-states.test.mjs`, `CHANGELOG.md`; ripple test `test/specimen.test.mjs` (its fixture has a `#decisions` nav link with no decision items; no assertion found that depends on it, run it to confirm).
- **Rule for every step:** a page to which a change does not apply must come out byte-identical to what 0.2.1 renders. PlankPlan's page depends on this.
- **Steps:**
  0. Before any edit, in `<PP>`, `<TT>` and `<CM>`: save `git status --porcelain` to `scratch/`, run `npm run build`, then `node <DA>/bin/index.js verify`. Record pass or fail. A failure here is drift that already exists: record its diff and report it with the page differences.
  1. **Samples.** `renderSample` wraps as `<div class="specimen-measured" style="...">` and adds `font-variant-numeric` to the style list. When the rendered typography contains that class, add after `${sampleResetsCss}` (on the same template line, so nothing changes when unused): `.specimen-measured * { font-size: inherit !important; font-weight: inherit !important; line-height: inherit !important; letter-spacing: inherit !important; text-transform: inherit !important; font-variant-numeric: inherit !important; }`.
  2. **Grey boxes.** Fonts: print the `.specimen-note` only when `typography.runtimeNote` is non-empty. Drift: omit the whole `sec-colours-drift` section without `colours.driftNote`. Icons: omit the whole `sec-icons-notes` section when both `icons.notes` and `unrefAssetsNote` are empty.
  3. **No prefix** (`!config.css?.tokenPrefix || config.css.tokenPrefix === '--'`): the stat is just the number; the heading is `App Tokens`; the meta line is `Values bypassing the app tokens`; the sentence reads `N CSS variable reference(s) have no matching definition ...` with the same singular and plural handling. With a prefix, keep today's text exactly, including `var(--*)`.
  4. **Usage column.** Print the `Where it is used` header and cells only when at least one rendered token has a non-empty `tokenUsage` entry.
  5. **Nav.** Put a placeholder where `navHtml` goes; after the page string is assembled, collect the `id` values in it (`/\sid=(["'])(.*?)\1/g`) and replace the placeholder (use a function replacement) with only the links whose `href` does not start with `#`, is `#` or `#top`, or names a collected id.
  6. CHANGELOG: start `## 0.2.2` with one line per point 3 to 6 and the sample styling.
- **Acceptance:**
  - A flagged `<button>`, `<h1>` and `<a>`, with no preflight, compute the measured size, weight and line height in Edge.
  - With no notes there is no `.specimen-note` in the three places and no drift or icon-notes section; with notes (or unreferenced assets) each is present as before.
  - No-prefix pages contain no `--*`; a `--acme-` prefix page keeps `--acme-*`.
  - Without usage entries the token table has 3 header cells and 3 cells per row; with one entry it has 4.
  - A nav link to an omitted section is not printed; links to present ids (chapters and subsections) and external links are.
  - No pattern from the Avoid line.
- **Tests** (in `test/empty-states.test.mjs`): one per acceptance bullet above, the sample one in the browser with `findBrowser`; also "a page with no flagged row has no `specimen-measured` rule". Update the all-empty browser test: the Decisions link is now absent, so it clicks Icons only and expects 1 `aria-current` link.
- **Checks:** `DESIGN_AUDIT_REQUIRE_BROWSER=1 node --test test/empty-states.test.mjs test/specimen.test.mjs`; `git diff --check`.
- **docs:** `CHANGELOG.md` `0.2.2`.

#### P2 · `init`, version and docs

- **depends_on:** P1. **effort:** medium. **size:** L (file count only)
- **Files:** `src/core/init.mjs`, `src/commands/init.js`, `test/init.test.mjs`, `test/cli.test.js`, `package.json`, `package-lock.json`, `README.md`, `CHANGELOG.md`.
- **Steps:**
  1. Add `['muted-foreground', 'muted']` to `CONTRAST_TOKENS` (label `muted-foreground on muted`, only when both tokens exist, as for the others).
  2. `buildContent`: set `sampleFromMeasured: true` on every row when `measure` is true. Remove the `tailwind` parameter and its argument in `src/commands/init.js`; remove the stale preflight comment.
  3. Tests. Rename and change `only measured Tailwind heading rows ...`: all six ids when measured, with or without Tailwind; none when not measured. In `the generated measurement runs in the browser`: the H1 assertion includes `class="specimen-measured"`, and the Button assertion flips to expect the wrapper; correct the preflight comment. Add: a CSS fixture with `--muted` and `--muted-foreground` yields the pair; one without `--muted` does not.
  4. `npm version 0.2.2 --no-git-tag-version`; update the version test in `test/cli.test.js`.
  5. README: `#v0.2.2` install and upgrade commands; `sampleFromMeasured` (set by `init` on every measured row; applies to all elements inside the sample; includes numeric style); the contrast pairs `init` writes; that notes toggles, the usage column and nav links to missing sections are left out. CHANGELOG `0.2.2`: the two `init` changes, and how to apply them to existing files (add the pair to `colours.contrastPairs`, add `"sampleFromMeasured": true` to rows).
- **Acceptance:** the new and changed tests pass; `node bin/index.js --version` prints `0.2.2`; `grep -rn "0\.2\.1" package.json README.md test` finds nothing.
- **Checks:** `DESIGN_AUDIT_REQUIRE_BROWSER=1 node --test test/init.test.mjs test/cli.test.js test/package.test.js`; `npm pack --dry-run`; `git diff --check`; LF line endings.
- **docs:** `README.md`, `CHANGELOG.md`.

#### P3 · PlankPlan Studio and Travel Toolkit

- **depends_on:** P2. **effort:** low. **size:** S
- **Files:** `<PP>` and `<TT>` `docs/design-specimen.generated.html` only.
- **Steps,** in each, on `dev`:
  1. `node <DA>/bin/index.js build`, then `verify`. If `verify` fails only on embedded Tailwind CSS after an app rebuild, run `npm run build`, `build`, `verify` once more; if still failing, stop and report.
  2. In `<PP>`, `npm run design:check`.
  3. Read the whole `git diff` of the page and list every difference.
  4. Open the page in Edge, light and dark, 1440x900 and 360x640: no console errors, no missing-section links; screenshots to `screenshots/after-{pp,tt}-{light,dark}.png`.
- **Expected differences.** `<PP>`: none (byte-identical to `HEAD`). `<TT>`: stat `58` without `--*`; the three reworded `--*` texts; the usage column gone; the empty fonts note gone; the drift section gone. The icon notes stay (they hold the unreferenced-files text). Anything else is explained in the report, and a `<PP>` difference stops the run.
- **Acceptance:** both `verify` runs pass; differences match the list or are explained; `git status` equals the step 0 save plus only the generated page.
- **Checks:** the commands above.
- **docs:** none.

#### P4 · CM Modding Tools and the report

- **depends_on:** P3 passed in both projects. **effort:** medium. **size:** M
- **Files:** `<CM>` `docs/design/specimen.config.json`, `docs/design/specimen-content.json`, `docs/design-specimen.generated.html`. Also the uncommitted report `<DA>/docs/plans/design-audit-v0-2-2/page-differences.md`.
- **Steps:**
  1. Config: append to `colours.contrastPairs` the pair `muted-foreground on muted`, in the same shape as the others (`kind: "normal"`, `var(--muted-foreground)` on `var(--muted)`, light and dark). Content: add `"sampleFromMeasured": true` to the four rows that lack it (Body text, Button, Text input, Link). Change nothing else.
  2. `npm run build`, `node <DA>/bin/index.js build`, `npm run build`, `verify`. If it fails on embedded CSS, `build` and `verify` once more; if still failing, stop and report.
  3. Compare in Edge, light and dark: for each measured row the sample element's computed size, weight, line height, tracking and case equal its label (Text input has no label). Screenshots to `screenshots/after-cm-{light,dark}.png`, plus 360x640.
  4. Write `page-differences.md`: for each of the three projects, every change in the page and the step 0 and final `verify` results.
  5. Delete `scratch/`.
- **Expected differences:** stat `38` without `--*` and the reworded texts; usage column gone; empty fonts note, drift section and icon-notes section gone; a fifth contrast row `muted-foreground on muted`, failing light at about 4.35:1 and passing dark (confirm both); the "All ... pass" line replaced by a hidden empty summary and a "Light theme contrast failures: 1" finding; Body, Button, Input and Link samples wrapped (Input only if measured), H1/H2 wrappers gain the class and numeric style; the new `.specimen-measured` rule; possibly embedded Tailwind CSS changes.
- **Acceptance:** `verify` passes; labels and samples match; only the three files change in `<CM>` (`package.json` and lockfile untouched); no console errors; `scratch/` is gone.
- **Checks:** the commands above; in `<CM>` `npm run lint` and `npm test`.
- **docs:** none.

A fault in design-audit found in P3 or P4 is fixed in `<DA>` with a test, then P3 and P4 run again.

### Acceptance criteria (overall)

1. CM's samples match their measured labels, and a new `init` content file does the same for every measured row.
2. `init` writes the muted text pair, and the CM page reports the 4.35:1 failure.
3. No empty boxes, no `--*` on no-prefix pages, no empty usage column, no nav link to a missing section.
4. Version is 0.2.2, with CHANGELOG and README updated.
5. All three projects verify with the checkout, and every page difference is reported.
6. Nothing committed, staged, pushed, tagged, released or reinstalled; listed uncommitted items untouched.

### Checks (overall)

- `<DA>`: `DESIGN_AUDIT_REQUIRE_BROWSER=1 npm test` (all pass, none skipped); `npm pack --dry-run`; `git diff --check`; LF endings.
- `verify` with the checkout in `<PP>`, `<TT>`, `<CM>`.

Out of scope: unverified icon sizes, running `verify` in CI.

### Manual checks (owner)

1. Open the CM Modding Tools page and decide whether to change the app's muted colour or accept the reported failure.
2. Review `page-differences.md` and commit each repo.

### Risks

- Tailwind may scan the generated page and change the embedded CSS after a rebuild (seen in 0.2.1); the repeat step covers it.
- `.specimen-measured *` uses `!important` to beat the app's embedded CSS; a layered `!important` rule in an app would still win. The browser comparison in P4 would show it.
- A flagged hand-written sample with mixed sizes would be flattened to one style. The flag means exactly that, and no existing hand-written row has it.
- `<PP>`'s uncommitted source change goes into its app build. P1 step 0 separates this from the renderer changes.

## Run log

### 1. Implementer report (2026-12-23)
status: COMPLETED (uncommitted; review and owner commit pending). Task task_f862c63b64d3, dispatch ctx_e804aeedfa29, configured sonnet/medium.

DELEGATION: delegated, one orc-phase-implementer (claude-sonnet-5-6) per phase, in order. Orchestrator: claude-sonnet-5-6.

PHASES: P1 done, P2 done, P3 done, P4 done.

CHECKS
- design-audit: `DESIGN_AUDIT_REQUIRE_BROWSER=1 npm test -- --test-concurrency=2` 133/133 pass, 0 skipped; `npm pack --dry-run` pass (0.2.2, 22 files); `git diff --check` pass; changed text files LF; `--version` 0.2.2; no `0.2.1` left in package.json, README.md or test. New tests were seen failing before the change.
- PlankPlan Studio: step 0 build/verify pass; final build/verify pass; `npm run design:check` pass (it checks the hand-written page).
- Travel Toolkit: step 0 build/verify pass; final build/verify pass.
- CM Modding Tools: step 0 build/verify pass; final build/verify pass; `npm run lint` pass; `npm test` 27/27 pass.

PAGE DIFFERENCES (full list in page-differences.md): PlankPlan none (byte-identical). Travel Toolkit and CM match the expected lists, nothing unexplained. CM `muted-foreground on muted` is 4.35:1 light (fail), 5.86:1 dark (pass). CM labelled samples match their computed styles.

SCREENSHOTS: docs/plans/design-audit-v0-2-2/screenshots/

FILES CHANGED
- design-audit: src/core/render.mjs, src/core/init.mjs, src/commands/init.js, test/empty-states.test.mjs, test/init.test.mjs, test/cli.test.js, package.json, package-lock.json, README.md, CHANGELOG.md; new page-differences.md and after-* screenshots.
- travel-toolkit: docs/design-specimen.generated.html.
- cm-modding-tools: docs/design/specimen.config.json, docs/design/specimen-content.json, docs/design-specimen.generated.html.
- plankplan-studio: none.

DELETIONS: docs/plans/design-audit-v0-2-2/scratch/ (this run's scripts, logs, page copies and status notes), as planned.

DEVIATIONS: none in the changes. page-differences.md words the PlankPlan sample item more precisely: the row has two labels (`.brand` 400 and `nav` 750) and one sample, which renders 750.

OPEN ISSUES
- PlankPlan and Travel Toolkit pages log file:// load errors from their linked ../src/index.css, on HEAD and new pages alike, so "no console errors" is not strictly met there. CM has none.
- Found by reading, not reproduced: the page script calls querySelector(link.hash) for every nav link, so a link without a fragment would likely throw (already in owner decision 8).
- Nav filtering does not cover links inside findings; one pointing at an omitted section would dangle. None of the three pages has one.
- Manual (owner) checks pending: the CM muted colour decision; review page-differences.md and commit each repo. The v0.2.2 tag does not exist yet.

<!-- run-log-end -->
