const API_BASE = 'https://genppt.com/api/v1';

const addAuthHeader = (request, z, bundle) => {
  if (bundle.authData && bundle.authData.apiKey) {
    request.headers = request.headers || {};
    request.headers.Authorization = `Bearer ${bundle.authData.apiKey.trim()}`;
    request.headers.Accept = 'application/json';
  }
  return request;
};

const handleApiError = (response, z) => {
  if (response.status === 401) {
    throw new z.errors.ExpiredAuthError(
      'Invalid or revoked GenPPT API key. Generate a new gppt_ key at https://genppt.com/app/account under MCP key.'
    );
  }
  if (response.status === 429) {
    const data = response.json || {};
    if (data.code === 'limit_reached') {
      throw new z.errors.Error(
        data.detail || data.message || 'Monthly GenPPT deck quota reached. Review plans at https://genppt.com/pricing.',
        'QuotaExceeded',
        429
      );
    }
    throw new z.errors.ThrottledError('GenPPT rate limit reached. Retrying shortly.', 60);
  }
  if (response.status >= 400) {
    const data = response.json || {};
    throw new z.errors.Error(
      data.detail || data.message || `GenPPT API error (${response.status})`,
      data.code || 'ApiError',
      response.status
    );
  }
  return response;
};

const authentication = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'GenPPT API Key',
      type: 'password',
      required: true,
      helpText: 'Create a gppt_ key at https://genppt.com/app/account under MCP key.',
    },
  ],
  test: {
    url: `${API_BASE}/account`,
    method: 'GET',
  },
  connectionLabel: '{{json.email}} ({{json.tier}})',
};

module.exports = {
  API_BASE,
  addAuthHeader,
  authentication,
  handleApiError,
};
