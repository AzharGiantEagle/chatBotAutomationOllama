module.exports = {
  baseUrl: process.env.CHATBOT_BASE_URL || 'https://wa-chatbotai-d501.azurewebsites.net/',
  excelFile: process.env.EXCEL_FILE || 'testdata/GE Chat Bot_Test Scenarios.xlsx',

  ui: {
    chatOpenButtonXPath: "//div[@id=\"ge-chat-widget\"]//button",
    chatOpenButtonSelector: '#ge-chat-widget button:has([data-testid="messageSquare"]), #ge-chat-widget button',
    inputXPath: "//div[@id=\"ge-chat-widget\"]//input[@type='text']",
    sendButtonXPath: "//button[@data-testid='sendButton']",
    botMessageXPath: "//div[@id=\"ge-chat-widget\"]//div[@type='bot'][.//p and not(.//img)]",

    inputSelector: '#ge-chat-widget textarea, #ge-chat-widget input[type="text"], #ge-chat-widget [contenteditable="true"]',
    sendButtonSelector: [
      '[aria-label*="send" i]',
      '[data-testid*="send" i]',
      'button:has-text("Send")',
      'textarea ~ button',
      'input[type="text"] ~ button'
    ].join(', '),

    userMessageSelector: [
      '[data-testid*="user" i]',
      '.user-message',
      '.message.user',
      '.chat-message.user'
    ].join(', '),

    botMessageSelector: [
      'div[type="bot"]',
      '[data-testid*="bot" i]',
      '.bot-message',
      '.message.bot',
      '.chat-message.bot',
      '.response',
      '.assistant-message',
      '[role="article"]',
      '.message:not(.user)',
      '[class*="message"]:not([class*="user"])',
      '[class*="bot"]'
    ].join(', ')
  },

  waits: {
    postSendMs: 800,
    responsePollMs: 1000,
    responseTimeoutMs: Number(process.env.CHATBOT_RESPONSE_TIMEOUT_MS || 120000)
  }
};
