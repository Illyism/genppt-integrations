import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '..')
const BUILD_MODE = process.argv.includes('--build')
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

function findTscCommand(): string {
  const candidates = [
    join(ROOT, 'n8n-nodes-genppt/node_modules/.bin/tsc'),
    join(ROOT, 'node_modules/.bin/tsc'),
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate
    }
  }
  try {
    const found = execSync('command -v tsc', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    if (found) {
      return found
    }
  } catch {
    // Fall back to bunx typescript.
  }
  return 'bunx -p typescript tsc'
}

walkText(ROOT)

// 1. Validate M365 Copilot manifest + plugin (v2.4 RemoteMCPServer + white outline.png + README)
const m365Manifest = JSON.parse(readFileSync(join(ROOT, 'm365-copilot/appPackage/manifest.json'), 'utf8'))
const m365Agent = JSON.parse(readFileSync(join(ROOT, 'm365-copilot/appPackage/declarativeAgent.json'), 'utf8'))
const m365Plugin = JSON.parse(readFileSync(join(ROOT, 'm365-copilot/appPackage/genppt-mcp-plugin.json'), 'utf8'))
const m365Readme = readFileSync(join(ROOT, 'm365-copilot/README.md'), 'utf8')
check(m365Manifest.manifestVersion === '1.19', 'M365 manifestVersion must be 1.19')
check(!/PowerPoint/i.test(m365Manifest.name.full), 'M365 manifest full name must avoid PowerPoint trademark')
check(!/PowerPoint/i.test(m365Manifest.description.short) && !/PowerPoint/i.test(m365Manifest.description.full), 'M365 manifest descriptions must avoid PowerPoint trademark')
check(!m365Manifest.permissions, 'M365 manifest should omit unneeded permissions array')
check(m365Plugin.schema_version === 'v2.4', 'M365 plugin schema_version must be v2.4 for RemoteMCPServer')
check(
  m365Plugin.$schema === 'https://developer.microsoft.com/json-schemas/copilot/plugin/v2.4/schema.json',
  'M365 plugin $schema must point to v2.4'
)
check(m365Plugin.runtimes[0].type === 'RemoteMCPServer', 'M365 plugin runtime must be RemoteMCPServer')
check(m365Plugin.runtimes[0].spec.url === 'https://genppt.com/mcp', 'M365 plugin URL mismatch')
check(m365Plugin.functions.length === 10, 'M365 plugin expected 10 functions')
check(!BANNED_POLICY_WORD_RE.test(m365Manifest.description.full), 'M365 manifest contains restricted billing word')
check(!BANNED_POLICY_WORD_RE.test(m365Agent.instructions), 'M365 agent instructions contain restricted billing word')
check(m365Readme.includes('GENPPT_OAUTH_REGISTRATION_ID') && m365Readme.includes('PKCE'), 'M365 README must document OAuth ID + PKCE')
check(existsSync(join(ROOT, 'm365-copilot/appPackage/color.png')), 'Missing M365 color.png')
check(existsSync(join(ROOT, 'm365-copilot/appPackage/outline.png')), 'Missing M365 outline.png')

// Verify outline.png is 32x32 pure white on transparent using pure-stdlib PNG decoding (no PIL required)
const outlineCheck = execSync(
  `python3 -c "import struct, zlib; raw=open('${join(ROOT, 'm365-copilot/appPackage/outline.png')}','rb').read(); assert raw[:8]==b'\\x89PNG\\r\\n\\x1a\\n'; p=8; idat=bytearray(); w=h=bd=ct=0
while p<len(raw):
 l=struct.unpack('>I',raw[p:p+4])[0]; t=raw[p+4:p+8]; d=raw[p+8:p+8+l]; p+=12+l
 if t==b'IHDR': w,h,bd,ct=struct.unpack('>IIBB',d[:10])
 elif t==b'IDAT': idat.extend(d)
data=zlib.decompress(bytes(idat)); st=w*4; prev=bytearray(st); o=wp=nwp=0
for _ in range(h):
 f=data[o]; o+=1; row=bytearray(data[o:o+st]); o+=st
 for i in range(st):
  a=row[i-4] if i>=4 else 0; b=prev[i]; c=prev[i-4] if i>=4 else 0
  if f==1: row[i]=(row[i]+a)&255
  elif f==2: row[i]=(row[i]+b)&255
  elif f==3: row[i]=(row[i]+((a+b)>>1))&255
  elif f==4: pa,pb,pc=abs(b-c),abs(a-c),abs(a+b-2*c); row[i]=(row[i]+(a if pa<=pb and pa<=pc else (b if pb<=pc else c)))&255
 prev=row
 for x in range(w):
  r,g,b,al=row[x*4:x*4+4]
  if al>0:
   if (r,g,b)==(255,255,255): wp+=1
   else: nwp+=1
print(w, h, wp, nwp)"`,
  { encoding: 'utf8' }
).trim()
const [ow, oh, whitePx, nonWhitePx] = outlineCheck.split(/\s+/).map(Number)
check(ow === 32 && oh === 32 && whitePx > 40 && nonWhitePx === 0, `M365 outline.png must be 32x32 pure white-on-transparent (got ${outlineCheck})`)

const m365ZipPath = join(ROOT, 'm365-copilot/genppt-m365-copilot-1.0.0.zip')
if (BUILD_MODE) {
  execSync('rm -f ../genppt-m365-copilot-1.0.0.zip && zip -r -X ../genppt-m365-copilot-1.0.0.zip . -x "*.DS_Store"', {
    cwd: join(ROOT, 'm365-copilot/appPackage'),
    stdio: 'pipe',
  })
}
check(existsSync(m365ZipPath), 'Missing M365 ZIP (run with --build to generate)')
if (existsSync(m365ZipPath)) {
  const zipCheck = execSync(
    `python3 -c "import zipfile, pathlib; z=zipfile.ZipFile('${m365ZipPath}'); root=pathlib.Path('${join(ROOT, 'm365-copilot/appPackage')}'); errs=[f.name for f in root.iterdir() if f.is_file() and f.name != '.DS_Store' and (f.name not in z.namelist() or z.read(f.name) != f.read_bytes())]; print('OK' if not errs else ','.join(errs))"`,
    { encoding: 'utf8' }
  ).trim()
  check(zipCheck === 'OK', `M365 ZIP out of sync with appPackage (${zipCheck}); run with --build`)
}

// 2. Validate Google Slides Editor Add-on
const gSlidesManifest = JSON.parse(readFileSync(join(ROOT, 'google-slides-addon/appsscript.json'), 'utf8'))
const gSlidesListing = JSON.parse(readFileSync(join(ROOT, 'google-slides-addon/store-listing.json'), 'utf8'))
const gSlidesCode = readFileSync(join(ROOT, 'google-slides-addon/Code.gs'), 'utf8')
const gSlidesHtml = readFileSync(join(ROOT, 'google-slides-addon/Sidebar.html'), 'utf8')
check(!('addOns' in gSlidesManifest), 'Google Slides Editor Add-on must not mix a Workspace addOns block in appsscript.json')
check(gSlidesListing.appName === 'GenPPT for Google Slides™', 'Google Slides listing trademark naming required')
check(
  !gSlidesManifest.oauthScopes.includes('https://www.googleapis.com/auth/drive'),
  'Google Slides Add-on must avoid broad restricted drive scope'
)
check(
  gSlidesManifest.oauthScopes.includes('https://www.googleapis.com/auth/presentations.currentonly'),
  'Google Slides Add-on must use presentations.currentonly'
)
check(gSlidesCode.includes('exportLocked') && gSlidesCode.includes('Math.min(pageWidth / naturalW'), 'Google Slides Code.gs must check exportLocked and preserve aspect ratio')
check(gSlidesHtml.includes('MAX_POLL_ATTEMPTS') && gSlidesHtml.includes('Check status') && gSlidesHtml.includes('waitForReady'), 'Google Slides Sidebar.html must bound polling with recovery button and post-approve guard')

// 3. Run Zapier tests
execSync('bun test test/zapier.test.js', { cwd: join(ROOT, 'zapier'), stdio: 'inherit' })

// 4. Validate & test n8n-nodes-genppt
const n8nDir = join(ROOT, 'n8n-nodes-genppt')
const n8nPkg = JSON.parse(readFileSync(join(n8nDir, 'package.json'), 'utf8'))
check(n8nPkg.peerDependencies?.['n8n-workflow'] === '*', 'n8n-workflow peerDependency must be "*"')
check(!('main' in n8nPkg), 'n8n package.json must not declare a missing main entry')
check(existsSync(join(n8nDir, 'README.md')), 'Missing n8n-nodes-genppt/README.md')
check(existsSync(join(n8nDir, 'LICENSE')), 'Missing n8n-nodes-genppt/LICENSE')
check(existsSync(join(n8nDir, 'package-lock.json')), 'Missing n8n-nodes-genppt/package-lock.json')
check(existsSync(join(n8nDir, '.github/workflows/publish.yml')), 'Missing n8n-nodes-genppt/.github/workflows/publish.yml')
execSync('bun test test/node.test.ts', { cwd: n8nDir, stdio: 'inherit' })
if (BUILD_MODE) {
  const tscCmd = findTscCommand()
  execSync(`${tscCmd} -p tsconfig.json && cp nodes/GenPpt/genppt.svg dist/nodes/GenPpt/genppt.svg && cp credentials/genppt.svg dist/credentials/genppt.svg`, {
    cwd: n8nDir,
    stdio: 'inherit',
  })
}
check(existsSync(join(n8nDir, 'dist/nodes/GenPpt/GenPpt.node.js')), 'Missing compiled n8n node JS (run with --build)')
check(existsSync(join(n8nDir, 'dist/credentials/GenPptApi.credentials.js')), 'Missing compiled n8n credentials JS (run with --build)')

// 5. Validate OpenAI Custom GPT instructions
const gptInstructions = readFileSync(join(ROOT, 'openai-custom-gpt/instructions.md'), 'utf8')
check(!/\*\*Name:\*\*[^\n]*PowerPoint/i.test(gptInstructions), 'Custom GPT Name must avoid PowerPoint trademark')
check(!/or Bearer API Key/i.test(gptInstructions), 'Custom GPT instructions must not offer a shared Bearer API key')
check(
  gptInstructions.includes('PKCE') &&
    gptInstructions.includes('/api/oauth/register') &&
    gptInstructions.includes('https://chatgpt.com/aip/') &&
    gptInstructions.includes('https://chat.openai.com/aip/'),
  'Custom GPT instructions must document per-user OAuth registration (chatgpt.com + chat.openai.com) and PKCE gate'
)

if (errors.length > 0) {
  console.error('INTEGRATIONS VALIDATION FAILED:\n' + errors.join('\n'))
  process.exit(1)
}
console.log(`\nALL 5 GENPPT INTEGRATION KITS VALIDATED SUCCESSFULLY! (${BUILD_MODE ? 'build + verify' : 'read-only verify'})`)
