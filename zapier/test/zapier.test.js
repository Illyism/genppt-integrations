const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const app = require('../index');
const { addAuthHeader, handleApiError } = require('../authentication');

const makeZ = (responder) => ({
  errors: {
    Error: class ZapError extends Error {
      constructor(msg, code, status) {
        super(msg);
        this.code = code;
        this.status = status;
      }
    },
    RefreshAuthError: class RefreshAuthError extends Error {},
    ThrottledError: class ThrottledError extends Error {},
  },
  request: responder,
});

describe('GenPPT Zapier integration', () => {
  test('injects Bearer header and handles 401/429 errors cleanly', () => {
    const req = addAuthHeader({ headers: {} }, {}, { authData: { apiKey: ' gppt_test_123 ' } });
    assert.equal(req.headers.Authorization, 'Bearer gppt_test_123');

    const z = makeZ();
    assert.throws(() => handleApiError({ status: 401 }, z), z.errors.RefreshAuthError);
    assert.throws(() => handleApiError({ status: 429 }, z), z.errors.ThrottledError);
    assert.throws(() => handleApiError({ status: 400, json: { detail: 'Bad deckId' } }, z), /Bad deckId/);
  });

  test('routes create_deck, create_slideshow, export_deck, get_deck, and list_decks to /api/v1', async () => {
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
    assert.equal(calls[0].body.aspectRatio, '16:9');

    await app.creates.create_slideshow.operation.perform(z, {
      inputData: {
        title: 'Launch',
        slidesJson: JSON.stringify([{ title: 'Hook', purpose: 'Claim', visual: 'Chart' }]),
      },
    });
    assert.equal(calls[1].url, 'https://genppt.com/api/v1/slideshows');
    assert.equal(calls[1].body.slides.length, 1);

    await app.creates.export_deck.operation.perform(z, {
      inputData: { deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57', format: 'editable_pptx', sendEmail: false },
    });
    assert.equal(calls[2].url, 'https://genppt.com/api/v1/decks/3a2228c4-1ec5-47b5-b845-724b7b957e57/export');
    assert.equal(calls[2].body.format, 'editable_pptx');

    const got = await app.searches.get_deck.operation.perform(z, {
      inputData: { deckId: '3a2228c4-1ec5-47b5-b845-724b7b957e57', waitSeconds: 120 },
    });
    assert.equal(got.length, 1);
    assert.equal(calls[3].params.waitSeconds, 60);

    const listed = await app.searches.list_decks.operation.perform(z, { inputData: { search: 'Launch', limit: 10 } });
    assert.equal(listed.length, 1);
    assert.equal(calls[4].url, 'https://genppt.com/api/v1/decks');
  });
});
