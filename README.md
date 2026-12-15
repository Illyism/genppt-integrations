# GenPPT Ecosystem Integrations

Production-ready integration packages connecting GenPPT (`https://genppt.com/mcp` and `https://genppt.com/api/v1`) across Microsoft 365 Copilot, Google Workspace Marketplace (Google Slides™), Zapier, n8n, and OpenAI GPT Store.

## Packages

| Directory | Target Store | Artifact / Command |
|---|---|---|
| `m365-copilot/` | Microsoft 365 Copilot Agent Store & Teams | `m365-copilot/genppt-m365-copilot-1.0.0.zip` (wraps `https://genppt.com/mcp`) |
| `google-slides-addon/` | Google Workspace Marketplace (`GenPPT for Google Slides™`) | `appsscript.json`, `Code.gs`, `Sidebar.html`, `store-listing.json` |
| `zapier/` | Zapier App Directory (`zapier.com/apps`) | `zapier-platform` CLI app (`create_deck`, `create_slideshow`, `export_deck`, `get_deck`, `list_decks`) |
| `n8n-nodes-genppt/` | n8n Verified Community Nodes (Creator Portal) | Zero-runtime-dependency TypeScript node (`usableAsTool: true`) + GitHub Actions npm `--provenance` workflow |
| `openai-custom-gpt/` | OpenAI GPT Store (`chatgpt.com/gpts`) | GPT Builder instructions + `https://genppt.com/openapi.json` Action setup |

## Validate All Kits

```bash
bun scripts/validate-all.ts
```

Note: The Microsoft PowerPoint Add-in Taskpane (`https://genppt.com/office/powerpoint`) and Office XML manifest (`https://genppt.com/office/powerpoint-manifest.xml`) live directly in `Illyism/presentation-ai` (`apps/genppt/`).
