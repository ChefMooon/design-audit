import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const windows = process.platform === 'win32';

/** npm is a script (a .cmd on Windows), so run its entry point with this Node. */
function npm(args, cwd) {
  const nodeDir = path.dirname(process.execPath);
  const cli = [
    process.env.npm_execpath,
    path.join(nodeDir, 'node_modules/npm/bin/npm-cli.js'),
    path.join(nodeDir, '../lib/node_modules/npm/bin/npm-cli.js')
  ].find((candidate) => candidate && fs.existsSync(candidate));
  assert.ok(cli, 'npm-cli.js not found');

  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', timeout: 240_000 });
  assert.equal(result.status, 0, `npm ${args.join(' ')}\n${result.error ?? ''}${result.stdout}${result.stderr}`);
  return result.stdout;
}

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(child) : [child];
  });
}

/** Names of every package installed anywhere under the given folder. */
function installedPackages(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory()) return [];
    const child = path.join(dir, entry.name);
    const here = path.basename(dir) === 'node_modules' ? [entry.name] : [];
    return [...here, ...installedPackages(child)];
  });
}

test('both command names run the same entry point', () => {
  assert.equal(pkg.name, 'design-audit');
  assert.deepEqual(pkg.bin, { 'design-audit': 'bin/index.js', da: 'bin/index.js' });
  assert.match(fs.readFileSync(path.join(rootDir, 'bin/index.js'), 'utf8'), /^#!\/usr\/bin\/env node\n/);
  assert.equal(pkg.private, true);
  assert.equal(pkg.engines.node, '>=22');
});

test('the packed package holds only the tool', () => {
  const [packed] = JSON.parse(npm(['pack', '--dry-run', '--json'], rootDir));
  const files = packed.files.map((file) => file.path);

  assert.deepEqual(files.filter((file) => !/^(bin\/|src\/|(README\.md|LICENSE|package\.json)$)/.test(file)), []);
  for (const file of ['bin/index.js', 'src/cli.js', 'src/core/index.mjs', 'README.md', 'LICENSE', 'package.json']) {
    assert.ok(files.includes(file), `${file} is missing from the package`);
  }
});

test('installing runs no package scripts', () => {
  const forbidden = ['build', 'prepare', 'prepack', 'preinstall', 'install', 'postinstall'];
  assert.deepEqual(forbidden.filter((name) => name in pkg.scripts), []);
});

test('everything the project supplies is an optional peer', () => {
  assert.deepEqual(Object.keys(pkg.peerDependencies).sort(), ['playwright', 'react', 'react-dom']);
  for (const name of Object.keys(pkg.peerDependencies)) {
    assert.equal(pkg.peerDependenciesMeta?.[name]?.optional, true, `${name} must be optional`);
    assert.equal(pkg.dependencies[name], undefined, `${name} must not be a dependency`);
  }
});

test('shipped sources have LF line endings', () => {
  const files = ['bin', 'src'].flatMap((dir) => listFiles(path.join(rootDir, dir)));
  assert.deepEqual(files.filter((file) => fs.readFileSync(file).includes('\r')), []);
});

function writeFiles(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  }
}

const standInPlaywright = `
const style = { fontFamily: 'Stand In', fontSize: '37px', fontWeight: '400' };
const page = {
  setDefaultNavigationTimeout() {},
  setDefaultTimeout() {},
  async goto() {},
  async close() {},
  async evaluate(fn, target) { return target ? style : undefined; },
};
const context = { async route() {}, async newPage() { return page; }, async close() {} };
exports.chromium = { async launch() { return { async newContext() { return context; }, async close() {} }; } };
`;

/** A project with its own stand-ins for React and an icon package. */
function makeProject(dir, { measure = false, files = {} } = {}) {
  writeFiles(dir, {
    'package.json': { name: 'fixture', version: '1.0.0' },
    'src/index.css': ':root { --ink: #111111; }\np { color: var(--ink); }',
    'src/App.tsx': "import { Foo } from 'fixture-icons';\nexport const App = () => <p><Foo size={18} /></p>;\n",
    'docs/design/specimen.config.json': {
      output: 'docs/s.html',
      sources: { cssFiles: ['src/index.css'], codeDirs: ['src'] },
      css: { tokenFile: 'src/index.css', specimenLinks: ['../src/index.css'] },
      icons: { libraries: [{ id: 'fixture', packageName: 'fixture-icons', title: 'Fixture icons' }] },
      ...(measure ? { measure: { targets: [{ id: 'body', selector: 'p' }] } } : {})
    },
    'docs/design/specimen-content.json': {
      title: 'Fixture',
      typography: { sections: [{ title: 'Type', rows: [{ role: 'Body', measureId: 'body', sampleHtml: '' }] }] }
    },
    'node_modules/react/index.js': 'exports.createElement = (component, props) => component(props);',
    'node_modules/react-dom/server.js': 'exports.renderToStaticMarkup = (markup) => markup;',
    'node_modules/fixture-icons/package.json': { name: 'fixture-icons', version: '9.9.9', main: 'index.js' },
    'node_modules/fixture-icons/index.js': 'exports.Foo = (p) => `<svg data-from="fixture" width="${p.size}"></svg>`;',
    ...files
  });
  // Written last so that the build is never older than the sources.
  if (measure) writeFiles(dir, { 'dist/index.html': '<p>Text</p>' });
}

test('a global install works against the project it is run in', { timeout: 600_000 }, (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'design-audit-install-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const prefix = path.join(temp, 'prefix');

  const [packed] = JSON.parse(npm(['pack', '--json', '--pack-destination', temp], rootDir));
  npm(['install', '-g', '--prefix', prefix, '--no-audit', '--no-fund', path.join(temp, packed.filename)], temp);

  const modules = path.join(prefix, windows ? 'node_modules' : 'lib/node_modules');
  assert.ok(fs.existsSync(path.join(modules, 'design-audit/bin/index.js')));
  const installed = installedPackages(prefix);
  assert.ok(installed.includes('commander'));
  assert.deepEqual(installed.filter((name) => ['react', 'react-dom', 'playwright'].includes(name)), []);

  // Run through the shims npm created, as a user would.
  const env = { ...process.env, NODE_PATH: '' };
  const run = (name, args, cwd) => {
    const options = { cwd, env, encoding: 'utf8', timeout: 60_000 };
    return windows
      ? spawnSync([path.join(prefix, `${name}.cmd`), ...args].map((part) => `"${part}"`).join(' '), { ...options, shell: true })
      : spawnSync(path.join(prefix, 'bin', name), args, options);
  };

  const project = path.join(temp, 'project');
  makeProject(project);
  const built = run('design-audit', ['build'], project);
  assert.equal(built.status, 0, `${built.stdout}${built.stderr}`);
  const html = fs.readFileSync(path.join(project, 'docs/s.html'), 'utf8');
  assert.match(html, /data-from="fixture" width="18"/);
  assert.match(html, /v9\.9\.9/);
  const verified = run('da', ['verify'], project);
  assert.equal(verified.status, 0, `${verified.stdout}${verified.stderr}`);

  const measuring = path.join(temp, 'measuring');
  makeProject(measuring, {
    measure: true,
    files: { 'node_modules/playwright/index.js': standInPlaywright }
  });
  const measured = run('design-audit', ['build', '--root', measuring], temp);
  assert.equal(measured.status, 0, `${measured.stdout}${measured.stderr}`);
  assert.match(measured.stdout, /Measured: 1\/1 targets/);
  assert.match(fs.readFileSync(path.join(measuring, 'docs/s.html'), 'utf8'), /37px/);
  const remeasured = run('da', ['verify', '--root', measuring], temp);
  assert.equal(remeasured.status, 0, `${remeasured.stdout}${remeasured.stderr}`);

  const bare = path.join(temp, 'bare');
  makeProject(bare, { measure: true });
  const failed = run('design-audit', ['build', '--root', bare], temp);
  assert.equal(failed.status, 1, `${failed.stdout}${failed.stderr}`);
  assert.ok(
    failed.stderr.includes(`Could not resolve "playwright" from target repo (${bare})`),
    failed.stderr
  );
  assert.equal(fs.existsSync(path.join(bare, 'docs/s.html')), false);
});
