export interface N8nExecuteContext {
  getInputData(): Array<{ json: Record<string, unknown> }>;
  getNodeParameter(name: string, index: number, fallback?: unknown): unknown;
  helpers: {
    httpRequestWithAuthentication(
      credentialType: string,
      options: {
        body?: Record<string, unknown>;
        json: true;
        method: 'GET' | 'POST';
        qs?: Record<string, string | number>;
        url: string;
      }
    ): Promise<unknown>;
  };
}

const API_BASE = 'https://genppt.com/api/v1';

export class GenPpt {
  description = {
    displayName: 'GenPPT',
    name: 'genPpt',
    icon: 'file:genppt.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
    description: 'Create, inspect, render, and export presentations with GenPPT',
    defaults: { name: 'GenPPT' },
    inputs: ['main'],
    outputs: ['main'],
    usableAsTool: true,
    credentials: [{ name: 'genPptApi', required: true }],
    properties: [
      {
        displayName: 'Resource',
        name: 'resource',
        type: 'options',
        noDataExpression: true,
        options: [
          { name: 'Account', value: 'account' },
          { name: 'Deck', value: 'deck' },
          { name: 'Hot Topics', value: 'hotTopics' },
          { name: 'Slideshow', value: 'slideshow' },
        ],
        default: 'deck',
      },
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['account'] } },
        options: [{ name: 'Get Status', value: 'status', action: 'Get GenPPT account status' }],
        default: 'status',
      },
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['hotTopics'] } },
        options: [{ name: 'List', value: 'list', action: 'Get trending topics' }],
        default: 'list',
      },
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['slideshow'] } },
        options: [{ name: 'Create', value: 'create', action: 'Create a structured slideshow' }],
        default: 'create',
      },
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: { show: { resource: ['deck'] } },
        options: [
          { name: 'Create', value: 'create', action: 'Create a presentation deck' },
          { name: 'List', value: 'list', action: 'List presentation decks' },
          { name: 'Get', value: 'get', action: 'Get presentation deck status and slides' },
          { name: 'Generate Slides', value: 'generateSlides', action: 'Approve concept and render slides' },
          { name: 'Export', value: 'export', action: 'Export deck to PPTX, Editable PPTX, PDF, or images' },
        ],
        default: 'create',
      },
      {
        displayName: 'Prompt',
        name: 'prompt',
        type: 'string',
        typeOptions: { rows: 4 },
        default: '',
        required: true,
        displayOptions: { show: { resource: ['deck'], operation: ['create'] } },
      },
      {
        displayName: 'Aspect Ratio',
        name: 'aspectRatio',
        type: 'options',
        options: [
          { name: '16:9 (Presentation)', value: '16:9' },
          { name: '4:5 (LinkedIn / Instagram)', value: '4:5' },
          { name: '9:16 (TikTok / Reels)', value: '9:16' },
          { name: '1:1 (Square)', value: '1:1' },
          { name: '3:4', value: '3:4' },
          { name: '4:3', value: '4:3' },
          { name: '3:2', value: '3:2' },
          { name: '2:3', value: '2:3' },
        ],
        default: '16:9',
        displayOptions: { show: { resource: ['deck', 'slideshow'], operation: ['create'] } },
      },
      {
        displayName: 'Deck ID',
        name: 'deckId',
        type: 'string',
        default: '',
        required: true,
        displayOptions: { show: { resource: ['deck'], operation: ['get', 'generateSlides', 'export'] } },
      },
      {
        displayName: 'Export Format',
        name: 'format',
        type: 'options',
        options: [
          { name: 'Instant PowerPoint (.pptx)', value: 'pptx' },
          { name: 'Native Editable PowerPoint (.pptx, async)', value: 'editable_pptx' },
          { name: 'PDF', value: 'pdf' },
          { name: 'Slide Images ZIP', value: 'images' },
        ],
        default: 'pptx',
        displayOptions: { show: { resource: ['deck'], operation: ['export'] } },
      },
      {
        displayName: 'Title',
        name: 'title',
        type: 'string',
        default: '',
        required: true,
        displayOptions: { show: { resource: ['slideshow'], operation: ['create'] } },
      },
      {
        displayName: 'Slides JSON',
        name: 'slidesJson',
        type: 'json',
        default: '[{"title":"Cover","purpose":"Headline claim","visual":"Clean editorial chart"}]',
        required: true,
        displayOptions: { show: { resource: ['slideshow'], operation: ['create'] } },
      },
      {
        displayName: 'Search',
        name: 'search',
        type: 'string',
        default: '',
        displayOptions: { show: { resource: ['deck'], operation: ['list'] } },
      },
      {
        displayName: 'Wait Seconds',
        name: 'waitSeconds',
        type: 'number',
        typeOptions: { minValue: 0, maxValue: 60 },
        default: 0,
        displayOptions: { show: { resource: ['deck'], operation: ['get'] } },
      },
      {
        displayName: 'Limit',
        name: 'limit',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 50 },
        default: 20,
        displayOptions: { show: { resource: ['deck', 'hotTopics'], operation: ['list'] } },
      },
      {
        displayName: 'Tag',
        name: 'tag',
        type: 'string',
        default: '',
        displayOptions: { show: { resource: ['hotTopics'], operation: ['list'] } },
      },
    ],
  };

  async execute(this: N8nExecuteContext) {
    const items = this.getInputData();
    const results: Array<{ json: Record<string, unknown> }> = [];

    for (let i = 0; i < items.length; i += 1) {
      const resource = String(this.getNodeParameter('resource', i));
      const operation = String(this.getNodeParameter('operation', i));
      let response: unknown;

      if (resource === 'account' && operation === 'status') {
        response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
          method: 'GET',
          url: `${API_BASE}/account`,
          json: true,
        });
      } else if (resource === 'hotTopics' && operation === 'list') {
        const limit = Number(this.getNodeParameter('limit', i, 5));
        const tag = String(this.getNodeParameter('tag', i, '')).trim();
        response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
          method: 'GET',
          url: `${API_BASE}/hot-topics`,
          qs: { limit, ...(tag ? { tag } : {}) },
          json: true,
        });
      } else if (resource === 'slideshow' && operation === 'create') {
        const rawSlides = this.getNodeParameter('slidesJson', i);
        const slides = typeof rawSlides === 'string' ? JSON.parse(rawSlides) : rawSlides;
        if (!Array.isArray(slides) || slides.length === 0 || slides.length > 25) {
          throw new Error('slidesJson must be a JSON array with 1 to 25 slides.');
        }
        response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
          method: 'POST',
          url: `${API_BASE}/slideshows`,
          body: {
            aspectRatio: String(this.getNodeParameter('aspectRatio', i, '16:9')),
            autoRender: true,
            slides,
            title: String(this.getNodeParameter('title', i)),
          },
          json: true,
        });
      } else if (resource === 'deck' && operation === 'create') {
        response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
          method: 'POST',
          url: `${API_BASE}/decks`,
          body: {
            aspectRatio: String(this.getNodeParameter('aspectRatio', i, '16:9')),
            prompt: String(this.getNodeParameter('prompt', i)),
          },
          json: true,
        });
      } else if (resource === 'deck' && operation === 'list') {
        const limit = Number(this.getNodeParameter('limit', i, 20));
        const search = String(this.getNodeParameter('search', i, '')).trim();
        response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
          method: 'GET',
          url: `${API_BASE}/decks`,
          qs: { limit, ...(search ? { search } : {}) },
          json: true,
        });
      } else if (resource === 'deck' && operation === 'get') {
        const deckId = String(this.getNodeParameter('deckId', i)).trim();
        const waitSeconds = Math.max(0, Math.min(60, Number(this.getNodeParameter('waitSeconds', i, 0))));
        response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
          method: 'GET',
          url: `${API_BASE}/decks/${encodeURIComponent(deckId)}`,
          qs: { waitSeconds },
          json: true,
        });
      } else if (resource === 'deck' && operation === 'generateSlides') {
        const deckId = String(this.getNodeParameter('deckId', i)).trim();
        response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
          method: 'POST',
          url: `${API_BASE}/decks/${encodeURIComponent(deckId)}/slides`,
          body: {},
          json: true,
        });
      } else if (resource === 'deck' && operation === 'export') {
        const deckId = String(this.getNodeParameter('deckId', i)).trim();
        const format = String(this.getNodeParameter('format', i, 'pptx'));
        response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
          method: 'POST',
          url: `${API_BASE}/decks/${encodeURIComponent(deckId)}/export`,
          body: { format, sendEmail: false },
          json: true,
        });
      } else {
        throw new Error(`Unsupported GenPPT operation: ${resource}.${operation}`);
      }

      results.push({ json: (response && typeof response === 'object' ? response : { result: response }) as Record<string, unknown> });
    }

    return [results];
  }
}
