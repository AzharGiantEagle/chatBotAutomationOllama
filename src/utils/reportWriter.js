const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function toCsvValue(value) {
  const text = String(value ?? '');
  if (text.includes(',') || text.includes('"') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

async function writeExcelReport(results, filePath) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Results');

  worksheet.columns = [
    { header: 'Query', key: 'query', width: 40 },
    { header: 'Expected Response', key: 'expectedResponse', width: 50 },
    { header: 'Actual Response', key: 'actualResponse', width: 50 },
    { header: 'Match %', key: 'matchPercentage', width: 12 },
    { header: 'Result', key: 'result', width: 14 }
  ];

  worksheet.getRow(1).font = { bold: true };

  for (const row of results) {
    const expectedResponse = Array.isArray(row.expectedResponses)
      ? (row.expectedResponses[0] || '')
      : (row.expectedResponses || '');
    const resultText = row.pass ? 'Pass' : 'Fail';

    const addedRow = worksheet.addRow({
      query: row.query || '',
      expectedResponse,
      actualResponse: row.actualResponse || '',
      matchPercentage: row.percentage || 0,
      result: resultText
    });

    const resultCell = addedRow.getCell('result');
    resultCell.font = {
      color: { argb: row.pass ? 'FF008000' : 'FFFF0000' },
      bold: true
    };
  }

  await workbook.xlsx.writeFile(filePath);
}

async function writeScenarioResults(suiteName, results, options = {}) {
  const reportsDir = path.resolve(process.cwd(), 'reports');
  ensureDir(reportsDir);

  const timestamp = new Date().toISOString().replace(/[.:]/g, '-');
  const useConsolidatedFiles = Boolean(options.consolidated);
  const jsonPath = useConsolidatedFiles
    ? path.join(reportsDir, `${suiteName}.json`)
    : path.join(reportsDir, `${suiteName}-${timestamp}.json`);
  const csvPath = useConsolidatedFiles
    ? path.join(reportsDir, `${suiteName}.csv`)
    : path.join(reportsDir, `${suiteName}-${timestamp}.csv`);

  fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2), 'utf-8');

  const headers = [
    'scenarioId',
    'scenarioType',
    'caseName',
    'query',
    'expectedResponses',
    'actualResponse',
    'pass',
    'matchPercentage',
    'matchMethod',
    'reason',
    'timestamp'
  ];

  const lines = [headers.join(',')];
  for (const row of results) {
    const record = [
      row.scenarioId,
      row.scenarioType,
      row.caseName,
      row.query,
      Array.isArray(row.expectedResponses) ? row.expectedResponses.join(' | ') : row.expectedResponses,
      row.actualResponse,
      row.pass,
      row.percentage || 0,
      row.matchMethod || 'legacy',
      row.reason,
      row.timestamp
    ].map(toCsvValue);

    lines.push(record.join(','));
  }

  fs.writeFileSync(csvPath, `${lines.join('\n')}\n`, 'utf-8');

  let excelPath = null;
  if (options.generateExcelReport) {
    const excelDirName = options.excelReportDirName || 'ExcelReport_reactapp';
    const excelFileName = options.excelFileName || 'excelreport_reactapp.xlsx';
    const excelDir = path.resolve(process.cwd(), 'reports', excelDirName);
    ensureDir(excelDir);
    excelPath = useConsolidatedFiles
      ? path.join(excelDir, excelFileName)
      : path.join(excelDir, `${path.basename(excelFileName, '.xlsx')}-${timestamp}.xlsx`);
    await writeExcelReport(results, excelPath);
  }

  return { jsonPath, csvPath, excelPath };
}

module.exports = {
  writeScenarioResults
};
