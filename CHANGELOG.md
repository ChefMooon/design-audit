# Changelog

## 0.2.2 - 2026-12-23

### Changed

- `init` also writes the `muted-foreground on muted` contrast pair when both
  tokens exist. An existing config is not changed: add the pair to
  `colours.contrastPairs` to check it.
- `init` sets `sampleFromMeasured` on every measured typography row, not only on
  the headings of a Tailwind project. An existing content file is not changed:
  add `"sampleFromMeasured": true` to a row to do the same.

### Fixed

- A note box with no text is left out, with its drift or icon-notes section.
- Without a token prefix, the page no longer prints `--*`.
- The colour token table has no "Where it is used" column when no token has an
  entry.
- A nav link to a section that the page does not have is left out.
- A measured type sample keeps its measured styles on buttons, headings and
  links.

## 0.2.1 - 2026-12-23

### Changed

- The default location of the config and content files is now `docs/design/`.
  Move both files there by hand (`git mv`), or delete them and run `init` again.
  `--config` and `--content` still take any path.

### Fixed

- `init` refuses a `docs` link that points at the project folder itself.
- In a Tailwind project, the heading samples of a new content file show the
  measured type styles instead of body text. An existing content file is not
  changed: add `"sampleFromMeasured": true` to a row to do the same.

## 0.2.0 - 2026-12-23

### Added

- `init` creates the `design/` config and content files for a project, without
  overwriting existing files.
- The `sources.tailwindWeightClasses` config key also counts Tailwind weight
  classes as weights in use. It is off unless set.

### Changed

- CI uses `actions/checkout@v7` and `actions/setup-node@v7`, with read-only
  repository permissions.

### Fixed

- The page leaves out an empty findings box, "Checked" line, Decisions chapter
  and Weight Ramp.
- "Weights in use" shows `n/a` when no weight is found, instead of `400 to 700`.

## 0.1.0 - 2026-12-23

### Added

- `design-audit` command line tool (also `da`) with `build` and `verify`.

### Fixed

- Dark rules in cascade layers are applied in layer order.
- CSS strings that contain comment or `@layer` text are no longer read as
  syntax.
- A missing transitive `@import` is attributed to the file that imports it.
- Comments in JavaScript and JSX are read with a parser.
