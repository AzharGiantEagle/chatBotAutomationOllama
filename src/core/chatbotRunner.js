const config = require('../../config/chatbot.config');
const { compareResponses, initializeAIClient } = require('../utils/aiMatcher');

// Initialize AI client on module load
initializeAIClient();

const responseMatchThreshold = Number(process.env.RESPONSE_MATCH_THRESHOLD || 60);
const chatbotMaxLoadWaitMs = Number(process.env.CHATBOT_MAX_LOAD_WAIT_MS || 25000);
const closeButtonSelectors = [
  'xpath=//button[normalize-space()="Close"]',
  'xpath=//button[@aria-label="Close modal"]',
  'xpath=//*[@role="button" and normalize-space()="Close"]',
  'button[aria-label="Close modal"]'
];

function normalize(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokenize(text) {
  return normalize(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function tokenOverlapScore(actual, expected) {
  const actualTokens = new Set(tokenize(actual));
  const expectedTokens = new Set(tokenize(expected));
  if (!actualTokens.size || !expectedTokens.size) return 0;

  let intersection = 0;
  for (const token of expectedTokens) {
    if (actualTokens.has(token)) intersection += 1;
  }

  return intersection / expectedTokens.size;
}

function isMeaningfulBotText(message) {
  const value = normalize(message).toLowerCase();
  if (!value) return false;
  if (value.length < 3) return false;
  if (/^(typing|thinking|loading|\.\.\.|\.)$/.test(value)) return false;
  return true;
}

function isUserEchoMessage(candidate, sentQuery) {
  const candidateNormalized = normalize(candidate);
  const queryNormalized = normalize(sentQuery);
  if (!candidateNormalized || !queryNormalized) return false;

  if (candidateNormalized.toLowerCase() === queryNormalized.toLowerCase()) return true;

  const overlap = tokenOverlapScore(candidateNormalized, queryNormalized);
  return overlap >= 0.9;
}

async function openChatbot(page) {
  // Auto-dismiss geolocation and other permission dialogs
  page.on('dialog', async (dialog) => {
    if (dialog.type() === 'alert' || dialog.message().toLowerCase().includes('location')) {
      await dialog.dismiss().catch(() => {});
    }
  });

  // Deny geolocation permission
  await page.context().grantPermissions([]).catch(() => {});

  const maxWaitMs = Number.isFinite(chatbotMaxLoadWaitMs) && chatbotMaxLoadWaitMs > 0
    ? chatbotMaxLoadWaitMs
    : 25000;
  const deadline = Date.now() + maxWaitMs;

  // Suppress cookie overlays from initial render onward to avoid click interception.
  await page.addInitScript(() => {
    const clearOverlay = () => {
      const clearNode = (node) => {
        if (!node) return;
        node.style.display = 'none';
        node.style.visibility = 'hidden';
        node.style.pointerEvents = 'none';
      };

      clearNode(document.getElementById('klaro-cookie-notice'));
      clearNode(document.getElementById('klaro'));
      document.querySelectorAll('[id*="klaro"], [class*="cookie"]').forEach(clearNode);
    };

    window.addEventListener('DOMContentLoaded', clearOverlay);
    window.addEventListener('load', clearOverlay);
    setInterval(clearOverlay, 300);
  }).catch(() => {});

  await page.goto(config.baseUrl, {
    waitUntil: 'domcontentloaded',
    timeout: maxWaitMs
  });

  await dismissBlockingPopups(page);
  await page.waitForTimeout(300);

  await waitForChatbotInitialReadiness(page, Math.max(0, deadline - Date.now()));
}

async function waitForChatbotInitialReadiness(page, timeoutMs = 25000) {
  if (timeoutMs <= 0) return;

  const deadline = Date.now() + timeoutMs;
  const readinessSelectors = [
    config.ui.chatOpenButtonSelector,
    `xpath=${config.ui.chatOpenButtonXPath}`,
    `xpath=${config.ui.inputXPath}`,
    config.ui.inputSelector,
    '[aria-label*="chat" i]',
    '[data-testid*="chat" i]'
  ];

  while (Date.now() < deadline) {
    const remainingMs = Math.max(0, deadline - Date.now());

    const readyLocator = await findVisibleLocatorInContexts(
      page,
      readinessSelectors,
      Math.min(1000, remainingMs)
    );

    if (readyLocator) return true;

    await page.waitForLoadState('networkidle', {
      timeout: Math.min(1000, remainingMs)
    }).then(() => true).catch(() => false);

    await page.waitForTimeout(250);
  }

  // Continue execution even if chatbot readiness is not detected inside the cap.
  return false;
}

function getContexts(page) {
  return [page, ...page.frames()];
}

async function dismissBlockingPopups(page) {
  // Clear common cookie overlays that can block pointer events.
  await page.evaluate(() => {
    const clearNode = (node) => {
      if (!node) return;
      node.style.display = 'none';
      node.style.visibility = 'hidden';
      node.style.pointerEvents = 'none';
      node.remove();
    };

    clearNode(document.getElementById('klaro-cookie-notice'));
    clearNode(document.getElementById('klaro'));
    document.querySelectorAll('[id*="klaro"], [class*="cookie"]').forEach(clearNode);
  }).catch(() => {});

  // Aggressively close modal/pop-up close buttons if present.
  for (const context of getContexts(page)) {
    for (const selector of closeButtonSelectors) {
      const locator = context.locator(selector);
      const count = await locator.count().catch(() => 0);
      for (let index = 0; index < count; index += 1) {
        const button = locator.nth(index);
        const isVisible = await button.isVisible().catch(() => false);
        if (!isVisible) continue;
        await button.click({ force: true, timeout: 1000 }).catch(() => {});
      }
    }
  }
}

async function findVisibleLocatorInContexts(page, selectors, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await dismissBlockingPopups(page);
    for (const context of getContexts(page)) {
      for (const selector of selectors) {
        const locator = context.locator(selector).first();
        const count = await locator.count().catch(() => 0);
        if (!count) continue;

        const isVisible = await locator.isVisible().catch(() => false);
        if (isVisible) return locator;
      }
    }
    await page.waitForTimeout(250);
  }

  return null;
}

async function openChatWidget(page) {
  // Requirement flow:
  // 1) Close popup buttons if they appear.
  // 2) If not present, click configured chat open button and continue.
  await dismissBlockingPopups(page);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    // If input is already visible, chat is already open - don't click toggles.
    const alreadyOpenInput = await findVisibleLocatorInContexts(page, [
      `xpath=${config.ui.inputXPath}`,
      config.ui.inputSelector
    ], 1500);
    if (alreadyOpenInput) return;

    // Prefer CSS first because Playwright CSS selectors pierce open shadow DOM.
    let fallbackButton = null;
    for (const context of getContexts(page)) {
      const launcherSelectors = [
        config.ui.chatOpenButtonSelector,
        `xpath=${config.ui.chatOpenButtonXPath}`
      ];

      for (const selector of launcherSelectors) {
        const candidates = context.locator(selector);
        const count = await candidates.count().catch(() => 0);

        for (let index = 0; index < count; index += 1) {
          const button = candidates.nth(index);
          const isVisible = await button.isVisible().catch(() => false);
          if (!isVisible) continue;

          const text = normalize(await button.innerText().catch(() => '')).toLowerCase();
          const aria = normalize(await button.getAttribute('aria-label').catch(() => '')).toLowerCase();
          const testId = normalize(await button.getAttribute('data-testid').catch(() => '')).toLowerCase();
          const hint = `${text} ${aria} ${testId}`;

          if (/\b(close|send)\b/.test(hint)) continue;
          if (!fallbackButton) fallbackButton = button;

          if (/\b(chat|assistant|help|message)\b/.test(hint)) {
            await button.click().catch(() => {});
            await page.waitForTimeout(500);
            break;
          }
        }
      }
    }

    if (fallbackButton) {
      await fallbackButton.click().catch(() => {});
      await page.waitForTimeout(500);
    } else {
      const fallbackOpenButton = await findVisibleLocatorInContexts(page, [
        '[aria-label*="chat" i]',
        '[data-testid*="chat" i]'
      ], 4000);

      if (fallbackOpenButton) {
        await fallbackOpenButton.click().catch(() => {});
        await page.waitForTimeout(500);
      }
    }

    const postClickInput = await findVisibleLocatorInContexts(page, [
      `xpath=${config.ui.inputXPath}`,
      config.ui.inputSelector
    ], 2500);
    if (postClickInput) return;

    await dismissBlockingPopups(page);
  }
}

async function findInput(page) {
  // Prefer configured input locator, then broader fallbacks.
  const selectors = [
    `xpath=${config.ui.inputXPath}`,
    config.ui.inputSelector,
    '#ge-chat-widget textarea:visible',
    '#ge-chat-widget input[type="text"]:visible',
    '#ge-chat-widget [contenteditable="true"]:visible',
    'input[type="text"]:visible[placeholder*="message" i]',
    'input[type="text"]:visible[aria-label*="message" i]'
  ];

  const input = await findVisibleLocatorInContexts(page, selectors, 20000);
  if (!input) {
    throw new Error('Chat input not found/visible using configured XPath/CSS selectors.');
  }
  return input;
}

async function getBotMessages(page) {
  const messages = [];

  for (const context of getContexts(page)) {
    const xpathLocator = context.locator(`xpath=${config.ui.botMessageXPath}`);
    const xpathCount = await xpathLocator.count().catch(() => 0);
    for (let index = 0; index < xpathCount; index += 1) {
      const text = normalize(await xpathLocator.nth(index).innerText().catch(() => ''));
      if (text) messages.push(text);
    }

    const cssLocator = context.locator(config.ui.botMessageSelector);
    const cssCount = await cssLocator.count().catch(() => 0);
    for (let index = 0; index < cssCount; index += 1) {
      const text = normalize(await cssLocator.nth(index).innerText().catch(() => ''));
      if (text) messages.push(text);
    }
  }

  return [...new Set(messages)];
}

async function sendQuery(page, query, preparedInput = null) {
  await dismissBlockingPopups(page);
  const input = preparedInput || await findInput(page);

  try {
    await input.fill('');
  } catch (_) {}

  await input.fill(query);

  const sendButton = await findVisibleLocatorInContexts(page, [
    `xpath=${config.ui.sendButtonXPath}`,
    config.ui.sendButtonSelector
  ], 8000);

  if (sendButton) {
    await sendButton.click().catch(async () => {
      await dismissBlockingPopups(page);
      await sendButton.click({ force: true });
    });
  } else {
    await input.press('Enter');
  }

  await page.waitForTimeout(config.waits.postSendMs);
}

async function waitForNewBotResponse(page, previousMessages, sentQuery = '') {
  const deadline = Date.now() + config.waits.responseTimeoutMs;
  const previousSet = new Set(previousMessages.map((message) => normalize(message)));
  const previousLastMessage = normalize(previousMessages[previousMessages.length - 1] || '');

  while (Date.now() < deadline) {
    await dismissBlockingPopups(page);
    const currentMessages = await getBotMessages(page);

    const newest = [...currentMessages]
      .reverse()
      .find((message) => {
        const normalized = normalize(message);
        if (!normalized || previousSet.has(normalized)) return false;
        if (!isMeaningfulBotText(normalized)) return false;
        if (isUserEchoMessage(normalized, sentQuery)) return false;
        return true;
      });
    if (newest) return newest;

    const currentLastMessage = normalize(currentMessages[currentMessages.length - 1] || '');
    if (
      currentLastMessage &&
      currentLastMessage !== previousLastMessage &&
      isMeaningfulBotText(currentLastMessage) &&
      !isUserEchoMessage(currentLastMessage, sentQuery)
    ) {
      return currentLastMessage;
    }

    await page.waitForTimeout(config.waits.responsePollMs);
  }

  throw new Error(`No new bot response within ${config.waits.responseTimeoutMs} ms`);
}

async function validateResponse(actual, expectedResponses) {
  if (!expectedResponses || expectedResponses.length === 0) {
    return {
      pass: true,
      percentage: 100,
      reason: 'No expected response provided; executed as non-assertive check.',
      method: 'none'
    };
  }

  // Use AI-based matching for each expected response and pick the best match
  let bestMatch = null;
  
  for (const expected of expectedResponses) {
    const value = normalize(expected);
    if (!value) continue;

    try {
      const matchResult = await compareResponses(value, actual, responseMatchThreshold);
      
      if (!bestMatch || matchResult.percentage > bestMatch.percentage) {
        bestMatch = {
          ...matchResult,
          matchedExpected: value
        };
      }

      // If we found a passing match, we can stop checking
      if (matchResult.pass) {
        break;
      }
    } catch (error) {
      console.error('⚠️  Error during AI validation:', error.message);
    }
  }

  if (!bestMatch) {
    // Fallback if all AI calls failed
    return {
      pass: false,
      percentage: 0,
      reason: `Failed to validate response. Expected one of: ${expectedResponses.join(' | ')}. Actual: ${normalize(actual)}`,
      method: 'error'
    };
  }

  const passFailText = bestMatch.pass ? 'PASS' : 'FAIL';
  const reason = `[${passFailText}] ${bestMatch.percentage}% match (threshold: ${bestMatch.threshold}%) | ${bestMatch.reasoning} | Method: ${bestMatch.method} | Expected: "${bestMatch.matchedExpected.substring(0, 100)}${bestMatch.matchedExpected.length > 100 ? '...' : ''}" | Actual: "${normalize(actual).substring(0, 100)}${normalize(actual).length > 100 ? '...' : ''}"`;

  return {
    pass: bestMatch.pass,
    percentage: bestMatch.percentage,
    reason: reason,
    method: bestMatch.method
  };
}

async function executeScenario(page, scenario) {
  // Open widget and capture baseline messages before sending query so
  // initial greeting/content is not treated as the query response.
  await dismissBlockingPopups(page);
  await openChatWidget(page);
  const input = await findInput(page);

  const beforeMessages = await getBotMessages(page);
  await sendQuery(page, scenario.query, input);
  const actualResponse = await waitForNewBotResponse(page, beforeMessages, scenario.query);

  const validation = await validateResponse(actualResponse, scenario.expectedResponses);

  return {
    scenarioId: scenario.id,
    scenarioType: scenario.scenarioType,
    caseName: scenario.caseName,
    query: scenario.query,
    expectedResponses: scenario.expectedResponses,
    actualResponse,
    pass: validation.pass,
    percentage: validation.percentage,
    reason: validation.reason,
    matchMethod: validation.method,
    timestamp: new Date().toISOString()
  };
}

module.exports = {
  openChatbot,
  executeScenario
};
