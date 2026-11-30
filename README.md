# Chatbot Automation Framework (Playwright + JavaScript)

Data-driven automation for:
- `HL Test Scenarios` sheet
- `Regression Scenarios` sheet
- Validation mapped through `Query & Response` sheet

Target chatbot URL:
- `https://wa-chatbotai-d501.azurewebsites.net/`

## Project Structure

- `config/chatbot.config.js` - chatbot URL, UI selectors, waits
- `src/utils/excelLoader.js` - loads Excel and maps scenario rows to expected responses
- `src/core/chatbotRunner.js` - sends queries and validates chatbot replies
- `tests/hl.spec.js` - runs all HL scenarios
- `tests/regression.spec.js` - runs all Regression scenarios
- `src/utils/reportWriter.js` - writes suite JSON/CSV reports into `reports/`

## Setup

1. Install dependencies:

```bash
npm install
npx playwright install
```

2. Create env file:

```bash
cp .env.example .env
```

3. Confirm Excel file name in `.env`:

```env
CHATBOT_BASE_URL=https://wa-chatbotai-d501.azurewebsites.net/
EXCEL_FILE=testdata/GE Chat Bot_Test Scenarios.xlsx

# Optional timeout overrides (milliseconds)
CHATBOT_RESPONSE_TIMEOUT_MS=120000
MSAGENTIC_RESPONSE_TIMEOUT_MS=120000
PLAYWRIGHT_TEST_TIMEOUT_MS=180000
```

## Validate Excel Parsing

```bash
node scripts/validate-data.js
```

## Run Tests

Run HL only:

```bash
npm run test:hl
```

Run Regression only:

```bash
npm run test:regression
```

Run all tests:

```bash
npm test
```

Open HTML report:

```bash
npm run report
```

## Notes on Sheet Mapping

The workbook is parsed using actual columns in your file:
- HL / Regression: `S.No`, `Test Case Description`, `Status`, `Notes/Comments`
- Query mapping: `Query`, `Response`

Each HL/Regression row is converted into a planned test step:
- UI validations (title/widget/minimize/maximize/close)
- Query-driven validations (matched from `Query & Response`)
- Transfer/content-filter flows
- Explicitly skipped scenarios for external systems (for example, LiveHelper admin application)

Long idle scenarios (5 or 10 minutes) are skipped by default. Run them with:

```bash
RUN_LONG_WAIT=true npm run test:hl
RUN_LONG_WAIT=true npm run test:regression
```

## Selector Tuning

If your chatbot DOM uses different element selectors, update:
- `inputSelector`
- `sendButtonSelector`
- `botMessageSelector`

in `config/chatbot.config.js`.
