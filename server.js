import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (req, res) => {
  res.json({ ok: true });
});

// Text generation endpoint
app.post("/generate/text", async (req, res) => {
  try {
    const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

    if (!OPENAI_API_KEY) {
      return res.status(500).json({ error: "Missing OPENAI_API_KEY" });
    }

    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          messages: [{ role: "user", content: prompt }],
        }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    const text = data.choices?.[0]?.message?.content ?? "";
    res.json({ text });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// map UI aspect ratio -> OpenAI size
function mapAspectToSize(aspectRatio) {
  const a = (aspectRatio || "").toLowerCase();

  if (a.includes("16:9") || a.includes("landscape")) return "1536x1024";
  if (a.includes("4:5") || a.includes("9:16") || a.includes("portrait")) return "1024x1536";
  return "1024x1024"; // default square
}

app.post("/generate/image", async (req, res) => {
  try {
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
No text on the image. No logos unless explicitly described.
`.trim();

    const img = await openai.images.generate({
      model: "gpt-image-1.5",
      prompt,
      size,        // allowed sizes include 1024x1024, 1024x1536, 1536x1024, auto :contentReference[oaicite:1]{index=1}
      n: 1,
      // output_format defaults to png for GPT image models :contentReference[oaicite:2]{index=2}
    });

    // GPT image models return base64 in data[0].b64_json :contentReference[oaicite:3]{index=3}
    const b64 = img.data?.[0]?.b64_json;
    if (!b64) return res.status(500).json({ error: "No image returned" });

    // return a data URI so Flutter can render it immediately
    res.json({ imageDataUrl: `data:image/png;base64,${b64}` });
  } catch (err) {
    res.status(500).json({ error: err?.message || String(err) });
  }
});


// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API running on port ${PORT}`);
});
