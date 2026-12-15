const { API_BASE } = require('../authentication');

const perform = async (z, bundle) => {
  let slides;
  try {
    slides = typeof bundle.inputData.slidesJson === 'string'
      ? JSON.parse(bundle.inputData.slidesJson)
      : bundle.inputData.slidesJson;
  } catch {
    throw new z.errors.Error('slidesJson must be a valid JSON array of { title, purpose, visual } objects.');
  }
  if (!Array.isArray(slides) || slides.length === 0 || slides.length > 25) {
    throw new z.errors.Error('slidesJson must contain between 1 and 25 slide objects.');
  }
  for (let i = 0; i < slides.length; i += 1) {
    const slide = slides[i];
    if (
      !slide ||
      typeof slide !== 'object' ||
      typeof slide.title !== 'string' || !slide.title.trim() ||
      typeof slide.purpose !== 'string' || !slide.purpose.trim() ||
      typeof slide.visual !== 'string' || !slide.visual.trim()
    ) {
      throw new z.errors.Error(
        `Slide ${i + 1} must be an object with non-empty string fields: title, purpose, and visual.`
      );
    }
  }
  const body = {
    title: bundle.inputData.title,
    aspectRatio: bundle.inputData.aspectRatio || '16:9',
    autoRender: bundle.inputData.autoRender !== false,
    slides,
  };
  if (bundle.inputData.thesis) {
    body.thesis = bundle.inputData.thesis;
  }
  if (bundle.inputData.artDirection) {
    body.artDirection = bundle.inputData.artDirection;
  }
  const response = await z.request({
    url: `${API_BASE}/slideshows`,
    method: 'POST',
    body,
  });
  return response.json;
};

module.exports = {
  key: 'create_slideshow',
  noun: 'Slideshow',
  display: {
    label: 'Create Structured Slideshow',
    description: 'Creates a slide-by-slide GenPPT presentation or social carousel from a JSON array of slides.',
  },
  operation: {
    inputFields: [
      { key: 'title', label: 'Deck Title', type: 'string', required: true },
      { key: 'thesis', label: 'Thesis', type: 'string', required: false },
      {
        key: 'aspectRatio',
        label: 'Aspect Ratio',
        type: 'string',
        default: '16:9',
        choices: ['16:9', '4:5', '9:16', '1:1', '3:4', '4:3', '3:2', '2:3'],
      },
      { key: 'artDirection', label: 'Art Direction', type: 'text', required: false },
      {
        key: 'slidesJson',
        label: 'Slides JSON',
        type: 'text',
        required: true,
        helpText: 'JSON array of 1 to 25 slides: [{"title":"...","purpose":"...","visual":"..."}]',
      },
      { key: 'autoRender', label: 'Auto Render Full Slides', type: 'boolean', default: 'true' },
    ],
    perform,
    sample: {
      deckId: '292cfcdc-8d4b-413d-9fb5-bf1dbd0740da',
      phase: 'drafting_concepts',
      status: 'started',
      studioUrl: 'https://genppt.com/deck/292cfcdc-8d4b-413d-9fb5-bf1dbd0740da',
    },
  },
};
