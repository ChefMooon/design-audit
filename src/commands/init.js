import fs from 'node:fs';
import path from 'node:path';
import { buildContent, CONFIG_PATH, CONTENT_PATH, DESIGN_DIR, inspectProject, pathExists } from '../core/init.mjs';
import { logger } from '../utils/logger.js';

const toJsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;

/**
 * Create the files that are not kept, never replacing anything. On a failure, remove
 * what this run created.
 */
function writeNewFiles(repoRoot, files) {
  const pending = files.filter((file) => !file.kept);
  if (pending.length === 0) return;
  const created = [];
  const createdDirs = []; // innermost first
  try {
    for (const rel of [path.dirname(DESIGN_DIR), DESIGN_DIR]) {
      const dir = path.join(repoRoot, rel);
      try {
        fs.mkdirSync(dir);
        createdDirs.unshift(dir);
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }
    }
    for (const file of pending) {
      const target = path.join(repoRoot, file.rel);
      let handle;
      try {
        handle = fs.openSync(target, 'wx');
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        file.kept = true;
        continue;
      }
      created.push(target);
      try {
        fs.writeFileSync(handle, file.text(), 'utf8');
      } finally {
        fs.closeSync(handle);
      }
    }
  } catch (error) {
    for (const target of created) fs.rmSync(target, { force: true });
    for (const dir of createdDirs) {
      if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
    }
    throw error;
  }
}

export async function initAction(options) {
  const repoRoot = path.resolve(options.root || process.cwd());
  logger.debug(`Project folder: ${repoRoot}`);
  const project = inspectProject(repoRoot, { output: options.output });
  const kept = (rel) => pathExists(path.join(repoRoot, rel));
  const configFile = { rel: CONFIG_PATH, kept: kept(CONFIG_PATH), text: () => toJsonText(project.config) };
  const contentFile = {
    rel: CONTENT_PATH,
    kept: kept(CONTENT_PATH),
    // A kept config may use other measure ids, so its content file gets no rows.
    text: () => toJsonText(buildContent({
      title: project.title,
      measure: project.measure,
      withRows: !configFile.kept,
      tailwind: project.config.sources.tailwindWeightClasses === true,
      today: options.today,
    })),
  };
  const files = [configFile, contentFile];
  if (!options.dryRun) writeNewFiles(repoRoot, files);
  if (options.quiet) return;

  const verb = options.dryRun ? 'would write' : 'wrote';
  for (const file of files) logger.success(`design-audit init: ${file.kept ? 'kept' : verb} ${file.rel}`);
  if (options.dryRun) {
    for (const file of files.filter((f) => !f.kept)) logger.success(`\n--- ${file.rel} ---\n${file.text().trimEnd()}`);
  }

  const notes = [...project.notes];
  if (configFile.kept) {
    notes.push(`${CONFIG_PATH} was kept, so the detected values were not applied to it and no typography rows were added.`);
  }
  logger.success('\nDetected:');
  for (const [label, value] of project.detected) logger.success(`  ${label}: ${value}`);
  if (notes.length > 0) {
    logger.success('\nNotes:');
    for (const note of notes) logger.success(`  - ${note}`);
  }
  logger.success('\nNext steps:\n  npm run build\n  da build');
}

export function registerInitCommand(program) {
  program.command('init')
    .description('Create the docs/design/ config and content files for a project')
    .option('--root <dir>', 'Project folder (default: the current folder)')
    .option('--output <file>', 'Generated page, from the project folder (default: docs/design-specimen.generated.html)')
    .option('--dry-run', 'Show what would be written without writing')
    .allowExcessArguments(false)
    .action((options, command) => initAction(command.optsWithGlobals()));
}
