import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_STATES, cardForPublicId, isConnectable } from '../src/data/card-model.mjs';

test('active demo card accepts a request-only connection', () => {
  const card = cardForPublicId('1234');
  assert.equal(card.state, CARD_STATES.ACTIVE);
  assert.equal(isConnectable(card), true);
});

test('unactivated and disabled cards cannot start a connection', () => {
  assert.equal(isConnectable(cardForPublicId('unactivated')), false);
  assert.equal(isConnectable(cardForPublicId('lost')), false);
});

test('unknown public IDs have no card record', () => {
  assert.equal(cardForPublicId('999999'), undefined);
});
