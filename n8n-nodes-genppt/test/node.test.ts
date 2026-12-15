import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, test } from 'node:test'
import { GenPptApi } from '../credentials/GenPptApi.credentials'
import { GenPpt, type N8nExecuteContext } from '../nodes/GenPpt/GenPpt.node'

function makeContext(params: Record<string, unknown>, calls: Array<Record<string, unknown>>): N8nExecuteContext {
  return {
    getInputData: () => [{ json: {} }],
    getNodeParameter: (name: string, _index: number, fallback?: unknown) =>
      name in params ? params[name] : fallback,
    helpers: {
      httpRequestWithAuthentication: async (cred, opts) => {
        calls.push({ cred, ...opts })
        return { ok: true, status: 'ready' }
      },
    },
  }
}

describe('n8n-nodes-genppt compliance and routing', () => {
  test('declares zero runtime dependencies and required n8n verification metadata', () => {
    const pkg = JSON.parse(readFileSync(resolve(import.meta.dir, '../package.json'), 'utf8'))
    assert.equal(pkg.name, 'n8n-nodes-genppt')
    assert.equal(pkg.keywords.includes('n8n-community-node-package'), true)
    assert.equal(pkg.dependencies, undefined)
    assert.ok(pkg.peerDependencies['n8n-workflow'])
    assert.deepEqual(pkg.n8n.credentials, ['dist/credentials/GenPptApi.credentials.js'])
    assert.deepEqual(pkg.n8n.nodes, ['dist/nodes/GenPpt/GenPpt.node.js'])
  })

  test('tests credentials against /api/v1/account with Bearer auth', () => {
    const cred = new GenPptApi()
    assert.equal(cred.name, 'genPptApi')
    assert.equal(cred.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.apiKey}}')
    assert.equal(cred.test.request.baseURL, 'https://genppt.com/api/v1')
    assert.equal(cred.test.request.url, '/account')
  })

  test('routes all GenPPT operations to the right REST v1 endpoints', async () => {
    const node = new GenPpt()
    assert.equal(node.description.usableAsTool, true)

    const calls: Array<Record<string, unknown>> = []
    await node.execute.call(makeContext({ resource: 'account', operation: 'status' }, calls))
    await node.execute.call(makeContext({ resource: 'hotTopics', operation: 'list', limit: 3, tag: 'ai' }, calls))
    await node.execute.call(makeContext({ resource: 'deck', operation: 'create', prompt: 'Q4 deck', aspectRatio: '16:9' }, calls))
    await node.execute.call(makeContext({ resource: 'deck', operation: 'list', search: 'Launch', limit: 5 }, calls))
    await node.execute.call(
      makeContext({ resource: 'deck', operation: 'get', deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57', waitSeconds: 30 }, calls)
    )
    await node.execute.call(
      makeContext({ resource: 'deck', operation: 'generateSlides', deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57' }, calls)
    )
    await node.execute.call(
      makeContext({ resource: 'deck', operation: 'export', deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57', format: 'editable_pptx' }, calls)
    )
    await node.execute.call(
      makeContext(
        {
          resource: 'slideshow',
          operation: 'create',
          title: 'Demo',
          aspectRatio: '4:5',
          slidesJson: JSON.stringify([{ title: 'Slide 1', purpose: 'Claim', visual: 'Chart' }]),
        },
        calls
      )
    )

    assert.equal(calls.length, 8)
    assert.equal(calls[0]?.url, 'https://genppt.com/api/v1/account')
    assert.equal(calls[1]?.url, 'https://genppt.com/api/v1/hot-topics')
    assert.equal(calls[2]?.url, 'https://genppt.com/api/v1/decks')
    assert.equal(calls[3]?.url, 'https://genppt.com/api/v1/decks')
    assert.equal(calls[4]?.url, 'https://genppt.com/api/v1/decks/3a2228c4-1ec5-47b5-b845-724b7b957e57')
    assert.equal(calls[5]?.url, 'https://genppt.com/api/v1/decks/3a2228c4-1ec5-47b5-b845-724b7b957e57/slides')
    assert.equal(calls[6]?.url, 'https://genppt.com/api/v1/decks/3a2228c4-1ec5-47b5-b845-724b7b957e57/export')
    assert.equal((calls[6]?.body as Record<string, unknown>).format, 'editable_pptx')
    assert.equal(calls[7]?.url, 'https://genppt.com/api/v1/slideshows')
  })
})
