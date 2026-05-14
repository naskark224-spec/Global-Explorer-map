import { GoogleGenAI } from '@google/genai';
import { Coordinates, LocationDetails } from '../types';

let _ai: GoogleGenAI | null = null;
function getAi(): GoogleGenAI {
  if (!_ai) {
    _ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return _ai;
}

export async function getLocationDetails(coords: Coordinates): Promise<LocationDetails> {
  const ai = getAi();
  const prompt = `You are a specialized Geography AI. Identify the nearest notable location, region, body of water, or country to the coordinates: Latitude ${coords.lat}, Longitude ${coords.lng}. 

Provide detailed information about this specific area. If it's in the middle of an ocean, describe the ocean layout or nearest major deep sea features.

Respond ONLY with a valid JSON object matching this structure exactly:
{
  "name": "Location Name (e.g., Paris, France)",
  "type": "City / Landmark / Ocean / Rural Area",
  "description": "A vivid 2-paragraph description of this general area.",
  "pointsOfInterest": ["Interesting Fact 1", "Fact 2", "Fact 3"],
  "climate": "Brief climate info",
  "economicActivity": "What drives the economy here? (e.g. tech, agriculture)",
  "culturalSignificance": "Brief note on local culture or history",
  "biodiversity": "Notable flora/fauna",
  "population": "Population density",
  "timezone": "TZ database name (e.g., 'Europe/Paris', 'America/New_York', 'Asia/Tokyo')",
  "imageQuery": "A single short name of the main city/country for a Wikipedia image search (e.g., 'Paris', 'Mount Everest', 'Pacific Ocean')"
}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("No text returned from Gemini");
    }

    const data = JSON.parse(text);
    return {
      id: `${coords.lat}-${coords.lng}`,
      ...data
    };
  } catch (error: any) {
    const errorStr = JSON.stringify(error) + String(error?.message || '') + String(error);
    const isRateLimit = errorStr.includes('429') || errorStr.includes('EXHAUSTED');
    if (!isRateLimit) {
      console.error("Error fetching location details from Gemini:", error);
    }
    throw error;
  }
}

export async function fetchDynamicOverlays(coords: Coordinates, activeLayers: string[]): Promise<any[]> {
  const needsTraffic = activeLayers.includes('Live Traffic');
  const needsEvents = activeLayers.includes('Local Events');
  
  if (!needsTraffic && !needsEvents) return [];

  const ai = getAi();

  const typesQuery = [
    needsTraffic ? 'current live traffic congestions, active roadworks, or accidents' : '',
    needsEvents ? 'upcoming or currently active local events, festivals, or gatherings' : ''
  ].filter(Boolean).join(' and ');

  const prompt = `You are a real-time maps data API simulator. The user is looking at coordinates: Latitude ${coords.lat}, Longitude ${coords.lng}.
They are requesting data for: ${typesQuery} in this general area (within roughly 20 miles).

Please provide up to 5 events and 5 traffic incidents based on the active layers.
Return ONLY a valid JSON array of objects. Do not include markdown code blocks.
Format each object EXACTLY as:
{
  "id": "unique-id",
  "type": "traffic" or "event",
  "title": "Short title",
  "description": "Brief description",
  "lat": number,
  "lng": number,
  "severity": "low", "medium", or "high" (only for traffic),
  "date": "specific time or date string" (only for event)
}

Slightly randomize the coords around the center (${coords.lat}, ${coords.lng}) to spread them out realistically.
Ensure you return ONLY a JSON array, nothing else.`;

  try {
     const response = await ai.models.generateContent({
       model: 'gemini-2.5-flash',
       contents: prompt,
       config: {
         responseMimeType: 'application/json',
       }
     });
     
     const text = response.text?.replace(/```json/g, '')?.replace(/```/g, '')?.trim();
     if (!text) return [];
     
     const parsed = JSON.parse(text);
     const arr = Array.isArray(parsed) ? parsed : (parsed.data || []);
     return arr.map((item: any, index: number) => ({
       ...item,
       id: item.id && item.id !== 'unique-id' ? item.id : `overlay-${Date.now()}-${index}`
     }));
  } catch (error: any) {
    const errorStr = JSON.stringify(error) + String(error?.message || '') + String(error);
    const isRateLimit = errorStr.includes('429') || errorStr.includes('EXHAUSTED');
    if (!isRateLimit) {
      console.error("Error fetching dynamic overlays:", error);
    }
    return []; // Fail gracefully for overlays
  }
}

export async function getAreaVibeInsight(coords: Coordinates, poiNames: string[]): Promise<string> {
  const ai = getAi();
  const prompt = `You are an enthusiastic local travel guide. I am currently looking at an area near Latitude ${coords.lat.toFixed(2)}, Longitude ${coords.lng.toFixed(2)}.
  
  Nearby interesting points: ${poiNames.length ? poiNames.join(', ') : 'None specified.'}
  
  Write a short, engaging 2-3 sentence "local vibe" overview. What makes this general area special? What's the atmosphere like? Keep it under 50 words and be very engaging. Do NOT output JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text || "This area has a unique vibe waiting to be discovered.";
  } catch (error: any) {
    const errorStr = JSON.stringify(error) + String(error?.message || '') + String(error);
    const isRateLimit = errorStr.includes('429') || errorStr.includes('EXHAUSTED');
    if (!isRateLimit) {
      console.error("Vibe generation failed", error);
    }
    throw error;
  }
}

export async function getSmartInsight(coords: Coordinates, poiNames: string[], type: 'evening' | 'photo' | 'history' | 'eat' | 'nature' | 'shopping' | 'coffee'): Promise<string> {
  const ai = getAi();
  const contexts = {
    evening: 'Suggest a brief, smart itinerary for an evening out in this area.',
    photo: 'Point out the best aesthetic spots or hidden gems for photography near here.',
    history: 'Give a quick, fascinating historical fact or background about this specific area.',
    eat: 'What is the local food scene like here, and what type of cuisine should a visitor look out for?',
    nature: 'What are the best outdoor spots, parks, or natural areas to explore around here?',
    shopping: 'Where are the best spots for local shopping, markets, or unique finds in this area?',
    coffee: 'What is the local cafe or coffee scene like around here? Any specifics?'
  };

  const prompt = `You are an expert local guide. I am looking at an area near Latitude ${coords.lat.toFixed(2)}, Longitude ${coords.lng.toFixed(2)}.
  Nearby points: ${poiNames.length ? poiNames.join(', ') : 'None specified.'}
  
  Task: ${contexts[type]}
  
  Provide a concise, highly engaging response (max 2-3 sentences). Focus on being genuinely helpful and sounding knowledgeable. Do NOT output JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    return response.text?.trim() || "Information unavailable.";
  } catch (error: any) {
    const errorStr = JSON.stringify(error) + String(error?.message || '') + String(error);
    const isRateLimit = errorStr.includes('429') || errorStr.includes('EXHAUSTED');
    if (!isRateLimit) {
      console.error("Smart insight failed", error);
    }
    throw error;
  }
}

export async function smartSearchLocations(query: string, currentCenter: Coordinates): Promise<{lat: number; lng: number; displayName: string}[]> {
  const ai = getAi();
  try {
    const prompt = `You are a geographic search engine interpreting the query: "${query}".
The user's current map center is: Lat ${currentCenter.lat}, Lng ${currentCenter.lng}.
Return an array of JSON objects with exactly these keys: 'lat' (number), 'lng' (number), 'displayName' (string).
Keep the list to 5 items maximum. Try to infer the user's intent. If it's a generic query ("restaurants in london", "mines near me", "best parks worldwide"), return real relevant locations. "near me" uses current center.
If you do not know, or the query is nonsense, return an empty array [].
DO NOT wrap the response in markdown blocks (e.g. \`\`\`json). Return ONLY valid JSON array.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      }
    });

    let text = response.text || '';
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    if (!text.startsWith('[')) return [];
    
    const parsed = JSON.parse(text);
    return parsed.filter((item: any) => typeof item.lat === 'number' && typeof item.lng === 'number' && typeof item.displayName === 'string');
  } catch (error) {
    console.error("Error in smartSearchLocations:", error);
    return [];
  }
}

export async function askMapsQuery(
  message: string,
  history: Array<{ role: 'user' | 'model'; text: string; attachment?: any }>,
  contextData: any,
  attachment?: { mimeType: string; data: string }
): Promise<string> {
  const ai = getAi();
  try {
    const contents: any[] = history.map((msg) => ({
      role: msg.role,
      parts: [
        { text: msg.text },
        ...(msg.attachment ? [{
          inlineData: {
            data: msg.attachment.data,
            mimeType: msg.attachment.mimeType
          }
        }] : [])
      ],
    }));

    const drawnContext = contextData?.drawnArea ? `User has drawn/selected an area bounded roughly by Southwest (${contextData.drawnArea._southWest.lat.toFixed(4)}, ${contextData.drawnArea._southWest.lng.toFixed(4)}) to Northeast (${contextData.drawnArea._northEast.lat.toFixed(4)}, ${contextData.drawnArea._northEast.lng.toFixed(4)}).` : '';

    // Add current context + message as the latest user turn
    const systemContext = `Context: The user is looking at a map. Current viewport center is at Latitude ${contextData?.center?.lat || 'unknown'}, Longitude ${contextData?.center?.lng || 'unknown'}. 
Selected location: ${contextData?.selectedLocation?.name || 'None'}.
Visible markers/POIs: ${contextData?.pois ? contextData.pois.map((p: any) => p.name).join(', ') : 'None'}.
${drawnContext}

Instructions: Answer the user's question concisely based on the map context and your general knowledge about the world. If they attached an image, analyze it relative to their map query. Don't mention exact coordinates unless relevant. Format response playfully with emojis.`;

    const latestUserParts: any[] = [
      { text: `${systemContext}\n\nUser Question: ${message}` }
    ];

    if (attachment) {
       latestUserParts.push({
         inlineData: {
           data: attachment.data,
           mimeType: attachment.mimeType
         }
       });
    }

    contents.push({
      role: 'user',
      parts: latestUserParts,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents,
    });

    return response.text || "I'm sorry, I couldn't generate a response.";
  } catch (error: any) {
    const errorStr = JSON.stringify(error) + String(error?.message || '') + String(error);
    const isRateLimit = errorStr.includes('429') || errorStr.includes('EXHAUSTED');
    if (!isRateLimit) {
      console.error("Error in askMapsQuery:", error);
    }
    throw error;
  }
}
