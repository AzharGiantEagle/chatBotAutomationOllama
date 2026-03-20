const { loadAllScenarios } = require('../src/utils/excelLoader');
const { buildPlannedScenarios } = require('../src/core/scenarioPlanner');

try {
  const all = loadAllScenarios();
  const hl = buildPlannedScenarios(all.hlScenarios, all.queryResponsePairs);
  const rg = buildPlannedScenarios(all.regressionScenarios, all.queryResponsePairs);

  console.log('Workbook loaded successfully.');
  console.log(`Query & Response rows: ${all.queryResponseCount}`);
  console.log(`HL scenarios: ${hl.length}`);
  console.log(`Regression scenarios: ${rg.length}`);

  const sample = [...hl.slice(0, 2), ...rg.slice(0, 2)];
  if (sample.length) {
    console.log('\nSample scenarios:');
    sample.forEach((item) => {
      console.log(`- [${item.suite}] ${item.serial} - ${item.description}`);
      console.log(`  Plan: ${item.plan.kind}`);
      console.log(`  Query: ${item.plan.query || '(auto)'}`);
      console.log(`  Expected: ${(item.plan.expectedResponses || []).join(' | ') || '(none)'}`);
    });
  }
} catch (error) {
  console.error(`Data validation failed: ${error.message}`);
  process.exit(1);
}
