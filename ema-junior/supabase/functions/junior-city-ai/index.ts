import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const headers = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

function validMessages(value: unknown): value is Array<{ role: string; content: string }> {
  if (!Array.isArray(value) || value.length < 2 || value.length > 4) return false;
  return value.every((item) =>
    item && typeof item === "object" &&
    ["system", "user"].includes(String(item.role)) &&
    typeof item.content === "string" &&
    item.content.length > 0 && item.content.length <= 8000
  );
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  const expected = Deno.env.get("IMA_CITY_APP_KEY") ?? "";
  const supplied = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (expected.length < 32 || supplied.length !== expected.length || supplied !== expected) {
    return reply({ error: "unauthorized" }, 401);
  }

  const groqKey = Deno.env.get("GROQ_API_KEY") ?? Deno.env.get("GROG_API_KEY") ?? "";
  if (!groqKey) return reply({ error: "ai_provider_not_configured" }, 503);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "invalid_json" }, 400); }
  if (!validMessages(body.messages)) return reply({ error: "invalid_messages" }, 400);

  const userText = body.messages.filter((m) => m.role === "user").map((m) => m.content).join("\n");
  const personalData = /(?:https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\s().-]*){8,}|(?:شماره|تلفن|ایمیل|آدرس|رمز|نام و نام خانوادگی|مدرسه من|تماس))/iu;
  if (personalData.test(userText)) {
    return reply({
      id: "city-safe-filter",
      object: "chat.completion",
      choices: [{ index: 0, message: { role: "assistant", content: "{}" }, finish_reason: "stop" }],
    });
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + groqKey,
        "Content-Type": "application/json",
      },
      redirect: "error",
      signal: AbortSignal.timeout(18000),
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        messages: body.messages,
        temperature: 0.1,
        max_completion_tokens: 1100,
        reasoning_effort: "low",
        include_reasoning: false,
      }),
    });
    if (!response.ok) {
      console.error("junior-city-ai provider_status", response.status);
      return reply({ error: "ai_provider_unavailable" }, 502);
    }
    const result = await response.json();
    const message = result?.choices?.[0]?.message;
    const content = typeof message?.content === "string" ? message.content : "";
    if (!content.trim() || content.length > 12000) return reply({ error: "ai_empty_response" }, 502);
    return reply({
      id: typeof result.id === "string" ? result.id : "junior-city",
      object: "chat.completion",
      model: "openai/gpt-oss-20b",
      choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
    });
  } catch (error) {
    console.error("junior-city-ai request_failed", error instanceof Error ? error.name : "unknown");
    return reply({ error: "ai_provider_unavailable" }, 502);
  }
});
