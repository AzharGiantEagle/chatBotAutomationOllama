const { test, expect } = require('@playwright/test');

const CHATBOT_URL = 'https://wa-chatbotai-d501.azurewebsites.net/';
const ADMIN_LOGIN_URL = 'http://13.67.149.103/site_admin/user/login/(r)/L3NpdGVfYWRtaW4vLw%3D%3D';
const ADMIN_CHAT_LIST_URL = 'http://13.67.149.103/site_admin/chat/list';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

const USERNAME_XPATH = "//input[@name='Username']";
const PASSWORD_XPATH = "//input[@name='Password']";
const CHATS_CHEVRON_XPATH = "//a[@href=\"#\" and contains(text(),'Chats')]//i[contains(text(),'chevron')]";
const CHATS_LIST_XPATH = "//a[contains(text(),'Chats List')]";
const FIRST_CHAT_ROW_XPATH = "(//table[contains(@class,\"table list-links\")]//tbody//tr)[1]";
const AGENT_MESSAGE_INPUT_XPATH = "//textarea[contains(@id,'CSChatMessage') and contains(@title,'Switch')]";

const ACCEPTED_MESSAGE_XPATH = "//div//p[contains(text(),'Santosh has accepted the chat')]";
const HI_MESSAGE_XPATH = "//div//p[contains(text(),'Hi')]";

function getContexts(page) {
  return [page, ...page.frames()];
}

function getSearchTargetsFromBrowserContext(browserContext) {
  return browserContext
    .pages()
    .flatMap((page) => [page, ...page.frames()]);
}

async function findVisibleLocatorInContexts(page, selectors, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    for (const context of getContexts(page)) {
      for (const selector of selectors) {
        const locator = context.locator(selector).first();
        const count = await locator.count().catch(() => 0);
        if (!count) continue;

        const isVisible = await locator.isVisible().catch(() => false);
        if (isVisible) return locator;
      }
    }

    await page.waitForTimeout(250);
  }

  throw new Error(`Could not find a visible locator for selectors: ${selectors.join(', ')}`);
}

async function findVisibleLocatorInBrowserContext(browserContext, selectors, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    for (const context of getSearchTargetsFromBrowserContext(browserContext)) {
      for (const selector of selectors) {
        const locator = context.locator(selector).first();
        const count = await locator.count().catch(() => 0);
        if (!count) continue;

        const isVisible = await locator.isVisible().catch(() => false);
        if (isVisible) return locator;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Could not find a visible locator for selectors: ${selectors.join(', ')}`);
}

async function clickVisibleInContexts(page, selectors, timeoutMs = 30000) {
  const locator = await findVisibleLocatorInContexts(page, selectors, timeoutMs);
  await locator.scrollIntoViewIfNeeded().catch(() => {});

  try {
    await locator.click({ timeout: 5000 });
  } catch {
    await locator.click({ force: true, timeout: 5000 });
  }

  return locator;
}

async function clickVisibleInContextsIfPresent(page, selectors, timeoutMs = 5000) {
  const locator = await findVisibleLocatorInContexts(page, selectors, timeoutMs).catch(() => null);
  if (!locator) return false;

  await locator.scrollIntoViewIfNeeded().catch(() => {});
  try {
    await locator.click({ timeout: 3000 });
  } catch {
    await locator.click({ force: true, timeout: 3000 }).catch(() => {});
  }

  return true;
}

async function openAdminChatDetailsIfPresent(page) {
  const infoLink = await findVisibleLocatorInContexts(
    page,
    [
      '#sub-tabs-pending .list-chat-table tbody tr.user-online-row a.material-icons:has-text("info_outline")',
      '.card-pending .list-chat-table tbody tr:first-child a.material-icons:has-text("info_outline")',
      '#sub-tabs-active .list-chat-table tbody tr:first-child a.material-icons:has-text("info_outline")',
      '.card-active-chats .list-chat-table tbody tr:first-child a.material-icons:has-text("info_outline")'
    ],
    5000
  ).catch(() => null);

  if (!infoLink) return false;

  const href = await infoLink.getAttribute('href').catch(() => null);
  if (href) {
    const absoluteUrl = new URL(href, ADMIN_CHAT_LIST_URL).toString();
    await page.goto(absoluteUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
    return true;
  }

  await infoLink.scrollIntoViewIfNeeded().catch(() => {});
  await infoLink.click({ timeout: 3000 }).catch(() => {});
  return true;
}

async function sendMessageOnChatbot(page, message) {
  const openButton = await findVisibleLocatorInContexts(
    page,
    [
      "xpath=//button[contains(@class,'sc')]",
      '[aria-label*="chat" i]',
      '[data-testid*="chat" i]'
    ],
    12000
  ).catch(() => null);

  if (openButton) {
    await openButton.click().catch(() => {});
    await page.waitForTimeout(500);
  }

  const input = await findVisibleLocatorInContexts(page, [
    'xpath=//input[@type="text"]',
    'textarea',
    'input[type="text"]',
    '[contenteditable="true"]'
  ]);

  await input.click();
  await input.fill('');
  await input.fill(message);

  const sendButton = await findVisibleLocatorInContexts(
    page,
    [
      'button[data-testid="sendButton"]',
      'button[type="submit"]',
      'button:has-text("Send")',
      '[aria-label*="send" i]'
    ],
    4000
  ).catch(() => null);

  if (sendButton) {
    await sendButton.click();
  } else {
    await input.press('Enter');
  }
}

async function getVisibleXpathLocator(page, xpath, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const locator = page.locator(`xpath=${xpath}`);
    const count = await locator.count().catch(() => 0);

    for (let index = 0; index < count; index++) {
      const candidate = locator.nth(index);
      const isVisible = await candidate.isVisible().catch(() => false);
      if (isVisible) return candidate;
    }

    await page.waitForTimeout(250);
  }

  throw new Error(`Could not find a visible element for xpath: ${xpath}`);
}

async function getVisibleXpathLocatorInBrowserContext(browserContext, xpath, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    for (const context of getSearchTargetsFromBrowserContext(browserContext)) {
      const locator = context.locator(`xpath=${xpath}`);
      const count = await locator.count().catch(() => 0);

      for (let index = 0; index < count; index++) {
        const candidate = locator.nth(index);
        const isVisible = await candidate.isVisible().catch(() => false);
        if (isVisible) return candidate;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Could not find a visible element for xpath: ${xpath}`);
}

async function clickFirstVisibleSelectorInBrowserContext(browserContext, selectors, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    for (const context of getSearchTargetsFromBrowserContext(browserContext)) {
      for (const selector of selectors) {
        const locator = context.locator(selector).first();
        const count = await locator.count().catch(() => 0);
        if (!count) continue;

        const isVisible = await locator.isVisible().catch(() => false);
        if (!isVisible) continue;

        await locator.click().catch(() => locator.click({ force: true }).catch(() => {}));
        return true;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return false;
}

async function clickXpathWithFallback(page, xpath, timeoutMs = 30000) {
  const visible = await getVisibleXpathLocator(page, xpath, timeoutMs).catch(() => null);
  if (visible) {
    await visible.click();
    return;
  }

  const locator = page.locator(`xpath=${xpath}`);
  const count = await locator.count().catch(() => 0);
  if (!count) {
    throw new Error(`Could not find element for xpath: ${xpath}`);
  }

  await locator.first().evaluate((element) => element.click());
}

test('chathelper flow: user chat + admin accept + validate messages', async ({ browser }) => {
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD) {
    throw new Error('Missing ADMIN_USERNAME or ADMIN_PASSWORD in environment (.env)');
  }

  const chatbotContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const adminContext = await browser.newContext({ ignoreHTTPSErrors: true });

  const chatbotPage = await chatbotContext.newPage();
  await chatbotPage.goto(CHATBOT_URL, { waitUntil: 'domcontentloaded' });

  await sendMessageOnChatbot(chatbotPage, 'agent');
  await chatbotPage.waitForTimeout(10000);

  const adminPage = await adminContext.newPage();
  await adminPage.goto(ADMIN_LOGIN_URL, { waitUntil: 'domcontentloaded' });

  await adminPage.locator(`xpath=${USERNAME_XPATH}`).fill(ADMIN_USERNAME);
  await adminPage.locator(`xpath=${PASSWORD_XPATH}`).fill(ADMIN_PASSWORD);

  const signInButton = adminPage
    .locator('button[type="submit"], input[type="submit"], button:has-text("Login"), button:has-text("Sign in")')
    .first();

  if (await signInButton.count()) {
    await signInButton.click();
  } else {
    await adminPage.locator(`xpath=${PASSWORD_XPATH}`).press('Enter');
  }

  await adminPage.waitForLoadState('networkidle');
  await adminPage.goto(ADMIN_CHAT_LIST_URL, { waitUntil: 'networkidle' });

  await clickXpathWithFallback(adminPage, CHATS_CHEVRON_XPATH, 30000);

  // Click "Chats List" link (first visible match)
  await clickXpathWithFallback(adminPage, CHATS_LIST_XPATH, 60000);
  await adminPage.waitForLoadState('domcontentloaded').catch(() => {});

  const popupPromise = adminContext.waitForEvent('page', { timeout: 5000 }).catch(() => null);

  // Click first chat row
  const firstChatRow = await getVisibleXpathLocator(adminPage, FIRST_CHAT_ROW_XPATH, 30000);
  await firstChatRow.click();

  const firstRowInfoLink = firstChatRow.locator('a.material-icons:has-text("info_outline")').first();
  if (await firstRowInfoLink.count()) {
    const href = await firstRowInfoLink.getAttribute('href').catch(() => null);
    if (href) {
      const absoluteUrl = new URL(href, ADMIN_CHAT_LIST_URL).toString();
      await adminPage.goto(absoluteUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
    } else {
      await firstRowInfoLink.click().catch(() => {});
    }
  }

  const popupPage = await popupPromise;
  const targetAdminPage = popupPage || adminPage;
  await targetAdminPage.waitForLoadState('domcontentloaded').catch(() => {});

  await clickFirstVisibleSelectorInBrowserContext(
    adminContext,
    [
      'button:has-text("Accept")',
      'a:has-text("Accept")',
      'input[type="submit"][value*="Accept"]',
      'text=/^\s*Accept\s*$/i'
    ],
    10000
  );

  // Type 'hi' into the agent message input
  const agentMessageInput = await getVisibleXpathLocatorInBrowserContext(adminContext, AGENT_MESSAGE_INPUT_XPATH, 60000);
  await agentMessageInput.fill('hi');
  await agentMessageInput.press('Enter');

  await chatbotPage.bringToFront();

  await expect(chatbotPage.locator(`xpath=${ACCEPTED_MESSAGE_XPATH}`).first()).toBeVisible({ timeout: 90000 });
  await expect(chatbotPage.locator(`xpath=${HI_MESSAGE_XPATH}`).first()).toBeVisible({ timeout: 90000 });

  await adminContext.close();
  await chatbotContext.close();
});
