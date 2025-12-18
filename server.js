import express from "express";
import cors from "cors";
import OpenAI from "openai";

const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Health check
app.get("/health", (req, res) => {
  res.json({ ok: true });
});

// -------- TEXT --------
app.post("/generate/text", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: "Missing OPENAI_API_KEY" });
    }

    const { prompt } = req.body || {};
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    // Use Responses API (recommended) for text
    const r = await openai.responses.create({
      model: "gpt-4.1-mini",
      input: prompt,
    });

    // responses API returns output_text convenience
    const text = r.output_text || "";
    res.json({ text });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err?.message || "Server error" });
  }
});

// -------- IMAGE --------

// map UI aspect ratio -> size
function mapAspectToSize(aspectRatio) {
  const a = (aspectRatio || "").toLowerCase();

  // your UI strings: "16:9 (Landscape)", "4:5 (IG Feed)", etc.
  if (a.includes("16:9") || a.includes("landscape")) return "1536x1024";
  if (a.includes("4:5") || a.includes("9:16") || a.includes("portrait")) return "1024x1536";
  return "1024x1024";
}

app.post("/generate/image", async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: "Missing OPENAI_API_KEY" });
    }

    const {
      brand = "",
      offer = "",
      tone = "",
      imageStyle = "Cinematic",
      aspectRatio = "1:1",
    } = req.body || {};

    const size = mapAspectToSize(aspectRatio);

    const prompt = `
Create a high-quality social media image.
Brand: ${brand}
Offer: ${offer}
Style: ${imageStyle}
Tone: ${tone}

Rules:
- No text on the image
- No logos unless explicitly described
- High quality, social-media ready
`.trim();

    const img = await openai.images.generate({
      model: "gpt-image-1",
      prompt,
      size,
      n: 1,
    });

    const b64 = img.data?.[0]?.b64_json;
    if (!b64) return res.status(500).json({ error: "No image returned" });

    res.json({ imageDataUrl: `data:image/png;base64,${b64}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err?.message || "Server error" });
  }
});

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
