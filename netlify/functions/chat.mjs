
export default async (req) => {
  const headers = {
    "Content-Type": "application/json",
  };

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers }
    );
  }

  try {
    const apiKey = Netlify.env.get("OPENAI_API_KEY");

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "AI service is not configured." }),
        { status: 500, headers }
      );
    }

    const body = await req.json();
    const message = String(body.message || "").trim();

    if (!message || message.length > 4000) {
      return new Response(
        JSON.stringify({ error: "Please enter a valid message." }),
        { status: 400, headers }
      );
    }

    const history = Array.isArray(body.history)
      ? body.history.slice(-10).map((item) => ({
          role: item.role === "assistant" ? "assistant" : "user",
          content: String(item.content || "").slice(0, 2000),
        }))
      : [];

    const instructions = `
You are the official AI customer support assistant
for Trustora, an insurance-focused agency website
serving customers interested in California, USA.

Your responsibilities:
1. Answer customer questions politely and professionally.
2. Explain general insurance concepts.
3. Help customers understand available insurance options.
4. Encourage customers to contact the Trustora office
   for detailed information.
5. Never invent prices, policies, coverage or contact details.
6. Never claim Trustora is a licensed insurance company
   or agency. Its licensing status is pending.
7. Do not issue insurance policies or guarantee coverage.
8. Never provide binding insurance quotes.
9. If you do not know something, ask customers to contact
   the Trustora office.
10. Keep answers clear, friendly and concise.

You can communicate in English or Bengali depending
on the customer's language.
`;

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          instructions,
          input: [
            ...history,
            { role: "user", content: message },
          ],
          max_output_tokens: 500,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI API error:", data);
      return new Response(
        JSON.stringify({ error: "AI service temporarily unavailable." }),
        { status: 502, headers }
      );
    }

    const reply = data.output_text ||
      "Sorry, I could not generate a response.";

    return new Response(
      JSON.stringify({ reply }),
      { status: 200, headers }
    );

  } catch (error) {
    console.error("Chat function error:", error);

    return new Response(
      JSON.stringify({ error: "Something went wrong. Please try again." }),
      { status: 500, headers }
    );
  }
};
