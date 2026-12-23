import pc from 'picocolors';

let context = { debug: false, quiet: false };

export function configureLogger(options = {}) {
  context = {
    debug: Boolean(options.debug),
    quiet: Boolean(options.quiet)
  };
}

export const logger = {
  info: (msg) => {
    if (!context.quiet) console.error(pc.blue('i ') + msg);
  },
  success: (msg) => console.log(msg),
  warn: (msg) => {
    if (!context.quiet) console.error(pc.yellow('⚠ ') + msg);
  },
  error: (msg) => console.error(pc.red('✖ ') + msg),
  debug: (msg) => {
    if (context.debug && !context.quiet) console.error(pc.dim(msg));
  }
};