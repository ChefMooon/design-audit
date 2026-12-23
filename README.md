# tool-name

A small, domain-neutral Node.js CLI template using Commander and native ES
modules. The included `greet` command demonstrates a directly testable action
without imposing a domain model or artifact format.

## Requirements

- Node.js `>=18.0.0`

Install dependencies from the project directory:

```bash
npm install
```

Runtime dependencies are declared in `package.json`:

- `commander` parses commands and options.
- `env-paths` resolves the platform-appropriate persistent configuration directory.
- `picocolors` formats operational and error output.

The template has no development dependencies. Testing uses Node.js's native
`node:test` runner, and package validation uses npm's built-in commands.

## Usage

### Repository-local development

Run the CLI from this repository before publishing:

```bash
node bin/index.js --help
node bin/index.js --version
node bin/index.js greet Ada
node bin/index.js --quiet greet Ada
```

This template has no build step. The executable is `bin/index.js`, so it can
also be run directly:

```bash
./bin/index.js greet Ada
```

On Windows, run `node bin/index.js greet Ada` instead of invoking the file
through a Unix shell.

To install the unpublished package into another local project, run this from
the consuming project's directory:

```bash
npm install --no-save /path/to/cli-node-commander-template
npx --no-install tool-name greet Ada
```

The global options are:

- `-h, --help` prints usage information and exits `0`.
- `-V, -v, --version` prints the package version and exits `0`.
- `-d, --debug` enables diagnostic output on stderr.
- `-q, --quiet` suppresses non-essential operational output while preserving
  primary results on stdout.

Primary command results use stdout. Logs, warnings, errors, progress, and debug
details use stderr. General failures exit `1`; invalid usage exits `2`; an
interrupted operation exits `130`.

Configuration is JSON-only. The project file is `.toolnamerc.json`. The user
file is `config.json` in the platform-specific directory resolved by
`env-paths` (AppData on Windows, Application Support on macOS, and XDG config
paths on Linux). Values are merged in this order:

`defaults < user < project < environment variables < CLI flags`

`TOOLNAME_CONFIG` selects a user configuration file, and `TOOLNAME_DEBUG`
accepts `1`, `true`, `yes`, or `on`. New artifact-producing code must write
through `src/generators/atomicWrite.js`, which writes a same-directory
temporary file and then renames it atomically. Temporary files are registered
for signal cleanup. SIGINT and SIGTERM print `Operation cancelled by user.`
and exit `130`.

To make the executable available globally for local development:

```bash
npm link
tool-name greet Ada
```

The global executable is installed in npm's global binary directory (typically
`%AppData%\\npm` on Windows and `{prefix}/bin` on macOS/Linux). That directory
must be on `PATH` for `tool-name` to work.

Remove only the global development link with:

```bash
npm unlink --global tool-name
```

This does not remove a repository-local installation; remove that installation
from the consuming project with `npm uninstall tool-name`.

## Adding Commands

Create a module in `src/commands/`, export an action handler that can be tested
directly, and export a registration function that attaches the command to the
Commander program. Register the function in `src/cli.js`.

Keep parser specifications and global process wiring in `src/cli.js`. Keep
actions as orchestration code that receives parsed arguments and resolved
configuration. Put file-producing or other side-effect-heavy logic in
`src/generators/`; use atomic writes for every filesystem mutation. The example
command remains domain-neutral.

## Testing and Publishing

Run the native Node.js test suite:

```bash
npm test
```

Inspect the package contents before publishing:

```bash
npm pack --dry-run
```

The GitHub Actions workflow runs `npm ci` and `npm test` on Node.js 18, 20, and
22 for pushes and pull requests. There are no configured lint, type-check, or
build scripts in this template; do not document or rely on commands that are
not present in `package.json`.

The package `files` whitelist includes `bin/`, `src/`, `README.md`, and
`LICENSE`. Tests, workflows, local configuration, temporary files, and debug
artifacts are excluded. Publish only after replacing the placeholders:

```bash
npm publish
```

## Replacing Placeholders

Before publishing, update all of these values:

- `name` in `package.json`.
- The `tool-name` executable key in `package.json`.
- The `# tool-name` heading and all `tool-name` command examples in this file.
- `TOOLNAME_DEBUG` and `TOOLNAME_CONFIG` if the package name changes.
- `.toolnamerc.json` and the platform user `config.json` filename if the
  configuration contract changes.
- The `[year]` and `[copyright holder]` values in `LICENSE`.
