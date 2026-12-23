import { readFileSync } from 'node:fs';
import { Command } from 'commander';
import { registerBuildCommand } from './commands/build.js';
import { registerInitCommand } from './commands/init.js';
import { registerVerifyCommand } from './commands/verify.js';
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
    .description(packageMetadata.description)
    .version(packageMetadata.version, '-V, --version')
    .option('-v', 'Display the version number')
    .option('-d, --debug', 'Enable debug output')
    .option('-q, --quiet', 'Suppress non-essential output')
    .exitOverride()
    .showHelpAfterError()
    .hook('preAction', (thisCommand) => {
      const { debug, quiet } = thisCommand.opts();
      runtimeConfig.debug ||= Boolean(debug);
      runtimeConfig.quiet = Boolean(quiet);
      configureLogger(runtimeConfig);
    });

  registerBuildCommand(program);
  registerVerifyCommand(program);
  registerInitCommand(program);
  return program;
}

export async function runCli(argv = process.argv) {
  const normalizedArgv = argv.map((argument) =>
    argument === '-v' ? '--version' : argument
  );
  const runtimeConfig = {
    debug: /^(1|true|yes|on)$/i.test(process.env.DESIGN_AUDIT_DEBUG || '')
  };
  configureLogger(runtimeConfig);

  const program = createCli(runtimeConfig);
  const removeErrorHandlers = installErrorHandlers(() => runtimeConfig);
  const removeSignalHandlers = installSignalHandlers();

  try {
    await program.parseAsync(normalizedArgv);
  } catch (error) {
    if (error.code === 'commander.help') {
      // Help has already been printed; it is a usage error when no command was given.
      if (error.exitCode !== 0) process.exitCode = 2;
    } else if (error.exitCode !== 0) {
      handleError(error, runtimeConfig);
    }
  } finally {
    removeErrorHandlers();
    removeSignalHandlers();
  }
}
