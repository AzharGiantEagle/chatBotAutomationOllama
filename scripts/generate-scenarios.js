const path = require('path');
const fs = require('fs');
const xlsx = require('xlsx');
const config = require('../config/chatbot.config');

const EXCEL_FILE_PATH = path.resolve(process.cwd(), config.excelFile);

/**
 * Load Query & Response data from the Excel file
 */
function loadQueryResponseData() {
  if (!fs.existsSync(EXCEL_FILE_PATH)) {
    throw new Error(`Excel file not found: ${EXCEL_FILE_PATH}`);
  }

  const workbook = xlsx.readFile(EXCEL_FILE_PATH);
  const sheet = workbook.Sheets['Query & Response'];
  
  if (!sheet) {
    throw new Error('Query & Response sheet not found');
  }

  return xlsx.utils.sheet_to_json(sheet, { defval: '' });
}

/**
 * Generate scenario variations based on query/response pairs
 */
function generateScenarios(queryResponsePairs, targetCount = 200) {
  const scenarios = [];
  const scenarioTypes = [
    'Verify exact response',
    'Check response contains key information',
    'Validate response time',
    'Check for proper formatting',
    'Verify no error messages',
    'Check spelling variations',
    'Validate case-insensitive matching',
    'Test with trailing spaces',
    'Verify partial query matching',
    'Check multiple query attempts'
  ];

  const testConditions = [
    'with normal input',
    'with uppercase query',
    'with lowercase query',
    'with leading/trailing spaces',
    'with multiple spaces',
    'with punctuation marks',
    'without punctuation',
    'with typos corrected',
    'on first attempt',
    'after retry'
  ];

  let scenarioId = 1;

  // Generate scenarios by combining queries with different test types and conditions
  for (let i = 0; i < targetCount && queryResponsePairs.length > 0; i++) {
    const pairIndex = i % queryResponsePairs.length;
    const pair = queryResponsePairs[pairIndex];
    
    const query = String(pair.Query || pair.query || pair.Question || pair.question || '').trim();
    const response = String(pair.Response || pair.response || pair.Answer || pair.answer || '').trim();

    if (!query || !response) continue;

    // Cycle through scenario types and conditions to create variations
    const scenarioType = scenarioTypes[Math.floor(i / queryResponsePairs.length) % scenarioTypes.length];
    const testCondition = testConditions[i % testConditions.length];

    let description = '';
    let notes = '';

    // Create different types of test scenarios
    const variationType = i % 4;
    
    switch(variationType) {
      case 0:
        // Direct validation
        description = `${scenarioType}: "${query.substring(0, 50)}${query.length > 50 ? '...' : ''}"`;
        notes = `Expected response should contain: "${response.substring(0, 80)}${response.length > 80 ? '...' : ''}"`;
        break;
      
      case 1:
        // With test condition
        description = `Validate chatbot response for query about "${query.substring(0, 40)}${query.length > 40 ? '...' : ''}" ${testCondition}`;
        notes = `Query: "${query}" | Expected: Response contains relevant information`;
        break;
      
      case 2:
        // Response validation focus
        description = `Check if chatbot provides accurate response ${testCondition} for: "${query.substring(0, 45)}${query.length > 45 ? '...' : ''}"`;
        notes = `Verify response accuracy and completeness`;
        break;
      
      case 3:
        // Comprehensive check
        description = `End-to-end validation: User asks "${query.substring(0, 40)}${query.length > 40 ? '...' : ''}" and receives appropriate response`;
        notes = `Full cycle test including UI interaction and response validation`;
        break;
    }

    scenarios.push({
      'S.No': scenarioId++,
      'Test Case Description': description,
      'Status': 'Ready for Execution',
      'Notes/Comments': notes,
      'Query': query,
      'Expected Response': response
    });
  }

  return scenarios.slice(0, targetCount);
}

/**
 * Write generated scenarios to a new sheet in the Excel file
 */
function writeGeneratedScenarios(scenarios) {
  console.log(`Reading workbook from: ${EXCEL_FILE_PATH}`);
  const workbook = xlsx.readFile(EXCEL_FILE_PATH);
  
  // Create new sheet with generated scenarios
  const newSheetName = 'Generated Test Scenarios';
  
  // Remove the sheet if it already exists
  if (workbook.Sheets[newSheetName]) {
    delete workbook.Sheets[newSheetName];
    const sheetIndex = workbook.SheetNames.indexOf(newSheetName);
    if (sheetIndex > -1) {
      workbook.SheetNames.splice(sheetIndex, 1);
    }
    console.log(`Removed existing "${newSheetName}" sheet`);
  }
  
  // Convert scenarios to worksheet
  const worksheet = xlsx.utils.json_to_sheet(scenarios);
  
  // Set column widths for better readability
  worksheet['!cols'] = [
    { wch: 8 },   // S.No
    { wch: 70 },  // Test Case Description
    { wch: 20 },  // Status
    { wch: 60 },  // Notes/Comments
    { wch: 50 },  // Query
    { wch: 60 }   // Expected Response
  ];
  
  // Add the worksheet to the workbook
  xlsx.utils.book_append_sheet(workbook, worksheet, newSheetName);
  
  // Write the workbook back to file
  xlsx.writeFile(workbook, EXCEL_FILE_PATH);
  console.log(`✓ Successfully wrote ${scenarios.length} scenarios to "${newSheetName}" sheet`);
}

/**
 * Main execution function
 */
async function main() {
  try {
    console.log('='.repeat(60));
    console.log('Scenario Generator - Chatbot Test Automation');
    console.log('='.repeat(60));
    console.log();
    
    console.log('Step 1: Loading Query & Response data...');
    const queryResponsePairs = loadQueryResponseData();
    console.log(`✓ Loaded ${queryResponsePairs.length} query-response pairs`);
    console.log();
    
    if (queryResponsePairs.length === 0) {
      throw new Error('No query-response pairs found in the Excel file');
    }
    
    console.log('Step 2: Generating 200 test scenarios...');
    const scenarios = generateScenarios(queryResponsePairs, 200);
    console.log(`✓ Generated ${scenarios.length} unique test scenarios`);
    console.log();
    
    console.log('Step 3: Writing scenarios to Excel file...');
    writeGeneratedScenarios(scenarios);
    console.log();
    
    console.log('='.repeat(60));
    console.log('✓ Process completed successfully!');
    console.log('='.repeat(60));
    console.log();
    console.log(`The generated scenarios have been added to the sheet:`);
    console.log(`"Generated Test Scenarios" in ${config.excelFile}`);
    console.log();
    
    // Display summary statistics
    console.log('Summary:');
    console.log(`  - Total scenarios generated: ${scenarios.length}`);
    console.log(`  - Based on ${queryResponsePairs.length} query-response pairs`);
    console.log(`  - Status: All set to "Ready for Execution"`);
    console.log();
    
  } catch (error) {
    console.error('✗ Error:', error.message);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main();
}

module.exports = { generateScenarios, loadQueryResponseData, writeGeneratedScenarios };
