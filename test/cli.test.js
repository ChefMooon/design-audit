import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const cliPath = path.join(rootDir, 'bin/index.js');
const packageMetadata = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const ansiPattern = /\u001b\[[0-?]*[ -/]*[@-~]/g;

function run(script, args, { cwd, env = {} } = {}) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, DESIGN_AUDIT_DEBUG: '', ...env }
  });

  return {
    ...result,
    output: `${result.stdout}${result.stderr}`.replace(ansiPattern, '')
  };
}

const runCli = (...args) => run(cliPath, args);

function writeFiles(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  }
}

function projectConfig(extra = {}) {
  return {
    output: 'docs/s.html',
    sources: { cssFiles: ['src/index.css'], codeDirs: ['src'] },
    css: { tokenFile: 'src/index.css', specimenLinks: ['../src/index.css'] },
    ...extra
  };
}

function withProject(files, body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-audit-cli-'));
  try {
    writeFiles(dir, {
      'package.json': { name: 'case', version: '1.0.0' },
      'src/index.css': ':root { --ink: #111111; }',
      'docs/design/specimen.config.json': projectConfig(),
      'docs/design/specimen-content.json': { title: 'Case' },
      ...files
    });
    body(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('--help lists the build and verify commands', () => {
  const result = runCli('--help');

  assert.equal(result.status, 0);
  assert.match(result.output, /Usage: design-audit/);
  assert.match(result.output, /^ +build\b/m);
  assert.match(result.output, /^ +verify\b/m);
});

test('every version flag prints the package version', () => {
  assert.equal(packageMetadata.version, '0.2.2');
  for (const flag of ['--version', '-V', '-v']) {
    const result = runCli(flag);
    assert.equal(result.status, 0, flag);
    assert.equal(result.output.trim(), '0.2.2', flag);
  }
});

test('verify fails on a stale page and passes after build', () => {
  withProject({ 'docs/s.html': 'stale' }, (dir) => {
    const stale = runCli('verify', '--root', dir);
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /design-audit verify FAILED/);
    assert.equal(fs.readFileSync(path.join(dir, 'docs/s.html'), 'utf8'), 'stale');

    const built = runCli('build', '--root', dir);
    assert.equal(built.status, 0, built.output);
    assert.match(built.stdout, /design-audit build: wrote .*, changed\)/);
    assert.match(fs.readFileSync(path.join(dir, 'docs/s.html'), 'utf8'), /<h1>Case<\/h1>/);

    const fresh = runCli('verify', '--root', dir);
    assert.equal(fresh.status, 0, fresh.output);
    assert.match(fresh.stdout, /design-audit verify PASSED/);
  });
});

test('the project defaults to the current folder', () => {
  withProject({}, (dir) => {
    const built = run(cliPath, ['build'], { cwd: dir });
    assert.equal(built.status, 0, built.output);
    assert.equal(fs.existsSync(path.join(dir, 'docs/s.html')), true);
  });
});

test('build and verify both honour --root, --config, --content, --output and --skip-measure', () => {
  // The measure section fails without Playwright and a build, unless measuring is skipped.
  const measure = { targets: [{ id: 'p', selector: 'p' }] };
  withProject({
    'alt/config.json': projectConfig({ output: 'docs/unused.html', measure }),
    'alt/content.json': { title: 'Alternative' }
  }, (dir) => {
    const flags = ['--root', dir, '--config', 'alt/config.json', '--content', 'alt/content.json', '--output', 'out/page.html'];

    const built = runCli('build', ...flags, '--skip-measure');
    assert.equal(built.status, 0, built.output);
    assert.match(fs.readFileSync(path.join(dir, 'out/page.html'), 'utf8'), /<h1>Alternative<\/h1>/);
    assert.deepEqual(fs.readdirSync(path.join(dir, 'docs')), ['design']);

    const verified = runCli('verify', ...flags, '--skip-measure');
    assert.equal(verified.status, 0, verified.output);

    const measured = runCli('build', ...flags);
    assert.equal(measured.status, 1);
    assert.match(measured.stderr, /Built app directory not found/);
  });
});

test('build --dry-run writes nothing', () => {
  withProject({}, (dir) => {
    const planned = runCli('build', '--root', dir, '--dry-run');
    assert.equal(planned.status, 0, planned.output);
    assert.match(planned.stdout, /design-audit build --dry-run: would create /);
    assert.deepEqual(fs.readdirSync(path.join(dir, 'docs')), ['design']);

    writeFiles(dir, { 'docs/s.html': 'stale' });
    const update = runCli('build', '--root', dir, '--dry-run');
    assert.equal(update.status, 0, update.output);
    assert.match(update.stdout, /design-audit build --dry-run: would update /);
    assert.equal(fs.readFileSync(path.join(dir, 'docs/s.html'), 'utf8'), 'stale');
    assert.deepEqual(fs.readdirSync(path.join(dir, 'docs')), ['design', 's.html']);
  });
});

test('usage errors exit 2 and write nothing', () => {
  withProject({}, (dir) => {
    const cases = [
      [['unknown-command'], /unknown command/],
      [['build', '--root', dir, '--nope'], /unknown option '--nope'/],
      [['verify', '--root', dir, '--dry-run'], /unknown option '--dry-run'/],
      [['--nope'], /unknown option '--nope'/],
      [['build', 'extra', '--root', dir], /too many arguments/],
      [['build', '--root'], /argument missing/],
      [[], /Usage: design-audit/]
    ];
    for (const [args, message] of cases) {
      const result = run(cliPath, args, { cwd: dir });
      assert.equal(result.status, 2, `${args.join(' ')}: ${result.output}`);
      assert.match(result.output, message);
      assert.doesNotMatch(result.output, /outputHelp/);
    }
    assert.deepEqual(fs.readdirSync(path.join(dir, 'docs')), ['design']);
  });
});

test('--quiet suppresses the summary but not a failure', () => {
  withProject({}, (dir) => {
    const built = runCli('build', '--root', dir, '-q');
    assert.equal(built.status, 0, built.output);
    assert.equal(built.output, '');

    const passed = runCli('--quiet', 'verify', '--root', dir);
    assert.equal(passed.status, 0, passed.output);
    assert.equal(passed.output, '');

    writeFiles(dir, { 'docs/s.html': 'stale' });
    const failed = runCli('verify', '--root', dir, '--quiet');
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /design-audit verify FAILED/);
  });
});

test('a failure exits 1 and shows the stack only when debugging', () => {
  withProject({}, (dir) => {
    const args = ['build', '--root', dir, '--config', 'missing.json'];
    const plain = runCli(...args);
    assert.equal(plain.status, 1);
    assert.match(plain.stderr, /Error: ENOENT/);
    assert.doesNotMatch(plain.output, /^ +at /m);

    assert.match(runCli(...args, '-d').stderr, /^ +at /m);
    assert.match(run(cliPath, args, { env: { DESIGN_AUDIT_DEBUG: '1' } }).stderr, /^ +at /m);
  });
});

test('the CLI still runs when it is reached through a symlink or junction', () => {
  withProject({ 'docs/s.html': 'stale' }, (dir) => {
    const linkRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'design-audit-link-'));
    const link = path.join(linkRoot, 'tool');
    fs.symlinkSync(rootDir, link, 'junction');
    try {
      const result = run(path.join(link, 'bin/index.js'), ['verify', '--root', dir, '--skip-measure']);
      assert.equal(result.status, 1, result.output);
      assert.match(result.stderr, /design-audit verify FAILED/);
    } finally {
      fs.unlinkSync(link);
      fs.rmdirSync(linkRoot);
    }
  });
});
