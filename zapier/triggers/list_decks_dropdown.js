const { API_BASE } = require('../authentication');

const perform = async (z) => {
  const response = await z.request({
    url: `${API_BASE}/decks`,
    method: 'GET',
    params: { limit: 50 },
  });
  const data = response.json || {};
  return Array.isArray(data.decks) ? data.decks : [];
};

module.exports = {
  key: 'list_decks_dropdown',
  noun: 'Deck',
  display: {
    label: 'List Decks (Dropdown)',
    description: 'Populates the Deck ID dropdown selector.',
    hidden: true,
  },
  operation: {
    perform,
    sample: {
      id: '3a2228c4-1ec5-47b5-b845-724b7b957e57',
      title: 'Q4 Product Launch Plan',
      status: 'ready',
      aspectRatio: '16:9',
      slideCount: 5,
    },
  },
};
