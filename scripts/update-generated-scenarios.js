const path = require('path');
const fs = require('fs');
const xlsx = require('xlsx');
const config = require('../config/chatbot.config');

const MAIN_EXCEL_FILE = path.resolve(process.cwd(), config.excelFile);
const EVALUATIONS_FILE = path.resolve(process.cwd(), 'testdata/Final_Chatbot_Evaluations.xlsx');

/**
 * Load Question & Answer data from Final_Chatbot_Evaluations.xlsx
 */
function loadEvaluationData() {
  if (!fs.existsSync(EVALUATIONS_FILE)) {
    throw new Error(`Evaluations file not found: ${EVALUATIONS_FILE}`);
  }

  console.log('Reading Final_Chatbot_Evaluations.xlsx...');
  const workbook = xlsx.readFile(EVALUATIONS_FILE);
  
  console.log('Available sheets:', workbook.SheetNames.join(', '));
  
  const sheet = workbook.Sheets['raw_data'];
  if (!sheet) {
    throw new Error('raw_data sheet not found. Available sheets: ' + workbook.SheetNames.join(', '));
  }

  // The raw_data sheet has headers in row 3 (index 2), skip first 2 rows
  const rows = xlsx.utils.sheet_to_json(sheet, { defval: '', range: 2 });
  console.log(`✓ Loaded ${rows.length} rows from raw_data sheet`);
  
  return rows;
}

/**
 * Extract Question-Answer pairs from evaluation data
 */
function extractQAPairs(rows) {
  const pairs = [];
  
  for (const row of rows) {
    // The columns are 'Question' and 'Answer' based on the raw_data sheet structure
    const question = String(row.Question || row.question || '').trim();
    const answer = String(row.Answer || row.answer || '').trim();
    
    if (!question || !answer) continue;
    
    pairs.push({
      query: question,
      expectedResponse: answer
    });
  }
  
  console.log(`✓ Extracted ${pairs.length} valid Question-Answer pairs`);
  return pairs;
}

/**
 * Load existing Generated Test Scenarios
 */
function loadExistingScenarios() {
  if (!fs.existsSync(MAIN_EXCEL_FILE)) {
    throw new Error(`Main Excel file not found: ${MAIN_EXCEL_FILE}`);
  }

  const workbook = xlsx.readFile(MAIN_EXCEL_FILE);
  const sheet = workbook.Sheets['Generated Test Scenarios'];
  
  if (!sheet) {
    return [];
  }

  const scenarios = xlsx.utils.sheet_to_json(sheet, { defval: '' });
  console.log(`✓ Found ${scenarios.length} existing scenarios`);
  return scenarios;
}

/**
 * Generate additional scenarios from evaluation Q&A pairs
 */
function generateAdditionalScenarios(qaPairs, startingId, targetTotal = 300) {
  const scenarios = [];
  const scenarioTypes = [
    'Verify chatbot response accuracy for',
    'Validate response correctness for',
    'Check if chatbot provides accurate answer to',
    'Test chatbot understanding of',
    'Validate chatbot handles query',
    'Verify appropriate response for',
    'Check response quality for',
    'Test end-to-end flow for',
    'Validate chatbot provides relevant answer to',
    'Verify chatbot correctly responds to'
  ];

  let scenarioId = startingId;

  for (let i = 0; i < qaPairs.length && scenarios.length < targetTotal; i++) {
    const pair = qaPairs[i];
    const scenarioType = scenarioTypes[i % scenarioTypes.length];
    
    const queryPreview = pair.query.substring(0, 55);
    const description = `${scenarioType}: "${queryPreview}${pair.query.length > 55 ? '...' : ''}"`;
    
    scenarios.push({
      'S.No': scenarioId++,
      'Test Case Description': description,
      'Status': 'Ready for Execution',
      'Notes/Comments': `Validation scenario from evaluation data - Query: "${pair.query.substring(0, 60)}${pair.query.length > 60 ? '...' : ''}"`,
      'Query': pair.query,
      'Expected Response': pair.expectedResponse
    });
  }

  return scenarios;
}

/**
 * Merge and write all scenarios to the Generated Test Scenarios sheet
 */
function updateGeneratedScenarios(existingScenarios, newScenarios) {
  console.log(`\nMerging scenarios...`);
  console.log(`  - Existing: ${existingScenarios.length}`);
  console.log(`  - New: ${newScenarios.length}`);
  
  const allScenarios = [...existingScenarios, ...newScenarios];
  
  // Renumber all scenarios
  allScenarios.forEach((scenario, index) => {
    scenario['S.No'] = index + 1;
  });
  
  console.log(`  - Total: ${allScenarios.length}`);

  // Read the workbook
  const workbook = xlsx.readFile(MAIN_EXCEL_FILE);
  
  // Remove existing Generated Test Scenarios sheet
  const sheetName = 'Generated Test Scenarios';
  if (workbook.Sheets[sheetName]) {
    delete workbook.Sheets[sheetName];
    const sheetIndex = workbook.SheetNames.indexOf(sheetName);
    if (sheetIndex > -1) {
      workbook.SheetNames.splice(sheetIndex, 1);
    }
  }
  
  // Create new worksheet with all scenarios
  const worksheet = xlsx.utils.json_to_sheet(allScenarios);
  
  // Set column widths
  worksheet['!cols'] = [
    { wch: 8 },   // S.No
    { wch: 70 },  // Test Case Description
    { wch: 20 },  // Status
    { wch: 60 },  // Notes/Comments
    { wch: 50 },  // Query
    { wch: 60 }   // Expected Response
  ];
  
  // Add the worksheet to the workbook
  xlsx.utils.book_append_sheet(workbook, worksheet, sheetName);
  
  // Write back to file
  xlsx.writeFile(workbook, MAIN_EXCEL_FILE);
  console.log(`\n✓ Successfully updated "${sheetName}" sheet with ${allScenarios.length} scenarios`);
  
  return allScenarios.length;
}

/**
 * Main execution function
 */
async function main() {
  try {
    console.log('='.repeat(70));
    console.log('Update Generated Scenarios - Add Evaluation Data');
    console.log('='.repeat(70));
    console.log();
    
    // Step 1: Load evaluation data
    console.log('Step 1: Loading evaluation data from Final_Chatbot_Evaluations.xlsx...');
    const evaluationRows = loadEvaluationData();
    console.log();
    
    // Step 2: Extract Q&A pairs
    console.log('Step 2: Extracting Question-Answer pairs...');
    const qaPairs = extractQAPairs(evaluationRows);
    console.log();
    
    if (qaPairs.length === 0) {
      console.log('⚠️  No Question-Answer pairs found in the evaluation file.');
      console.log('Please check the column names in the raw_data sheet.');
      console.log();
      
      // Show first row to debug
      if (evaluationRows.length > 0) {
        console.log('First row columns:', Object.keys(evaluationRows[0]).join(', '));
      }
      return;
    }
    
    // Step 3: Load existing scenarios
    console.log('Step 3: Loading existing Generated Test Scenarios...');
    const existingScenarios = loadExistingScenarios();
    console.log();
    
    // Step 4: Generate additional scenarios
    const neededScenarios = Math.max(300 - existingScenarios.length, qaPairs.length);
    console.log(`Step 4: Generating ${neededScenarios} additional scenarios...`);
    const startingId = existingScenarios.length + 1;
    const newScenarios = generateAdditionalScenarios(qaPairs, startingId, neededScenarios);
    console.log(`✓ Generated ${newScenarios.length} new scenarios`);
    console.log();
    
    // Step 5: Update the Excel file
    console.log('Step 5: Updating Generated Test Scenarios sheet...');
    const totalScenarios = updateGeneratedScenarios(existingScenarios, newScenarios);
    console.log();
    
    console.log('='.repeat(70));
    console.log('✓ Process completed successfully!');
    console.log('='.repeat(70));
    console.log();
    console.log(`Summary:`);
    console.log(`  - Previous scenarios: ${existingScenarios.length}`);
    console.log(`  - New scenarios added: ${newScenarios.length}`);
    console.log(`  - Total scenarios: ${totalScenarios}`);
    console.log(`  - Target (300+): ${totalScenarios >= 300 ? '✓ ACHIEVED' : '✗ NOT REACHED'}`);
    console.log();
    console.log(`Updated file: ${config.excelFile}`);
    console.log();
    
  } catch (error) {
    console.error('✗ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main();
}

module.exports = { loadEvaluationData, extractQAPairs, generateAdditionalScenarios };
