import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { stripComments } from '../src/core/css-extract.mjs';
import { extractStaticInlineSvgs } from '../src/core/icons-extract.mjs';

/** Extracts the one svg in `source` and returns the class names looked up for its ancestors. */
function ancestorClasses(source) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-audit-comments-'));
  const seen = [];
  const rules = new Map();
  rules.has = (cls) => {
    seen.push(cls);
    return false;
  };
  try {
    fs.writeFileSync(path.join(dir, 'G.tsx'), source);
    const { extracted } = extractStaticInlineSvgs(dir, ['G.tsx'], {}, rules);
    assert.equal(extracted.length, 1, 'the svg was not extracted');
    return seen;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('an element commented out in a JSX block comment is not an ancestor', () => {
  const source = `export const G = () => (
  <form className="outer">
    <input accept="image/*" />
    <div className="real">
      {/* <div className="ghost"> */}
      <svg viewBox="0 0 4 4"></svg>
    </div>
  </form>
);
`;
  assert.deepEqual(ancestorClasses(source), ['outer', 'real']);
});

test('an element commented out in a line comment is not an ancestor', () => {
  const source = `// <div className="ghost"> took image/*
export const G = () => (
  <div className="real">
    {/* note */}
    <svg viewBox="0 0 4 4"></svg>
  </div>
);
`;
  assert.deepEqual(ancestorClasses(source), ['real']);
});

test('a slash-star inside an attribute does not start a comment', () => {
  const source = `export const G = () => (
  <form className="outer">
    <input accept="image/*" />
    <div className="real">
      {/* later comment */}
      <svg viewBox="0 0 4 4"></svg>
    </div>
  </form>
);
`;
  assert.deepEqual(ancestorClasses(source), ['outer', 'real']);
});

test('a protocol-relative URL does not start a comment', () => {
  const source = `export const G = () => (
  <div className="real">
    <a className="link" href="//x.test/y">
      <svg viewBox="0 0 4 4"></svg>
    </a>
  </div>
);
`;
  assert.deepEqual(ancestorClasses(source), ['real', 'link']);
});

test('a line comment directly after a colon is removed', () => {
  const source = `export const G = ({ on }) => (
  <div className="real">
    {on ? null :// <div className="ghost">
      null}
    <svg viewBox="0 0 4 4"></svg>
  </div>
);
`;
  assert.deepEqual(ancestorClasses(source), ['real']);
});

test('a file that does not parse falls back without throwing', () => {
  const source = `const broken = ;
// <div className="ghost">
export const G = () => (
  <div className="real">
    <svg viewBox="0 0 4 4"></svg>
  </div>
);
`;
  assert.deepEqual(ancestorClasses(source), ['real']);
});

test('TypeScript that is not valid with JSX is still parsed, and newlines are kept', () => {
  const source = 'const a = <string>b; const url = "//x.test"; /* one\ntwo */\n// three\nconst c = 1;\n';
  assert.equal(
    stripComments(source, 'a.ts'),
    'const a = <string>b; const url = "//x.test"; \n\n\nconst c = 1;\n'
  );
});
