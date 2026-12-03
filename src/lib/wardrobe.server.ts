import { streamResponse } from "@lovable.dev/ai-gateway";

const CATEGORIES = ["top", "bottom", "dress", "shoes", "outerwear"] as const;
export type Detected = { category: (typeof CATEGORIES)[number]; colour: string };

export async function detectItem(imageUrl: string): Promise<Detected> {
  const stream = await streamResponse({
    model: "openai/gpt-6.1-sol",
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: "Look at this clothing item. Classify its category as one of: top, bottom, dress, shoes, outerwear. Name its main colour in one or two plain lowercase words (e.g. navy, cream, olive green).",
          },
          { type: "input_image", image_url: imageUrl, detail: "low" },
        ],
      },
    ],
    text: {
      format: {
        type: "json_schema",
        name: "clothing_item",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["category", "colour"],
          properties: {
            category: { type: "string", enum: [...CATEGORIES] },
            colour: { type: "string" },
          },
        },
      },
    },
  });
  let text = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") text += ev.delta;
  }
  const parsed = JSON.parse(text) as Partial<Detected>;
  const category = CATEGORIES.find((c) => c === parsed.category) ?? "top";
  const colour = (parsed.colour ?? "unknown").toLowerCase().slice(0, 40);
  return { category, colour };
}

// Stored owner id is a hash of the device key, so the raw key never sits in the database.
export async function ownerHash(key: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`styled:${key}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
