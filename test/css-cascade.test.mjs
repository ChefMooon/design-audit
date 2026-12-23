import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  applyLayerOrder,
  extractCssPropertyValue,
  extractTokens,
  loadCssWithImports,
  parseCssRules,
  removeMediaBlocks,
  removeMediaPrint,
} from '../src/core/css-extract.mjs';

const darkQuery = (rule) => `@media (prefers-color-scheme: dark) { ${rule} }`;
const darkOf = (css) => extractTokens(css, '--').find((t) => t.name === '--a').dark;

test('an unlayered dark query beats a layered dark query written after it', () => {
  const css = `:root { --a: white; }
    ${darkQuery(':root { --a: unlayered; }')}
    @layer base { ${darkQuery(':root { --a: layered; }')} }`;
  assert.equal(darkOf(css), 'unlayered');
});

test('dark queries follow the declared layer order, not the source order', () => {
  const css = `@layer a, b;
    @layer b { ${darkQuery(':root { --a: from-b; }')} }
    @layer a { ${darkQuery(':root { --a: from-a; }')} }`;
  assert.equal(darkOf(css), 'from-b');
});

test('an unlayered dark query beats a layered explicit dark selector', () => {
  const css = `${darkQuery(':root { --a: query; }')}
    @layer base { .dark { --a: explicit; } }`;
  assert.equal(darkOf(css), 'query');
});

test('@layer inside a string is not treated as a rule', () => {
  const css = '.x{content:"@layer q {";color:red} .y{color:blue}';
  assert.equal(applyLayerOrder(css).trim(), css);
  const rules = parseCssRules([css]);
  assert.equal(extractCssPropertyValue(rules, '.x', 'content'), '"@layer q {"');
  assert.equal(extractCssPropertyValue(rules, '.x', 'color'), 'red');
  assert.equal(extractCssPropertyValue(rules, '.y', 'color'), 'blue');
});

test('a comment opener inside a string does not swallow the rules after it', () => {
  const rules = parseCssRules(['.y{content:"/*"} .x{color:green} /* end */']);
  assert.equal(extractCssPropertyValue(rules, '.x', 'color'), 'green');
  assert.equal(extractCssPropertyValue(rules, '.y', 'content'), '"/*"');
});

test('punctuation inside token strings survives, and quoted attribute selectors still match', () => {
  const css = `/* it's a comment */
    .content-\\[\\'\\'\\] { color: red }
    :root { --a: "} ; { @media print { /* */"; --b: white; }
    [data-theme="dark"] { --b: black; }
    [data-path="a/b"] { --b: slashed; }`;
  const tokens = extractTokens(css, '--', { darkSelector: ['[data-theme="dark"]'] });
  assert.deepEqual(tokens, [
    { name: '--a', light: '"} ; { @media print { /* */"', dark: '' },
    { name: '--b', light: 'white', dark: 'black' },
  ]);
  const slashed = extractTokens(css, '--', { darkSelector: '[data-path="a/b"]' });
  assert.equal(slashed[1].dark, 'slashed');
});

test('an @media header inside a string does not remove the rules after it', () => {
  const css = '.a{content:"@media print {"} .b{color:red}';
  assert.equal(removeMediaPrint(css), css);
  assert.equal(removeMediaBlocks(css), css);
});

test('a missing transitive import is attributed to the file that imports it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'css-cascade-'));
  try {
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src/a.css'), '@import "./b.css";');
    fs.writeFileSync(path.join(dir, 'src/b.css'), '@import "./gone.css";');
    const { missing } = loadCssWithImports(dir, [{ absPath: path.join(dir, 'src/a.css'), relPath: 'src/a.css' }]);
    assert.deepEqual(missing, ['./gone.css (imported from src/b.css)']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
