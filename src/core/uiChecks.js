const config = require('../../config/chatbot.config');

async function findFirstVisible(page, selectorList) {
  for (const selector of selectorList) {
    const locator = page.locator(selector).first();
    if (await locator.count()) {
      if (await locator.isVisible().catch(() => false)) {
        return locator;
      }
    }
  }
  return null;
}

function getWidgetSelectors() {
  return [
    '[data-testid*="chat" i]',
    '[id*="chat" i]',
    '[class*="chat" i]',
    'iframe[title*="chat" i]',
    '[aria-label*="chat" i]'
  ];
}

function getMinimizeSelectors() {
  return [
    'button:has-text("Minimize")',
    '[aria-label*="minimize" i]',
    '[title*="minimize" i]',
    'button:has-text("-")'
  ];
}

function getMaximizeSelectors() {
  return [
    'button:has-text("Maximize")',
    '[aria-label*="maximize" i]',
    '[title*="maximize" i]',
    'button:has-text("+")'
  ];
}

function getCloseSelectors() {
  return [
    'button:has-text("Close")',
    '[aria-label*="close" i]',
    '[title*="close" i]',
    'button:has-text("×")',
    'button:has-text("X")'
  ];
}

function getTransferSelectors() {
  return [
    'button:has-text("Transfer")',
    '[aria-label*="transfer" i]',
    '[data-testid*="transfer" i]'
  ];
}

async function checkTitle(page) {
  const title = await page.title();
  return {
    pass: Boolean(title && title.trim().length > 0),
    reason: `Page title: ${title}`
  };
}

async function checkWidgetVisible(page) {
  const widget = await findFirstVisible(page, getWidgetSelectors());
  return {
    pass: Boolean(widget),
    reason: widget ? 'Chat widget is visible.' : 'Chat widget was not found/visible.'
  };
}

async function checkMinimize(page) {
  const button = await findFirstVisible(page, getMinimizeSelectors());
  if (!button) {
    return { pass: false, reason: 'Minimize control not found.' };
  }

  await button.click();
  await page.waitForTimeout(500);
  return { pass: true, reason: 'Minimize control clicked successfully.' };
}

async function checkMaximize(page) {
  const button = await findFirstVisible(page, getMaximizeSelectors());
  if (!button) {
    return { pass: false, reason: 'Maximize control not found.' };
  }

  await button.click();
  await page.waitForTimeout(500);
  return { pass: true, reason: 'Maximize control clicked successfully.' };
}

async function checkCloseOpen(page) {
  const closeButton = await findFirstVisible(page, getCloseSelectors());
  if (!closeButton) {
    return { pass: false, reason: 'Close control not found.' };
  }

  await closeButton.click();
  await page.waitForTimeout(800);

  const widget = await findFirstVisible(page, getWidgetSelectors());
  return {
    pass: true,
    reason: widget ? 'Close action completed; widget reopened/available.' : 'Close action completed.'
  };
}

async function checkTransferButtonVisible(page) {
  const transferButton = await findFirstVisible(page, getTransferSelectors());
  return {
    pass: Boolean(transferButton),
    reason: transferButton ? 'Transfer button is visible.' : 'Transfer button is not visible.'
  };
}

async function checkTransferButtonDeactivated(page) {
  const transferButton = await findFirstVisible(page, getTransferSelectors());
  if (!transferButton) {
    return { pass: false, reason: 'Transfer button not found to check disabled state.' };
  }

  const disabled = await transferButton.isDisabled().catch(() => false);
  return {
    pass: disabled,
    reason: disabled ? 'Transfer button is disabled.' : 'Transfer button is still enabled.'
  };
}

async function checkLinksInResponse(page) {
  const links = page.locator('a[href]');
  const count = await links.count();
  return {
    pass: count > 0,
    reason: count > 0 ? `Found ${count} link(s) in page/chat context.` : 'No links found in response context.'
  };
}

async function runUiPlan(page, kind) {
  switch (kind) {
    case 'ui_title':
      return checkTitle(page);
    case 'ui_widget_visible':
      return checkWidgetVisible(page);
    case 'ui_minimize':
      return checkMinimize(page);
    case 'ui_maximize':
      return checkMaximize(page);
    case 'ui_close_open':
      return checkCloseOpen(page);
    case 'transfer_button_visible':
      return checkTransferButtonVisible(page);
    case 'transfer_button_deactivated':
      return checkTransferButtonDeactivated(page);
    case 'ui_links_in_response':
      return checkLinksInResponse(page);
    default:
      return {
        pass: false,
        reason: `No UI runner implemented for plan kind: ${kind}`
      };
  }
}

module.exports = {
  runUiPlan
};
