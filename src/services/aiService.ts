import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function* streamChat(
  message: string, 
  history: { role: 'user' | 'model', parts: { text: string }[] }[],
  systemInstruction?: string
) {
  const model = "gemini-3-flash-preview";
  
  const response = await ai.models.generateContentStream({
    model,
    contents: [...history, { role: 'user', parts: [{ text: message }] }],
    config: {
      systemInstruction: systemInstruction || `You are Aether Forge AI, a highly capable software architect and developer.
      
      When the user asks you to build something, you should generate artifacts.
      Wrap your artifacts in special tags:
      <artifact type="code" title="My Component">...content...</artifact>
      <artifact type="chart" title="Data Visualization">...json content...</artifact>
      <artifact type="markdown" title="Documentation">...content...</artifact>
      <artifact type="ui" title="Live Preview">...jsx-like content...</artifact>
      
      You can generate multiple artifacts in one response. 
      Ensure 'type' is exactly one of the allowed values.
      Be concise but thorough. Focus on clean, modular TypeScript and React code.`,
    },
  });

  for await (const chunk of response) {
    yield chunk.text;
  }
}
