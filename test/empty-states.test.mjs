import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

import { extractWeightsUsed } from '../src/core/css-extract.mjs';
import { buildSpecimen } from '../src/core/index.mjs';
import { launchOptions } from '../src/core/measure.mjs';
import { renderSpecimenHtml } from '../src/core/render.mjs';

function makeProject(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'empty-states-'));
  for (const [relPath, body] of Object.entries(files)) {
    const abs = path.join(dir, relPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, typeof body === 'string' ? body : JSON.stringify(body), 'utf8');
  }
  return dir;
}

function render({ config = {}, content = {}, data = {} } = {}) {
  return renderSpecimenHtml({
    config: { brand: { title: 'Acme' }, ...config },
    content,
    data: {
      tokens: [],
      undefinedVars: [],
      hardcoded: { cssLiterals: [], tsHexes: [] },
      weightsUsed: [],
      loadedFonts: [],
      contrastResults: [],
      packageIcons: [],
      svgFileGroups: [],
      inlineIcons: [],
      measurements: {},
      ...data,
    },
  });
}

const finding = (extra = {}) => ({ group: 'Broken', items: [{ href: '#typography', title: 'T', detail: 'D', ...extra }] });
const decision = { key: 'k', title: 'K', heading: 'K', sampleHtml: '<b>x</b>' };

test('the findings box is left out when no finding is active', () => {
  for (const findings of [undefined, [], [{ group: 'Broken', items: [] }], [finding({ when: 'counts.tokenCount > 0' })]]) {
    const html = render({ content: { findings } });
    assert.doesNotMatch(html, /<div class="specimen-findings">/);
    assert.match(html, /<\/dl>\n {6}<\/section>/);
  }
});

test('the findings box is kept for a configured or an automatic finding', () => {
  const configured = render({ content: { findings: [finding()] } });
  assert.match(configured, /<\/dl>\n {8}<div class="specimen-findings">\n {10}<div class="specimen-findings-group">/);
  assert.match(configured, /<\/div>\n {8}<\/div>\n {6}<\/section>/);
  const automatic = render({ data: { unloadedFonts: [{ family: 'Ghost Sans' }] } });
  assert.match(automatic, /<div class="specimen-findings">/);
  assert.match(automatic, /1 declared webfont not loaded/);
});

test('the checked line follows the date and the note', () => {
  const line = (content) => render({ content }).match(/<p class="specimen-checked">.*<\/p>/)?.[0];
  assert.equal(line({}), undefined);
  assert.equal(line({ checkedDate: '', checkedNote: '' }), undefined);
  assert.equal(line({ checkedNote: 'By <b>hand</b>.' }), '<p class="specimen-checked">By <b>hand</b>.</p>');
  assert.equal(line({ checkedDate: '2026-01-02' }), '<p class="specimen-checked">Checked 2026-01-02. </p>');
  assert.equal(line({ checkedDate: '2026-01-02', checkedNote: 'Note.' }), '<p class="specimen-checked">Checked 2026-01-02. Note.</p>');
});

test('the Decisions chapter is left out without decision items', () => {
  for (const decisions of [undefined, { heading: 'Pick', lead: 'Lead' }, { items: [] }]) {
    const html = render({ content: { decisions } });
    assert.doesNotMatch(html, /<section id="decisions"|id="copy-decisions"|id="decision-text"/);
    assert.match(html, /<\/section>\n\n {6}<section id="typography"/);
  }
});

test('the Decisions chapter is kept when there is a decision item', () => {
  const html = render({ content: { decisions: { items: [decision] } } });
  assert.match(html, /<\/section>\n\n {6}<section id="decisions"/);
  assert.match(html, /id="copy-decisions"/);
  assert.match(html, /<\/section>\n\n {6}<section id="typography"/);
});

test('without weights the stat reads n/a and there is no weight ramp', () => {
  const html = render();
  assert.match(html, /<dt>Weights in use<\/dt><dd>n\/a<\/dd>/);
  assert.doesNotMatch(html, /sec-weights|Weight Ramp|<div class="weight-grid">/);
});

test('with weights the stat shows the range and the weight ramp is kept', () => {
  const html = render({ data: { weightsUsed: [300, 600] } });
  assert.match(html, /<dt>Weights in use<\/dt><dd>300 to 600<\/dd>/);
  assert.match(html, /<h3 id="sec-weights">Weight Ramp<\/h3>/);
  assert.equal(html.match(/<div class="weight-card" /g).length, 2);
});

const CLASSES = `// font-black in a line comment
/* font-thin in a block comment */
export const a = 'font-extralight hover:font-bold md:dark:font-medium';
export const B = () => <p className={\`font-semibold \${a}\`}>x</p>;
export const c = 'font-bold-ish my-font-extrabold --font-light font-sans font-mono font-[550] font-normalish xfont-thin';
`;

test('Tailwind weight classes are counted only when asked for', () => {
  const dir = makeProject({ 'a.tsx': CLASSES, 'b.css': '.font-black {}' });
  try {
    const files = ['a.tsx', 'b.css'].map((relPath) => ({ absPath: path.join(dir, relPath), relPath }));
    assert.deepEqual(extractWeightsUsed([], files), []);
    assert.deepEqual(extractWeightsUsed([], files, { tailwindWeightClasses: false }), []);
    assert.deepEqual(extractWeightsUsed([], files, { tailwindWeightClasses: true }), [200, 500, 600, 700]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('every Tailwind weight name maps to its number', () => {
  const names = ['thin', 'extralight', 'light', 'normal', 'medium', 'semibold', 'bold', 'extrabold', 'black'];
  const dir = makeProject({});
  try {
    for (const [index, name] of names.entries()) {
      const absPath = path.join(dir, `${name}.js`);
      fs.writeFileSync(absPath, `export default 'font-${name}';\n`);
      assert.deepEqual(extractWeightsUsed([], [{ absPath, relPath: `${name}.js` }], { tailwindWeightClasses: true }), [(index + 1) * 100]);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sources.tailwindWeightClasses in the config turns the class count on', async () => {
  const config = (sources) => ({
    output: 'docs/s.html',
    sources: { codeDirs: ['src'], ...sources },
    css: { specimenLinks: ['../src/index.css'] },
  });
  const dir = makeProject({
    'docs/design/off.json': config({}),
    'docs/design/on.json': config({ tailwindWeightClasses: true }),
    'docs/design/specimen-content.json': { title: 'Case' },
    'src/a.jsx': "export default 'font-light font-bold';\n",
  });
  try {
    const off = await buildSpecimen(dir, { configPath: 'docs/design/off.json', skipMeasure: true });
    assert.match(off.html, /<dt>Weights in use<\/dt><dd>n\/a<\/dd>/);
    const on = await buildSpecimen(dir, { configPath: 'docs/design/on.json', skipMeasure: true });
    assert.match(on.html, /<dt>Weights in use<\/dt><dd>300 to 700<\/dd>/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a box without a note is left out', () => {
  for (const content of [{}, { typography: { runtimeNote: '' }, colours: { driftNote: '' }, icons: { notes: '' } }]) {
    const html = render({ content });
    assert.doesNotMatch(html, /<div class="specimen-note">|sec-colours-drift|sec-icons-notes/);
    assert.match(html, /id="font-diagnostics"[^\n]*\n {10}<\/details>/);
  }
});

test('a note or an unreferenced asset keeps its box', () => {
  const html = render({ content: { typography: { runtimeNote: 'Fonts.' }, colours: { driftNote: 'Drift.' }, icons: { notes: 'Icons.' } } });
  assert.equal(html.match(/<div class="specimen-note">/g).length, 3);
  assert.match(html, /<div class="specimen-note">Fonts\.<\/div>/);
  assert.match(html, /<summary id="sec-colours-drift">[^\n]*\n {12}<div class="specimen-note">Drift\.<\/div>/);
  assert.match(html, /<summary id="sec-icons-notes">[^\n]*\n {12}<div class="specimen-note">Icons\.<\/div>/);
  const unreferenced = render({ data: { unreferencedAssets: ['a.svg'] } });
  assert.match(unreferenced, /<summary id="sec-icons-notes">[^\n]*\n {12}<div class="specimen-note"><br \/><br \/><strong>Unreferenced files on disk \(1\):/);
});

const undefinedVar = (name) => ({ name, hasFallback: false, refs: [{ file: 'a.css', line: 1 }] });
const token = (name) => ({ name, light: '#000000', dark: '#ffffff' });

test('without a token prefix the page never says --*', () => {
  for (const css of [undefined, {}, { tokenPrefix: '' }, { tokenPrefix: '--' }]) {
    const html = render({ config: { css }, data: { tokens: [token('--a')], undefinedVars: [undefinedVar('--x')] } });
    assert.ok(!html.includes('--*'));
    assert.match(html, /<dt>Colour tokens<\/dt><dd>1<\/dd>/);
    assert.match(html, /<h3 id="sec-colours-tokens">App Tokens<\/h3>/);
    assert.match(html, /<span>Values bypassing the app tokens<\/span>/);
    assert.match(html, /<p>1 CSS variable reference have no matching definition /);
    const two = render({ config: { css }, data: { undefinedVars: [undefinedVar('--x'), undefinedVar('--y')] } });
    assert.match(two, /<p>2 CSS variable references have no matching definition /);
  }
});

test('a token prefix is still named', () => {
  const html = render({ config: { css: { tokenPrefix: '--acme-' } }, data: { tokens: [token('--acme-a')], undefinedVars: [undefinedVar('--x')] } });
  assert.match(html, /<dt>Colour tokens<\/dt><dd>1 --acme-\*<\/dd>/);
  assert.match(html, /<h3 id="sec-colours-tokens">App Tokens \(<code>--acme-\*<\/code>\)<\/h3>/);
  assert.match(html, /<span>Values bypassing <code>--acme-\*<\/code> tokens<\/span>/);
  assert.match(html, /<p>1 <code>var\(--\*\)<\/code> reference have no matching definition /);
});

test('the usage column is printed only when a rendered token has an entry', () => {
  const table = (tokenUsage) => {
    const html = render({ content: { colours: { tokenUsage } }, data: { tokens: [token('--a'), token('--b')] } });
    const body = html.match(/<table class="specimen-colour-table" id="colour-tokens-table">[\s\S]*?<\/table>/)[0];
    return {
      headers: body.match(/<th>/g).length,
      cells: body.match(/<tr data-token=.*<\/tr>/g).map((row) => row.match(/<td[ >]/g).length),
      named: body.includes('Where it is used'),
    };
  };
  for (const usage of [undefined, {}, { '--a': '' }, { '--other': 'Elsewhere' }]) {
    assert.deepEqual(table(usage), { headers: 3, cells: [3, 3], named: false });
  }
  assert.deepEqual(table({ '--b': 'Cards' }), { headers: 4, cells: [4, 4], named: true });
});

test('the nav lists only links that lead somewhere', () => {
  const hrefs = ['#decisions', '#typography', '#sec-weights', '#sec-colours-drift', '#sec-icons-notes', '#icons', '#', '#top', 'https://example.com/', 'other.html#x'];
  const html = render({
    content: { nav: hrefs.map((href) => ({ href, label: 'L' })), icons: { notes: 'N' } },
    data: { weightsUsed: [400] },
  });
  const nav = html.match(/<nav class="specimen-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual(
    Array.from(nav.matchAll(/href="([^"]*)"/g), (match) => match[1]),
    ['#typography', '#sec-weights', '#sec-icons-notes', '#icons', '#', '#top', 'https://example.com/', 'other.html#x'],
  );
  const none = render({ content: { nav: [{ href: '#decisions', label: 'Decisions' }] } });
  assert.match(none, /<nav class="specimen-nav" aria-label="Sections">\n\n {8}<\/nav>/);
});

const measured = {
  found: true, fontSize: '31px', fontWeight: '300', lineHeight: '47px', letterSpacing: '1px', textTransform: 'none', fontVariantNumeric: 'tabular-nums',
};
const measuredRow = (sampleHtml, extra = {}) => ({ role: 'R', measureId: 'm', sampleHtml, ...extra });
const typography = (...rows) => ({ typography: { sections: [{ title: 'S', rows }] } });

test('a page with no flagged row has no specimen-measured rule', () => {
  const html = render({ content: typography(measuredRow('<h1>x</h1>')), data: { measurements: { m: measured } } });
  assert.ok(!html.includes('specimen-measured'));
});

/** Browser tests borrow whatever Playwright is installed around the tool, if any. */
async function findBrowser() {
  try {
    const entry = createRequire(import.meta.url).resolve('playwright');
    const mod = await import(pathToFileURL(entry).href);
    const chromium = mod.chromium || mod.default.chromium;
    await (await chromium.launch(launchOptions({}))).close();
    return { chromium };
  } catch (error) {
    // CI sets this so that the browser tests cannot be skipped unnoticed.
    if (process.env.DESIGN_AUDIT_REQUIRE_BROWSER) throw error;
    return null;
  }
}

test('in the browser an all-empty page loads without console errors', async (t) => {
  const browserInfo = await findBrowser();
  if (!browserInfo) return t.skip('no Playwright browser available');
  const dir = makeProject({
    's.html': render({ content: { nav: [{ href: '#decisions', label: 'Decisions' }, { href: '#icons', label: 'Icons' }] } }),
  });
  const browser = await browserInfo.chromium.launch(launchOptions({}));
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(pathToFileURL(path.join(dir, 's.html')).href);
    assert.equal(await page.locator('.specimen-findings, .specimen-checked, #decisions, #copy-decisions, .weight-grid').count(), 0);
    assert.equal(await page.locator('.specimen-nav a', { hasText: 'Decisions' }).count(), 0);
    await page.locator('.specimen-nav a', { hasText: 'Icons' }).click();
    // The last script's final step marks the nav, so this proves it ran to the end.
    assert.equal(await page.locator('.specimen-nav a[aria-current]').count(), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('in the browser a measured sample has the measured type on button, h1 and a', async (t) => {
  const browserInfo = await findBrowser();
  if (!browserInfo) return t.skip('no Playwright browser available');
  const flagged = ['<button>x</button>', '<h1>x</h1>', '<a href="#top">x</a>']
    .map((sampleHtml) => measuredRow(sampleHtml, { sampleFromMeasured: true }));
  const dir = makeProject({ 's.html': render({ content: typography(...flagged), data: { measurements: { m: measured } } }) });
  const browser = await browserInfo.chromium.launch(launchOptions({}));
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(dir, 's.html')).href);
    const styles = await page.locator('.specimen-measured > *').evaluateAll((elements) => elements.map((element) => {
      const style = getComputedStyle(element);
      return [element.tagName, style.fontSize, style.fontWeight, style.lineHeight, style.letterSpacing, style.fontVariantNumeric];
    }));
    assert.deepEqual(styles, ['BUTTON', 'H1', 'A'].map((tag) => [tag, '31px', '300', '47px', '1px', 'tabular-nums']));
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
