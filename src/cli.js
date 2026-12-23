import { readFileSync } from 'node:fs';
import { Command } from 'commander';
import { registerExampleCommand } from './commands/example.js';
import { loadConfig } from './utils/config.js';
import { installSignalHandlers } from './utils/cleanup.js';
import { handleError, installErrorHandlers } from './utils/errorHandler.js';
import { configureLogger } from './utils/logger.js';

const packageMetadata = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf-8')
);

export function createCli(runtimeConfig = {}) {
  const program = new Command();

  program
    .name(packageMetadata.name)
    .description(packageMetadata.description || 'A command-line tool')
    .version(packageMetadata.version, '-V, --version')
    .option('-v', 'Display the version number')
    .option('-d, --debug', 'Enable debug output')
    .option('-q, --quiet', 'Suppress non-essential output')
    .exitOverride()
    .showHelpAfterError();

  registerExampleCommand(program, runtimeConfig);
  return program;
}

export async function runCli(argv = process.argv) {
  const normalizedArgv = argv.map((argument) =>
    argument === '-v' ? '--version' : argument
  );
  let runtimeConfig = {};

  try {
    runtimeConfig = await loadConfig({ argv: normalizedArgv });
    configureLogger(runtimeConfig);
  } catch (error) {
    handleError(error, { debug: /^(1|true|yes|on)$/i.test(process.env.TOOLNAME_DEBUG || '') });
    return;
  }

  const program = createCli(runtimeConfig);
  const removeErrorHandlers = installErrorHandlers(() => runtimeConfig);
  const removeSignalHandlers = installSignalHandlers();

  try {
    await program.parseAsync(normalizedArgv);
  } catch (error) {
    if (error.exitCode !== 0) handleError(error, runtimeConfig);
  } finally {
    removeErrorHandlers();
    removeSignalHandlers();
  }
}