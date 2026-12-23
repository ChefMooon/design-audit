import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { atomicWrite } from '../src/generators/atomicWrite.js';
import { loadConfig } from '../src/utils/config.js';
import { formatError, getErrorExitCode } from '../src/utils/errorHandler.js';

test('configuration applies defaults, user, project, environment, and CLI precedence', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'tool-name-config-'));
  const userConfigPath = path.join(directory, 'user.json');

  await writeFile(userConfigPath, JSON.stringify({ value: 'user', debug: false }));
  await writeFile(path.join(directory, '.toolnamerc.json'), JSON.stringify({ value: 'project' }));

  const config = await loadConfig({
    cwd: directory,
    argv: ['node', 'tool-name', '--debug', '--quiet'],
    env: { TOOLNAME_CONFIG: userConfigPath, TOOLNAME_DEBUG: 'false' },
    defaults: { value: 'default' }
  });

  assert.equal(config.value, 'project');
  assert.equal(config.debug, true);
  assert.equal(config.quiet, true);
  assert.equal(config.paths.config, userConfigPath);
});

test('error formatting hides stacks by default and exposes them in debug mode', () => {
  const error = new Error('broken');

  assert.equal(getErrorExitCode(error), 1);
  assert.equal(formatError(error).includes('Error: broken'), true);
  assert.equal(formatError(error).includes('runtime.test.js'), false);
  assert.equal(formatError(error, { debug: true }).includes('runtime.test.js'), true);
});

test('atomic writes replace complete content and leave the target unchanged after failure', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'tool-name-write-'));
  const target = path.join(directory, 'output.txt');
  await writeFile(target, 'before');

  await atomicWrite(target, 'after');
  assert.equal(await readFile(target, 'utf8'), 'after');

  await assert.rejects(() => atomicWrite(directory, 'invalid target'));
  assert.equal(await readFile(target, 'utf8'), 'after');
});