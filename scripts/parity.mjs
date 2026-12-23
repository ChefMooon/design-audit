#!/usr/bin/env node
// Usage: node scripts/parity.mjs <projectRoot>
// Builds the specimen with the project's own copy of the tool and with src/core, in memory.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSpecimen } from '../src/core/index.mjs';
import { diffLines } from '../src/core/diff.mjs';

const [projectArg] = process.argv.slice(2);
if (!projectArg) {
  console.error('Usage: node scripts/parity.mjs <projectRoot>');
  process.exit(1);
}
const root = path.resolve(projectArg);
const project = await import(pathToFileURL(path.join(root, 'tools/design-specimen/index.mjs')).href);

const expected = await project.buildSpecimen(root);
const actual = await buildSpecimen(root);

if (expected.html === actual.html) {
  console.log('IDENTICAL');
  process.exit(0);
}
console.log(diffLines(expected.html, actual.html));
process.exit(1);
