const GENPPT_API_BASE = 'https://genppt.com/api/v1';
const KEY_PROP = 'GENPPT_API_KEY';

function onInstall(e) {
  onOpen(e);
}

function onOpen() {
  SlidesApp.getUi()
    .createAddonMenu()
    .addItem('Open GenPPT', 'showSidebar')
    .addToUi();
}

function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('Sidebar')
    .setTitle('GenPPT for Google Slides™');
  SlidesApp.getUi().showSidebar(html);
}

function getSavedApiKey_() {
  return PropertiesService.getUserProperties().getProperty(KEY_PROP) || '';
}

function saveApiKey(rawKey) {
  const key = String(rawKey || '').trim();
  if (!key.startsWith('gppt_')) {
    throw new Error('Enter a valid gppt_ key from genppt.com/app/account.');
  }
  const account = genpptFetch_('/account', 'get', null, key);
  PropertiesService.getUserProperties().setProperty(KEY_PROP, key);
  return account;
}

function clearApiKey() {
  PropertiesService.getUserProperties().deleteProperty(KEY_PROP);
  return { status: 'disconnected' };
}

function genpptFetch_(path, method, payload, keyOverride) {
  const apiKey = keyOverride || getSavedApiKey_();
  if (!apiKey) {
    throw new Error('AUTH_REQUIRED');
  }
  const options = {
    method: method || 'get',
    contentType: 'application/json',
    muteHttpExceptions: true,
    headers: {
      Authorization: 'Bearer ' + apiKey,
      Accept: 'application/json',
    },
  };
  if (payload !== null && payload !== undefined) {
    options.payload = JSON.stringify(payload);
  }
  const response = UrlFetchApp.fetch(GENPPT_API_BASE + path, options);
  const code = response.getResponseCode();
  const text = response.getContentText() || '{}';
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error('Unexpected response from GenPPT (HTTP ' + code + ').');
  }
  if (code === 401) {
    throw new Error('AUTH_REQUIRED');
  }
  if (code < 200 || code >= 300) {
    throw new Error(data.detail || data.message || 'GenPPT API error (HTTP ' + code + ').');
  }
  return data;
}

function getWorkspaceState(searchQuery) {
  const account = genpptFetch_('/account', 'get', null);
  const q = String(searchQuery || '').trim();
  const suffix = q ? '?limit=20&search=' + encodeURIComponent(q) : '?limit=20';
  const list = genpptFetch_('/decks' + suffix, 'get', null);
  return {
    account: account,
    decks: list.decks || [],
  };
}

function createDeckFromPrompt(promptText, aspectRatio) {
  const prompt = String(promptText || '').trim();
  if (!prompt) {
    throw new Error('Enter a prompt or meeting notes first.');
  }
  return genpptFetch_('/decks', 'post', {
    prompt: prompt,
    aspectRatio: aspectRatio === '4:3' ? '4:3' : '16:9',
  });
}

function getDeckStatus(deckId) {
  const id = validateDeckId_(deckId);
  return genpptFetch_('/decks/' + encodeURIComponent(id) + '?waitSeconds=15', 'get', null);
}

function approveDeckConcept(deckId) {
  const id = validateDeckId_(deckId);
  return genpptFetch_('/decks/' + encodeURIComponent(id) + '/slides', 'post', {});
}

function insertDeckSlides(deckId) {
  const id = validateDeckId_(deckId);
  const deck = genpptFetch_('/decks/' + encodeURIComponent(id) + '?waitSeconds=0', 'get', null);
  const urls = Array.isArray(deck.slideImageUrls) ? deck.slideImageUrls : [];
  if (deck.phase !== 'ready' || urls.length === 0) {
    throw new Error('Deck is not ready yet (current phase: ' + (deck.phase || 'unknown') + ').');
  }

  const presentation = SlidesApp.getActivePresentation();
  const pageWidth = presentation.getPageWidth();
  const pageHeight = presentation.getPageHeight();
  let inserted = 0;

  for (let i = 0; i < urls.length; i += 1) {
    const url = urls[i];
    if (typeof url !== 'string' || !url.startsWith('https://')) {
      continue;
    }
    const slide = presentation.appendSlide(SlidesApp.PredefinedLayout.BLANK);
    const imgResponse = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (imgResponse.getResponseCode() < 200 || imgResponse.getResponseCode() >= 300) {
      throw new Error('Failed to fetch slide ' + (i + 1) + ' image.');
    }
    const image = slide.insertImage(imgResponse.getBlob());
    image.setLeft(0).setTop(0).setWidth(pageWidth).setHeight(pageHeight);
    inserted += 1;
  }

  return {
    deckId: id,
    insertedCount: inserted,
    title: deck.title || 'GenPPT deck',
  };
}

function validateDeckId_(raw) {
  const id = String(raw || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error('Invalid GenPPT deck ID.');
  }
  return id;
}
