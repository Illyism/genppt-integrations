# n8n-nodes-genppt

Official n8n community node for [GenPPT](https://genppt.com). Create, inspect, render, and export PowerPoint (`.pptx`), native Editable PowerPoint, PDF, and social carousel presentations directly from n8n workflows and AI Agents (`usableAsTool: true`).

## Credentials

Create a `gppt_` API key at [genppt.com/app/account](https://genppt.com/app/account) under **MCP key**, then add a **GenPPT API** credential in n8n.

## Resources & Operations

- **Account:** Get Status (`GET /api/v1/account`)
- **Deck:** Create, List (`1-50`), Get (`waitSeconds 0-60`), Generate Slides, Export (`pptx`, `editable_pptx`, `pdf`, `images`)
- **Slideshow:** Create structured slide-by-slide deck or carousel (`1-25` slides)
- **Hot Topics:** List trending topics (`1-8`, optional `tag`)

## Standalone Repo & npm Provenance Release

To satisfy n8n Verified Community Node requirements (public GitHub repository matching `package.json#repository.url` and `npm publish --provenance` from GitHub Actions):

1. Push the contents of this `n8n-nodes-genppt/` folder as the root of `https://github.com/Illyism/n8n-nodes-genppt` (so `.github/workflows/publish.yml` and `package-lock.json` sit at the repository root).
2. Add an `NPM_TOKEN` granular access token secret in GitHub repository settings.
3. Create and publish GitHub Release `v1.0.0` (or trigger the `Publish n8n-nodes-genppt with npm provenance` workflow manually).
4. Submit `n8n-nodes-genppt` in the n8n Creator Portal (`creators.n8n.io`).
