const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { loadGeneratedScenarios } = require('../src/utils/excelLoader');
 
const generatedAcceptanceThreshold = Number(process.env.GENERATED_ACCEPTANCE_THRESHOLD || 60);
process.env.RESPONSE_MATCH_THRESHOLD = String(generatedAcceptanceThreshold);
 
const { openChatbot, executeScenario } = require('../src/core/chatbotRunner');
const { writeScenarioResults } = require('../src/utils/reportWriter');
const { captureFailureScreenshot } = require('../src/utils/failureScreenshot');
 
const allScenarios = loadGeneratedScenarios();
const maxGeneratedCases = Number(process.env.MAX_GENERATED_CASES);
const scenarios = Number.isFinite(maxGeneratedCases) && maxGeneratedCases > 0
  ? allScenarios.slice(0, maxGeneratedCases)
  : allScenarios;
const suiteResults = [];
const reportsDir = path.resolve(process.cwd(), 'reports');
const runId = String(process.ppid || process.pid);
const runtimeResultsPath = path.join(reportsDir, `generated-runtime-results-${runId}.jsonl`);
 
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
 
const limitLabel = Number.isFinite(maxGeneratedCases) && maxGeneratedCases > 0
  ? `limit: ${maxGeneratedCases}`
  : 'no limit';
console.log(`\n✓ Loaded ${scenarios.length} generated test scenarios (${limitLabel})\n`);
 
test.describe.configure({ mode: 'parallel' });
 
test.beforeAll(async ({}, workerInfo) => {
  fs.mkdirSync(reportsDir, { recursive: true });
  if (workerInfo.workerIndex === 0 && !fs.existsSync(runtimeResultsPath)) {
    fs.writeFileSync(runtimeResultsPath, '', 'utf-8');
  }
});
 
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    await captureFailureScreenshot(page, testInfo, 'generated');
  }
});
 
test.afterAll(async () => {
  const persistedResults = readRuntimeResults();
  const finalResults = persistedResults.length ? persistedResults : suiteResults;
  await writeScenarioResults('generated', finalResults, {
    generateExcelReport: true,
    consolidated: true
  });
});
 
for (const scenario of scenarios) {
  test(`[Generated] ${scenario.serial} - ${scenario.description}`, async ({ page }) => {
    const scenarioToRun = {
      id: scenario.id,
      scenarioType: scenario.suite,
      caseName: scenario.description,
      query: scenario.query,
      expectedResponses: [scenario.expectedResponse]
    };
 
    let result;
    try {
      await openChatbot(page);
      result = await executeScenario(page, scenarioToRun);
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
 