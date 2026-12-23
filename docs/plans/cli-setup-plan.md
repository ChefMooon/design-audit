# General Node CLI Template Plan

This plan defines a reusable ES-module Node CLI scaffold using `commander` for command parsing and `picocolors` for terminal output. The template should be domain-neutral: the sample command demonstrates the extension pattern without assuming that every CLI needs generators, configuration files, or a target application.

## 1. Project Structure

```text
tool-name/
├── bin/
│   └── index.js                 # Executable entry point
├── src/
│   ├── commands/
│   │   └── example.js           # Decoupled command definition and action handler
│   └── utils/
│       └── logger.js            # Shared colored terminal logger
├── test/
│   ├── example.test.js          # Focused handler unit tests
│   └── cli.test.js              # End-to-end executable checks
├── .editorconfig
├── .gitignore
├── package.json
├── README.md
└── LICENSE
```

Keep the initial structure small. Add directories such as `config/`, `services/`, or `generators/` only when the CLI needs them.

Include a minimal `.editorconfig` using UTF-8, LF line endings, two-space indentation, and a final newline. Include a `.gitignore` covering `node_modules/`, coverage output, debug logs, and generated package archives. Include a complete MIT license with placeholder copyright holder and year; document that users must replace those placeholders before publishing.

### Generator decision

Generators are not part of the core template. A generator is useful when a CLI creates files, code, reports, or other repeatable artifacts; it is unnecessary for a CLI that primarily performs actions or queries. When artifact generation is needed, add a `src/generators/` directory and keep each generator focused on one output type. The example command should remain a normal command so the template teaches the more general extension point first.

## 2. Package Configuration

Create a package that can be run locally and installed as a CLI:

```json
{
  "name": "tool-name",
  "version": "0.1.0",
  "description": "A command-line tool",
  "license": "MIT",
  "type": "module",
  "main": "bin/index.js",
  "bin": {
    "tool-name": "./bin/index.js"
  },
  "files": [
    "bin",
    "src",
    "README.md",
    "LICENSE"
  ],
  "engines": {
    "node": ">=18.0.0"
  },
  "scripts": {
    "test": "node --test",
    "link-local": "npm link"
  },
  "dependencies": {
    "commander": "^12.0.0",
    "picocolors": "^1.0.0"
  }
}
```

Use the `tool-name` placeholder in the template and document that users should replace the package and executable names. No build step is required because the scaffold runs JavaScript ES modules directly.

## 3. CLI Entry Point

Implement `bin/index.js` with a portable Node shebang, dynamic version parsing from `package.json`, program metadata, command registration, and robust async error handling:

```javascript
#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { Command } from 'commander';
import pc from 'picocolors';
import { registerExampleCommand } from '../src/commands/example.js';

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf-8')
);

const program = new Command();

program
  .name(pkg.name)
  .description(pkg.description || 'A command-line tool')
  .version(pkg.version)
  .exitOverride()
  .showHelpAfterError();

registerExampleCommand(program);

program.parseAsync(process.argv).catch((err) => {
  console.error(pc.red(`Error: ${err.message}`));
  process.exitCode = typeof err.exitCode === 'number' ? err.exitCode : 1;
});
```

Use `exitOverride()` so Commander parse failures become catchable errors instead of terminating internally. Wrap `parseAsync` in a `.catch()` block so parse failures and async action-handler rejections exit cleanly with a non-zero code. This does not claim to handle unrelated process-level `unhandledRejection` events. Reading `pkg.version` dynamically prevents version drift between `package.json` and `--version`.

## 4. Example Command

Add `src/commands/example.js`. Decouple the command action logic (`greetAction`) from Commander command registration (`registerExampleCommand`). This ensures business logic can be unit-tested directly without parsing CLI arguments:

```javascript
import { logger } from '../utils/logger.js';

export async function greetAction(name, options = {}) {
  const greeting = `Hello, ${name}!`;
  const output = options.uppercase ? greeting.toUpperCase() : greeting;

  logger.success(output);
  return output;
}

export function registerExampleCommand(program) {
  program
    .command('greet')
    .description('Print a greeting')
    .argument('[name]', 'Name to greet', 'world')
    .option('-u, --uppercase', 'Print the greeting in uppercase')
    .action(greetAction);
}
```

The command is intentionally ordinary rather than a generator. A future artifact-producing command can call a focused generator, for example:

```text
src/
├── commands/
│   └── generate.js
└── generators/
    └── report.js
```

The command should parse input and coordinate the operation; the generator should transform data and write the requested artifact. Do not add this optional layer until there is a real artifact to produce.

## 5. Shared Logging

Add `src/utils/logger.js` to standardize colored terminal output using `picocolors`:

```javascript
import pc from 'picocolors';

export const logger = {
  info: (msg) => console.log(pc.blue('i ') + msg),
  success: (msg) => console.log(pc.green('✔ ') + msg),
  warn: (msg) => console.warn(pc.yellow('⚠ ') + msg),
  error: (msg) => console.error(pc.red('✖ ') + msg)
};
```

Avoid putting business logic or command registration in the logger.

## 6. Unit Testing Strategy

Add `test/example.test.js` using Node.js native test runner (`node:test`) and assertion module (`node:assert/strict`). Test the decoupled handler functions directly:

```javascript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greetAction } from '../src/commands/example.js';

test('greetAction returns default greeting', async () => {
  const result = await greetAction('world');
  assert.equal(result, 'Hello, world!');
});

test('greetAction handles uppercase option', async () => {
  const result = await greetAction('Ada', { uppercase: true });
  assert.equal(result, 'HELLO, ADA!');
});
```

Add `test/cli.test.js` using `node:child_process` and `node:test` to execute `bin/index.js` in subprocesses. Verify `--help`, `--version`, the default greeting, the named greeting, the uppercase option, and at least one invalid command or option. Assert the relevant output and exit code, ignoring ANSI color sequences so tests work in TTY and non-TTY environments.

## 7. README Requirements

Document:

- What the CLI does and how to replace the placeholder name.
- Supported Node.js version (`>=18.0.0`) and installation with `npm install`.
- Local usage with `node bin/index.js --help` and `node bin/index.js greet Ada`.
- Global development usage with `npm link` and `tool-name greet Ada`.
- How to add a command and when a `generators/` module is appropriate.
- Test and publishing commands (`npm test`, `npm pack --dry-run`, and `npm publish`), including the package name users must change before publishing.
- The exact placeholder fields to replace: `name`, the `bin` executable key, the README command examples, and the MIT license holder/year.

## 8. Setup and Verification

1. Install dependencies:

   ```bash
   npm install
   ```

2. Run the help output and example command:

   ```bash
   node bin/index.js --help
   node bin/index.js greet Ada
   node bin/index.js greet Ada --uppercase
   ```

3. Run automated tests:

   ```bash
   npm test
   ```

4. Verify package contents before publishing:

  ```bash
  npm pack --dry-run
  ```

  Confirm that `bin/`, `src/`, `README.md`, `LICENSE`, and package metadata are included, and that tests, scripts, and development files are excluded.

5. Verify the package executable locally:

   ```bash
   npm link
  tool-name --help
   ```

  Optionally remove the global development link afterward with `npm unlink`.

## 9. Acceptance Criteria

- The CLI runs directly from a clean install with Node.js (>=18.0.0) and has no build step.
- `--help` and `--version` work through Commander, reading metadata dynamically from `package.json`.
- Commander parse failures and async command action rejections are cleanly reported with a non-zero exit code.
- The example command demonstrates an argument, an option, and decoupled testable action handler logic.
- `package.json` includes `files` whitelist and `engines` declaration to ensure package hygiene.
- Standard logger helper (`logger.js`) provides formatted terminal output using `picocolors`.
- `npm test` runs tests using `node:test`, covering extracted command handlers and the public CLI executable.
- `npm pack --dry-run` confirms that the `files` whitelist produces a clean package containing the intended runtime and documentation files.
- The template does not require a target project, config file, framework, or domain-specific generator.
