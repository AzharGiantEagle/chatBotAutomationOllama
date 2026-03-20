const fs = require('fs');
const path = require('path');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function sanitizeFileName(value) {
  return String(value ?? '')
    .replace(/[^a-z0-9-_ ]/gi, '')
    .replace(/\s+/g, '-')
    .slice(0, 120);
}

async function captureFailureScreenshot(page, testInfo, suiteName) {
  if (!page || page.isClosed()) return;

  const reportsDir = path.resolve(process.cwd(), 'reports', 'failure-screenshots');
  ensureDir(reportsDir);

  const timestamp = new Date().toISOString().replace(/[.:]/g, '-');
  const title = sanitizeFileName(testInfo.title || 'untitled-test');
  const fileName = `${suiteName}-${timestamp}-${title}-retry${testInfo.retry}.png`;
  const targetPath = path.join(reportsDir, fileName);

  await page.screenshot({ path: targetPath, fullPage: true });
  await testInfo.attach('failure-screenshot-report-copy', {
    path: targetPath,
    contentType: 'image/png'
  });
}

module.exports = {
  captureFailureScreenshot
};
