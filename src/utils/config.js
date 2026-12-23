import { readFile } from 'node:fs/promises';
import path from 'node:path';
import envPaths from 'env-paths';

const configDirectory = envPaths('tool-name', { suffix: false }).config;

async function readJsonFile(filePath) {
  try {
    const contents = await readFile(filePath, 'utf8');
    return JSON.parse(contents);
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw new Error(`Invalid JSON configuration in ${filePath}: ${error.message}`, {
      cause: error
    });
  }
}

function readFlag(args, ...flags) {
  return flags.some((flag) => args.includes(flag));
}

export function getConfigPath() {
  return path.join(configDirectory, 'config.json');
}

export async function loadConfig({ cwd = process.cwd(), argv = [], env = process.env, defaults = {} } = {}) {
  const projectConfig = await readJsonFile(path.join(cwd, '.toolnamerc.json'));
  const configuredUserPath = env.TOOLNAME_CONFIG
    ? path.resolve(cwd, env.TOOLNAME_CONFIG)
    : getConfigPath();
  const userConfig = await readJsonFile(configuredUserPath);
  const environmentConfig = {};

  if (env.TOOLNAME_DEBUG !== undefined) {
    environmentConfig.debug = /^(1|true|yes|on)$/i.test(env.TOOLNAME_DEBUG);
  }

  const cliConfig = {
    ...(readFlag(argv, '-d', '--debug') ? { debug: true } : {}),
    ...(readFlag(argv, '-q', '--quiet') ? { quiet: true } : {})
  };

  return {
    ...defaults,
    ...userConfig,
    ...projectConfig,
    ...environmentConfig,
    ...cliConfig,
    paths: {
      config: configuredUserPath
    }
  };
}
