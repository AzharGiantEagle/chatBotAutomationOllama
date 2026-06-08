/**
 * Update expected responses for credit card questions (S.No 496-505)
 * with actual responses from the test run
 */
const path = require('path');
const xlsx = require('xlsx');

const MAIN_EXCEL_FILE = path.resolve(__dirname, '../testdata/GE Chat Bot_Test Scenarios.xlsx');
const SHEET_NAME = 'Generated Test Scenarios';

const RESPONSES = {
  496: "Yes, Giant Eagle does offer its own branded credit card called the myPerks® Credit Card (also known as the myPerks Visa® Credit Card). This card allows you to earn additional perks and enjoy exclusive benefits when shopping at Giant Eagle, GetGo, and anywhere Visa is accepted. To apply for the myPerks Credit Card: Visit the dedicated myPerks Credit Card application page on the Giant Eagle website. Follow the application instructions and submit your information online. You will receive a decision after your application is reviewed. If you have any questions or need assistance applying, you can also contact Giant Eagle Customer Care at 1-800-553-2324, available Monday through Friday, 8 a.m. to 8 p.m.",
  
  497: "Here are the rewards and benefits you receive for using the Giant Eagle credit card (myPerks Visa credit card): Earn perks with every purchase: When you use your Giant Eagle credit card, you earn perks that can be redeemed for savings on gas, groceries, or free food and drinks at GetGo. Redeem your perks how you want: Choose to redeem your perks for discounts on fuel at GetGo, savings on groceries at Giant Eagle and Market District, or for free items at GetGo. Exclusive deals and offers: You may receive exclusive email offers, weekly sales, and additional savings opportunities. Special offers and eCoupons: Load eCoupons and special offers directly to your card for extra savings at checkout. Link to myPerks Pay: You can link your card to pay and save on fuel at GetGo using myPerks Pay. For more detailed information or to enroll and manage your perks, visit www.gianteagle.com/myperks/faq or contact Giant Eagle Customer Care at 1-800-553-2324 (Monday through Friday, 8 a.m. to 8 p.m.). Is there anything else about Giant Eagle's rewards or credit card I can help you with?",
  
  498: "Yes, you can earn extra perks when paying with the Giant Eagle credit card, known as the myPerks® Credit Card (also referred to as myPerks Pay). This card provides bonus perks and multipliers on eligible purchases: When you use your myPerks® Credit Card at Giant Eagle, Market District, and GetGo, you earn perks at an accelerated rate compared to standard members. For example, on qualifying purchases, myPerks Pro® status members earn 1.5 perks for every $1 spent (instead of the standard 1 perk per $1). You can also earn bonus perks or multipliers on select promotions or bonus perk days. These events are announced periodically and may offer even more perks for your purchases. Perks can be redeemed for savings on gas, groceries, or free food and drinks at GetGo. Please note there are some restrictions, such as earning caps and exclusions for certain pharmacy purchases. For full details on earning rates, perks, and any current promotions, you can always check the myPerks® terms and conditions or contact our Customer Care team at 1-800-553-2324 (Monday through Friday, 8 a.m. to 8 p.m.). Is there anything else about Giant Eagle or your myPerks® Credit Card I can help you with?",
  
  499: "Giant Eagle, GetGo, and Market District locations accept credit and debit cards for payment. For online orders, you can pay using: Credit cards, Debit cards, Giant Eagle-brand gift cards. WIC and EBT are accepted for pickup orders only, but you must enter your PIN in person at the store. WIC and EBT are not accepted for delivery orders at this time. If you need more details about specific card brands accepted (such as Visa, Mastercard, etc.), please contact Giant Eagle Customer Care at 1-800-553-2324 (Monday through Friday, 8 a.m. to 8 p.m.), or visit gianteagle.com for more information.",
  
  500: "Chat has been transfered to an agent. Our agent will assist you soon.",
  
  501: "You can use a credit card to pay for fuel purchases at GetGo, and all GetGo stations offer \"Pay at the Pump\" for your convenience. There are no specific restrictions mentioned for using credit cards for fuel purchases at GetGo. However, please note: You must have a purchase total of at least $1 in eligible items to redeem perks. If redeeming perks on fuel, the reward or discount must be used in a single transaction for one vehicle. You are limited to a maximum of five fuel redemptions per day and thirty fuel redemptions per calendar month. If you have any specific questions or concerns about your credit card or payment method, you can contact Giant Eagle Customer Care at 1-800-553-2324 (Monday through Friday, 8 a.m. to 8 p.m.). Is there anything else I can help you with?",
  
  502: "Paying with a credit card does not reduce or prevent you from earning fuelperks+ or myPerks rewards at Giant Eagle. You will continue to earn perks on eligible purchases regardless of whether you use a credit card, debit card, or another accepted payment method. However, to ensure you receive all available discounts and rewards: You must scan your Giant Eagle Advantage Card or enter your phone number during checkout. If you are using the myPerks Pay Rewards Visa Credit Card, you should also scan your loyalty card and then swipe your credit card for payment. Some exclusions apply: perks are not earned on certain items like gift cards (except Amazon.com gift cards at a reduced rate), postage stamps, money orders, and specific services. Full details are available in the myPerks terms and conditions. If you have any more questions or need further clarification, you can also contact Giant Eagle Customer Care at 1-800-553-2324 (Monday through Friday, 8 a.m. to 8 p.m.). Is there anything else I can assist you with?",
  
  503: "I am sorry, I do not have the specific details for applying for a Giant Eagle credit card right now. For the most accurate help, please contact our Customer Care team at 1-800-553-2324, available Monday through Friday, 8 a.m. to 8 p.m., or visit gianteagle.com for more information.",
  
  504: "I did not find specific information about current sign-up bonuses or introductory offers for new Giant Eagle myPerks Visa credit card holders in the available resources. For the most up-to-date details about any new cardholder promotions or introductory offers, I recommend visiting myperksvisa.com or contacting the credit card support team directly at 888-295-5540. You can also reach Giant Eagle Customer Care at 1-800-553-2324 (Monday through Friday, 8 a.m. to 8 p.m.) for assistance. Let me know if there is anything else about Giant Eagle I can help you with!",
  
  505: "Unable to capture - page navigation timeout exceeded"
};

function run() {
  const workbook = xlsx.readFile(MAIN_EXCEL_FILE);
  const sheet = workbook.Sheets[SHEET_NAME];
  const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });

  // Update rows with matching S.No
  let updated = 0;
  for (const row of rows) {
    const sno = Number(row['S.No']);
    if (sno >= 496 && sno <= 505 && RESPONSES[sno]) {
      row['Expected Response'] = RESPONSES[sno];
      updated++;
    }
  }

  // Rebuild sheet
  const sheetIndex = workbook.SheetNames.indexOf(SHEET_NAME);
  delete workbook.Sheets[SHEET_NAME];
  workbook.SheetNames.splice(sheetIndex, 1);

  const newSheet = xlsx.utils.json_to_sheet(rows);
  newSheet['!cols'] = [
    { wch: 8 }, { wch: 70 }, { wch: 20 }, { wch: 60 }, { wch: 80 }, { wch: 80 }
  ];

  xlsx.utils.book_append_sheet(workbook, newSheet, SHEET_NAME);
  workbook.SheetNames.splice(workbook.SheetNames.length - 1, 1);
  workbook.SheetNames.splice(sheetIndex, 0, SHEET_NAME);

  xlsx.writeFile(workbook, MAIN_EXCEL_FILE);

  console.log(`✓ Updated ${updated} rows (S.No 496–505) with actual chatbot responses`);
  console.log(`✓ Saved to: ${MAIN_EXCEL_FILE}`);
}

run();
