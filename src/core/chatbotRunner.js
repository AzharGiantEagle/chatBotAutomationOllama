const config = require('../../config/chatbot.config');
const { compareResponses, initializeAIClient } = require('../utils/aiMatcher');

// Initialize AI client on module load
initializeAIClient();

const responseMatchThreshold = Number(process.env.RESPONSE_MATCH_THRESHOLD || 40);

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

async function openChatbot(page) {
  await page.goto(config.baseUrl, { waitUntil: 'domcontentloaded' });
}

function getContexts(page) {
  return [page, ...page.frames()];
}

async function findVisibleLocatorInContexts(page, selectors, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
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
  const selectors = [
    `xpath=${config.ui.chatOpenButtonXPath}`,
    '[aria-label*="chat" i]',
    '[data-testid*="chat" i]',
    'button[class*="sc"]'
  ];

  const openButton = await findVisibleLocatorInContexts(page, selectors, 12000);
  if (openButton) {
    await openButton.click().catch(() => {});
    await page.waitForTimeout(500);
  }
}

async function findInput(page) {
  const selectors = [
    `xpath=${config.ui.inputXPath}`,
    config.ui.inputSelector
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

async function sendQuery(page, query) {
  await openChatWidget(page);

  const input = await findInput(page);

  try {
    await input.fill('');
  } catch (_) {}

  await input.fill(query);

  const sendButton = await findVisibleLocatorInContexts(page, [
    `xpath=${config.ui.sendButtonXPath}`,
    config.ui.sendButtonSelector
  ], 8000);

  if (sendButton) {
    await sendButton.click();
  } else {
    await input.press('Enter');
  }

  await page.waitForTimeout(config.waits.postSendMs);
}

async function waitForNewBotResponse(page, previousMessages) {
  const deadline = Date.now() + config.waits.responseTimeoutMs;
  const previousSet = new Set(previousMessages.map((message) => normalize(message)));

  while (Date.now() < deadline) {
    const currentMessages = await getBotMessages(page);

    const newest = [...currentMessages].reverse().find((message) => !previousSet.has(normalize(message)));
    if (newest) return newest;

    if (currentMessages.length > previousMessages.length) {
      const fallback = normalize(currentMessages[currentMessages.length - 1]);
      if (fallback) return fallback;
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
  const beforeMessages = await getBotMessages(page);
  await sendQuery(page, scenario.query);
  const actualResponse = await waitForNewBotResponse(page, beforeMessages);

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
