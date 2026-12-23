import pc from 'picocolors';

function isCommanderError(error) {
  return typeof error?.code === 'string' && error.code.startsWith('commander.');
}

export function getErrorExitCode(error) {
  if (isCommanderError(error)) return 2;
  return error?.exitCode === 130 ? 130 : 1;
}

export function formatError(error, { debug = false } = {}) {
  const message = error instanceof Error ? error.message : String(error);
  const details = debug && error instanceof Error && error.stack
    ? `\n${error.stack}`
    : '';

  return pc.red(`Error: ${message}${details}`);
}

export function handleError(error, options = {}) {
  process.stderr.write(`${formatError(error, options)}\n`);
  process.exitCode = getErrorExitCode(error);
  return process.exitCode;
}

export function installErrorHandlers(getOptions = () => ({})) {
  const onUncaughtException = (error) => handleError(error, getOptions());
  const onUnhandledRejection = (reason) => handleError(reason, getOptions());

  process.on('uncaughtException', onUncaughtException);
  process.on('unhandledRejection', onUnhandledRejection);

  return () => {
    process.removeListener('uncaughtException', onUncaughtException);
    process.removeListener('unhandledRejection', onUnhandledRejection);
  };
}
