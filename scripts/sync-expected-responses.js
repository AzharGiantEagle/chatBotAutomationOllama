const path = require('path');
const fs = require('fs');
const xlsx = require('xlsx');
const config = require('../config/chatbot.config');

const SOURCE_FILE = path.resolve(process.cwd(), 'testdata/Improved Expected Response.xlsx');
const TARGET_FILE = path.resolve(process.cwd(), config.excelFile);
const SOURCE_SHEET = 'Results';
const TARGET_SHEET = 'Generated Test Scenarios';

const COMMENT_FILTERS = [
  'pass',
  'credit card question',
  'booking.com question'
];

function normalize(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function normalizeForMatch(value) {
  return normalize(value).toLowerCase();
}

function ensureFileExists(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${label} not found: ${filePath}`);
  }
}

function getSheetOrThrow(workbook, sheetName, fileLabel) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" not found in ${fileLabel}. Available sheets: ${workbook.SheetNames.join(', ')}`);
  }
  return sheet;
}

function hasEligibleComment(comment) {
  const normalizedComment = normalizeForMatch(comment);
  if (!normalizedComment) return false;

  return COMMENT_FILTERS.some((allowed) =>
    normalizedComment.includes(allowed)
  );
}

function loadSourceQueryToActualMap(sourceSheet) {
  const rows = xlsx.utils.sheet_to_json(sourceSheet, { defval: '' });
  const map = new Map();
  let eligibleRows = 0;

  for (const row of rows) {
    const query = normalize(row.Query || row.query);
    const actualResponse = normalize(row['Actual Response'] || row.actualResponse || row.actual_response);
    const comments = row.Comments || row.comments;

    if (!query || !actualResponse) continue;
    if (!hasEligibleComment(comments)) continue;

    eligibleRows += 1;
    // Keep the latest eligible row for duplicate queries.
    map.set(query, actualResponse);
  }

  return { queryToActualMap: map, totalRows: rows.length, eligibleRows };
}

function getHeaderIndexes(targetSheet) {
  const headerRows = xlsx.utils.sheet_to_json(targetSheet, { header: 1, range: 0, blankrows: false });
  const headers = headerRows[0] || [];

  const queryColumnIndex = headers.findIndex((h) => normalizeForMatch(h) === 'query');
  const expectedColumnIndex = headers.findIndex((h) => normalizeForMatch(h) === 'expected response');

  if (queryColumnIndex === -1 || expectedColumnIndex === -1) {
    throw new Error('Target sheet is missing required columns: Query and Expected Response');
  }

  return { queryColumnIndex, expectedColumnIndex };
}

function updateTargetSheet(targetSheet, queryToActualMap) {
  if (!targetSheet['!ref']) {
    return { updatedCount: 0, matchedCount: 0, totalTargetRows: 0 };
  }

  const range = xlsx.utils.decode_range(targetSheet['!ref']);
  const { queryColumnIndex, expectedColumnIndex } = getHeaderIndexes(targetSheet);

  let updatedCount = 0;
  let matchedCount = 0;
  let totalTargetRows = 0;

  for (let rowIndex = range.s.r + 1; rowIndex <= range.e.r; rowIndex += 1) {
    const queryCellAddress = xlsx.utils.encode_cell({ r: rowIndex, c: queryColumnIndex });
    const expectedCellAddress = xlsx.utils.encode_cell({ r: rowIndex, c: expectedColumnIndex });

    const rawQuery = targetSheet[queryCellAddress] ? targetSheet[queryCellAddress].v : '';
    const normalizedQuery = normalize(rawQuery);

    if (!normalizedQuery) continue;

    totalTargetRows += 1;

    if (!queryToActualMap.has(normalizedQuery)) continue;

    matchedCount += 1;

    const newExpectedResponse = queryToActualMap.get(normalizedQuery);
    const currentExpectedResponse = normalize(targetSheet[expectedCellAddress] ? targetSheet[expectedCellAddress].v : '');

    if (currentExpectedResponse === newExpectedResponse) continue;

    targetSheet[expectedCellAddress] = {
      t: 's',
      v: newExpectedResponse
    };

    updatedCount += 1;
  }

  return { updatedCount, matchedCount, totalTargetRows };
}

function main() {
  try {
    console.log('='.repeat(72));
    console.log('Sync Expected Responses From Improved Expected Response Workbook');
    console.log('='.repeat(72));

    ensureFileExists(SOURCE_FILE, 'Source workbook');
    ensureFileExists(TARGET_FILE, 'Target workbook');

    const sourceWorkbook = xlsx.readFile(SOURCE_FILE);
    const targetWorkbook = xlsx.readFile(TARGET_FILE);

    const sourceSheet = getSheetOrThrow(sourceWorkbook, SOURCE_SHEET, SOURCE_FILE);
    const targetSheet = getSheetOrThrow(targetWorkbook, TARGET_SHEET, TARGET_FILE);

    const { queryToActualMap, totalRows, eligibleRows } = loadSourceQueryToActualMap(sourceSheet);

    if (queryToActualMap.size === 0) {
      console.log('No eligible source rows found based on Comments filters.');
      console.log('Filters:', COMMENT_FILTERS.join(', '));
      process.exit(0);
    }

    const { updatedCount, matchedCount, totalTargetRows } = updateTargetSheet(targetSheet, queryToActualMap);

    xlsx.writeFile(targetWorkbook, TARGET_FILE);

    console.log(`Source rows scanned: ${totalRows}`);
    console.log(`Source rows with eligible Comments: ${eligibleRows}`);
    console.log(`Unique eligible queries: ${queryToActualMap.size}`);
    console.log(`Target rows scanned: ${totalTargetRows}`);
    console.log(`Target rows with Query match: ${matchedCount}`);
    console.log(`Target rows updated: ${updatedCount}`);
    console.log('Sync completed successfully.');
  } catch (error) {
    console.error('Sync failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  hasEligibleComment,
  loadSourceQueryToActualMap,
  updateTargetSheet
};
