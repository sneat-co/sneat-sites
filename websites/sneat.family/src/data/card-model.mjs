/**
 * Public card directory model for the static MVP.
 *
 * `publicId` deliberately is not a future credential. Production resolution
 * must use a high-entropy, revocable public token and server-side card state.
 */
export const CARD_STATES = Object.freeze({
  ACTIVE: 'active',
  UNACTIVATED: 'unactivated',
  DISABLED: 'disabled',
});

const cards = Object.freeze({
  '1234': Object.freeze({
    publicId: '1234',
    displayNumber: '001234',
    state: CARD_STATES.ACTIVE,
    edition: 'FOUNDING EDITION',
    connectionMode: 'request-only',
  }),
  unactivated: Object.freeze({
    publicId: 'unactivated',
    displayNumber: '001235',
    state: CARD_STATES.UNACTIVATED,
    edition: 'FOUNDING EDITION',
  }),
  lost: Object.freeze({
    publicId: 'lost',
    displayNumber: '001236',
    state: CARD_STATES.DISABLED,
    edition: 'FOUNDING EDITION',
  }),
});

export function cardForPublicId(publicId) {
  return cards[publicId];
}

export function isConnectable(card) {
  return card?.state === CARD_STATES.ACTIVE && card.connectionMode === 'request-only';
}

export const cardDemoPaths = Object.freeze(Object.keys(cards));
