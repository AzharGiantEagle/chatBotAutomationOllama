/**
 * One-time script: append 10 credit card questions (S.No 496–505, rows 497–506)
 * to the 'Generated Test Scenarios' sheet with blank Expected Response
 */
const path = require('path');
const xlsx = require('xlsx');

const MAIN_EXCEL_FILE = path.resolve(__dirname, '../testdata/GE Chat Bot_Test Scenarios.xlsx');
const SHEET_NAME = 'Generated Test Scenarios';

const NEW_QUESTIONS = [
  'Does Giant Eagle offer its own branded credit card, and how do I apply for one?',
  'What rewards or fuelperks+ benefits do I get for using the Giant Eagle credit card?',
  'Can I earn extra points or bonus multipliers when paying with the Giant Eagle credit card?',
  'Which credit cards are accepted at Giant Eagle, GetGo, and Market District locations?',
  'Can I use my credit card to buy gift cards during a 5X or 2X promotion at Giant Eagle?',
  'Are there any restrictions on using a credit card for fuel purchases at GetGo?',
  'Does paying with a credit card affect the fuelperks+ or rewards I earn?',
  'Can I apply for a Giant Eagle credit card in-store, online, or through the app?',
  'Are there sign-up bonuses or introductory offers for new Giant Eagle credit card holders?',
  'Can I link my credit card to my Advantage Card to track rewards automatically?'
];

function run() {
  const workbook = xlsx.readFile(MAIN_EXCEL_FILE);

  if (!workbook.SheetNames.includes(SHEET_NAME)) {
    throw new Error(`Sheet "${SHEET_NAME}" not found. Available: ${workbook.SheetNames.join(', ')}`);
  }

  const sheet = workbook.Sheets[SHEET_NAME];
  const existing = xlsx.utils.sheet_to_json(sheet, { defval: '' });

  console.log(`Existing rows: ${existing.length} | Last S.No: ${existing[existing.length - 1]['S.No']}`);

  const newRows = NEW_QUESTIONS.map((q, i) => ({
    'S.No': 496 + i,
    'Test Case Description': `Verify chatbot response for: "${q.substring(0, 60)}${q.length > 60 ? '...' : ''}"`,
    'Status': 'Ready for Execution',
    'Notes/Comments': 'Credit card validation scenario',
    'Query': q,
    'Expected Response': ''
  }));

  const allRows = [...existing, ...newRows];

  // Rebuild sheet in the same position
  const sheetIndex = workbook.SheetNames.indexOf(SHEET_NAME);
  delete workbook.Sheets[SHEET_NAME];
  workbook.SheetNames.splice(sheetIndex, 1);

  const newSheet = xlsx.utils.json_to_sheet(allRows);
  newSheet['!cols'] = [
    { wch: 8 },
    { wch: 70 },
    { wch: 20 },
    { wch: 60 },
    { wch: 80 },
    { wch: 80 }
  ];

  xlsx.utils.book_append_sheet(workbook, newSheet, SHEET_NAME);
  workbook.SheetNames.splice(workbook.SheetNames.length - 1, 1);
  workbook.SheetNames.splice(sheetIndex, 0, SHEET_NAME);

  xlsx.writeFile(workbook, MAIN_EXCEL_FILE);

  console.log(`✓ Added ${newRows.length} rows (S.No 496–505, Excel rows 497–506).`);
  console.log(`✓ Total rows now: ${allRows.length}`);
  console.log(`✓ Saved to: ${MAIN_EXCEL_FILE}`);
}

run();
