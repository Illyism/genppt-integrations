const { API_BASE } = require('../authentication');

const perform = async (z, bundle) => {
  const params = { limit: Math.max(1, Math.min(50, Number(bundle.inputData.limit || 20))) };
  if (bundle.inputData.search) {
    params.search = bundle.inputData.search;
  }
  const response = await z.request({
    url: `${API_BASE}/decks`,
    method: 'GET',
    params,
  });
  return response.json.decks || [];
};

module.exports = {
  key: 'list_decks',
  noun: 'Deck',
  display: {
    label: 'Search Decks',
    description: 'Searches GenPPT decks owned by the connected account.',
  },
  operation: {
    inputFields: [
      { key: 'search', label: 'Search Query', type: 'string', required: false },
      { key: 'limit', label: 'Limit', type: 'integer', default: '20', required: false },
    ],
    perform,
    sample: {
      aspectRatio: '16:9',
      id: '3a2228c4-1ec5-47b5-b845-724b7b957e57',
      slideCount: 5,
      status: 'ready',
      studioUrl: 'https://genppt.com/deck/3a2228c4-1ec5-47b5-b845-724b7b957e57',
      title: 'Q4 Product Launch Plan',
    },
  },
};
