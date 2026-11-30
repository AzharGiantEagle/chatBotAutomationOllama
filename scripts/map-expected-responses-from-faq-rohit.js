const path = require('path');
const fs = require('fs');
const xlsx = require('xlsx');
const config = require('../config/chatbot.config');

const TARGET_FILE = path.resolve(process.cwd(), config.excelFile);
const FAQ_FILE = path.resolve(process.cwd(), 'testdata/faq.xlsx');
const ROHIT_FILE = path.resolve(process.cwd(), 'testdata/rohit.xlsx');
const TARGET_SHEET = 'Generated Test Scenarios';

function normalize(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function findColumn(row, expectedNames) {
  const keys = Object.keys(row || {});
  const lowered = new Map(keys.map((k) => [k.toLowerCase().trim(), k]));

  for (const name of expectedNames) {
    const match = lowered.get(name.toLowerCase());
    if (match) return match;
  }

  return null;
}

function readSourceMap(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Source file not found: ${filePath}`);
  }

  const workbook = xlsx.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

  if (!rows.length) {
    return { map: new Map(), rows: 0, used: 0, sheetName };
  }

  const queryCol = findColumn(rows[0], ['query']);
  const actualCol = findColumn(rows[0], ['actual response', 'actualresponse', 'actual_response']);

  if (!queryCol || !actualCol) {
    throw new Error(
      `Required columns not found in ${filePath}. Found columns: ${Object.keys(rows[0]).join(', ')}`
    );
  }

  const map = new Map();
  let used = 0;

  for (const row of rows) {
    const query = normalize(row[queryCol]);
    const response = String(row[actualCol] || '').trim();
    if (!query || !response) continue;

    map.set(query, response);
    used += 1;
  }

  return { map, rows: rows.length, used, sheetName };
}

function run() {
  if (!fs.existsSync(TARGET_FILE)) {
    throw new Error(`Target file not found: ${TARGET_FILE}`);
  }

  const faq = readSourceMap(FAQ_FILE);
  const rohit = readSourceMap(ROHIT_FILE);

  const mergedMap = new Map(faq.map);
  for (const [k, v] of rohit.map) {
    mergedMap.set(k, v);
  }

  const workbook = xlsx.readFile(TARGET_FILE);
  const sheet = workbook.Sheets[TARGET_SHEET];
  if (!sheet) {
    throw new Error(
      `Target sheet not found: ${TARGET_SHEET}. Available sheets: ${workbook.SheetNames.join(', ')}`
    );
  }

  const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });
  if (!rows.length) {
    throw new Error(`No rows found in target sheet: ${TARGET_SHEET}`);
  }

  const queryCol = findColumn(rows[0], ['query']);
  const expectedCol = findColumn(rows[0], ['expected response', 'expectedresponse', 'expected_response']);

  if (!queryCol || !expectedCol) {
    throw new Error(
      `Required columns not found in target sheet. Found columns: ${Object.keys(rows[0]).join(', ')}`
    );
  }

  let updated = 0;
  let matched = 0;

  for (const row of rows) {
    const key = normalize(row[queryCol]);
    if (!key) continue;

    const mapped = mergedMap.get(key);
    if (!mapped) continue;

    matched += 1;
    if (String(row[expectedCol] || '').trim() !== mapped) {
      row[expectedCol] = mapped;
      updated += 1;
    }
  }

  const sheetIndex = workbook.SheetNames.indexOf(TARGET_SHEET);
  delete workbook.Sheets[TARGET_SHEET];
  workbook.SheetNames.splice(sheetIndex, 1);

  const newSheet = xlsx.utils.json_to_sheet(rows);
  xlsx.utils.book_append_sheet(workbook, newSheet, TARGET_SHEET);
  workbook.SheetNames.splice(workbook.SheetNames.length - 1, 1);
  workbook.SheetNames.splice(sheetIndex, 0, TARGET_SHEET);

  xlsx.writeFile(workbook, TARGET_FILE);

  console.log('Merge completed');
  console.log(`Target file: ${TARGET_FILE}`);
  console.log(`Target sheet: ${TARGET_SHEET}`);
  console.log(`Source faq.xlsx rows: ${faq.rows}, usable mappings: ${faq.used}`);
  console.log(`Source rohit.xlsx rows: ${rohit.rows}, usable mappings: ${rohit.used}`);
  console.log(`Total merged unique query mappings: ${mergedMap.size}`);
  console.log(`Rows matched by query in target: ${matched}`);
  console.log(`Rows updated in Expected Response: ${updated}`);
}

if (require.main === module) {
  try {
    run();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

module.exports = { run, normalize, findColumn, readSourceMap };