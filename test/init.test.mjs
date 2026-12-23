import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { launchOptions } from '../src/core/measure.mjs';

const cliPath = fileURLToPath(new URL('../bin/index.js', import.meta.url));
const CONFIG = 'docs/design/specimen.config.json';
const CONTENT = 'docs/design/specimen-content.json';
const linkType = process.platform === 'win32' ? 'junction' : 'dir';

function run(...args) {
  const result = spawnSync(process.execPath, [cliPath, ...args], {
    encoding: 'utf8',
    env: { ...process.env, DESIGN_AUDIT_DEBUG: '', NO_COLOR: '1', FORCE_COLOR: '0' },
  });
  return { ...result, output: `${result.stdout}${result.stderr}` };
}

function writeFiles(dir, files) {
  for (const [rel, body] of Object.entries(files)) {
    if (body === undefined) continue;
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof body === 'string' ? body : JSON.stringify(body));
  }
}

/** A temporary folder with `project/` in it, so that "outside the project" is still temporary. */
function makeProject(t, files = {}) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'design-audit-init-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const dir = path.join(temp, 'project');
  fs.mkdirSync(dir);
  writeFiles(dir, {
    'package.json': { name: 'case', dependencies: { react: '^19.0.0' } },
    'src/index.css': ':root { --ink: #111111; }\n',
    ...files,
  });
  return dir;
}

/** Every file, folder and link under `dir`, with file contents; links are not followed. */
function snapshot(dir, prefix = '') {
  const out = {};
  for (const name of fs.readdirSync(dir).sort()) {
    const abs = path.join(dir, name);
    const rel = `${prefix}${name}`;
    const stat = fs.lstatSync(abs);
    if (stat.isSymbolicLink()) out[rel] = 'link';
    else if (stat.isDirectory()) Object.assign(out, { [`${rel}/`]: 'dir' }, snapshot(abs, `${rel}/`));
    else out[rel] = fs.readFileSync(abs, 'utf8');
  }
  return out;
}

const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
const readJson = (dir, rel) => JSON.parse(read(dir, rel));
const rowsOf = (content) => content.typography.sections.flatMap((section) => section.rows);

function init(dir, ...args) {
  const result = run('init', '--root', dir, ...args);
  assert.equal(result.status, 0, result.output);
  return result;
}

function assertRefused(dir, message, ...args) {
  const temp = path.dirname(dir);
  const before = snapshot(temp);
  const result = run('init', '--root', dir, ...args);
  assert.equal(result.status, 1, result.output);
  assert.match(result.stderr, message);
  assert.deepEqual(snapshot(temp), before);
}

const viteProject = (extra = {}) => ({
  'package.json': {
    name: '@acme/web-app',
    dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0', 'lucide-react': '^1.0.0', '@radix-ui/react-slot': '^1.0.0' },
    devDependencies: { tailwindcss: '^4.0.0', vite: '^7.0.0' },
  },
  'index.html': '<!doctype html><!-- <title>Old</title> --><html><head><title>Acme &amp; Co</title></head><body></body></html>',
  'vite.config.ts': "// build: { outDir: 'commented' }\nexport default { build: { outDir: 'build/web' } };\n",
  'src/index.css': '@import "tailwindcss";\n'
    + ':root { --background: #ffffff; --foreground: #111111; --card: #ffffff; --primary: #1d4ed8; }\n'
    + '.dark { --background: #000000; --foreground: #eeeeee; }\n'
    + 'body { color: var(--foreground); background: var(--background); }\n',
  'src/App.tsx': "import { Star } from 'lucide-react';\n"
    + 'export const App = () => <h1 className="font-bold"><Star size={18} /> Hi</h1>;\n',
  'src/components/Logo.tsx': 'export const Logo = () => <svg viewBox="0 0 8 8"><path d="M0 0h8"/></svg>;\n',
  'src/components/__tests__/Logo.test.tsx': 'export const x = <svg viewBox="0 0 1 1"></svg>;\n',
  'src/components/__tests__/fixture.css': ':root { --a: 1; --b: 2; --c: 3; --d: 4; --e: 5; }\n',
  'src/assets/icons/cube.svg': '<svg viewBox="0 0 24 24"><rect width="4" height="4"/></svg>',
  'src/icons/readme.txt': 'no svg here',
  'public/favicon.svg': '<svg viewBox="0 0 8 8"></svg>',
  'node_modules/tailwindcss/preflight.css': 'h1 { font-size: inherit; }\n',
  'node_modules/react/index.js': 'exports.createElement = (component, props) => component(props);',
  'node_modules/react-dom/server.js': 'exports.renderToStaticMarkup = (markup) => markup;',
  'node_modules/lucide-react/package.json': { name: 'lucide-react', version: '1.2.3', main: 'index.js' },
  'node_modules/lucide-react/index.js': 'exports.Star = (p) => `<svg data-from="lucide" width="${p.size}"></svg>`;',
  ...extra,
});

test('--help lists init; unknown flags and extra arguments exit 2 and write nothing', (t) => {
  const help = run('--help');
  assert.equal(help.status, 0, help.output);
  assert.match(help.output, /^ +init\b/m);

  const dir = makeProject(t);
  const before = snapshot(dir);
  for (const [args, message] of [
    [['init', '--root', dir, '--nope'], /unknown option '--nope'/],
    [['init', '--root', dir, '--skip-measure'], /unknown option '--skip-measure'/],
    [['init', 'extra', '--root', dir], /too many arguments/],
  ]) {
    const result = run(...args);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, message);
  }
  assert.deepEqual(snapshot(dir), before);
});

test('a Vite, Tailwind and lucide project is detected, then builds and verifies unedited', (t) => {
  const dir = makeProject(t, viteProject());
  const before = snapshot(dir);
  const result = init(dir);
  assert.match(result.stdout, /wrote docs\/design\/specimen\.config\.json/);
  assert.match(result.stdout, /wrote docs\/design\/specimen-content\.json/);
  assert.match(result.stdout, /npm run build[\s\S]*da build/);
  assert.match(result.stdout, /build\/web has no index\.html/);

  const after = snapshot(dir);
  delete after['docs/'];
  delete after['docs/design/'];
  delete after[CONFIG];
  delete after[CONTENT];
  assert.deepEqual(after, before);

  for (const file of [CONFIG, CONTENT]) {
    const text = read(dir, file);
    assert.equal(text, `${JSON.stringify(JSON.parse(text), null, 2)}\n`);
  }

  assert.deepEqual(readJson(dir, CONFIG), {
    output: 'docs/design-specimen.generated.html',
    storagePrefix: 'acme-co-design-specimen',
    brand: { title: 'Acme & Co', logo: '../public/favicon.svg', favicon: '../public/favicon.svg' },
    specimenThemeMap: Object.fromEntries(Object.entries({
      canvas: 'background', surface: 'card', raised: 'background', text: 'foreground',
      muted: 'foreground', border: 'foreground', accent: 'primary', heading: 'foreground',
      hover: 'background', 'soft-accent': 'background', 'warning-bg': 'background', 'warning-text': 'foreground',
      'danger-bg': 'card', 'danger-border': 'foreground', danger: 'foreground', focus: 'foreground',
    }).map(([key, token]) => [`--spec-${key}`, `var(--${token})`])),
    theme: { mode: 'class', className: 'dark' },
    builtAppDir: 'build/web',
    sources: {
      rootDir: 'src',
      codeDirs: ['src'],
      cssFiles: ['src/index.css'],
      excludePatterns: ['(^|/)(__mocks__|__tests__|test|tests)(/|$)'],
      inlineSvgDirs: ['src'],
      tailwindWeightClasses: true,
    },
    css: {
      tokenFile: 'src/index.css',
      lightSelector: ':root',
      darkSelector: '.dark',
      ignoredUndefinedVarPrefixes: ['--radix-', '--tw-'],
      specimenLinks: [],
    },
    colours: {
      contrastPairs: [
        {
          label: 'foreground on background', kind: 'normal',
          lightFg: 'var(--foreground)', lightBg: 'var(--background)', darkFg: 'var(--foreground)', darkBg: 'var(--background)',
        },
      ],
    },
    icons: {
      libraries: [{ id: 'lucide', packageName: 'lucide-react' }],
      svgDirectories: [{ id: 'assets-icons', dir: 'src/assets/icons' }],
      inlineAutoExtractFiles: ['src/components/Logo.tsx'],
    },
  });

  const content = readJson(dir, CONTENT);
  assert.equal(content.title, 'Acme & Co');
  assert.match(content.checkedDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(content.checkedNote, /design-audit verify/);
  assert.deepEqual(content.nav.map((item) => item.label), ['Typography', 'Colours', 'Icons']);
  assert.deepEqual(content.decisions, { items: [] });
  assert.deepEqual(content.typography.sections.map((section) => section.title), ['Base elements']);
  assert.deepEqual(rowsOf(content).map((row) => Object.keys(row)), Array(6).fill(['role', 'sampleHtml']));

  const built = run('build', '--root', dir, '--skip-measure');
  assert.equal(built.status, 0, built.output);
  assert.doesNotMatch(built.output, /Unknown content keys|Missing configured/);
  const verified = run('verify', '--root', dir, '--skip-measure');
  assert.equal(verified.status, 0, verified.output);

  const html = read(dir, 'docs/design-specimen.generated.html');
  assert.match(html, /data-from="lucide" width="18"/);
  assert.match(html, /M0 0h8/);
  // No failures, undefined variables or hard-coded colours, so no finding shows.
  assert.doesNotMatch(html, /<div class="specimen-findings">/);

  writeFiles(dir, { 'src/New.tsx': 'export const New = () => <svg viewBox="0 0 2 2"></svg>;\n' });
  const flagged = run('verify', '--root', dir, '--skip-measure');
  assert.equal(flagged.status, 1, flagged.output);
  assert.match(flagged.stderr, /Unlisted inline SVG component found in source: src\/New\.tsx/);
});

test('the findings show contrast failures, undefined variables and hard-coded colours', (t) => {
  const dir = makeProject(t, {
    'src/index.css': ':root { --background: #ffffff; --foreground: #eeeeee; }\np { color: var(--gone); background: #123456; }\n',
  });
  init(dir);
  const built = run('build', '--root', dir);
  assert.equal(built.status, 0, built.output);
  const html = read(dir, 'docs/design-specimen.generated.html');
  assert.match(html, /Light theme contrast failures: 1</);
  assert.match(html, /Dark theme contrast failures: 1</);
  assert.match(html, /Undefined CSS variables: 1<\/a><span>--gone</);
  assert.match(html, /Hard-coded colours<\/a><span>1 in CSS and 0 in code/);
});

test('every measured row takes its sample styles from the measurement', async () => {
  const { buildContent } = await import('../src/core/init.mjs');
  const flagged = (options) => rowsOf(buildContent({ title: 'T', withRows: true, ...options }))
    .filter((row) => row.sampleFromMeasured)
    .map((row) => row.measureId);
  for (const tailwind of [true, false]) {
    assert.deepEqual(flagged({ measure: true, tailwind }), ['body', 'h1', 'h2', 'button', 'input', 'a']);
    assert.deepEqual(flagged({ measure: false, tailwind }), []);
  }
});

test('the muted text pair is listed only when both its tokens exist', (t) => {
  const pairs = (css) => {
    const dir = makeProject(t, { 'src/index.css': css });
    init(dir);
    return readJson(dir, CONFIG).colours.contrastPairs;
  };
  assert.deepEqual(pairs(':root { --muted: #f4f4f5; --muted-foreground: #52525b; }\n'), [{
    label: 'muted-foreground on muted', kind: 'normal',
    lightFg: 'var(--muted-foreground)', lightBg: 'var(--muted)', darkFg: 'var(--muted-foreground)', darkBg: 'var(--muted)',
  }]);
  assert.deepEqual(pairs(':root { --muted-foreground: #52525b; }\n'), []);
});

test('the date of the content file can be given', async () => {
  const { buildContent } = await import('../src/core/init.mjs');
  const content = buildContent({ title: 'T', measure: false, withRows: true, today: new Date(2026, 0, 5, 23, 59) });
  assert.equal(content.checkedDate, '2026-01-05');
});

test('a data-theme token file selects attribute mode', (t) => {
  const dir = makeProject(t, {
    'src/index.css': ":root, [data-theme='light'] { --ink: #000; }\n:root[data-theme='dark'] { --ink: #fff; }\n",
  });
  const result = init(dir);
  const config = readJson(dir, CONFIG);
  assert.deepEqual(config.theme, { mode: 'attribute', attribute: 'data-theme', lightValue: 'light', darkValue: 'dark' });
  assert.deepEqual(config.css.lightSelector, [':root', "[data-theme='light']"]);
  assert.equal(config.css.darkSelector, ":root[data-theme='dark']");
  assert.doesNotMatch(result.stdout, /No dark theme selector/);
  const built = run('build', '--root', dir);
  assert.equal(built.status, 0, built.output);
  assert.match(read(dir, config.output), /data-token="--ink" data-light="#000" data-dark="#fff"/);
});

test('a dark selector in a comment, or only a look-alike, is not detected', (t) => {
  for (const css of [
    ':root { --ink: #000; }\n/* .dark { --ink: #fff; } [data-theme="dark"] {} */\n',
    ':root { --ink: #000; }\n.dark-blue { color: red; }\n.darker { color: red; }\n.a { background: url(x.dark.png); }\n',
    ':root { --ink: #000; }\n',
  ]) {
    const dir = makeProject(t, { 'src/index.css': css });
    const result = init(dir);
    const config = readJson(dir, CONFIG);
    assert.deepEqual(config.theme, { mode: 'class', className: 'dark' }, css);
    assert.equal(config.css.darkSelector, '.dark');
    assert.match(result.stdout, /No dark theme selector/, css);
  }
});

test('the token file has the most custom properties in :root', (t) => {
  const two = ':root { --a: 1; --b: 2; }\n';
  const cases = [
    [{ 'src/a.css': two, 'src/index.css': ':root { --a: 1; }\n/* :root { --x: 1; --y: 2; } */\n' }, 'src/a.css'],
    [{ 'src/a.css': two, 'src/globals.css': two, 'src/index.css': two }, 'src/index.css'],
    [{ 'src/a.css': two, 'src/globals.css': two, 'src/index.css': undefined }, 'src/globals.css'],
    [{ 'src/b.css': two, 'src/a.css': two, 'src/index.css': undefined }, 'src/a.css'],
  ];
  for (const [files, expected] of cases) {
    const dir = makeProject(t, files);
    init(dir);
    assert.equal(readJson(dir, CONFIG).css.tokenFile, expected);
  }
});

test('the built app folder follows the project', (t) => {
  const cases = [
    [{}, {}, 'dist'],
    [{ 'react-scripts': '5' }, {}, 'build'],
    [{ next: '15' }, {}, 'out'],
    [{ 'electron-vite': '3' }, {}, 'out/renderer'],
    [{ next: '15' }, { 'vite.config.mjs': 'export default { build: { outDir: "web" } };\n' }, 'web'],
    [{}, { 'vite.config.js': "/*\n  outDir: 'x',\n*/\n// outDir: 'y'\nexport default {};\n" }, 'dist'],
    [{}, { 'vite.config.js': "export default { build: { outDir: '../elsewhere' } };\n" }, 'dist'],
  ];
  for (const [deps, files, expected] of cases) {
    const dir = makeProject(t, {
      'package.json': { name: 'case', dependencies: { react: '19', ...deps } },
      ...files,
    });
    const result = init(dir);
    assert.equal(readJson(dir, CONFIG).builtAppDir, expected);
    if (files['vite.config.js']?.includes('elsewhere')) assert.match(result.stdout, /outside the project/);
  }
});

test('a project without index.html or a package name still gets a title', (t) => {
  const named = makeProject(t, { 'package.json': { name: '@acme/Web App', dependencies: { react: '19' } } });
  init(named);
  assert.equal(readJson(named, CONFIG).brand.title, '@acme/Web App');
  assert.equal(readJson(named, CONFIG).storagePrefix, 'acme-web-app-design-specimen');

  const unnamed = makeProject(t, { 'package.json': { dependencies: { react: '19' } } });
  assert.match(init(unnamed).stdout, /No <title>/);
  assert.equal(readJson(unnamed, CONFIG).brand.title, 'App');
});

test('without playwright there is no measure section, and the rows still show', (t) => {
  const dir = makeProject(t);
  const result = init(dir);
  assert.equal('measure' in readJson(dir, CONFIG), false);
  assert.match(result.stdout, /playwright is not listed/);
  const rows = rowsOf(readJson(dir, CONTENT));
  assert.equal(rows.length, 6);
  assert.ok(rows.every((row) => !row.measureId && !row.measureIds && row.sampleHtml));
  const built = run('build', '--root', dir);
  assert.equal(built.status, 0, built.output);
  const html = read(dir, 'docs/design-specimen.generated.html');
  for (const row of rows) assert.ok(html.includes(row.sampleHtml), row.role);
});

test('playwright in dependencies adds measurement; react may be a devDependency', (t) => {
  const dir = makeProject(t, {
    'package.json': { name: 'case', dependencies: { playwright: '1' }, devDependencies: { react: '19' } },
  });
  init(dir);
  assert.deepEqual(readJson(dir, CONFIG).measure, {
    scenarios: [{
      id: 'default',
      route: '/',
      targets: [
        { id: 'body', selector: 'body' },
        ...['h1', 'h2', 'button', 'input', 'a'].map((id) => ({ id, selector: id, optional: true })),
      ],
    }],
  });
  assert.deepEqual(rowsOf(readJson(dir, CONTENT)).map((row) => row.measureId), ['body', 'h1', 'h2', 'button', 'input', 'a']);
});

test('only imported icon packages are listed, with each react-icons and heroicons subpath', (t) => {
  const dir = makeProject(t, {
    'package.json': {
      name: 'case',
      dependencies: { react: '19', 'react-icons': '5', '@heroicons/react': '2', 'lucide-react': '1', '@tabler/icons-react': '3' },
      devDependencies: { '@phosphor-icons/react': '2', '@radix-ui/react-icons': '1' },
    },
    'src/a.tsx': [
      "import { FaBeer } from 'react-icons/fa';",
      "import { MdHome } from 'react-icons/md';",
      "// import { BiX } from 'react-icons/bi';",
      "import { HomeIcon } from '@heroicons/react/24/outline';",
      "import { Acorn } from '@phosphor-icons/react';",
      "import { Cross1Icon } from '@radix-ui/react-icons';",
      "import type { LucideIcon } from 'lucide-react';",
      '',
    ].join('\n'),
  });
  init(dir);
  assert.deepEqual(readJson(dir, CONFIG).icons.libraries, [
    { id: 'heroicons-24-outline', packageName: '@heroicons/react/24/outline' },
    { id: 'phosphor', packageName: '@phosphor-icons/react' },
    { id: 'radix', packageName: '@radix-ui/react-icons' },
    { id: 'react-icons-fa', packageName: 'react-icons/fa' },
    { id: 'react-icons-md', packageName: 'react-icons/md' },
  ]);
});

test('a project without src uses the other code folders', (t) => {
  const dir = makeProject(t, {
    'src/index.css': undefined,
    'app/globals.css': ':root { --ink: #000; }\n',
    'components/Mark.jsx': 'export const Mark = () => <svg viewBox="0 0 2 2"></svg>;\n',
    'lib/util.js': 'export const one = 1;\n',
  });
  init(dir);
  const config = readJson(dir, CONFIG);
  assert.deepEqual(config.sources.codeDirs, ['app', 'components', 'lib']);
  assert.deepEqual(config.sources.inlineSvgDirs, ['app', 'components', 'lib']);
  assert.equal(config.css.tokenFile, 'app/globals.css');
  assert.deepEqual(config.icons.inlineAutoExtractFiles, ['components/Mark.jsx']);
  assert.equal(run('build', '--root', dir).status, 0);
  assert.equal(run('verify', '--root', dir).status, 0);
});

test('--dry-run prints both files and writes nothing', (t) => {
  const dir = makeProject(t, viteProject());
  const before = snapshot(dir);
  const result = init(dir, '--dry-run');
  assert.deepEqual(snapshot(dir), before);
  assert.equal(fs.existsSync(path.join(dir, 'docs')), false);
  assert.match(result.stdout, /would write docs\/design\/specimen\.config\.json/);
  assert.match(result.stdout, /would write docs\/design\/specimen-content\.json/);
  assert.match(result.stdout, /"storagePrefix": "acme-co-design-specimen"/);
  assert.match(result.stdout, /"Base elements"/);
});

test('--quiet prints nothing on success', (t) => {
  const dir = makeProject(t);
  assert.equal(init(dir, '--quiet').output, '');
  assert.equal(fs.existsSync(path.join(dir, CONFIG)), true);
  assert.equal(init(makeProject(t), '--dry-run', '-q').output, '');
});

test('existing files are kept byte for byte and the missing one is written', (t) => {
  const mine = '{ "mine": true }\r\n';
  for (const existing of [[CONFIG], [CONTENT], [CONFIG, CONTENT]]) {
    const dir = makeProject(t, Object.fromEntries(existing.map((file) => [file, mine])));
    const result = init(dir);
    for (const file of [CONFIG, CONTENT]) {
      if (existing.includes(file)) {
        assert.equal(read(dir, file), mine, file);
        assert.ok(result.stdout.includes(`kept ${file}`), result.stdout);
      } else {
        assert.ok(result.stdout.includes(`wrote ${file}`), result.stdout);
      }
    }
    if (!existing.includes(CONTENT)) assert.deepEqual(rowsOf(readJson(dir, CONTENT)), []);
    if (!existing.includes(CONFIG)) assert.equal(readJson(dir, CONFIG).css.tokenFile, 'src/index.css');

    const before = snapshot(dir);
    const again = init(dir);
    assert.doesNotMatch(again.stdout, /wrote docs/);
    assert.deepEqual(snapshot(dir), before);
  }
});

test('a dangling link where a file would go is kept', (t) => {
  const dir = makeProject(t);
  const target = path.join(path.dirname(dir), 'missing');
  fs.mkdirSync(path.join(dir, 'docs/design'), { recursive: true });
  fs.symlinkSync(target, path.join(dir, CONFIG), linkType);
  const result = init(dir);
  assert.ok(result.stdout.includes(`kept ${CONFIG}`), result.stdout);
  assert.equal(fs.lstatSync(path.join(dir, CONFIG)).isSymbolicLink(), true);
  assert.equal(fs.existsSync(target), false);
  assert.deepEqual(rowsOf(readJson(dir, CONTENT)), []);
});

test('a file that appears just before the write is kept', async (t) => {
  const { initAction } = await import('../src/commands/init.js');
  const dir = makeProject(t);
  const mkdir = fs.mkdirSync;
  const mock = t.mock.method(fs, 'mkdirSync', (...args) => {
    mkdir(...args);
    if (args[0] === path.join(dir, 'docs', 'design')) fs.writeFileSync(path.join(dir, CONFIG), 'theirs');
  });
  try {
    await initAction({ root: dir, quiet: true });
  } finally {
    mock.mock.restore();
  }
  assert.equal(read(dir, CONFIG), 'theirs');
  assert.deepEqual(rowsOf(readJson(dir, CONTENT)), []);
});

test('a failed write removes only what this run created', async (t) => {
  const { initAction } = await import('../src/commands/init.js');
  for (const existing of [{}, { 'docs/notes.txt': 'mine' }, { 'docs/design/notes.txt': 'mine' }]) {
    const dir = makeProject(t, existing);
    const before = snapshot(dir);
    const write = fs.writeFileSync;
    let calls = 0;
    const mock = t.mock.method(fs, 'writeFileSync', (...args) => {
      calls += 1;
      if (calls === 2) throw new Error('disk full');
      return write(...args);
    });
    try {
      await assert.rejects(async () => initAction({ root: dir, quiet: true }), /disk full/);
    } finally {
      mock.mock.restore();
    }
    assert.equal(calls, 2);
    assert.deepEqual(snapshot(dir), before);
  }
});

test('init refuses a project it cannot set up', (t) => {
  assertRefused(makeProject(t, { 'package.json': undefined }), /No package\.json/);
  assertRefused(makeProject(t, { 'package.json': { name: 'case' } }), /react/);
  assertRefused(makeProject(t, { 'src/index.css': undefined, 'web/a.js': '' }), /No code folder/);
});

test('a project without docs/ is set up, then builds and verifies with no flags', (t) => {
  const dir = makeProject(t);
  const inProject = (command) => spawnSync(process.execPath, [cliPath, command], { cwd: dir, encoding: 'utf8' });
  for (const command of ['init', 'build', 'verify']) {
    const result = inProject(command);
    assert.equal(result.status, 0, `${command}: ${result.stdout}${result.stderr}`);
  }
  assert.equal(fs.existsSync(path.join(dir, CONFIG)), true);
  assert.equal(fs.existsSync(path.join(dir, CONTENT)), true);
});

test('init leaves the other files of docs/ alone', (t) => {
  const dir = makeProject(t, { 'docs/notes.md': 'mine' });
  init(dir);
  assert.equal(read(dir, 'docs/notes.md'), 'mine');
  assert.equal(fs.existsSync(path.join(dir, CONFIG)), true);
  assert.equal(fs.existsSync(path.join(dir, CONTENT)), true);
});

test('init follows a docs link to a folder inside the project', (t) => {
  const dir = makeProject(t);
  fs.mkdirSync(path.join(dir, 'documentation'));
  fs.symlinkSync(path.join(dir, 'documentation'), path.join(dir, 'docs'), linkType);
  init(dir);
  assert.equal(fs.existsSync(path.join(dir, 'documentation', 'design', 'specimen.config.json')), true);
});

test('init ignores a design entry in the project folder', (t) => {
  const dir = makeProject(t, { design: 'a file' });
  init(dir);
  assert.equal(read(dir, 'design'), 'a file');
  assert.equal(fs.existsSync(path.join(dir, CONFIG)), true);
});

test('init refuses a docs that is a file, wherever the page goes', (t) => {
  const dir = makeProject(t, { docs: 'a file' });
  assertRefused(dir, /"docs" exists and is not a folder/);
  assertRefused(dir, /"docs" exists and is not a folder/, '--output', 'page.html');
});

test('init refuses a docs/design that is a file or a link', (t) => {
  const message = /"docs\/design" exists and is not a real folder/;
  const file = makeProject(t, { 'docs/design': 'a file' });
  assertRefused(file, message);
  assertRefused(file, message, '--output', 'page.html');

  for (const inside of [true, false]) {
    const dir = makeProject(t);
    const target = path.join(inside ? dir : path.dirname(dir), 'elsewhere');
    fs.mkdirSync(target);
    fs.mkdirSync(path.join(dir, 'docs'));
    fs.symlinkSync(target, path.join(dir, 'docs/design'), linkType);
    assertRefused(dir, message);
    assertRefused(dir, message, '--output', 'page.html');
  }
});

test('init refuses a docs link that leads outside, even with the page elsewhere', (t) => {
  for (const exists of [true, false]) {
    const dir = makeProject(t);
    const outside = path.join(path.dirname(dir), 'outside');
    if (exists) fs.mkdirSync(outside);
    fs.symlinkSync(outside, path.join(dir, 'docs'), linkType);
    assertRefused(dir, /inside the project/, '--output', 'page.html');
  }
});

test('init refuses a docs link that points at the project folder itself', (t) => {
  const dir = makeProject(t);
  fs.symlinkSync(dir, path.join(dir, 'docs'), linkType);
  assertRefused(dir, /"docs" exists and is not a folder inside the project/);
  assertRefused(dir, /"docs" exists and is not a folder inside the project/, '--output', 'page.html');
});

test('--output must stay inside the project', (t) => {
  const dir = makeProject(t);
  const temp = path.dirname(dir);
  fs.mkdirSync(path.join(temp, 'project-other'));
  fs.symlinkSync(path.join(temp, 'project-other'), path.join(dir, 'linked'), linkType);
  fs.symlinkSync(path.join(temp, 'missing'), path.join(dir, 'dangling'), linkType);
  const outputs = [
    '../project-other/out.html',
    path.join(temp, 'project-other', 'out.html'),
    '../out.html',
    'docs/../../out.html',
    '..',
    '.',
    'linked/out.html',
    'linked/deeper/out.html',
    'dangling/out.html',
    ...(process.platform === 'win32' ? ['Q:/elsewhere/out.html'] : []),
  ];
  for (const output of outputs) assertRefused(dir, /inside the project/, '--output', output);
});

test('init refuses a default docs folder that leads outside the project', (t) => {
  for (const exists of [true, false]) {
    const dir = makeProject(t);
    const outside = path.join(path.dirname(dir), 'outside');
    if (exists) fs.mkdirSync(outside);
    fs.symlinkSync(outside, path.join(dir, 'docs'), linkType);
    assertRefused(dir, /inside the project/);
  }
});

test('--output inside the project is stored from the project folder', (t) => {
  for (const [output, stored] of [
    ['..foo/page.html', '..foo/page.html'],
    ['reports\\..\\reports/page.html', 'reports/page.html'],
  ]) {
    if (output.includes('\\') && process.platform !== 'win32') continue;
    const dir = makeProject(t, { 'public/favicon.svg': '<svg></svg>' });
    init(dir, '--output', output);
    assert.equal(readJson(dir, CONFIG).output, stored);
    assert.equal(readJson(dir, CONFIG).brand.favicon, '../public/favicon.svg');
  }
  const absolute = makeProject(t, { 'public/favicon.svg': '<svg></svg>' });
  init(absolute, '--output', path.join(absolute, 'page.html'));
  assert.equal(readJson(absolute, CONFIG).output, 'page.html');
  assert.equal(readJson(absolute, CONFIG).brand.logo, 'public/favicon.svg');
});

test('copies of one project give identical files', (t) => {
  const first = makeProject(t, viteProject());
  const second = makeProject(t, viteProject());
  init(first);
  init(second);
  for (const file of [CONFIG, CONTENT]) {
    const text = (dir) => read(dir, file).replace(/\d{4}-\d{2}-\d{2}/, 'DATE');
    assert.equal(text(first), text(second));
  }
});

/** The browser test borrows whatever Playwright is installed around the tool, if any. */
async function findBrowser() {
  try {
    const entry = createRequire(import.meta.url).resolve('playwright');
    const mod = await import(pathToFileURL(entry).href);
    const chromium = mod.chromium || mod.default.chromium;
    await (await chromium.launch(launchOptions({}))).close();
    return { entry };
  } catch (error) {
    // CI sets this so that the browser tests cannot be skipped unnoticed.
    if (process.env.DESIGN_AUDIT_REQUIRE_BROWSER) throw error;
    return null;
  }
}

test('the generated measurement runs in the browser', async (t) => {
  const browser = await findBrowser();
  if (!browser) return t.skip('no Playwright browser available');
  const pkg = viteProject()['package.json'];
  const dir = makeProject(t, viteProject({
    'package.json': { ...pkg, devDependencies: { ...pkg.devDependencies, playwright: '1' } },
    'node_modules/playwright/package.json': { name: 'playwright', version: '0.0.0', main: 'index.js' },
    'node_modules/playwright/index.js': `module.exports = require(${JSON.stringify(browser.entry)});`,
  }));
  init(dir);
  // Written after the sources so that the build is never older than them.
  writeFiles(dir, {
    'build/web/index.html': '<!doctype html><body style="font-size: 17px"><h1 style="font-size: 31px">H</h1><button>B</button></body>',
  });
  const built = run('build', '--root', dir);
  assert.equal(built.status, 0, built.output);
  assert.match(built.stdout, /Measured: 3\/6 targets/);
  const html = read(dir, 'docs/design-specimen.generated.html');
  assert.match(html, /<span>31px<\/span>/);
  // Each measured row's sample takes the measured styles.
  assert.match(html, /<div class="specimen-measured" style="font-size: 31px; font-weight: 700[^"]*"><h1>Page heading<\/h1><\/div>/);
  assert.match(html, /<div class="specimen-measured" style="[^"]*"><button type="button">/);
  const verified = run('verify', '--root', dir);
  assert.equal(verified.status, 0, verified.output);
});

test('the page chrome follows the colour tokens of the project', (t) => {
  const dir = makeProject(t, {
    'src/index.css': ':root { --background: #ffffff; --foreground: #111111; --card: #fafafa; }\n'
      + '.dark { --background: #000000; --foreground: #eeeeee; --card: #111111; }\n',
  });
  init(dir);
  const map = readJson(dir, CONFIG).specimenThemeMap;
  assert.equal(map['--spec-canvas'], 'var(--background)');
  assert.equal(map['--spec-text'], 'var(--foreground)');
  assert.equal(map['--spec-surface'], 'var(--card)');
  // Without its own token, a colour falls back to one that stays readable in both themes.
  assert.equal(map['--spec-muted'], 'var(--foreground)');
  const built = run('build', '--root', dir);
  assert.equal(built.status, 0, built.output);
  assert.match(read(dir, 'docs/design-specimen.generated.html'), /--spec-canvas: var\(--background\);/);
});

test('tokens that are not colours on their own leave the page chrome at its defaults', (t) => {
  const dir = makeProject(t, {
    'src/index.css': ':root { --background: 0 0% 100%; --foreground: 0 0% 4%; }\n',
  });
  init(dir);
  assert.equal(Object.hasOwn(readJson(dir, CONFIG), 'specimenThemeMap'), false);
});

test('nothing is layered over the base styles of the built app', (t) => {
  const dir = makeProject(t, viteProject());
  init(dir);
  writeFiles(dir, {
    'build/web/index.html': '<!doctype html><link rel="stylesheet" href="/app.css">',
    'build/web/app.css': '@layer base { h1 { font-size: 40px; } }\n',
  });
  const built = run('build', '--root', dir, '--skip-measure');
  assert.equal(built.status, 0, built.output);
  const html = read(dir, 'docs/design-specimen.generated.html');
  assert.match(html, /h1 \{ font-size: 40px; \}/);
  // A separate preflight layer would come after the app's layers and override them.
  assert.doesNotMatch(html, /h1 \{ font-size: inherit; \}/);
});
