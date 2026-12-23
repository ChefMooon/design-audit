import { configureLogger, logger } from '../utils/logger.js';

export async function greetAction(name, options = {}) {
  const greeting = `Hello, ${name}!`;
  const output = options.uppercase ? greeting.toUpperCase() : greeting;

  logger.success(output);
  return output;
}

export function registerExampleCommand(program, runtimeConfig = {}) {
  program
    .command('greet')
    .description('Print a greeting')
    .argument('[name]', 'Name to greet', 'world')
    .option('-u, --uppercase', 'Print the greeting in uppercase')
    .action(async (name, options, command) => {
      const globalOptions = command.optsWithGlobals();
      const resolvedOptions = { ...runtimeConfig, ...globalOptions, ...options };
      configureLogger(resolvedOptions);
      return greetAction(name, resolvedOptions);
    });
}