const { API_BASE } = require('../authentication');

const MAX_ZAPIER_WAIT_SECONDS = 20;

const perform = async (z, bundle) => {
  const deckId = String(bundle.inputData.deckId || '').trim();
  const waitSeconds = Math.max(0, Math.min(MAX_ZAPIER_WAIT_SECONDS, Number(bundle.inputData.waitSeconds || 0)));
  const response = await z.request({
    url: `${API_BASE}/decks/${encodeURIComponent(deckId)}`,
    method: 'GET',
    params: { waitSeconds },
  });
  return [response.json];
};

module.exports = {
  key: 'get_deck',
  noun: 'Deck',
  display: {
    label: 'Find Deck by ID',
    description: 'Fetches a GenPPT deck status, slide image URLs, and Editable PowerPoint status.',
  },
  operation: {
    inputFields: [
      { key: 'deckId', label: 'Deck ID', type: 'string', required: true, dynamic: 'list_decks_dropdown.id.title' },
      {
        key: 'waitSeconds',
        label: 'Wait Seconds (0-20)',
        type: 'integer',
        default: '0',
        required: false,
        helpText: 'Optional long-poll wait capped at 20 seconds to stay well within Zapier action timeouts.',
      },
    ],
    perform,
    sample: {
      id: '3a2228c4-1ec5-47b5-b845-724b7b957e57',
      phase: 'ready',
      slideCount: 5,
      slideImageUrls: ['https://media.genppt.com/example/slide-1.png'],
      studioUrl: 'https://genppt.com/deck/3a2228c4-1ec5-47b5-b845-724b7b957e57',
      title: 'Q4 Product Launch Plan',
    },
  },
};
