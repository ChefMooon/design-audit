This specification defines the architectural contract, directory taxonomy, and runtime behaviors for all domain-neutral CLI templates (**Node.js**, **Python**, and **Rust**). Any template adhering to this spec guarantees functional parity, predictable debugging, and high testability across ecosystems.

---

## 1. Architectural Layers & Separation of Concerns

All implementations must enforce a strict three-tier architecture:

```
[ CLI Framework Parsing ] ──> [ Action Handlers ] ──> [ Generators / Core Logic ]
   (Commander/Click/Clap)        (Orchestrators)         (Pure IO / Transformations)

```

1. **Routing Layer (`cli` / `main`):** Parses arguments, flags, and environment variables. Handles global error catches and signal registration. **No business logic allowed.**
2. **Action Layer (`commands/`):** Receives parsed arguments from the routing layer, coordinates data flow, and calls core utilities or generators. Must be unit-testable directly without invoking the CLI process.
3. **Generator / Execution Layer (`generators/` or `core/`):** Performs file mutations, network requests, or heavy data processing. Must use atomic writes for all filesystem side-effects.

---

## 2. Language-Agnostic Directory Layout

Each repository must map its structure to this common domain model:

| Functional Module | Node.js | Python (`src/toolname/`) | Rust (`src/`) |
| --- | --- | --- | --- |
| **Executable Entry Point** | `bin/index.js` | `__main__.py` / `cli.py` | `main.rs` |
| **CLI Parser Specs** | `src/cli.js` | `cli.py` | `cli.rs` |
| **Command Actions** | `src/commands/` | `commands/` | `commands/` |
| **Artifact Generators** | `src/generators/` | `generators/` | `generators/` |
| **Utilities & Helpers** | `src/utils/` | `utils/` | `utils/` |
| **Test Suite** | `test/` or `src/*.test.js` | `tests/` | `tests/` (integration) / inline |

---

## 3. CLI Interface Contract

### Global Flags

Every CLI built from these templates must support these standard global options:

| Flag (Long) | Flag (Short) | Description |
| --- | --- | --- |
| `--help` | `-h` | Prints usage information and exits with code `0`. |
| `--version` | `-V` or `-v` | Prints the application semantic version and exits with code `0`. |
| `--debug` | `-d` | Enables verbose/debug log output to `stderr`. |
| `--quiet` | `-q` | Suppresses non-essential log output (only prints results to `stdout`). |

### Standard Exit Codes

All templates must strictly adhere to standard POSIX exit codes:

* **`0` — Success:** Command completed as expected.
* **`1` — General Error:** Application logic failed, runtime exception occurred, or expected condition was unmet.
* **`2` — Usage Error:** Invalid flags, missing required positional arguments, or CLI parsing failure.
* **`130` — Interrupted:** Operation cancelled by user signal (`SIGINT` / `Ctrl+C`).

### I/O Stream Isolation

* **`stdout`:** Reserved **exclusively** for primary command deliverables (e.g., generated output, formatted JSON, table data).
* **`stderr`:** Reserved for operational logging, progress indicators/spinners, warning messages, red error output, and `--debug` traces.

---

## 4. Safety & Operational Requirements

### 1. Global Error Interception

Under no circumstances should an unhandled exception or panic dump a raw stack trace to the user by default.

* **Production Mode:** Catch all uncaught errors at the entry point. Display a formatted, red error message to `stderr` and exit with status `1`.
* **Debug Mode (`--debug`):** Print the full stack trace / cause chain to `stderr` prior to exiting.

### 2. Atomic Filesystem Mutations

Commands that write or modify files on disk must write data to a temporary file first before atomically persisting it over the target destination (`tempfile` + rename). Interrupted operations must never leave partial or corrupted files.

### 3. Graceful Signal Handling

Register handlers for `SIGINT` (`Ctrl+C`) and `SIGTERM`. Upon receiving a signal:

1. Clean up lingering temporary files.
2. Emit `\nOperation cancelled by user.` to `stderr`.
3. Exit immediately with code `130`.

### 4. Platform-Appropriate Configuration Paths

Configuration files, local database storage, and persistent caches must resolve pathing via platform standards (XDG on Linux, AppData on Windows, Application Support on macOS).

* **Node:** `env-paths` or custom resolver
* **Python:** `platformdirs`
* **Rust:** `directories`

---

## 5. Documentation & Onboarding Parity

Every repository's `README.md` must contain the exact same top-level section structure:

1. `# tool-name` (Overview & domain-neutral summary)
2. `## Requirements` (Language runtime MSRV)
3. `## Usage` (Common dev execution & executable commands)
4. `## Adding Commands` (Step-by-step guidance on extending the CLI)
5. `## Testing and Publishing` (Linter, type-checker, test runner, dry-run packaging)
6. `## Replacing Placeholders` (Explicit string & file rename checklist)

Each template's `README.md` must identify the development dependencies used by
its testing and publishing workflow and briefly explain why each one is used.
The documented dependencies and commands must match the repository's actual
package manifest and configuration. Dependency names remain language-specific;
the standard requires equivalent coverage for testing, linting, type checking,
package building, and package validation or publishing where applicable.

The `## Usage` section must document how to exercise the CLI before publishing. It must include the repository-local development command, the command for running the built executable directly, and the ecosystem-appropriate local installation workflow. When the ecosystem supports user-level installation, it should also document that workflow, including where the executable is installed and any `PATH` requirement. These instructions must use the repository's actual placeholder executable name and must be usable without publishing the package first.

When user-level installation is documented, the `## Usage` section must also include the ecosystem-appropriate command for uninstalling the globally installed executable. The uninstall instructions must use the repository's actual package or executable name and must clearly distinguish global removal from repository-local installation.

### Standardized Placeholder Names

* Executable string: `tool-name`
* Python package / module identifier: `toolname` / `TOOLNAME`
* Environment variables: `TOOLNAME_DEBUG`, `TOOLNAME_CONFIG`