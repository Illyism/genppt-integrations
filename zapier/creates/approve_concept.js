const { API_BASE } = require('../authentication');

const perform = async (z, bundle) => {
  const deckId = String(bundle.inputData.deckId || '').trim();
  if (!deckId) {
    throw new z.errors.Error('deckId is required.');
  }
  const response = await z.request({
    url: `${API_BASE}/decks/${encodeURIComponent(deckId)}/slides`,
    method: 'POST',
    body: {},
  });
  return response.json;
};

module.exports = {
  key: 'approve_concept',
  noun: 'Deck',
  display: {
    label: 'Approve Concept & Render Slides',
    description: 'Approves a deck in concepts_ready phase and starts rendering all full slides.',
  },
  operation: {
    inputFields: [
      { key: 'deckId', label: 'Deck ID', type: 'string', required: true, dynamic: 'list_decks_dropdown.id.title' },
    ],
    perform,
    sample: {
      deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57',
      phase: 'rendering_slides',
      status: 'started',
      studioUrl: 'https://genppt.com/deck/3a2228c4-1ec5-47b5-b845-724b7b957e57',
    },
  },
};
