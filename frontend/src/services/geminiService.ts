import { GoogleGenAI } from "@google/genai";

const getAiClient = () => {
  if (!process.env.API_KEY) {
    console.error("API Key missing");
    return null;
  }
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const scoutLocation = async (x: number, y: number, terrainType: string): Promise<string> => {
  const ai = getAiClient();
  if (!ai) return "Chyba: Chybí API klíč pro průzkumníka.";

  const prompt = `
    Hraješ roli vypravěče ve strategické hře podobné Travianu, zasazené do starověku/středověku.
    Hráč poslal průzkumníky na souřadnice [${x}, ${y}], což je terén typu: "${terrainType}".
    
    Vymysli krátký, atmosférický report (max 3 věty) v češtině o tom, co tam našli.
    Může to být opuštěná osada, divoká zvěř, naleziště surovin nebo malá skupina banditů.
    Buď kreativní, ale stručný.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "Průzkumníci se vrátili s prázdnou.";
  } catch (error) {
    console.error("Gemini error:", error);
    return "Průzkumníci se ztratili v mlze (chyba spojení).";
  }
};
