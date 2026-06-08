const { OpenAI } = require('openai');
require('dotenv').config();

const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
const apiKey = process.env.AZURE_OPENAI_KEY;
const deploymentName = process.env.AZURE_OPENAI_DEPLOYMENT || process.env.AZURE_OPENAI_MODEL || 'gpt-4';
const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '2024-02-15-preview';

let client = null;
let aiMatchingEnabled = false;

/**
 * Initialize Azure OpenAI client
 */
function initializeAIClient() {
  if (!endpoint || !apiKey) {
    console.log('⚠️  Azure OpenAI credentials not found. Using fallback text matching.');
    aiMatchingEnabled = false;
    return false;
  }

  try {
    // Configure OpenAI client for Azure
    client = new OpenAI({
      apiKey: apiKey,
      baseURL: `${endpoint.replace(/\/$/, '')}/openai/deployments/${deploymentName}`,
      defaultQuery: { 'api-version': apiVersion },
      defaultHeaders: { 'api-key': apiKey }
    });
    aiMatchingEnabled = true;
    console.log('✓ Azure OpenAI client initialized for semantic matching');
    return true;
  } catch (error) {
    console.error('⚠️  Failed to initialize Azure OpenAI client:', error.message);
    aiMatchingEnabled = false;
    return false;
  }
}

/**
 * Use AI to compare expected and actual responses
 * Returns a match percentage (0-100)
 */
async function getSemanticMatchPercentage(expectedResponse, actualResponse) {
  if (!aiMatchingEnabled || !client) {
    console.log('⚠️  AI matching not available, using fallback');
    return null;
  }

  const prompt = `You are an expert at comparing chatbot responses for semantic similarity. 
Your task is to compare an expected response with an actual response and provide a match percentage.

Instructions:
1. Compare the semantic meaning, intent, and key information between the two responses
2. Consider that responses can be worded differently but convey the same information
3. Provide a match percentage from 0 to 100 where:
   - 100% = Responses are semantically identical
   - 80-99% = Responses convey the same core information with minor differences
   - 60-79% = Responses are somewhat similar but have notable differences
   - 40-59% = Responses are partially similar but miss key information
   - 0-39% = Responses are different or unrelated

Expected Response:
"""
${expectedResponse}
"""

Actual Response:
"""
${actualResponse}
"""

Respond with ONLY a JSON object in this exact format:
{
  "matchPercentage": <number between 0-100>,
  "reasoning": "<brief explanation of the match>"
}`;

  try {
    const messages = [
      { role: 'system', content: 'You are a helpful assistant that compares text responses and returns match percentages in JSON format.' },
      { role: 'user', content: prompt }
    ];

    const result = await client.chat.completions.create({
      messages: messages,
      temperature: 0.1,
      max_completion_tokens: 500,
      top_p: 0.95
    });

    if (!result.choices || result.choices.length === 0) {
      console.error('⚠️  No response from Azure OpenAI');
      return null;
    }

    const content = result.choices[0].message.content.trim();
    
    // Try to extract JSON from the response
    let jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('⚠️  Could not extract JSON from AI response:', content);
      return null;
    }

    const matchResult = JSON.parse(jsonMatch[0]);
    
    if (typeof matchResult.matchPercentage !== 'number') {
      console.error('⚠️  Invalid match percentage in response:', matchResult);
      return null;
    }

    return {
      percentage: Math.max(0, Math.min(100, matchResult.matchPercentage)),
      reasoning: matchResult.reasoning || 'No reasoning provided'
    };

  } catch (error) {
    const isDeployment404 = error?.status === 404 || String(error?.message || '').includes('deployment for this resource does not exist');

    if (isDeployment404) {
      console.error(
        `⚠️  Azure OpenAI deployment not found. Set AZURE_OPENAI_DEPLOYMENT (or AZURE_OPENAI_MODEL) to an existing deployment name. Current value: "${deploymentName}"`
      );
    }

    console.error('⚠️  Error calling Azure OpenAI:', error.message);
    return null;
  }
}

/**
 * Fallback text-based matching (when AI is not available)
 */
function getFallbackMatchPercentage(expectedResponse, actualResponse) {
  const normalize = (text) => String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  
  const expectedNorm = normalize(expectedResponse);
  const actualNorm = normalize(actualResponse);

  // Check for exact substring match
  if (actualNorm.includes(expectedNorm) || expectedNorm.includes(actualNorm)) {
    return { percentage: 90, reasoning: 'Substring match found' };
  }

  // Token-based overlap
  const tokenize = (text) => {
    return text
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length > 2);
  };

  const expectedTokens = new Set(tokenize(expectedNorm));
  const actualTokens = new Set(tokenize(actualNorm));

  if (expectedTokens.size === 0 || actualTokens.size === 0) {
    return { percentage: 0, reasoning: 'No valid tokens found' };
  }

  let intersection = 0;
  for (const token of expectedTokens) {
    if (actualTokens.has(token)) intersection += 1;
  }

  const percentage = Math.round((intersection / expectedTokens.size) * 100);
  return { 
    percentage, 
    reasoning: `Token overlap: ${intersection}/${expectedTokens.size} tokens matched`
  };
}

/**
 * Main function to compare responses with AI or fallback
 * @param {string} expectedResponse - The expected response
 * @param {string} actualResponse - The actual chatbot response
 * @param {number} threshold - Match threshold percentage (default: 50)
 * @returns {Object} - { pass: boolean, percentage: number, reasoning: string }
 */
async function compareResponses(expectedResponse, actualResponse, threshold = 50) {
  if (!expectedResponse || !actualResponse) {
    return {
      pass: false,
      percentage: 0,
      reasoning: 'Missing expected or actual response',
      method: 'validation'
    };
  }

  let matchResult;
  let method;

  // Try AI-based matching first
  if (aiMatchingEnabled) {
    matchResult = await getSemanticMatchPercentage(expectedResponse, actualResponse);
    method = 'AI (Azure OpenAI)';
  }

  // Fallback to text-based matching if AI fails or is unavailable
  if (!matchResult) {
    matchResult = getFallbackMatchPercentage(expectedResponse, actualResponse);
    method = 'Fallback (Token Matching)';
  }

  const pass = matchResult.percentage >= threshold;

  return {
    pass,
    percentage: matchResult.percentage,
    reasoning: matchResult.reasoning,
    method,
    threshold
  };
}

module.exports = {
  initializeAIClient,
  compareResponses,
  isAIEnabled: () => aiMatchingEnabled
};
