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

export async function generateTryOn(person: Blob, garments: Blob[]): Promise<string> {
  const { editImageStream } = await import("@lovable.dev/ai-gateway");
  const stream = await editImageStream({
    model: "openai/gpt-image-2.5-sunburst",
    image: [person, ...garments],
    prompt:
      "The first image is a photo of a person. The other images are clothing items. Edit the first image so the person is wearing exactly these clothing items together as one outfit. Keep the person's face, identity, hair, skin, body, pose, camera angle, lighting and background exactly the same — change only the clothing. Photorealistic.",
    size: "1024x1536",
    quality: "medium",
    output_format: "jpeg",
  });
  let b64 = "";
  for await (const ev of stream) {
    if (ev.type === "image_edit.completed") b64 = ev.b64_json;
  }
  if (!b64) throw new Error("No image returned");
  return `data:image/jpeg;base64,${b64}`;
}

export async function blobToDataUrl(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${b.type || "image/jpeg"};base64,${btoa(s)}`;
}

// Turns any clothing photo into a flat, front-facing cut-out on pure white, for the live overlay.
export async function cutoutGarment(photo: Blob): Promise<string> {
  const { editImageStream } = await import("@lovable.dev/ai-gateway");
  const stream = await editImageStream({
    model: "openai/gpt-image-2.5-sunburst",
    image: [photo],
    prompt:
      "Extract only the main clothing item from this photo. Show it alone, perfectly front-facing, flat-lay as if on an invisible mannequin, centred, filling the frame, symmetrical, no person, no hanger, no shadows, on a pure solid white (#FFFFFF) background. Keep its exact colour, pattern, print, logo and fabric texture.",
    size: "1024x1024",
    quality: "medium",
    output_format: "png",
  });
  let b64 = "";
  for await (const ev of stream) {
    if (ev.type === "image_edit.completed") b64 = ev.b64_json;
  }
  if (!b64) throw new Error("No image returned");
  return `data:image/png;base64,${b64}`;
}
