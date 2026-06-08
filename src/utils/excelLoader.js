const path = require('path');
const fs = require('fs');
const xlsx = require('xlsx');
const config = require('../../config/chatbot.config');

const SHEET_NAMES = {
  HL: 'HL Test Scenarios',
  REGRESSION: 'Regression Scenarios',
  QUERY_RESPONSE: 'Query & Response',
  GENERATED: 'Generated Test Scenarios'
};

function normalizeText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function readWorkbook(workbookPath) {
  const resolved = path.isAbsolute(workbookPath)
    ? workbookPath
    : path.resolve(process.cwd(), workbookPath);

  if (!fs.existsSync(resolved)) {
    // Backward compatibility: older env files used just the filename at repo root.
    // If not found, try testdata/<filename> automatically.
    const fallback = path.resolve(process.cwd(), 'testdata', path.basename(workbookPath));
    if (fs.existsSync(fallback)) {
      return xlsx.readFile(fallback);
    }
    throw new Error(`Excel file not found: ${resolved}`);
  }

  return xlsx.readFile(resolved);
}

function getRows(workbook, sheetName) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Sheet not found: ${sheetName}`);
  }
  return xlsx.utils.sheet_to_json(sheet, { defval: '' });
}

function buildQueryResponsePairs(rows) {
  const pairs = [];

  for (const row of rows) {
    const query = normalizeText(row.Query || row.query || row.Question || row.question);
    const response = normalizeText(row.Response || row.response || row.Answer || row.answer);

    if (!query || !response) continue;

    pairs.push({
      query,
      expectedResponse: response
    });
  }

  return pairs;
}

function buildScenarioList(rows, suite) {
  const scenarios = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const description = normalizeText(row['Test Case Description']);
    if (!description) continue;

    scenarios.push({
      id: `${suite.toLowerCase()}-${index + 1}`,
      suite,
      serial: normalizeText(row['S.No']) || String(index + 1),
      description,
      status: normalizeText(row.Status),
      notes: normalizeText(row['Notes/Comments'])
    });
  }

  return scenarios;
}

function buildGeneratedScenarios(rows) {
  const scenarios = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const description = normalizeText(row['Test Case Description']);
    const query = normalizeText(row.Query || row.query);
    const expectedResponse = normalizeText(row['Expected Response'] || row['Expected response']);
    
    if (!description || !query) continue;

    scenarios.push({
      id: `generated-${index + 1}`,
      suite: 'Generated',
      serial: normalizeText(row['S.No']) || String(index + 1),
      description,
      status: normalizeText(row.Status),
      notes: normalizeText(row['Notes/Comments']),
      query,
      expectedResponse
    });
  }

  return scenarios;
}

function loadAllScenarios() {
  const workbook = readWorkbook(config.excelFile);

  const queryResponseRows = getRows(workbook, SHEET_NAMES.QUERY_RESPONSE);
  const hlRows = getRows(workbook, SHEET_NAMES.HL);
  const regressionRows = getRows(workbook, SHEET_NAMES.REGRESSION);

  const queryResponsePairs = buildQueryResponsePairs(queryResponseRows);
  const hlScenarios = buildScenarioList(hlRows, 'HL');
  const regressionScenarios = buildScenarioList(regressionRows, 'Regression');

  return {
    queryResponseCount: queryResponsePairs.length,
    queryResponsePairs,
    hlScenarios,
    regressionScenarios
  };
}

function loadGeneratedScenarios() {
  const workbook = readWorkbook(config.excelFile);
  const generatedRows = getRows(workbook, SHEET_NAMES.GENERATED);
  return buildGeneratedScenarios(generatedRows);
}

module.exports = {
  SHEET_NAMES,
  loadAllScenarios,
  loadGeneratedScenarios
};
