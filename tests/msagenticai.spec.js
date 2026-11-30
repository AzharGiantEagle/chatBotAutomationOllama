const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { loadGeneratedScenarios } = require('../src/utils/excelLoader');

const MSAGENTIC_BASE_URL = 'https://wa-msagenticaiweb-d501.azurewebsites.net/chat';
const ACCEPTANCE_THRESHOLD = Number(process.env.MSAGENTIC_ACCEPTANCE_THRESHOLD || process.env.GENERATED_ACCEPTANCE_THRESHOLD || 60);
const MSAGENTIC_RESPONSE_TIMEOUT_MS = Number(process.env.MSAGENTIC_RESPONSE_TIMEOUT_MS || 120000);
process.env.RESPONSE_MATCH_THRESHOLD = String(ACCEPTANCE_THRESHOLD);

const { compareResponses, initializeAIClient } = require('../src/utils/aiMatcher');
const { writeScenarioResults } = require('../src/utils/reportWriter');
const { captureFailureScreenshot } = require('../src/utils/failureScreenshot');

// Re-use same Excel scenarios from 'Generated Test Scenarios' sheet
const allScenarios = loadGeneratedScenarios();
const maxCases = Number(process.env.MAX_GENERATED_CASES);
const scenarios = Number.isFinite(maxCases) && maxCases > 0
  ? allScenarios.slice(0, maxCases)
  : allScenarios;

const suiteResults = [];
const reportsDir = path.resolve(process.cwd(), 'reports');
const runId = String(process.ppid || process.pid);
const runtimeResultsPath = path.join(reportsDir, `msagenticai-runtime-results-${runId}.jsonl`);

initializeAIClient();

function normalize(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim();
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

  return tokenOverlapScore(candidateNormalized, queryNormalized) >= 0.9;
}

function appendRuntimeResult(result) {
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.appendFileSync(runtimeResultsPath, `${JSON.stringify(result)}\n`, 'utf-8');
}

function readRuntimeResults() {
  if (!fs.existsSync(runtimeResultsPath)) return [];
  const lines = fs.readFileSync(runtimeResultsPath, 'utf-8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const parsed = [];
  for (const line of lines) {
    try {
      parsed.push(JSON.parse(line));
    } catch (_) {}
  }
  return parsed;
}

const limitLabel = Number.isFinite(maxCases) && maxCases > 0
  ? `limit: ${maxCases}`
  : 'no limit';
console.log(`\n✓ Loaded ${scenarios.length} MS Agentic AI test scenarios (${limitLabel})\n`);

// ─── UI helpers ────────────────────────────────────────────────────────────────

/**
 * Navigate to the MS Agentic AI chat page and click "Start New Chat".
 */
async function openMsAgenticChat(page) {
  await page.goto(MSAGENTIC_BASE_URL, { waitUntil: 'domcontentloaded' });

  // Wait for and click the "Start New Chat" button
  const startNewChat = page.locator('xpath=//button[contains(text(),"Start New Chat")]').first();
  await startNewChat.waitFor({ state: 'visible', timeout: 20000 });
  await startNewChat.click();

  // Allow the chat UI to fully initialise
  await page.waitForTimeout(1000);
}

/**
 * Collect all current bot messages visible on the page.
 * The AI response is rendered inside <div class="prose-chat break-words">.
 */
async function getBotMessages(page) {
  const messages = [];

  // Primary: prose-chat container used by the MS Agentic AI UI
  const locator = page.locator('div.prose-chat');
  const count = await locator.count().catch(() => 0);
  for (let i = 0; i < count; i++) {
    const text = normalize(await locator.nth(i).innerText().catch(() => ''));
    if (text) messages.push(text);
  }

  return [...new Set(messages)];
}

/**
 * Find the textarea input and send a query.
 */
async function sendQuery(page, query) {
  const input = page.locator('xpath=//textarea[contains(@placeholder,"Type your message")]').first();
  await input.waitFor({ state: 'visible', timeout: 20000 });

  await input.fill('');
  await input.fill(query);

  // Try a send button first, fall back to Enter
  const sendBtn = page.locator('button[type="submit"], button[aria-label*="send" i], [data-testid*="send" i]').first();
  const hasSendBtn = await sendBtn.isVisible().catch(() => false);
  if (hasSendBtn) {
    await sendBtn.click();
  } else {
    await input.press('Enter');
  }

  await page.waitForTimeout(800);
}

/**
 * Poll until a new bot message appears that wasn't present before sending.
 */
async function waitForNewBotResponse(page, previousMessages, sentQuery = '', timeoutMs = MSAGENTIC_RESPONSE_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  const previousSet = new Set(previousMessages.map((m) => normalize(m)));
  const previousLastMessage = normalize(previousMessages[previousMessages.length - 1] || '');

  while (Date.now() < deadline) {
    const current = await getBotMessages(page);
    const newest = [...current].reverse().find((m) => {
      const normalized = normalize(m);
      if (!normalized || previousSet.has(normalized)) return false;
      if (!isMeaningfulBotText(normalized)) return false;
      if (isUserEchoMessage(normalized, sentQuery)) return false;
      return true;
    });
    if (newest) return newest;

    const fallback = normalize(current[current.length - 1] || '');
    if (
      fallback &&
      fallback !== previousLastMessage &&
      isMeaningfulBotText(fallback) &&
      !isUserEchoMessage(fallback, sentQuery)
    ) {
      return fallback;
    }

    await page.waitForTimeout(1000);
  }

  throw new Error(`No new bot response within ${timeoutMs} ms`);
}

/**
 * Validate the actual response against expected using Ollama.
 */
async function validateResponse(actual, expectedResponses) {
  if (!expectedResponses || expectedResponses.length === 0) {
    return { pass: true, percentage: 100, reason: 'No expected response; non-assertive check.', method: 'none' };
  }

  let bestMatch = null;

  for (const expected of expectedResponses) {
    const value = normalize(expected);
    if (!value) continue;

    try {
      const matchResult = await compareResponses(value, actual, ACCEPTANCE_THRESHOLD);
      if (!bestMatch || matchResult.percentage > bestMatch.percentage) {
        bestMatch = { ...matchResult, matchedExpected: value };
      }
      if (matchResult.pass) break;
    } catch (error) {
      console.error('⚠️  AI validation error:', error.message);
    }
  }

  if (!bestMatch) {
    return {
      pass: false,
      percentage: 0,
      reason: `Failed to validate. Expected: ${expectedResponses.join(' | ')}. Actual: ${normalize(actual)}`,
      method: 'error'
    };
  }

  const passFailText = bestMatch.pass ? 'PASS' : 'FAIL';
  const reason = `[${passFailText}] ${bestMatch.percentage}% match (threshold: ${ACCEPTANCE_THRESHOLD}%) | ${bestMatch.reasoning} | Method: ${bestMatch.method} | Expected: "${bestMatch.matchedExpected.substring(0, 100)}${bestMatch.matchedExpected.length > 100 ? '...' : ''}" | Actual: "${normalize(actual).substring(0, 100)}${normalize(actual).length > 100 ? '...' : ''}"`;

  return { pass: bestMatch.pass, percentage: bestMatch.percentage, reason, method: bestMatch.method };
}

// ─── Test suite ────────────────────────────────────────────────────────────────

test.describe.configure({ mode: 'parallel' });

test.beforeAll(async ({}, workerInfo) => {
  fs.mkdirSync(reportsDir, { recursive: true });
  if (workerInfo.workerIndex === 0 && !fs.existsSync(runtimeResultsPath)) {
    fs.writeFileSync(runtimeResultsPath, '', 'utf-8');
  }
});

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    await captureFailureScreenshot(page, testInfo, 'msagenticai');
  }
});

test.afterAll(async () => {
  const persistedResults = readRuntimeResults();
  const finalResults = persistedResults.length ? persistedResults : suiteResults;
  await writeScenarioResults('msagenticai', finalResults, {
    generateExcelReport: true,
    consolidated: true,
    excelReportDirName: 'ExcelReport_msagenticai',
    excelFileName: 'excelreport_msagenticai.xlsx'
  });
});

for (const scenario of scenarios) {
  test(`[MSAgentic] ${scenario.serial} - ${scenario.description}`, async ({ page }) => {
    const scenarioToRun = {
      id: scenario.id,
      scenarioType: scenario.suite,
      caseName: scenario.description,
      query: scenario.query,
      expectedResponses: [scenario.expectedResponse]
    };

    let result;
    try {
      await openMsAgenticChat(page);

      const beforeMessages = await getBotMessages(page);
      await sendQuery(page, scenarioToRun.query);
      const actualResponse = await waitForNewBotResponse(page, beforeMessages, scenarioToRun.query);

      const validation = await validateResponse(actualResponse, scenarioToRun.expectedResponses);

      result = {
        scenarioId: scenarioToRun.id,
        scenarioType: scenarioToRun.scenarioType,
        caseName: scenarioToRun.caseName,
        query: scenarioToRun.query,
        expectedResponses: scenarioToRun.expectedResponses,
        actualResponse,
        pass: validation.pass,
        percentage: validation.percentage,
        reason: validation.reason,
        matchMethod: validation.method,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      result = {
        scenarioId: scenarioToRun.id,
        scenarioType: scenarioToRun.scenarioType,
        caseName: scenarioToRun.caseName,
        query: scenarioToRun.query,
        expectedResponses: scenarioToRun.expectedResponses,
        actualResponse: '',
        pass: false,
        percentage: 0,
        reason: error?.message || 'Scenario execution failed',
        matchMethod: 'error',
        timestamp: new Date().toISOString()
      };
    }

    suiteResults.push(result);
    appendRuntimeResult(result);
    expect(result.pass, result.reason).toBeTruthy();
  });
}
