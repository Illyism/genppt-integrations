# GenPPT Ecosystem Integrations

Production-ready integration packages connecting GenPPT (`https://genppt.com/mcp` and `https://genppt.com/api/v1`) across Microsoft 365 Copilot, Google Workspace Marketplace (Google Slides™), Zapier, n8n, and OpenAI GPT Store.

## Packages

| Directory | Target Store | Artifact / Command |
|---|---|---|
| `m365-copilot/` | Microsoft 365 Copilot Agent Store & Teams | `m365-copilot/genppt-m365-copilot-1.0.0.zip` (`v2.4` `RemoteMCPServer` wrapping `https://genppt.com/mcp`; see `m365-copilot/README.md` for Teams Developer Portal OAuth + PKCE setup) |
| `google-slides-addon/` | Google Workspace Marketplace (`GenPPT for Google Slides™`) | Google Slides Editor Add-on (`appsscript.json`, `Code.gs`, `Sidebar.html`, `store-listing.json`) |
| `zapier/` | Zapier App Directory (`zapier.com/apps`) | `zapier-platform` CLI app (`create_deck`, `approve_concept`, `create_slideshow`, `export_deck`, `get_deck`, `list_decks`) |
| `n8n-nodes-genppt/` | n8n Verified Community Nodes (Creator Portal) | Zero-runtime-dependency TypeScript node (`usableAsTool: true`, `package-lock.json`, `README.md`, `LICENSE`) + GitHub Actions npm `--provenance` workflow |
| `openai-custom-gpt/` | OpenAI GPT Store (`chatgpt.com/gpts`) | GPT Builder instructions + `https://genppt.com/openapi.json` per-user OAuth 2.1 Action setup |

## Validate & Build All Kits

```bash
# Read-only verification (safe for CI and audits, modifies zero files)
bun scripts/validate-all.ts

# Rebuild M365 ZIP + compile n8n dist/ + verify
bun scripts/validate-all.ts --build
```

Note: The Microsoft PowerPoint Add-in Taskpane (`https://genppt.com/office/powerpoint`) and Office XML manifest (`https://genppt.com/office/powerpoint-manifest.xml`) live directly in `Illyism/presentation-ai` (`apps/genppt/`).
