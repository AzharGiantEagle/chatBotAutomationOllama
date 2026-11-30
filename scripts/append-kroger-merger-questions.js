/**
 * One-time script: write 50 merger-related questions into
 * 'Generated Test Scenarios' sheet with S.No 506-555.
 */
const path = require('path');
const xlsx = require('xlsx');

const MAIN_EXCEL_FILE = path.resolve(__dirname, '../testdata/GE Chat Bot_Test Scenarios.xlsx');
const SHEET_NAME = 'Generated Test Scenarios';
const START_SNO = 506;
const END_SNO = 555;
const EXPECTED_RESPONSE = 'Chat has been transfered to an agent. Our agent will assist you soon.';

const QUESTIONS = [
  'Are you going to close my local store because a Kroger is down the street?',
  'What does a "limited store divestiture" mean? Are you selling my neighborhood shop to a worse grocery chain?',
  'How long do we have before Kroger takes over completely and shuts down competing stores?',
  'If you sell off overlapping stores, will my pharmacy prescriptions be lost in the shuffle?',
  "Isn't this acquisition just creating a monopoly that will eventually drive up grocery prices?",
  'If my local Giant Eagle gets divested, what happens to the employees who work there?',
  'If a store closes down, will you provide free transportation to the next nearest location?',
  'Are you going to turn our nice Market District into a basic, generic Kroger store?',
  'Will rural areas lose their Giant Eagle pharmacies entirely, creating a healthcare desert?',
  'If the FTC blocks this merger like they did the Albertsons one, what is your backup plan?',

  'Are you going to wipe out my accumulated myPerks points when the deal closes?',
  'Is Kroger going to kill the myPerks program and force us onto their worse rewards system?',
  'What happens to the hundreds of dollars in fuel perks I\'ve been saving up?',
  'Will the myPerks credit card be canceled, and will it hurt my credit score?',
  'Kroger is known for tracking customer data; how can I opt out of Kroger tracking my shopping habits?',
  'Will my Advantage Card tier status be downgraded during the transition?',
  'Will you stop honoring Giant Eagle digital coupons that I already clipped?',
  'Can Kroger customers come in and take all the rewards inventory from loyal Giant Eagle shoppers?',
  'Will my gift card balances become useless if my local store gets sold to another company?',
  'Why should I keep using myPerks if the program is just going to change completely in 2027?',

  'Are you going to stop selling local, regional brands in favor of cheap Kroger substitutes?',
  'Will the quality of the meat and produce drop once Kroger\'s corporate supply chain takes over?',
  'Are you going to fire the local bakers and switch to frozen, mass-produced Kroger baked goods?',
  'Will the Market District prepared foods sections be replaced by cheap Kroger deli items?',
  'Why are you selling out to a massive conglomerate instead of staying locally and family-owned?',
  'Will you stop carrying the specific organic brands that only Giant Eagle currently stocks?',
  'Is Kroger going to phase out Giant Eagle\'s private-label products that my family relies on?',
  'Will the in-store customer service desks be downsized or automated under Kroger management?',
  'Will store cleanliness and maintenance decline during this lame-duck transition period?',
  'Are you going to stop accepting printed manufacturer coupons to match Kroger\'s strict digital-only focus?',

  'You say frontline jobs are safe, but how many corporate and regional staff are getting laid off?',
  'Will Giant Eagle workers see their health insurance and benefits cut under Kroger?',
  'Are you going to strip away the seniority and pension plans of long-time Giant Eagle employees?',
  'Will hourly wages be cut to match Kroger\'s corporate pay scales?',
  'Is this sale just a way for the Shapira family to cash out at the expense of loyal workers?',
  'If employees are forced to transfer to a Kroger store, will they lose their current schedules?',
  'How will you prevent widespread understaffing and longer checkout lines during the merger?',
  'Will union protections for Giant Eagle workers be voided by Kroger\'s corporate lawyers?',
  'Why did you sell the GetGo stations to Couche-Tard right before selling the rest to Kroger?',
  'Is the Giant Eagle culture completely dead now that Cincinnati corporate executives are running things?',

  'Corporate scale never helps the little guy; how much are prices actually going to increase?',
  'Will my prescription medication prices skyrocket under Kroger\'s pharmacy network?',
  'If my insurance isn\'t accepted by Kroger, how will I get my life-saving medications?',
  'Will you stop offering the free or low-cost generic medication programs Giant Eagle has?',
  'Are you going to stop matching local competitor ads once you have Kroger\'s backing?',
  'Will the delivery and curbside pickup fees go up to match Kroger\'s pricing model?',
  'What happens to my active pharmacy refills on the exact day the transition happens?',
  'Will the senior discount days be completely eliminated by Kroger?',
  'How can we trust that prices will drop when inflation and corporate greed are at an all-time high?',
  'If the sale causes mass confusion, who do I call when my pharmacy order is messed up?'
];

function toRow(question, sno) {
  return {
    'S.No': sno,
    'Test Case Description': `Verify chatbot response for: "${question.substring(0, 60)}${question.length > 60 ? '...' : ''}"`,
    'Status': 'Ready for Execution',
    'Notes/Comments': 'Agent-transfer validation scenario',
    'Query': question,
    'Expected Response': EXPECTED_RESPONSE
  };
}

function run() {
  if (QUESTIONS.length !== END_SNO - START_SNO + 1) {
    throw new Error(`Expected ${END_SNO - START_SNO + 1} questions, found ${QUESTIONS.length}`);
  }

  const workbook = xlsx.readFile(MAIN_EXCEL_FILE);

  if (!workbook.SheetNames.includes(SHEET_NAME)) {
    throw new Error(`Sheet "${SHEET_NAME}" not found. Available: ${workbook.SheetNames.join(', ')}`);
  }

  const sheet = workbook.Sheets[SHEET_NAME];
  const existing = xlsx.utils.sheet_to_json(sheet, { defval: '' });

  const filtered = existing.filter((row) => {
    const sno = Number(row['S.No']);
    return !(sno >= START_SNO && sno <= END_SNO);
  });

  const replacementRows = QUESTIONS.map((q, i) => toRow(q, START_SNO + i));
  const allRows = [...filtered, ...replacementRows].sort((a, b) => Number(a['S.No']) - Number(b['S.No']));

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
  workbook.SheetNames.splice(workbook.SheetNames.length - 1, 1);
  workbook.SheetNames.splice(sheetIndex, 0, SHEET_NAME);

  xlsx.writeFile(workbook, MAIN_EXCEL_FILE);

  console.log(`Updated ${SHEET_NAME} with ${replacementRows.length} rows at S.No ${START_SNO}-${END_SNO}`);
  console.log(`Saved: ${MAIN_EXCEL_FILE}`);
}

run();
