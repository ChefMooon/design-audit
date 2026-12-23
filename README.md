# design-audit

design-audit builds and verifies a "design specimen" page for a React web
project: one HTML file showing the project's colour tokens, typography, icons
and diagnostics, generated from its source and its built app. `build` writes the
page; `verify` fails when the committed page is out of date.

It is for React web apps only. Install it once per machine, globally, from a git
tag, and run it inside a project. It is not listed in the project's
`package.json` or lockfile. The package is not published to npm.

## Requirements

- Node.js 22 or later
- npm
- Microsoft Edge, used to measure the built app (a project can choose another
  browser channel with `measure.channel` in its config)

## Install and upgrade

| Action | Command |
|--------|---------|
| Install | `npm install -g --allow-git=root "github:ChefMooon/design-audit#v0.2.2"` |
| Check | `da --version`, `npm ls -g design-audit` |
| Upgrade | `npm install -g --allow-git=root "github:ChefMooon/design-audit#v0.2.2"` (it replaces the old version) |
| Roll back | the install command with the older tag |
| Remove | `npm uninstall -g design-audit` |

- While the repository is private, it is fetched with your existing GitHub
  credentials. No token is added anywhere.
- `--allow-git=root` is required by npm 12 and accepted by npm 10.9.8.
- Global packages belong to one Node.js installation. After switching Node
  versions with a version manager, run the install command again.
- Tags are never moved. A fix gets a new tag.

## Set up a project

Run `init` in the project folder:

```bash
da init --dry-run   # show what would be written
da init             # write the two files
```

It writes `docs/design/specimen.config.json` and
`docs/design/specimen-content.json`. It never overwrites: a file that already
exists is kept. When the config is kept, the detected values are not applied to
it, and a new content file gets no typography rows. `--dry-run` prints the
files it would write and writes nothing.

| Option | Meaning |
|--------|---------|
| `--root <dir>` | Project folder (default: the current folder) |
| `--output <file>` | Generated page, from the project folder (default: `docs/design-specimen.generated.html`). It must stay inside the project |
| `--dry-run` | Show what would be written without writing |

`init` refuses, and writes nothing, when:

- there is no `package.json`, or `react` is not one of its dependencies or
  devDependencies;
- there is no `src`, `app`, `pages`, `components` or `lib` folder;
- `docs` exists and is not a folder inside the project (a link to a folder
  inside the project is fine);
- `docs/design` exists and is not a real folder (a link is refused), or would
  not be inside the project;
- the page (`--output`, or the default in `docs/`) is not a file inside the
  project.

It reads the project without running its code, and detects the page title, code
folders, CSS files, token file, theme selectors, Tailwind, built app folder, icon
packages, SVG folders, files with inline SVGs, contrast pairs and, when
`playwright` is listed, what to measure. It also takes the colours of the page
around the samples (`specimenThemeMap`) from shadcn-style tokens, when
`--background` and `--foreground` are usable colours.

The contrast pairs it writes are these, each only when both tokens exist:

- `foreground` on `background`;
- `card-foreground` on `card`;
- `primary-foreground` on `primary`;
- `muted-foreground` on `background`;
- `muted-foreground` on `muted`.

The result is a starting point. Read the notes it prints, then edit the two files.

## Daily use

Inside a project, build the app first, then run design-audit:

```bash
npm run build
da build     # write the specimen page
da verify    # or check that the page is up to date
```

`build` does not check that the built app is current, so run `npm run build`
before it. `verify` fails when a built app it reads is missing or older than the
sources.

## Commands

`design-audit` and `da` are the same program. With no command it prints help and
exits `2`.

| Command | What it does |
|---------|--------------|
| `da init` | Create the `docs/design/` config and content files for a project |
| `da build` | Generate the design specimen page |
| `da verify` | Fail if the generated page is out of date, or a configured input has drifted |
| `da help [command]` | Show help |

`verify` also fails for a configured file that does not exist, a hand-listed
inline SVG that no longer matches its source, and an inline SVG in the source
that is not listed.

Options of `build` and `verify`:

| Option | Meaning |
|--------|---------|
| `--root <dir>` | Project folder (default: the current folder) |
| `--config <file>` | Config file, from the project folder (default: `docs/design/specimen.config.json`) |
| `--content <file>` | Content file, from the project folder (default: `docs/design/specimen-content.json`) |
| `--output <file>` | Generated page, from the project folder (default: `output` in the config) |
| `--skip-measure` | Do not measure the built app in a browser |
| `--dry-run` | `build` only: show what would change without writing |

`--skip-measure` leaves the measurements out of the page, so for a project that
configures measurements, use it for both `build` and `verify` or for neither.

Global options:

| Option | Meaning |
|--------|---------|
| `-h, --help` | Show help |
| `-V, -v, --version` | Show the version |
| `-d, --debug` | Enable debug output, including error stacks |
| `-q, --quiet` | Suppress non-essential output |

Setting `DESIGN_AUDIT_DEBUG` to `1`, `true`, `yes` or `on` has the same effect as
`--debug`.

| Exit code | Meaning |
|-----------|---------|
| `0` | Success |
| `1` | Drift found by `verify`, or a failure |
| `2` | Usage error |
| `130` | Interrupted |

## What the project must provide

- `docs/design/specimen.config.json`: where the page is written (`output`), which CSS
  files and code folders to read (`sources`), the token file and, optionally,
  preflight CSS and font CSS (`css`), icon packages and SVG folders (`icons`), what to measure
  (`measure`) and the built app folder (`builtAppDir`, default `dist`). Set
  `sources.tailwindWeightClasses` to `true` to also count Tailwind weight classes
  (`font-thin` to `font-black`) in the code files as weights in use. It is off
  unless set; `init` sets it for a project that lists `tailwindcss`.
- `docs/design/specimen-content.json`: the page's text, such as its title, section
  headings, typography rows and decisions. A typography row with
  `sampleFromMeasured: true` shows its sample in the size, weight, line height,
  tracking, case and numeric style measured for its `measureId`. These apply to
  all elements inside the sample, such as a button, heading or link. `init` sets
  it on every measured row. The page leaves out a notes toggle that would be
  empty, the "Where it is used" column when no token has an entry, and a nav link
  to a section it does not have.
- Installed dependencies (`npm ci` in the project):
  - `react`, `react-dom` and every icon package named in the config, when the
    config lists icon libraries;
  - `playwright` as a devDependency, when the config asks for measurements;
  - whatever packages hold the preflight CSS and font CSS the config points to.
- A built app (`npm run build`).
- Microsoft Edge.

These packages and files are resolved from the project, using Node.js's normal
lookup from the project folder. design-audit does not fall back to its own copies
or to globally installed packages.

## Licences of the generated page

The generated page embeds the project's CSS, fonts and icons, so their licences
apply to the page. Check them before publishing or sharing it.

## Known limits

- CSS nesting is not handled: a nested rule is read as a top-level rule or as a
  garbled selector.
- `!important` is ignored when picking the winning value, including its reversed
  order across layers.
- A dark-scheme query inside a layer still beats an unlayered light `:root`. A
  browser keeps the light value; design-audit reports the dark one.
- Tags written inside JavaScript string literals are read as elements.

## Developing design-audit

```bash
npm ci
npm test
```

Tests that need a browser are skipped when Playwright cannot start Microsoft
Edge. Set `DESIGN_AUDIT_REQUIRE_BROWSER=1` to make that a failure instead. CI sets
it and runs the tests on Ubuntu and Windows with Node.js 22 and 24.

To try your working tree as the global command, run `npm link` in this
repository. This is for developing design-audit only: the command then runs
whatever is in the working tree, not a tagged version.
