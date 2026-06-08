/**
 * One-time script: append 40 questions (5X/2X/1X fuelperks+ topics)
 * to the 'Generated Test Scenarios' sheet in GE Chat Bot_Test Scenarios.xlsx
 */
const path = require('path');
const xlsx = require('xlsx');

const MAIN_EXCEL_FILE = path.resolve(__dirname, '../testdata/GE Chat Bot_Test Scenarios.xlsx');
const SHEET_NAME = 'Generated Test Scenarios';
const EXPECTED_RESPONSE = 'Chat has been transfered to an agent. Our agent will assist you soon.';

const NEW_QUESTIONS = [
  // 5X current offers (1–5)
  'What 5X fuelperks+ or fuel rewards offers are currently running at Giant Eagle?',
  'Are there any active 5X points promotions on gift cards this week?',
  'Which product categories qualify for 5X rewards right now at Giant Eagle?',
  'Is there a 5X offer on grocery purchases happening today?',
  "What's the current 5X promotion tied to my Giant Eagle Advantage Card?",

  // 5X how-it-works (6–10)
  'How do 5X offers work in the Giant Eagle rewards program?',
  'Do I need to clip or activate a 5X offer in the app before it counts?',
  'How are 5X fuelperks+ points calculated on a qualifying purchase?',
  'Can I combine a 5X offer with manufacturer coupons or digital coupons?',
  'Is there a minimum spend required to trigger a 5X promotion?',

  // 5X locations / exclusions (11–14)
  'Which Giant Eagle locations or banners (GetGo, Market District) honor 5X offers?',
  'Are there spending limits or caps on how many 5X points I can earn?',
  'Do 5X offers apply to online orders and curbside pickup, or in-store only?',
  'Are alcohol, tobacco, or gift cards excluded from 5X promotions?',

  // 5X historical (15–18)
  'What 5X promotions did Giant Eagle run last month?',
  'Did Giant Eagle have a 5X offer during the holiday season last year?',
  'Has Giant Eagle previously run a 5X points event on health and beauty items?',
  'What were the most popular past 5X gift card promotions at Giant Eagle?',

  // 5X expiry / notifications (19–20)
  'How long do typical 5X offers last and when do they expire?',
  'How will I be notified about upcoming 5X promotions — email, app, or weekly ad?',

  // 2X (21–30)
  'What 2X fuelperks+ or points offers are currently running at Giant Eagle?',
  'Are there any active 2X promotions on gift cards this week?',
  'Which product categories qualify for 2X rewards right now?',
  'How do I activate a 2X offer in the Giant Eagle app or with my Advantage Card?',
  'Can a 2X offer be combined with digital coupons or other promotions?',
  'Is there a minimum spend required to earn 2X points?',
  'Do 2X offers apply to online orders and curbside pickup, or in-store only?',
  'What 2X promotions did Giant Eagle run last month?',
  'Has Giant Eagle previously offered 2X points on health and beauty or household items?',
  'How long do typical 2X offers last and when do they expire?',

  // 1X (31–40)
  'What does earning 1X points mean in the Giant Eagle rewards program?',
  'Are 1X points the standard base rate for everyday purchases?',
  'Which purchases earn only 1X rewards versus a multiplier offer?',
  'Are there any items that earn 1X points but are excluded from higher multipliers?',
  'How do I check whether a product is earning 1X or a bonus multiplier?',
  'Do 1X points apply to online orders and curbside pickup the same as in-store?',
  'Has Giant Eagle ever run a promotion to boost 1X categories to 2X or 5X?',
  'Are there spending caps on how many 1X points I can earn?',
  'How are 1X fuelperks+ points calculated per dollar spent?',
  'How long do 1X points stay valid before they expire?'
];

function run() {
  const workbook = xlsx.readFile(MAIN_EXCEL_FILE);

  if (!workbook.SheetNames.includes(SHEET_NAME)) {
    throw new Error(`Sheet "${SHEET_NAME}" not found. Available: ${workbook.SheetNames.join(', ')}`);
  }

  const sheet = workbook.Sheets[SHEET_NAME];
  const existing = xlsx.utils.sheet_to_json(sheet, { defval: '' });

  console.log(`Existing rows in "${SHEET_NAME}": ${existing.length}`);

  // Determine next S.No
  let maxSNo = 0;
  for (const row of existing) {
    const n = Number(row['S.No'] || 0);
    if (n > maxSNo) maxSNo = n;
  }

  const newRows = NEW_QUESTIONS.map((q, i) => ({
    'S.No': maxSNo + i + 1,
    'Test Case Description': `Verify chatbot response for: "${q.substring(0, 60)}${q.length > 60 ? '...' : ''}"`,
    'Status': 'Ready for Execution',
    'Notes/Comments': 'Agent-transfer validation scenario',
    'Query': q,
    'Expected Response': EXPECTED_RESPONSE
  }));

  const allRows = [...existing, ...newRows];

  // Rebuild the sheet
  delete workbook.Sheets[SHEET_NAME];
  const sheetIndex = workbook.SheetNames.indexOf(SHEET_NAME);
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
  // Restore sheet to its original position
  // Move it from the end to the original index
  workbook.SheetNames.splice(workbook.SheetNames.length - 1, 1);
  workbook.SheetNames.splice(sheetIndex, 0, SHEET_NAME);

  xlsx.writeFile(workbook, MAIN_EXCEL_FILE);

  console.log(`✓ Added ${newRows.length} rows. Total rows now: ${allRows.length}`);
  console.log(`✓ Saved to: ${MAIN_EXCEL_FILE}`);
}

run();
