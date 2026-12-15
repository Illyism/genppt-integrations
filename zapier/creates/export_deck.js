const { API_BASE } = require('../authentication');

const perform = async (z, bundle) => {
  const deckId = String(bundle.inputData.deckId || '').trim();
  const response = await z.request({
    url: `${API_BASE}/decks/${encodeURIComponent(deckId)}/export`,
    method: 'POST',
    body: {
      format: bundle.inputData.format || 'pptx',
      sendEmail: Boolean(bundle.inputData.sendEmail),
    },
  });
  return response.json;
};

module.exports = {
  key: 'export_deck',
  noun: 'Deck Export',
  display: {
    label: 'Export Presentation Deck',
    description: 'Exports a ready GenPPT deck to instant PowerPoint (.pptx), native Editable PowerPoint, PDF, or PNG archive.',
  },
  operation: {
    inputFields: [
      {
        key: 'deckId',
        label: 'Deck ID',
        type: 'string',
        required: true,
        dynamic: 'list_decks_dropdown.id.title',
      },
      {
        key: 'format',
        label: 'Export Format',
        type: 'string',
        default: 'pptx',
        choices: {
          pptx: 'Instant PowerPoint (.pptx)',
          editable_pptx: 'Native Editable PowerPoint (.pptx, async 5-10 min)',
          pdf: 'PDF Document',
          images: 'Slide Images ZIP (.zip)',
        },
      },
      {
        key: 'sendEmail',
        label: 'Email Download Link',
        type: 'boolean',
        default: 'false',
      },
    ],
    perform,
    sample: {
      deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57',
      downloadUrl: 'https://media.genppt.com/exports/example.pptx',
      filename: 'Q4 Product Launch Plan.pptx',
      format: 'pptx',
      status: 'ready',
      studioUrl: 'https://genppt.com/deck/3a2228c4-1ec5-47b5-b845-724b7b957e57',
    },
  },
};
