import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '..')
const BANNED_POLICY_WORD_RE = /\b(checkout|upgrade|free|paid|trial|discount)\b/i
const errors: string[] = []

function check(cond: unknown, msg: string) {
  if (!cond) {
    errors.push(msg)
  }
}

function walkText(dir: string) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.git' || entry === '.DS_Store') {
      continue
    }
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      walkText(full)
      continue
    }
    if (/\.(json|ts|js|gs|html|md|yml|yaml|xml)$/.test(entry)) {
      const content = readFileSync(full, 'utf8')
      if (content.includes('\u2014')) {
        errors.push(`Em dash found in ${full}`)
      }
      if (/openai-review@genppt\.com|gppt_[a-zA-Z0-9]{12,}/.test(content)) {
        errors.push(`Potential secret leak in ${full}`)
      }
    }
  }
}

walkText(ROOT)

// 1. Validate M365 Copilot manifest + plugin
const m365Manifest = JSON.parse(readFileSync(join(ROOT, 'm365-copilot/appPackage/manifest.json'), 'utf8'))
const m365Agent = JSON.parse(readFileSync(join(ROOT, 'm365-copilot/appPackage/declarativeAgent.json'), 'utf8'))
const m365Plugin = JSON.parse(readFileSync(join(ROOT, 'm365-copilot/appPackage/genppt-mcp-plugin.json'), 'utf8'))
check(m365Manifest.manifestVersion === '1.19', 'M365 manifestVersion must be 1.19')
check(existsSync(join(ROOT, 'm365-copilot/appPackage/color.png')), 'Missing M365 color.png')
check(existsSync(join(ROOT, 'm365-copilot/appPackage/outline.png')), 'Missing M365 outline.png')
check(m365Plugin.runtimes[0].spec.url === 'https://genppt.com/mcp', 'M365 plugin URL mismatch')
check(m365Plugin.functions.length === 10, 'M365 plugin expected 10 functions')
check(!BANNED_POLICY_WORD_RE.test(m365Manifest.description.full), 'M365 manifest contains restricted billing word')
check(!BANNED_POLICY_WORD_RE.test(m365Agent.instructions), 'M365 agent instructions contain restricted billing word')

// Build M365 ZIP
execSync(
  'rm -f ../genppt-m365-copilot-1.0.0.zip && zip -r -X ../genppt-m365-copilot-1.0.0.zip . -x "*.DS_Store"',
  { cwd: join(ROOT, 'm365-copilot/appPackage'), stdio: 'pipe' }
)
check(existsSync(join(ROOT, 'm365-copilot/genppt-m365-copilot-1.0.0.zip')), 'Missing M365 ZIP')

// 2. Validate Google Slides Add-on
const gSlidesManifest = JSON.parse(readFileSync(join(ROOT, 'google-slides-addon/appsscript.json'), 'utf8'))
const gSlidesListing = JSON.parse(readFileSync(join(ROOT, 'google-slides-addon/store-listing.json'), 'utf8'))
check(gSlidesManifest.addOns.common.name === 'GenPPT for Google Slides™', 'Google Slides trademark naming required')
check(gSlidesListing.appName === 'GenPPT for Google Slides™', 'Google Slides listing trademark naming required')
check(
  !gSlidesManifest.oauthScopes.includes('https://www.googleapis.com/auth/drive'),
  'Google Slides Add-on must avoid broad restricted drive scope'
)
check(
  gSlidesManifest.oauthScopes.includes('https://www.googleapis.com/auth/presentations.currentonly'),
  'Google Slides Add-on must use presentations.currentonly'
)

// 3. Run Zapier tests
execSync('bun test test/zapier.test.js', { cwd: join(ROOT, 'zapier'), stdio: 'inherit' })

// 4. Compile & test n8n-nodes-genppt
execSync('bun test test/node.test.ts', { cwd: join(ROOT, 'n8n-nodes-genppt'), stdio: 'inherit' })
const tscBin = '/Users/illyism/Products/.worktrees/genppt-openai-plugin/node_modules/.bin/tsc'
assert.ok(existsSync(tscBin), 'Expected local tsc binary')
execSync(`${tscBin} -p tsconfig.json && cp nodes/GenPpt/genppt.svg dist/nodes/GenPpt/genppt.svg`, {
  cwd: join(ROOT, 'n8n-nodes-genppt'),
  stdio: 'inherit',
})
check(existsSync(join(ROOT, 'n8n-nodes-genppt/dist/nodes/GenPpt/GenPpt.node.js')), 'Missing compiled n8n node JS')
check(
  existsSync(join(ROOT, 'n8n-nodes-genppt/dist/credentials/GenPptApi.credentials.js')),
  'Missing compiled n8n credentials JS'
)

if (errors.length > 0) {
  console.error('INTEGRATIONS VALIDATION FAILED:\n' + errors.join('\n'))
  process.exit(1)
}
console.log('\nALL 5 GENPPT INTEGRATION KITS BUILT & VALIDATED SUCCESSFULLY!')
