import assert from 'node:assert/strict';
import test from 'node:test';
import { renderApiResourcePath } from './render-api-path.mjs';

test('keeps the Render API version prefix from being duplicated', () => {
  const apiBase = 'https://api.render.com/v1';
  const resourcePath = renderApiResourcePath('/key-value?ownerId=workspace&limit=100');

  assert.equal(new URL(`${apiBase}${resourcePath}`).pathname, '/v1/key-value');
});

test('adds the next-page cursor without dropping existing filters', () => {
  const resourcePath = renderApiResourcePath('/services?ownerId=workspace&limit=100', 'next-page');
  const url = new URL(resourcePath, 'https://api.render.com');

  assert.equal(url.pathname, '/services');
  assert.equal(url.searchParams.get('ownerId'), 'workspace');
  assert.equal(url.searchParams.get('limit'), '100');
  assert.equal(url.searchParams.get('cursor'), 'next-page');
});
