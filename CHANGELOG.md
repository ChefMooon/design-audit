# Changelog

## 0.1.0 (unreleased)

### Added

- `design-audit` command line tool (also `da`) with `build` and `verify`.

### Fixed

- Dark rules in cascade layers are applied in layer order.
- CSS strings that contain comment or `@layer` text are no longer read as
  syntax.
- A missing transitive `@import` is attributed to the file that imports it.
- Comments in JavaScript and JSX are read with a parser.
