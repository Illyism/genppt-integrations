export interface N8nExecuteContext {
  continueOnFail?(): boolean;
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

interface N8nExecutionItem {
  json: Record<string, unknown>;
  pairedItem: { item: number };
}

class GenPptNodeError extends Error {
  readonly itemIndex: number;
  readonly description?: string;
  readonly httpCode?: string;

  constructor(message: string, itemIndex: number, options?: { description?: string; httpCode?: string }) {
    super(message);
    this.name = 'NodeOperationError';
    this.itemIndex = itemIndex;
    this.description = options?.description;
    this.httpCode = options?.httpCode;
  }
}

const API_BASE = 'https://genppt.com/api/v1';

function extractApiError(err: unknown): { description?: string; httpCode?: string; message: string } {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    const resp = rec.response && typeof rec.response === 'object' ? (rec.response as Record<string, unknown>) : null;
    const rawPayload = resp?.body ?? resp?.data;
    let body: Record<string, unknown> | null = null;
    if (rawPayload && typeof rawPayload === 'object') {
      body = rawPayload as Record<string, unknown>;
    } else if (typeof rawPayload === 'string') {
      try {
        const parsed: unknown = JSON.parse(rawPayload);
        if (parsed && typeof parsed === 'object') {
          body = parsed as Record<string, unknown>;
        }
      } catch {
        // Non-JSON error body; fall back to Error.message.
      }
    }
    const detail = typeof body?.detail === 'string' ? body.detail : undefined;
    const resolution = typeof body?.resolution === 'string' ? body.resolution : undefined;
    const title = typeof body?.title === 'string' ? body.title : undefined;
    const status = resp?.statusCode ?? resp?.status ?? body?.status;
    if (detail || title) {
      return {
        description: resolution,
        httpCode: status ? String(status) : undefined,
        message: detail || title || 'GenPPT API request failed.',
      };
    }
    if (typeof rec.message === 'string' && rec.message) {
      return {
        description: typeof rec.description === 'string' ? rec.description : undefined,
        httpCode: status ? String(status) : undefined,
        message: rec.message,
      };
    }
  }
  return { message: String(err || 'GenPPT node operation failed.') };
}

function parseSlidesJson(rawSlides: unknown, itemIndex: number): Array<Record<string, unknown>> {
  let parsed: unknown = rawSlides;
  if (typeof rawSlides === 'string') {
    try {
      parsed = JSON.parse(rawSlides);
    } catch {
      throw new GenPptNodeError(
        'slidesJson must be valid JSON containing an array of { title, purpose, visual } objects.',
        itemIndex
      );
    }
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 25) {
    throw new GenPptNodeError('slidesJson must be a JSON array with 1 to 25 slides.', itemIndex);
  }
  for (let idx = 0; idx < parsed.length; idx += 1) {
    const slide = parsed[idx];
    if (
      !slide ||
      typeof slide !== 'object' ||
      typeof (slide as Record<string, unknown>).title !== 'string' ||
      !String((slide as Record<string, unknown>).title).trim() ||
      typeof (slide as Record<string, unknown>).purpose !== 'string' ||
      !String((slide as Record<string, unknown>).purpose).trim() ||
      typeof (slide as Record<string, unknown>).visual !== 'string' ||
      !String((slide as Record<string, unknown>).visual).trim()
    ) {
      throw new GenPptNodeError(
        `Slide ${idx + 1} must be an object with non-empty string fields: title, purpose, and visual.`,
        itemIndex
      );
    }
  }
  return parsed as Array<Record<string, unknown>>;
}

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
        name: 'deckLimit',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 50 },
        default: 20,
        displayOptions: { show: { resource: ['deck'], operation: ['list'] } },
      },
      {
        displayName: 'Limit',
        name: 'topicsLimit',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 8 },
        default: 5,
        displayOptions: { show: { resource: ['hotTopics'], operation: ['list'] } },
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

  async execute(this: N8nExecuteContext): Promise<N8nExecutionItem[][]> {
    const items = this.getInputData();
    const results: N8nExecutionItem[] = [];

    for (let i = 0; i < items.length; i += 1) {
      try {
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
          const rawLimit = Number(this.getNodeParameter('topicsLimit', i, 5));
          const limit = Math.max(1, Math.min(8, Number.isFinite(rawLimit) ? rawLimit : 5));
          const tag = String(this.getNodeParameter('tag', i, '')).trim();
          response = await this.helpers.httpRequestWithAuthentication('genPptApi', {
            method: 'GET',
            url: `${API_BASE}/hot-topics`,
            qs: { limit, ...(tag ? { tag } : {}) },
            json: true,
          });
        } else if (resource === 'slideshow' && operation === 'create') {
          const slides = parseSlidesJson(this.getNodeParameter('slidesJson', i), i);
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
          const rawLimit = Number(this.getNodeParameter('deckLimit', i, 20));
          const limit = Math.max(1, Math.min(50, Number.isFinite(rawLimit) ? rawLimit : 20));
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
          throw new GenPptNodeError(`Unsupported GenPPT operation: ${resource}.${operation}`, i);
        }

        results.push({
          json: (response && typeof response === 'object' ? response : { result: response }) as Record<string, unknown>,
          pairedItem: { item: i },
        });
      } catch (err) {
        const info = extractApiError(err);
        if (this.continueOnFail?.()) {
          results.push({
            json: {
              error: info.message,
              ...(info.description ? { description: info.description } : {}),
              ...(info.httpCode ? { httpCode: info.httpCode } : {}),
            },
            pairedItem: { item: i },
          });
          continue;
        }
        if (err instanceof GenPptNodeError) {
          throw err;
        }
        throw new GenPptNodeError(info.message, i, {
          description: info.description,
          httpCode: info.httpCode,
        });
      }
    }

    return [results];
  }
}
