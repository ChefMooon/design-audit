import fs from 'node:fs';
import path from 'node:path';
import { diffLines } from '../core/diff.mjs';
import { buildSpecimen } from '../core/index.mjs';
import { atomicWrite } from '../generators/atomicWrite.js';
import { logger } from '../utils/logger.js';
import { logDiagnostics } from './report.js';

/** The options that say which project to read, shared by `build` and `verify`. */
export function addProjectOptions(command) {
  return command
    .option('--root <dir>', 'Project folder (default: the current folder)')
    .option('--config <file>', 'Config file, from the project folder (default: docs/design/specimen.config.json)')
    .option('--content <file>', 'Content file, from the project folder (default: docs/design/specimen-content.json)')
    .option('--output <file>', 'Generated page, from the project folder (default: "output" in the config)')
    .option('--skip-measure', 'Do not measure the built app in a browser')
    .allowExcessArguments(false);
}

export function resolveProject(options) {
  const repoRoot = path.resolve(options.root || process.cwd());
  logger.debug(`Project folder: ${repoRoot}`);
  return {
    repoRoot,
    buildOptions: {
      configPath: options.config,
      contentPath: options.content,
      outputPath: options.output,
      skipMeasure: Boolean(options.skipMeasure)
    }
  };
}

export async function buildAction(options) {
  const { repoRoot, buildOptions } = resolveProject(options);
  const res = await buildSpecimen(repoRoot, buildOptions);
  const relOut = path.relative(repoRoot, res.outputPath);
  const existed = fs.existsSync(res.outputPath);
  const prev = existed ? fs.readFileSync(res.outputPath, 'utf8') : null;
  const changed = prev !== res.html;

  if (options.dryRun) {
    if (!existed) {
      console.log(`design-audit build --dry-run: would create ${relOut} (${res.html.length} bytes).`);
    } else if (changed) {
      console.log(`design-audit build --dry-run: would update ${relOut} (${prev.length} -> ${res.html.length} bytes).`);
      console.log(diffLines(prev, res.html, { maxHunks: 8 }));
    } else {
      console.log(`design-audit build --dry-run: ${relOut} is already up to date (no changes).`);
    }
    return;
  }

  fs.mkdirSync(path.dirname(res.outputPath), { recursive: true });
  await atomicWrite(res.outputPath, res.html);
  if (options.quiet) return;
  console.log(`design-audit build: wrote ${relOut} (${res.html.length} bytes, ${changed ? 'changed' : 'unchanged'}).`);
  console.log(`  Tokens: ${res.stats.tokens} | Undefined vars: ${res.stats.undefinedVars} | CSS literals: ${res.stats.cssLiterals} | TS hexes: ${res.stats.tsHexes}`);
  console.log(`  Inline SVGs: ${res.stats.inlineAutoExtracted} auto-extracted, ${res.stats.inlineHandListed} hand-listed | Measured: ${res.stats.measuredTargets}/${res.stats.measuredTotal} targets | Font-size mismatches: ${res.stats.fontSizeMismatches.length}`);
  logDiagnostics(res.stats);
}

export function registerBuildCommand(program) {
  addProjectOptions(program.command('build').description('Generate the design specimen page'))
    .option('--dry-run', 'Show what would change without writing')
    .action((options, command) => buildAction(command.optsWithGlobals()));
}
