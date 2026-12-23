# Changelog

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
