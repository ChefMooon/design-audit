import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cliPath = fileURLToPath(new URL('../bin/index.js', import.meta.url));
const packagePath = fileURLToPath(new URL('../package.json', import.meta.url));
const packageMetadata = JSON.parse(readFileSync(packagePath, 'utf8'));
const ansiPattern = /\u001b\[[0-?]*[ -/]*[@-~]/g;

function runCli(...args) {
  const result = spawnSync(process.execPath, [cliPath, ...args], {
    encoding: 'utf8'
  });

  return {
    ...result,
    output: `${result.stdout}${result.stderr}`.replace(ansiPattern, '')
  };
}

test('CLI displays help', () => {
  const result = runCli('--help');

  assert.equal(result.status, 0);
  assert.match(result.output, /Usage: tool-name/);
  assert.match(result.output, /greet/);
});

test('CLI displays the package version', () => {
  const result = runCli('--version');

  assert.equal(result.status, 0);
  assert.equal(result.output.trim(), packageMetadata.version);
});

test('CLI greets the default name', () => {
  const result = runCli('greet');

  assert.equal(result.status, 0);
  assert.match(result.output, /Hello, world!/);
});

test('CLI greets a named user', () => {
  const result = runCli('greet', 'Ada');

  assert.equal(result.status, 0);
  assert.match(result.output, /Hello, Ada!/);
});

test('CLI supports the uppercase option', () => {
  const result = runCli('greet', 'Ada', '--uppercase');

  assert.equal(result.status, 0);
  assert.match(result.output, /HELLO, ADA!/);
});

test('CLI reports invalid commands', () => {
  const result = runCli('unknown-command');

  assert.notEqual(result.status, 0);
  assert.match(result.output, /unknown command/);
});