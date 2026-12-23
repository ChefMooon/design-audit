import path from 'node:path';
import { verifySpecimen } from '../core/index.mjs';
import { addProjectOptions, resolveProject } from './build.js';
import { logDiagnostics } from './report.js';

export async function verifyAction(options) {
  const { repoRoot, buildOptions } = resolveProject(options);
  const res = await verifySpecimen(repoRoot, buildOptions);
  const relOut = path.relative(repoRoot, res.outputPath);

  if (res.ok) {
    if (options.quiet) return;
    console.log(`design-audit verify PASSED — ${relOut} is up to date (${res.stats.tokens} tokens, ${res.stats.undefinedVars} undefined vars, ${res.stats.measuredTargets}/${res.stats.measuredTotal} measured).`);
    logDiagnostics(res.stats);
    return;
  }

  console.error(`design-audit verify FAILED — ${relOut} differs or has drift:\n`);
  console.error(res.diff);
  if (!options.quiet) logDiagnostics(res.stats);
  process.exitCode = 1;
}

export function registerVerifyCommand(program) {
  addProjectOptions(program.command('verify').description('Fail if the generated page is out of date'))
    .action((options, command) => verifyAction(command.optsWithGlobals()));
}
