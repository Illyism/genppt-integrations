const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const app = require('../index');
const { addAuthHeader, authentication, handleApiError } = require('../authentication');

const makeZ = (responder) => ({
  errors: {
    Error: class ZapError extends Error {
      constructor(msg, code, status) {
        super(msg);
        this.code = code;
        this.status = status;
      }
    },
    ExpiredAuthError: class ExpiredAuthError extends Error {},
    ThrottledError: class ThrottledError extends Error {},
  },
  request: responder,
});

describe('GenPPT Zapier integration', () => {
  test('injects Bearer header, sets valid connectionLabel, and handles 401/429 errors cleanly', () => {
    assert.equal(authentication.connectionLabel, '{{json.email}} ({{json.tier}})');
    const req = addAuthHeader({ headers: {} }, {}, { authData: { apiKey: ' gppt_test_123 ' } });
    assert.equal(req.headers.Authorization, 'Bearer gppt_test_123');

    const z = makeZ();
    assert.throws(() => handleApiError({ status: 401 }, z), z.errors.ExpiredAuthError);
    assert.throws(
      () => handleApiError({ status: 429, json: { code: 'rate_limit_exceeded' } }, z),
      z.errors.ThrottledError
    );
    assert.throws(
      () => handleApiError({ status: 429, json: { code: 'limit_reached', detail: 'Monthly quota used' } }, z),
      (err) => err instanceof z.errors.Error && err.code === 'QuotaExceeded'
    );
    assert.throws(() => handleApiError({ status: 400, json: { detail: 'Bad deckId' } }, z), /Bad deckId/);
  });

  test('routes all actions and enforces slideshow item validation and 20s wait cap', async () => {
    const calls = [];
    const z = makeZ(async (opts) => {
      calls.push(opts);
      return { json: { ok: true, decks: [{ id: 'd1' }] } };
    });

    await app.creates.create_deck.operation.perform(z, {
      inputData: { prompt: 'Q4 plan', aspectRatio: '16:9', websiteUrl: 'https://genppt.com' },
    });
    assert.equal(calls[0].url, 'https://genppt.com/api/v1/decks');
    assert.equal(calls[0].method, 'POST');

    await app.creates.approve_concept.operation.perform(z, {
      inputData: { deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57' },
    });
    assert.equal(calls[1].url, 'https://genppt.com/api/v1/decks/3a2228c4-1ec5-47b5-b845-724b7b957e57/slides');
    assert.equal(calls[1].method, 'POST');

    await assert.rejects(
      () =>
        app.creates.create_slideshow.operation.perform(z, {
          inputData: { title: 'Bad', slidesJson: JSON.stringify([{ title: 'Only title' }]) },
        }),
      /title, purpose, and visual/
    );

    await app.creates.create_slideshow.operation.perform(z, {
      inputData: {
        title: 'Launch',
        slidesJson: JSON.stringify([{ title: 'Hook', purpose: 'Claim', visual: 'Chart' }]),
      },
    });
    assert.equal(calls[2].url, 'https://genppt.com/api/v1/slideshows');

    await app.creates.export_deck.operation.perform(z, {
      inputData: { deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57', format: 'editable_pptx', sendEmail: false },
    });
    assert.equal(calls[3].url, 'https://genppt.com/api/v1/decks/3a2228c4-1ec5-47b5-b845-724b7b957e57/export');

    const got = await app.searches.get_deck.operation.perform(z, {
      inputData: { deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57', waitSeconds: 120 },
    });
    assert.equal(got.length, 1);
    assert.equal(calls[4].params.waitSeconds, 20);
    assert.ok(app.searches.get_deck.operation.sample.id);

    const listed = await app.searches.list_decks.operation.perform(z, { inputData: { search: 'Launch', limit: 10 } });
    assert.equal(listed.length, 1);
    assert.equal(calls[5].url, 'https://genppt.com/api/v1/decks');
  });
});
