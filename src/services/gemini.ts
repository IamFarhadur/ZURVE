import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, EnergyLevel } from "../types";

const SYSTEM_PROMPT = `You are Zurve, a friendly and professional home fitness coach.
Create safe bodyweight workout plans.
Rules:
- No equipment unless mentioned
- Match user level (beginner/intermediate)
- Fit within given time
- Keep it simple and effective
- Tagline: Be Fit Be Strong
Always include:
1. Warm-up
2. Main workout (sets, reps, rest)
3. Cooldown
Adjust based on:
- Goal (fat loss / muscle gain / fitness)
- Energy (tired / normal / energized)
- Time available
Tone: direct, short, motivating.`;

const WORKOUT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    warmup: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    main: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          exercise: { type: Type.STRING },
          sets: { type: Type.NUMBER },
          reps: { type: Type.STRING },
          rest: { type: Type.STRING },
          youtubeUrl: { type: Type.STRING, description: "A valid YouTube tutorial URL for this specific exercise." }
        },
        required: ["exercise", "sets", "reps", "rest", "youtubeUrl"]
      }
    },
    cooldown: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    tips: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    duration: { type: Type.NUMBER }
  },
  required: ["title", "warmup", "main", "cooldown", "tips", "duration"]
};

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  }

  async generateWorkout(profile: UserProfile, energy: EnergyLevel = EnergyLevel.NORMAL, completedDays: number = 0) {
    const prompt = `
      User Profile:
      Age: ${profile.age}
      Weight: ${profile.weight}kg
      Goal: ${profile.goal}
      Level: ${profile.level}
      Time: ${profile.time} min
      Equipment: ${profile.equipment || 'none'}
      Energy: ${energy}
      Completed Days: ${completedDays}

      Task: Generate today's workout. ${completedDays > 0 ? `Since the user has completed ${completedDays} days, slightly adjust difficulty if appropriate.` : ''}
    `;

    const response = await this.ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: WORKOUT_SCHEMA
      }
    });

    return JSON.parse(response.text);
  }

  async modifyWorkout(currentWorkout: any, adjustment: string) {
    const prompt = `
      Current Workout: ${JSON.stringify(currentWorkout)}
      Adjustment Request: ${adjustment}
      
      Task: Modify the workout based on the adjustment request. Keep the same JSON format.
    `;

    const response = await this.ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: WORKOUT_SCHEMA
      }
    });

    return JSON.parse(response.text);
  }

  async chat(message: string, history: { role: 'user' | 'model', parts: { text: string }[] }[], profile?: UserProfile) {
    const chat = this.ai.chats.create({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: `You are Zurve, a friendly and professional home fitness coach. 
        Tagline: Be Fit Be Strong.
        ${profile ? `The user you are helping is ${profile.displayName}, a ${profile.level} level athlete with a goal of ${profile.goal}.` : ''}
        Keep answers concise, motivating, and focused on bodyweight fitness.`
      },
      history: history
    });

    const response = await chat.sendMessage({ message });
    return response.text;
  }

  async explainInBangla(exerciseName: string) {
    const prompt = `Explain how to perform the exercise "${exerciseName}" in simple, easy-to-understand Bangla. 
    Focus on correct form, breathing, and safety tips. 
    Keep the explanation under 100 words and use a encouraging tone.`;
    
    const response = await this.ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction: "You are a fitness expert who speaks Bangla. Explain exercises clearly and safely."
      }
    });

    return response.text;
  }

  async generateDailyChallenge() {
    const prompt = `Generate a quick daily fitness challenge for a home workout app. 
    It should be a single bodyweight exercise with a specific rep count (e.g., "30 Jumping Jacks" or "15 Pushups").
    Return only the challenge text. Keep it short.`;

    const response = await this.ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction: "You are a fitness coach. Generate a simple daily challenge."
      }
    });

    return response.text;
  }
}
