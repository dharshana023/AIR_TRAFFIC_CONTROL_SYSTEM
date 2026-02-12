
import { GoogleGenAI } from "@google/genai";
import { Flight } from "../types";

export const getAirspaceAnalysis = async (flights: Flight[]) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  
  const stats = {
    totalFlights: flights.length,
    delayedCount: flights.filter(f => f.status === 'delayed' || f.delayMinutes > 0).length,
    avgAltitude: Math.round(flights.reduce((acc, f) => acc + f.altitude, 0) / (flights.length || 1)),
    lowFuel: flights.filter(f => f.fuelRemaining < 25).length,
    criticalZones: "Northern Atlantic Sector (Sector 7B)",
  };

  const prompt = `
    System Context: You are a lead Air Traffic Control Analyst for "Crimson Control". 
    Task: Provide a high-level briefing on the current airspace status for an EDA dashboard.
    
    Data:
    - Total Active Flights: ${stats.totalFlights}
    - Delayed Flights: ${stats.delayedCount}
    - Avg Altitude: ${stats.avgAltitude} ft
    - Low Fuel Alerts: ${stats.lowFuel}
    - High Density Area: ${stats.criticalZones}

    Output Requirements:
    - Return exactly 3 bullet points.
    - Focus on risk management, efficiency, and notable patterns.
    - Use technical ATC terminology but keep it readable.
    - Format as clear, impactful sentences.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    return response.text;
  } catch (error: any) {
    console.error("Gemini Analysis Error:", error);
    
    // Check specifically for Rate Limit / Quota error
    if (error?.message?.includes('429') || error?.status === 429 || error?.message?.includes('quota')) {
      return "QUOTA EXCEEDED: Intelligence uplink throttled by provider. Reverting to manual telemetry monitoring protocols. Please wait before manual refresh.";
    }
    
    return "OFFLINE: Airspace intelligence link interrupted. Monitoring local telemetry feed only.";
  }
};
