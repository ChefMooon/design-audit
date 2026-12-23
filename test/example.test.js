import assert from 'node:assert/strict';
import { test } from 'node:test';
import { greetAction } from '../src/commands/example.js';

test('greetAction returns the default greeting', async () => {
  const result = await greetAction('world');

  assert.equal(result, 'Hello, world!');
});

test('greetAction handles the uppercase option', async () => {
  const result = await greetAction('Ada', { uppercase: true });

  assert.equal(result, 'HELLO, ADA!');
});