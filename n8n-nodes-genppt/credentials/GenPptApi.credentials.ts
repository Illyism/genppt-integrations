export interface ICredentialTypeMinimal {
  authenticate: {
    properties: { headers: Record<string, string> };
    type: 'generic';
  };
  displayName: string;
  documentationUrl: string;
  name: string;
  properties: Array<{
    default: string;
    description?: string;
    displayName: string;
    name: string;
    required?: boolean;
    type: 'string';
    typeOptions?: { password?: boolean };
  }>;
  test: {
    request: {
      baseURL: string;
      method: 'GET';
      url: string;
    };
  };
}

export class GenPptApi implements ICredentialTypeMinimal {
  name = 'genPptApi';
  displayName = 'GenPPT API';
  documentationUrl = 'https://genppt.com/docs/mcp';

  properties = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string' as const,
      typeOptions: { password: true },
      default: '',
      required: true,
      description: 'Create a gppt_ key at https://genppt.com/app/account under MCP key.',
    },
  ];

  authenticate = {
    type: 'generic' as const,
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
      },
    },
  };

  test = {
    request: {
      baseURL: 'https://genppt.com/api/v1',
      url: '/account',
      method: 'GET' as const,
    },
  };
}
