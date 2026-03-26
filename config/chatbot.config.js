module.exports = {
  baseUrl: process.env.CHATBOT_BASE_URL || 'https://wa-chatbotai-d501.azurewebsites.net/',
  excelFile: process.env.EXCEL_FILE || 'GE Chat Bot_Test Scenarios.xlsx',

  ui: {
    chatOpenButtonXPath: "//button[contains(@class,'sc')]",
    inputXPath: "//input[@type='text']",
    sendButtonXPath: "//button[@data-testid='sendButton']",
    botMessageXPath: "//div[@type='bot']/div[@type='bot'][not(.//img)]",

    inputSelector: 'textarea, input[type="text"], [contenteditable="true"]',
    sendButtonSelector: [
      'button:has-text("Send")',
      'button[type="submit"]',
      '[aria-label*="send" i]',
      '[data-testid*="send" i]'
    ].join(', '),

    userMessageSelector: [
      '[data-testid*="user" i]',
      '.user-message',
      '.message.user',
      '.chat-message.user'
    ].join(', '),

    botMessageSelector: [
      '[data-testid*="bot" i]',
      '.bot-message',
      '.message.bot',
      '.chat-message.bot',
      '.response',
      '.assistant-message'
    ].join(', ')
  },

  waits: {
    postSendMs: 800,
    responsePollMs: 1000,
    responseTimeoutMs: 30000
  }
};
