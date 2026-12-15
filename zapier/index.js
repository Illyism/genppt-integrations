const { addAuthHeader, authentication, handleApiError } = require('./authentication');
const approveConcept = require('./creates/approve_concept');
const createDeck = require('./creates/create_deck');
const createSlideshow = require('./creates/create_slideshow');
const exportDeck = require('./creates/export_deck');
const getDeck = require('./searches/get_deck');
const listDecks = require('./searches/list_decks');
const pkg = require('./package.json');

module.exports = {
  version: pkg.version,
  platformVersion: '16.0.0',
  authentication,
  beforeRequest: [addAuthHeader],
  afterResponse: [handleApiError],
  triggers: {},
  searches: {
    [getDeck.key]: getDeck,
    [listDecks.key]: listDecks,
  },
  creates: {
    [approveConcept.key]: approveConcept,
    [createDeck.key]: createDeck,
    [createSlideshow.key]: createSlideshow,
    [exportDeck.key]: exportDeck,
  },
};
