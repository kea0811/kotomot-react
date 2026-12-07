// Regression tests for the built package (run `npm test`, which builds first).
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToString } from 'react-dom/server';
import * as sdk from 'kotomot-react';

const require = createRequire(import.meta.url);
const POLLUTED = ['polluted', 'polluted2', 'polluted3'];
const isPolluted = () => POLLUTED.some((k) => k in {});

afterEach(() => {
  for (const k of POLLUTED) delete Object.prototype[k];
});

// GET /v1/translations returns a flat { keyPath: value } map.
const response = (extra) => ({ translations: { 'home.title': 'Welcome', 'home.sub': 'Hi', ...extra }, version: '1' });

test('API response with __proto__ / constructor.prototype keys does not pollute Object.prototype', async () => {
  const out = await sdk.storage.processApiResponse('en', response({
    '__proto__.polluted': 'x',
    'constructor.prototype.polluted2': 'x',
    'a.__proto__.polluted3': 'x',
  }));
  assert.equal(isPolluted(), false);
  assert.deepEqual(out, { home: { title: 'Welcome', sub: 'Hi' } });
});

test('unflattenTranslations drops unsafe key paths and keeps the rest', () => {
  const out = sdk.unflattenTranslations({
    '__proto__.polluted': 'x',
    'prototype.polluted2': 'x',
    'constructor.polluted3': 'x',
    'nav.home': 'Home',
  });
  assert.equal(isPolluted(), false);
  assert.deepEqual(out, { nav: { home: 'Home' } });
});

test('unflattenTranslations skips a key that would nest under a string', () => {
  assert.deepEqual(sdk.unflattenTranslations({ a: 'x', 'a.b': 'y', 'c.d': 'z' }), { a: 'x', c: { d: 'z' } });
});

test('getNestedTranslation reads own properties only (flat or nested)', () => {
  assert.equal(sdk.getNestedTranslation({ 'home.title': 'Flat' }, 'home.title'), 'Flat');
  assert.equal(sdk.getNestedTranslation({ home: { title: 'Nested' } }, 'home.title'), 'Nested');
  assert.equal(sdk.getNestedTranslation({}, 'constructor'), null);
  assert.equal(sdk.getNestedTranslation({}, 'toString'), null);
  assert.equal(sdk.getNestedTranslation({ a: {} }, 'a.hasOwnProperty'), null);
});

test('interpolation inserts values literally ($& and friends are not expanded)', () => {
  sdk.setTranslations({ greet: 'Hi {{name}}!', price: 'Total: {{a.b}}' }, 'en');
  assert.equal(sdk.ti('greet', { name: "$& $` $' $$" }), "Hi $& $` $' $$!");
  // Parameter names are matched literally, not as regular expressions.
  assert.equal(sdk.ti('price', { 'a.b': '5' }), 'Total: 5');
  assert.equal(sdk.ti('price', { 'a.c': '5' }), 'Total: {{a.b}}');
});

test('provider renders a flat initialTranslations map on the server (SSR)', () => {
  function Title() {
    const { t, ti } = sdk.useTranslation();
    return React.createElement('h1', null, t('home.title'), ' ', ti('home.hello', { name: '$&' }));
  }
  const html = renderToString(
    React.createElement(
      sdk.KotoProvider,
      {
        apiKey: 'test', projectId: 'demo', defaultLocale: 'en',
        initialTranslations: { 'home.title': 'Welcome', 'home.hello': 'Hello {name}' },
      },
      React.createElement(Title)
    )
  );
  assert.match(html, /Welcome/);
  assert.match(html, /Hello \$&amp;/);
});

test('package loads with both require() and import', () => {
  const cjs = require('kotomot-react');
  assert.equal(typeof cjs.KotoProvider, 'function');
  assert.equal(typeof cjs.unflattenTranslations, 'function');
  assert.equal(typeof sdk.KotoProvider, 'function');
});
