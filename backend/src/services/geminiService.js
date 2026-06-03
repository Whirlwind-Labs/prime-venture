/**
 * Gemini Flash service — generates social-media report takeaways.
 * Uses GEMINI_API_KEY from env. Model defaults to gemini-2.5-flash but can be
 * overridden via GEMINI_MODEL.
 */
const axios = require('axios');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL   = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const ENDPOINT = (model) =>
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

const SYSTEM_PROMPT = `You are a social-media analytics assistant for Prime Venture Partners.
You write concise, executive-style "Key Takeaway" paragraphs for monthly reports.
Rules:
- 2 to 4 short bullet sentences, no headers, no markdown asterisks.
- Lead with the headline number, then context (vs prior period if provided), then a one-line interpretation.
- Use plain numbers (e.g. 12.5K, 297 hours, +52). Do not invent data.
- Keep total length under 600 characters.`;

async function generateTakeaway({ platform, period, currentMetrics, previousMetrics, extraContext }) {
    if (!GEMINI_API_KEY) {
        throw new Error('GEMINI_API_KEY not configured. Add it to backend/.env on the VM.');
    }

    const userPrompt = [
        `Platform: ${platform}`,
        `Reporting period: ${period?.label || 'this month'} (${period?.startDate || ''} → ${period?.endDate || ''})`,
        `Current-period metrics: ${JSON.stringify(currentMetrics || {})}`,
        previousMetrics ? `Previous-period metrics: ${JSON.stringify(previousMetrics)}` : 'Previous-period metrics: (none)',
        extraContext ? `Additional context: ${extraContext}` : '',
        '',
        'Write the Key Takeaway following the rules.'
    ].filter(Boolean).join('\n');

    const body = {
        contents: [
            { role: 'user', parts: [{ text: userPrompt }] }
        ],
        systemInstruction: { role: 'system', parts: [{ text: SYSTEM_PROMPT }] },
        generationConfig: { temperature: 0.4, maxOutputTokens: 512 }
    };

    const response = await axios.post(ENDPOINT(GEMINI_MODEL), body, {
        params: { key: GEMINI_API_KEY },
        headers: { 'Content-Type': 'application/json' },
        timeout: 30000
    });

    const candidate = response.data?.candidates?.[0];
    const text = candidate?.content?.parts?.map(p => p.text).join('\n').trim() || '';
    if (!text) {
        throw new Error('Gemini returned empty response');
    }
    return { text, model: GEMINI_MODEL };
}

module.exports = { generateTakeaway };
