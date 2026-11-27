// Netlify Function: Trustora AI educational support assistant.
export const handler = async (event) => {
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  const json = (statusCode, payload) => ({ statusCode, headers, body: JSON.stringify(payload) });

  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  if (!process.env.OPENAI_API_KEY) {
    return json(503, { error: 'AI support is not configured yet. Please contact Trustora by email.' });
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const message = String(body.message || '').trim();
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    if (!message || message.length > 1500) {
      return json(400, { error: 'Please enter a message under 1,500 characters.' });
    }

    const input = history
      .filter((item) => ['user', 'assistant'].includes(item.role) && typeof item.content === 'string')
      .map((item) => ({ role: item.role, content: item.content.slice(0, 1500) }));
    input.push({ role: 'user', content: message });

    const upstream = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4.1-mini',
        instructions: 'You are Trustora’s AI educational support assistant. Be friendly and concise. Explain general insurance terminology and how consumers can find official information. Trustora is not currently a licensed insurance company, carrier, or agency. Never provide, calculate, or promise quotes, premiums, coverage recommendations, policy applications, policy changes, claim decisions, or insurance sales. Do not collect sensitive personal information, policy numbers, medical records, payment data, Social Security numbers, passwords, or identity documents. For buying insurance, personalized advice, claims, or account-specific help, tell the visitor to contact their current insurer or a properly licensed insurance professional. For Trustora inquiries, direct them to hamimul66@gmail.com or the Contact/Support page. Clearly say you are an AI assistant, not a human or licensed agent. Do not imply Trustora has a physical office address unless supplied by the site owner.',
        input
      })
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return json(502, { error: 'AI support is temporarily unavailable. Please use the Contact page.' });
    }
    const reply = (data.output || [])
      .flatMap((item) => item.content || [])
      .filter((item) => item.type === 'output_text')
      .map((item) => item.text)
      .join('\n')
      .trim();
    return json(200, { reply: reply || 'I could not prepare a reply. Please contact us through the Contact page.' });
  } catch (error) {
    return json(500, { error: 'AI support is temporarily unavailable. Please contact us by email.' });
  }
};
