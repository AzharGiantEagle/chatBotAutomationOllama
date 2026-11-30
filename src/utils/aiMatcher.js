require('dotenv').config();

const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/$/, '');
const ollamaModel = process.env.OLLAMA_MODEL || 'llama3:latest';

let aiMatchingEnabled = false;

/**
 * Check that the local Ollama server is reachable and ready to serve requests.
 */
async function initializeAIClient() {
  try {
    const response = await fetch(`${ollamaBaseUrl}/api/tags`);
    if (!response.ok) {
      throw new Error(`Ollama responded with status ${response.status}`);
    }
    aiMatchingEnabled = true;
    console.log(`✓ Ollama client initialized for semantic matching (model: ${ollamaModel})`);
    return true;
  } catch (error) {
    console.log(`⚠️  Ollama server not reachable at ${ollamaBaseUrl} (${error.message}). Using fallback text matching.`);
    aiMatchingEnabled = false;
    return false;
  }
}

/**
 * Use AI to compare expected and actual responses
 * Returns a match percentage (0-100)
 */
async function getSemanticMatchPercentage(expectedResponse, actualResponse) {
  if (!aiMatchingEnabled) {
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

    const response = await fetch(`${ollamaBaseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        messages,
        stream: false,
        format: 'json',
        options: { temperature: 0 }
      })
    });

    if (!response.ok) {
      console.error(`⚠️  Ollama request failed with status ${response.status}`);
      return null;
    }

    const result = await response.json();
    const content = result?.message?.content?.trim();

    if (!content) {
      console.error('⚠️  No response from Ollama');
      return null;
    }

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
    console.error('⚠️  Error calling Ollama:', error.message);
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
    method = `AI (Ollama: ${ollamaModel})`;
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
