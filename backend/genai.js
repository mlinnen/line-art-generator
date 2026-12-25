import { GoogleGenAI } from '@google/genai';

const MODEL_ID = 'gemini-nano-banana-3';
const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || 'gen-lang-client-0643789999';

let cachedClient = null;

function getClient() {
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      enterprise: true,
      project: PROJECT_ID,
      location: 'global',
      httpOptions: { timeout: 180000 },
    });
  }
  return cachedClient;
}

export async function generateColoringPage({
  compiledPrompt,
  aspectRatio = '3:4',
  imageSize = '2K',
  referenceImage = null,
}) {
  const ai = getClient();

  const parts = [];
  if (referenceImage?.data && referenceImage?.mimeType) {
    parts.push({
      inlineData: {
        mimeType: referenceImage.mimeType,
        data: referenceImage.data,
      },
    });
  }
  parts.push({ text: compiledPrompt });

  const response = await ai.models.generateContent({
    model: MODEL_ID,
    contents: [{ role: 'user', parts }],
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio,
        imageSize,
      },
    },
  });

  const candidate = response?.candidates?.[0];
  if (!candidate) {
    const blockReason = response?.promptFeedback?.blockReason;
    if (blockReason) {
      const err = new Error(
        `The prompt or reference image could not be processed due to safety guidelines (${blockReason}). Please try a different description or image.`
      );
      err.statusCode = 422;
      throw err;
    }
    const err = new Error('No image was returned by the generator. Please try again.');
    err.statusCode = 502;
    throw err;
  }

  if (candidate.finishReason && candidate.finishReason !== 'STOP') {
    const err = new Error(
      `Image generation stopped early (${candidate.finishReason}). Please adjust your prompt or reference image and try again.`
    );
    err.statusCode = 422;
    throw err;
  }

  const candidateParts = candidate.content?.parts || [];
  let lastImage = null;
  for (const part of candidateParts) {
    if (part?.thought === true) continue;
    if (part?.inlineData?.data) {
      lastImage = {
        mimeType: part.inlineData.mimeType || 'image/png',
        data: part.inlineData.data,
      };
    }
  }

  if (!lastImage) {
    const err = new Error(
      'The model responded without an image. Please simplify your prompt and try again.'
    );
    err.statusCode = 422;
    throw err;
  }

  return {
    model: MODEL_ID,
    mimeType: lastImage.mimeType,
    imageBase64: lastImage.data,
  };
}

export { MODEL_ID };
