
import { GoogleGenAI, Type } from "@google/genai";
import { OrderItem, Category } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export interface VerificationResult {
  isValid: boolean;
  confidence: number;
  detectedValue: number;
  detectedDate: string;
  reason: string;
  isFraudulent: boolean;
}

export const verifyPaymentProof = async (base64Image: string, expectedAmount: number): Promise<VerificationResult> => {
  const currentDate = "28 de Fevereiro de 2026";
  const prompt = `
    Analise esta imagem de um comprovativo de transferência bancária ou Multicaixa Express.
    A DATA ATUAL É: ${currentDate}. (Considere 2026 como o ano presente).
    O valor esperado da encomenda é: ${expectedAmount} Kz.
    
    Instruções de Verificação:
    1. Identifique se a imagem é um comprovativo bancário legítimo (BAI, BFA, BIC, Express, etc).
    2. Verifique o valor transferido:
       - Se o valor lido for MAIOR ou IGUAL a ${expectedAmount} Kz, marque como VÁLIDO (isValid: true).
       - Se o valor lido for MENOR que ${expectedAmount} Kz, marque como INVÁLIDO (isValid: false).
    3. DETECÇÃO DE FRAUDE: Analise se os números do valor ou a data parecem ter sido "colados" ou editados por cima da imagem original. Se sim, marque 'isFraudulent: true'.
    4. Se a imagem estiver tremida ou escura, mas os elementos básicos do banco estiverem lá, tente extrair o valor e valide.
    
    IMPORTANTE: Não seja excessivamente rigoroso. Se o cliente pagou o valor correto ou a mais, e o talão parece real, deixe passar.
    
    Critérios de Retorno:
    - isValid: true se (Valor >= ${expectedAmount}) E (Não for fraude).
    - isFraudulent: true apenas para edições digitais óbvias.
    
    Responda estritamente em formato JSON:
    - isValid: boolean
    - confidence: number (0 a 100)
    - detectedValue: number
    - detectedDate: string
    - reason: string (breve explicação em português)
    - isFraudulent: boolean
  `;

  try {
    const imageData = base64Image.split(',')[1];
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: "image/png",
              data: imageData
            }
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isValid: { type: Type.BOOLEAN },
            confidence: { type: Type.NUMBER },
            detectedValue: { type: Type.NUMBER },
            detectedDate: { type: Type.STRING },
            reason: { type: Type.STRING },
            isFraudulent: { type: Type.BOOLEAN }
          },
          required: ["isValid", "confidence", "detectedValue", "detectedDate", "reason", "isFraudulent"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Gemini Verification Error:", error);
    return {
      isValid: false,
      confidence: 0,
      detectedValue: 0,
      detectedDate: "",
      reason: "Erro ao processar a imagem com IA.",
      isFraudulent: false
    };
  }
};

export const getOrderAssistance = async (order: OrderItem): Promise<string> => {
  const prompt = `
    Analise esta encomenda de vestuário personalizado:
    Produto: ${order.category}
    Qualidade: ${order.quality}
    Público: ${order.ageGroup}
    Tamanho: ${order.size}
    Cor: ${order.color}
    Frente: ${order.frontDescription}
    Verso: ${order.backDescription}
    Quantidade: ${order.quantity}

    Forneça uma recomendação curta e profissional (máximo 3 frases) sobre por que esta escolha é excelente ou se há alguma sugestão de design comum para este tipo de peça. Responda em Português.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "Pronto para processar a sua encomenda.";
  } catch (error) {
    console.error("Gemini Text Error:", error);
    return "A sua escolha de design parece fantástica!";
  }
};

export const generateDesignPreview = async (category: Category, color: string, description: string, position: 'frente' | 'costas'): Promise<string | null> => {
  const prompt = `A professional high-quality product mockup of a ${color} ${category}. 
    Focusing on the ${position} part of the item. 
    Design content on the ${position}: ${description}. 
    Realistic fabric texture, studio lighting, clean white background, 4k resolution.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: prompt }]
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Gemini Image Error:", error);
    return null;
  }
};
