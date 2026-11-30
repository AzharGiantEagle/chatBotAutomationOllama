/**
 * One-time script: write 100 policy/FAQ questions into
 * 'Generated Test Scenarios' sheet with S.No 603-702.
 */
const path = require('path');
const xlsx = require('xlsx');

const MAIN_EXCEL_FILE = path.resolve(__dirname, '../testdata/GE Chat Bot_Test Scenarios.xlsx');
const SHEET_NAME = 'Generated Test Scenarios';
const START_SNO = 603;
const END_SNO = 702;
const EXPECTED_RESPONSE = 'Chat has been transfered to an agent. Our agent will assist you soon.';

const QUESTIONS = [
  // Policy-Based Questions (40)
  'What happens if I\'m charged the wrong price for an item at checkout?',
  'Does Giant Eagle offer any compensation if a scanned price doesn\'t match the shelf price?',
  'What types of checks can I cash at Giant Eagle?',
  'Is there a limit on the amount I can cash in a check?',
  'What identification do I need to cash a check?',
  'Can I use multiple coupons on a single item?',
  'Does Giant Eagle accept competitor coupons?',
  'Are digital and paper coupons treated the same way?',
  'What am I agreeing to when I use Giant Eagle\'s digital services?',
  'Can Giant Eagle terminate my access to their apps or website?',
  'What does the Giant Eagle Brand Quality Guarantee cover?',
  'How do I get a refund if I\'m not satisfied with a Giant Eagle branded product?',
  'What are the rules for engaging with Giant Eagle on Twitter?',
  'How does Giant Eagle handle responses on social media?',
  'How long do I have to return an item?',
  'Do I need a receipt to return a product?',
  'Which items are non-returnable?',
  'How are refunds issued for returned items?',
  'What are the payment terms for suppliers with a purchase order?',
  'What happens if goods delivered don\'t match the purchase order?',
  'What is Giant Eagle doing to protect pollinators like bees?',
  'Does Giant Eagle have policies regarding pesticide use and pollinators?',
  'What welfare standards does Giant Eagle follow for broiler chickens?',
  'What is Giant Eagle\'s timeline for improving broiler chicken welfare?',
  'What is Giant Eagle\'s stance on human rights in its supply chain?',
  'Does Giant Eagle have policies against forced or child labor?',
  'What are Giant Eagle\'s overall animal welfare principles?',
  'How does Giant Eagle ensure its suppliers meet animal welfare standards?',
  'What is Giant Eagle\'s goal for cage-free eggs?',
  'By when does Giant Eagle plan to transition to 100% cage-free eggs?',
  'Where can I find all of Giant Eagle\'s corporate policies?',
  'How does Giant Eagle demonstrate its commitment to sustainability?',
  'What ethical sourcing standards does Giant Eagle uphold?',
  'How can I file a complaint related to any Giant Eagle policy?',
  'Does Giant Eagle publish progress reports on its animal welfare goals?',
  'What is Giant Eagle\'s approach to environmental responsibility?',
  'How does Giant Eagle protect customer rights during transactions?',
  'Are Giant Eagle\'s supplier requirements publicly available?',
  'What social responsibility commitments has Giant Eagle made?',
  'How often are Giant Eagle\'s policies reviewed or updated?',

  // FAQ-Based Questions (40)
  'How do I sign up for a Giant Eagle loyalty card?',
  'What benefits do I get with a loyalty card?',
  'What should I do if I lose my loyalty card?',
  'How do I apply for a job at Giant Eagle?',
  'What career opportunities are available at Giant Eagle?',
  'How do I load digital coupons to my account?',
  'Where can I find this week\'s sales and pricing?',
  'How do I place a curbside pickup order?',
  'What are the delivery fees and areas served?',
  'How do I schedule a pickup time slot?',
  'How do I contact Giant Eagle customer service?',
  'What are customer service hours?',
  'Which Giant Eagle locations offer dry cleaning services?',
  'How long does dry cleaning take?',
  'How does the fuelperks+™ program work?',
  'How do I redeem my fuelperks+™ savings at the pump?',
  'Do fuelperks+™ rewards expire?',
  'What is myPerks and how is it different from fuelperks+™?',
  'How do I earn and redeem myPerks points?',
  'How do I save on fuel at GetGo?',
  'Can I combine fuel discounts with other rewards?',
  'Where can I buy Giant Eagle gift cards?',
  'How do I check my gift card balance?',
  'Can I reload a Giant Eagle gift card?',
  'How do I download the Giant Eagle app?',
  'What features are available in the mobile app?',
  'Which devices are compatible with the Giant Eagle app?',
  'What should I do if the app won\'t work on my phone?',
  'How do I order a custom cake online?',
  'How far in advance do I need to order a cake?',
  'Can I customize the design and message on my cake?',
  'Does Giant Eagle carry organic produce?',
  'How can I tell which products are certified organic?',
  'How do I earn pharmacy rewards?',
  'How do pharmacy rewards contribute to my fuel savings?',
  'How do I find the nearest Giant Eagle store?',
  'What are the store hours for my local Giant Eagle?',
  'What payment methods does Giant Eagle accept?',
  'Why is there a temporary hold on my card after purchase?',
  'Is my payment information secure when I shop online?',

  // Additional Questions (20)
  'How does this sale of GetGo impact myPerks rewards?',
  'WetGo Membership',
  'What will happen to my GetGo rewards points and perks with the deal between Couche-Tard and Giant Eagle?',
  'Couche-Tard and Giant Eagle?',
  'What will happen to the employees working at GetGo stores?',
  'When will the sale of GetGo be finalized?',
  'Why did Giant Eagle decide to sell its GetGo convenience stores?',
  'Why did Giant Eagle sell GetGo?',
  'Will I still be able to use my perks at GetGo?',
  'How can I qualify for myPerks Pro?',
  'What are my membership options?',
  'What is a qualifying trip?',
  'What\'s the difference between myPerks member and myPerks Pro?',
  'When do the earned perks get loaded to my myPerks account?',
  'Will I earn perks for shipping & handling or tax included in my transaction?',
  'Are prices for curbside pickup and delivery orders the same as in-store?',
  'How can I tip my delivery driver?',
  'Sale prices for curbside order',
  'Can I scan a Giant Eagle Advantage Card with my online grocery order?',
  'Loyalty Card FAQ - Credit Card'
];

function toRow(question, sno) {
  return {
    'S.No': sno,
    'Test Case Description': `Verify chatbot response for: "${question.substring(0, 60)}${question.length > 60 ? '...' : ''}"`,
    'Status': 'Ready for Execution',
    'Notes/Comments': 'Policy/FAQ validation scenario',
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
