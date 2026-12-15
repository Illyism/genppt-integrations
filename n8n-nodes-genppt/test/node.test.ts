import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, test } from 'node:test'
import type { IExecuteFunctions } from 'n8n-workflow'
import { GenPptApi } from '../credentials/GenPptApi.credentials'
import { GenPpt } from '../nodes/GenPpt/GenPpt.node'

function makeContext(
  params: Record<string, unknown>,
  calls: Array<Record<string, unknown>>,
  opts?: { continueOnFail?: boolean; failWith?: unknown }
): IExecuteFunctions {
  return {
    continueOnFail: () => Boolean(opts?.continueOnFail),
    getInputData: () => [{ json: {} }],
    getNode: () => ({
      id: '1',
      name: 'GenPPT',
      parameters: {},
      position: [0, 0],
      type: 'n8n-nodes-genppt.genPpt',
      typeVersion: 1,
    }),
    getNodeParameter: (name: string, _index: number, fallback?: unknown) =>
      name in params ? params[name] : fallback,
    helpers: {
      httpRequestWithAuthentication: async (cred: string, reqOpts: Record<string, unknown>) => {
        if (opts?.failWith) {
          throw opts.failWith
        }
        calls.push({ cred, ...reqOpts })
        return { ok: true, status: 'ready' }
      },
    },
  } as unknown as IExecuteFunctions
}

describe('n8n-nodes-genppt compliance and routing', () => {
  test('declares zero runtime dependencies, wildcard n8n-workflow peer, and valid limits', () => {
    const pkg = JSON.parse(readFileSync(resolve(import.meta.dir, '../package.json'), 'utf8'))
    assert.equal(pkg.name, 'n8n-nodes-genppt')
    assert.equal(pkg.keywords.includes('n8n-community-node-package'), true)
    assert.equal(pkg.dependencies, undefined)
    assert.equal(pkg.peerDependencies['n8n-workflow'], '*')
    assert.deepEqual(pkg.n8n.credentials, ['dist/credentials/GenPptApi.credentials.js'])
    assert.deepEqual(pkg.n8n.nodes, ['dist/nodes/GenPpt/GenPpt.node.js'])

    const node = new GenPpt()
    const topicsLimitProp = node.description.properties.find(p => p.name === 'topicsLimit')
    const deckLimitProp = node.description.properties.find(p => p.name === 'deckLimit')
    assert.equal(topicsLimitProp?.default, 5)
    assert.equal(topicsLimitProp?.typeOptions?.maxValue, 8)
    assert.equal(deckLimitProp?.default, 20)
    assert.equal(deckLimitProp?.typeOptions?.maxValue, 50)
  })

  test('tests credentials against /api/v1/account with Bearer auth', () => {
    const cred = new GenPptApi()
    assert.equal(cred.name, 'genPptApi')
    assert.equal(cred.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.apiKey}}')
    assert.equal(cred.test.request.baseURL, 'https://genppt.com/api/v1')
    assert.equal(cred.test.request.url, '/account')
  })

  test('routes all GenPPT operations, enforces hotTopics max 8, and attaches pairedItem', async () => {
    const node = new GenPpt()
    assert.equal(node.description.usableAsTool, true)

    const calls: Array<Record<string, unknown>> = []
    const [out0] = await node.execute.call(makeContext({ resource: 'account', operation: 'status' }, calls))
    assert.deepEqual(out0?.[0]?.pairedItem, { item: 0 })

    await node.execute.call(makeContext({ resource: 'hotTopics', operation: 'list', tag: 'ai' }, calls))
    assert.equal((calls[1]?.qs as Record<string, unknown>).limit, 5)

    await node.execute.call(makeContext({ resource: 'hotTopics', operation: 'list', topicsLimit: 50 }, calls))
    assert.equal((calls[2]?.qs as Record<string, unknown>).limit, 8)

    await node.execute.call(makeContext({ resource: 'deck', operation: 'create', prompt: 'Q4 deck', aspectRatio: '16:9' }, calls))
    await node.execute.call(makeContext({ resource: 'deck', operation: 'list', search: 'Launch', deckLimit: 12 }, calls))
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

    assert.equal(calls.length, 9)
    assert.equal((calls[4]?.qs as Record<string, unknown>).limit, 12)
    assert.equal((calls[7]?.body as Record<string, unknown>).format, 'editable_pptx')
    assert.equal(calls[8]?.url, 'https://genppt.com/api/v1/slideshows')
  })

  test('handles invalid JSON, continueOnFail, and structured API error bodies cleanly', async () => {
    const node = new GenPpt()
    const calls: Array<Record<string, unknown>> = []

    await assert.rejects(
      () =>
        node.execute.call(
          makeContext({ resource: 'slideshow', operation: 'create', title: 'Bad', slidesJson: '{broken' }, calls)
        ),
      /valid JSON/
    )

    const [failedRows] = await node.execute.call(
      makeContext(
        { resource: 'account', operation: 'status' },
        calls,
        {
          continueOnFail: true,
          failWith: { response: { statusCode: 403, body: { detail: 'Export locked', resolution: 'Check plans' } } },
        }
      )
    )
    assert.equal(failedRows?.[0]?.json.error, 'Export locked')
    assert.equal(failedRows?.[0]?.json.description, 'Check plans')
    assert.deepEqual(failedRows?.[0]?.pairedItem, { item: 0 })

    const [dataRows] = await node.execute.call(
      makeContext(
        { resource: 'account', operation: 'status' },
        calls,
        {
          continueOnFail: true,
          failWith: { response: { status: 429, data: { detail: 'Monthly quota reached', resolution: 'Check billing' } } },
        }
      )
    )
    assert.equal(dataRows?.[0]?.json.error, 'Monthly quota reached')
    assert.equal(dataRows?.[0]?.json.httpCode, '429')
  })
})
