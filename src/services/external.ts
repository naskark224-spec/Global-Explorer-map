import { WeatherData } from './../types';

export async function fetchWikipediaImage(query: string): Promise<string | null> {
  if (!query) return null;
  try {
    const res = await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&format=json&piprop=original&titles=${encodeURIComponent(query)}&origin=*`);
    const data = await res.json();
    const pages = data?.query?.pages;
    if (pages) {
      const pageId = Object.keys(pages)[0];
      if (pageId && pageId !== '-1' && pages[pageId].original) {
        return pages[pageId].original.source;
      }
    }
  } catch (e) {
    console.error("Wiki image fetch failed", e);
  }
  return null;
}

export async function fetchAreaBoundary(lat: number, lng: number): Promise<any | null> {
  try {
    // Zoom 10 usually targets city or regional boundaries
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&polygon_geojson=1&zoom=10&email=test@example.com`);
    const data = await res.json();
    if (data && data.geojson) {
      // Ensure it is a valid polygon type (sometimes it might return a Point for very remote clicks, but we handle it in mapped rendering)
      return {
        type: "Feature",
        properties: { name: data.name || "Selected Area" },
        geometry: data.geojson
      };
    }
  } catch (e) {
    console.error("Nominatim boundary fetch failed", e);
  }
  return null;
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&email=test@example.com`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.display_name) {
      // Shorten the display name so it's not super long
      const parts = data.display_name.split(', ');
      if (parts.length > 2) {
         return parts.slice(0, 3).join(', '); // first 3 parts
      }
      return data.display_name;
    }
  } catch (e) {
    console.error("Reverse geocoding failed", e);
  }
  return null;
}

function getWeatherDescription(code: number) {
  if (code === 0) return { desc: 'Clear sky', icon: 'Sun' };
  if ([1, 2, 3].includes(code)) return { desc: 'Partly cloudy to overcast', icon: 'Cloud' };
  if ([45, 48].includes(code)) return { desc: 'Fog', icon: 'CloudFog' };
  if ([51, 53, 55, 56, 57].includes(code)) return { desc: 'Drizzle', icon: 'CloudDrizzle' };
  if ([61, 63, 65, 66, 67].includes(code)) return { desc: 'Rain', icon: 'CloudRain' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { desc: 'Snow', icon: 'Snowflake' };
  if ([80, 81, 82].includes(code)) return { desc: 'Rain Showers', icon: 'CloudRain' };
  if ([95, 96, 99].includes(code)) return { desc: 'Thunderstorm', icon: 'CloudLightning' };
  return { desc: 'Unknown', icon: 'Cloud' };
}

export async function fetchLiveWeather(lat: number, lng: number): Promise<WeatherData | null> {
  if (lat == null || lng == null || isNaN(lat) || isNaN(lng)) return null;
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,weather_code`);
    if (!res.ok) {
        return null;
    }
    const data = await res.json();
    if (data && data.current) {
      const condition = getWeatherDescription(data.current.weather_code);
      return {
        temperature: data.current.temperature_2m,
        humidity: data.current.relative_humidity_2m,
        description: condition.desc,
        icon: condition.icon
      };
    }
  } catch (error) {
    // Silently handle fetch failures like network errors or ad-blockers to prevent console spam
  }
  return null;
}

export async function searchLocation(query: string): Promise<{lat: number; lng: number; displayName: string}[]> {
  if (!query || query.length < 3) return [];
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&email=test@example.com`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.map((item: any) => ({
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      displayName: item.display_name
    })).filter((item: {lat: number; lng: number}) => typeof item.lat === 'number' && !isNaN(item.lat) && typeof item.lng === 'number' && !isNaN(item.lng));
  } catch (error) {
    return [];
  }
}

export async function fetchWeatherRadarTime(): Promise<number | null> {
  try {
    const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
    if (res.ok) {
      const data = await res.json();
      if (data && data.radar && data.radar.past && data.radar.past.length > 0) {
        // Return latest past radar frame timestamp
        return data.radar.past[data.radar.past.length - 1].time;
      }
    }
  } catch (e) {
    // Silently fail if blocked by adblockers or CORS
  }
  return null;
}

export interface RouteData {
  distance: number;
  duration: number;
  geometry: any; 
  steps: any[];
}

export async function fetchRouteData(startLat: number, startLng: number, endLat: number, endLng: number): Promise<RouteData | null> {
  if (startLat == null || startLng == null || endLat == null || endLng == null) return null;
  try {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson&steps=true`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      return {
        distance: route.distance,
        duration: route.duration,
        geometry: route.geometry,
        steps: route.legs[0].steps
      };
    }
  } catch (e) {
    // Silently handle fetch failures
  }
  return null;
}
