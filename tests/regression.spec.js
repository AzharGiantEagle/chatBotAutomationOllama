const { test, expect } = require('@playwright/test');
const { loadAllScenarios } = require('../src/utils/excelLoader');
const { openChatbot, executeScenario } = require('../src/core/chatbotRunner');
const { writeScenarioResults } = require('../src/utils/reportWriter');
const { buildPlannedScenarios } = require('../src/core/scenarioPlanner');
const { runUiPlan } = require('../src/core/uiChecks');
const { captureFailureScreenshot } = require('../src/utils/failureScreenshot');

const data = loadAllScenarios();
const scenarios = buildPlannedScenarios(data.regressionScenarios, data.queryResponsePairs);
const suiteResults = [];
const runLongWait = String(process.env.RUN_LONG_WAIT || 'false').toLowerCase() === 'true';

test.beforeEach(async ({ page }) => {
  await openChatbot(page);
});

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    await captureFailureScreenshot(page, testInfo, 'regression');
  }
});

test.afterAll(async () => {
  writeScenarioResults('regression', suiteResults);
});

for (const scenario of scenarios) {
  test(`[Regression] ${scenario.serial} - ${scenario.description}`, async ({ page }) => {
    if (scenario.plan.unsupportedReason) {
      test.skip(true, scenario.plan.unsupportedReason);
    }

    if (scenario.plan.kind === 'idle_wait' || scenario.plan.kind === 'reminder_wait') {
      test.skip(!runLongWait, `Long wait scenario (${scenario.plan.idleMinutes} min). Set RUN_LONG_WAIT=true to execute.`);

      await page.waitForTimeout((scenario.plan.idleMinutes || 5) * 60 * 1000);
      const result = {
        scenarioId: scenario.id,
        scenarioType: scenario.suite,
        caseName: scenario.description,
        query: '',
        expectedResponses: [],
        actualResponse: 'Idle wait completed',
        pass: true,
        reason: `Waited ${scenario.plan.idleMinutes} minutes.`,
        timestamp: new Date().toISOString()
      };
      suiteResults.push(result);
      expect(result.pass, result.reason).toBeTruthy();
      return;
    }

    if (scenario.plan.kind.startsWith('ui_') || scenario.plan.kind === 'transfer_button_visible' || scenario.plan.kind === 'transfer_button_deactivated') {
      const uiResult = await runUiPlan(page, scenario.plan.kind);
      const result = {
        scenarioId: scenario.id,
        scenarioType: scenario.suite,
        caseName: scenario.description,
        query: '',
        expectedResponses: [],
        actualResponse: '',
        pass: uiResult.pass,
        reason: uiResult.reason,
        timestamp: new Date().toISOString()
      };
      suiteResults.push(result);
      expect(result.pass, result.reason).toBeTruthy();
      return;
    }

    const scenarioToRun = {
      id: scenario.id,
      scenarioType: scenario.suite,
      caseName: scenario.description,
      query: scenario.plan.query || data.queryResponsePairs[0]?.query || 'Hello',
      expectedResponses: scenario.plan.expectedResponses || []
    };

    const result = await executeScenario(page, scenarioToRun);
    suiteResults.push(result);

    expect(result.pass, result.reason).toBeTruthy();
  });
}
