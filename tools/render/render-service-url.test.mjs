import assert from 'node:assert/strict';
import test from 'node:test';
import { renderServiceUrl } from './render-service-url.mjs';

test('adds the HTTP scheme to a private service address', () => {
  assert.equal(
    renderServiceUrl({
      type: 'private_service',
      name: 'galatura-dev-identity-service',
      serviceDetails: { url: 'galatura-dev-identity-service:10000' },
    }),
    'http://galatura-dev-identity-service:10000',
  );
});

test('preserves a complete service URL and removes its trailing slash', () => {
  assert.equal(
    renderServiceUrl({
      type: 'web_service',
      name: 'galatura-dev-gateway',
      serviceDetails: { url: 'https://galatura-dev-gateway.onrender.com/' },
    }),
    'https://galatura-dev-gateway.onrender.com',
  );
});

test('builds the default internal URL for a private service without a URL', () => {
  assert.equal(
    renderServiceUrl({
      type: 'private_service',
      name: 'galatura-dev-identity-service',
    }),
    'http://galatura-dev-identity-service:10000',
  );
});
