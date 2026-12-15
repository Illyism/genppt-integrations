const { API_BASE } = require('../authentication');

const perform = async (z, bundle) => {
  const body = {
    prompt: bundle.inputData.prompt,
    aspectRatio: bundle.inputData.aspectRatio || '16:9',
    webSearchEnabled: bundle.inputData.webSearchEnabled !== false,
  };
  if (bundle.inputData.websiteUrl) {
    body.websiteUrl = bundle.inputData.websiteUrl;
  }
  if (bundle.inputData.attachmentUrls && bundle.inputData.attachmentUrls.length > 0) {
    body.attachmentUrls = bundle.inputData.attachmentUrls.filter(Boolean);
  }
  const response = await z.request({
    url: `${API_BASE}/decks`,
    method: 'POST',
    body,
  });
  return response.json;
};

module.exports = {
  key: 'create_deck',
  noun: 'Deck',
  display: {
    label: 'Create Presentation Deck',
    description: 'Creates a new GenPPT presentation deck from a prompt, notes, or public URLs.',
  },
  operation: {
    inputFields: [
      {
        key: 'prompt',
        label: 'Prompt or Notes',
        type: 'text',
        required: true,
        helpText: 'Topic, audience, meeting notes, or KPI summary to turn into a slide deck.',
      },
      {
        key: 'aspectRatio',
        label: 'Aspect Ratio',
        type: 'string',
        default: '16:9',
        choices: ['16:9', '4:5', '9:16', '1:1', '3:4', '4:3', '3:2', '2:3'],
      },
      {
        key: 'websiteUrl',
        label: 'Website URL',
        type: 'string',
        required: false,
        helpText: 'Optional public https:// URL to ground the deck in.',
      },
      {
        key: 'attachmentUrls',
        label: 'Public Attachment URLs',
        type: 'string',
        list: true,
        required: false,
      },
      {
        key: 'webSearchEnabled',
        label: 'Enable Web Research',
        type: 'boolean',
        default: 'true',
      },
    ],
    perform,
    sample: {
      deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57',
      phase: 'drafting_concepts',
      status: 'started',
      studioUrl: 'https://genppt.com/deck/3a2228c4-1ec5-47b5-b845-724b7b957e57',
    },
  },
};
