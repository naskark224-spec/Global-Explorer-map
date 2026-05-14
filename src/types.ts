export interface Coordinates {
  lat: number;
  lng: number;
}

export interface LocationDetails {
  id: string;
  name: string;
  type: string;
  description: string;
  pointsOfInterest: string[];
  climate: string;
  economicActivity?: string;
  culturalSignificance?: string;
  biodiversity?: string;
  population?: string;
  timezone?: string;
  imageQuery: string;
  imageUrl?: string | null;
  boundary?: any | null; // GeoJSON geometry
}

export interface WeatherData {
  temperature: number;
  humidity: number;
  description: string;
  icon: string;
}

export interface Poi {
  id: string;
  name: string;
  description: string;
  category: string; // e.g., 'Historical Sites', 'Geological Formations', 'Landmarks', 'Restaurants', 'Natural Wonders', 'Weather'
  lat: number;
  lng: number;
  imageUrl: string;
  videoUrl?: string;
  audioUrl?: string;
  rating?: number;
  tags?: string[];
  status: 'pending' | 'approved' | 'rejected';
  submittedBy: string;
  createdAt: any; // Firestore Timestamp
  updatedAt: any;
}

export interface DynamicOverlay {
  id: string;
  type: 'traffic' | 'event' | 'weather';
  title: string;
  description: string;
  lat: number;
  lng: number;
  severity?: 'low' | 'medium' | 'high';
  date?: string;
  icon?: string;
}

export type WorldEventType = 'season' | 'festival' | 'user_action' | 'natural_phenomenon';

export interface WorldEvent {
  id: string;
  type: WorldEventType;
  title: string;
  description: string;
  lat?: number;
  lng?: number;
  active: boolean;
  effect?: 'winter' | 'spring' | 'aurora' | 'meteor' | 'fireworks';
}


export interface Review {
  id: string;
  poiId: string;
  rating: number; // 1-5
  comment: string;
  userId: string;
  userName: string;
  userPhoto: string;
  createdAt: any; // Firestore Timestamp
  updatedAt: any;
}
