import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, Icon, INodeProperties } from 'n8n-workflow';

export class GenPptApi implements ICredentialType {
  name = 'genPptApi';

  displayName = 'GenPPT API';

  icon: Icon = 'file:genppt.svg';

  documentationUrl = 'https://genppt.com/docs/mcp';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description: 'Create a gppt_ key at https://genppt.com/app/account under MCP key.',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: 'https://genppt.com/api/v1',
      url: '/account',
      method: 'GET',
    },
  };
}
