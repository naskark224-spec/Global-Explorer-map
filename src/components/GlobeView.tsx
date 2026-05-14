import { useRef, useEffect, useState } from 'react';
import Globe from 'react-globe.gl';
import { Coordinates, Poi } from '../types';

interface GlobeViewProps {
  onLocationSelect: (coords: Coordinates) => void;
  onPoiSelect: (poi: Poi) => void;
  onCenterChange: (center: Coordinates) => void;
  selectedLocation: Coordinates | null;
  selectedPoi?: Poi | null;
  pois: Poi[];
  boundary?: any | null;
  activeLayers?: string[];
  userLocation?: Coordinates | null;
  homeLocation?: Coordinates | null;
  routeData?: any | null;
  routeStart?: Coordinates | null;
  routeEnd?: Coordinates | null;
  routingModeActive?: boolean;
  mapType?: string;
  dynamicOverlays?: any[];
  weatherRadarTime?: number | null;
  worldEvents?: import('../types').WorldEvent[];
}

export default function GlobeView({ onLocationSelect, onPoiSelect, onCenterChange, selectedLocation, selectedPoi, pois, boundary, activeLayers = [], mapType = 'Default', userLocation, homeLocation, routeData, routeStart, routeEnd, routingModeActive, dynamicOverlays = [], weatherRadarTime, worldEvents = [] }: GlobeViewProps) {
  const globeRef = useRef<any>();
  const [dimensions, setDimensions] = useState({ width: window.innerWidth, height: window.innerHeight });

  const lastCenter = useRef({ lat: 0, lng: 0 });

  useEffect(() => {
    const handleResize = () => setDimensions({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (globeRef.current) {
        const pov = globeRef.current.pointOfView();
        if (pov) {
          // Only trigger center change if moved significantly to prevent infinite re-renders and blocked timeouts
          if (Math.abs(lastCenter.current.lat - pov.lat) > 0.001 || Math.abs(lastCenter.current.lng - pov.lng) > 0.001) {
            lastCenter.current = { lat: pov.lat, lng: pov.lng };
            onCenterChange({ lat: pov.lat, lng: pov.lng });
          }
        }
      }
    }, 500);
    return () => clearInterval(interval);
  }, [onCenterChange]);

  const lastSelected = useRef<{lat: number, lng: number} | null>(null);

  useEffect(() => {
    if (selectedLocation && globeRef.current) {
      if (lastSelected.current && lastSelected.current.lat === selectedLocation.lat && lastSelected.current.lng === selectedLocation.lng) {
        return;
      }
      lastSelected.current = selectedLocation;
      globeRef.current.pointOfView({ lat: selectedLocation.lat, lng: selectedLocation.lng, altitude: 0.2 }, 1000);
    }
  }, [selectedLocation]);

  // Combine POIs and Selected Location into one dataset for rendering points
  const points = [
    ...pois.map(poi => ({
      ...poi,
      type: 'poi',
      color: selectedPoi?.id === poi.id ? '#ef4444' : '#3b82f6', // red for selected, blue for normal
      radius: selectedPoi?.id === poi.id ? 0.8 : 0.5
    }))
  ];

  if (selectedLocation && !routingModeActive) {
    points.push({
      id: 'selected',
      name: 'Selected Location',
      description: '',
      category: 'Selected',
      lat: selectedLocation.lat,
      lng: selectedLocation.lng,
      imageUrl: '',
      status: 'approved',
      submittedBy: '',
      createdAt: null,
      updatedAt: null,
      type: 'selected',
      color: '#ef4444', 
      radius: 0.5
    });
  }

  if (userLocation) {
    points.push({
      id: 'userLoc',
      name: 'Your Location',
      description: '',
      category: 'System',
      lat: userLocation.lat,
      lng: userLocation.lng,
      imageUrl: '',
      status: 'approved',
      submittedBy: '',
      createdAt: null,
      updatedAt: null,
      type: 'user',
      color: '#10b981', // emerald-500
      radius: 0.8
    });
  }

  if (homeLocation) {
    points.push({
      id: 'homeLoc',
      name: 'Home Location',
      description: '',
      category: 'System',
      lat: homeLocation.lat,
      lng: homeLocation.lng,
      imageUrl: '',
      status: 'approved',
      submittedBy: '',
      createdAt: null,
      updatedAt: null,
      type: 'home',
      color: '#ec4899', // pink-500
      radius: 0.8
    });
  }

  if (routeStart) {
    points.push({
      id: 'routeStart',
      name: 'Start',
      description: '',
      category: 'Routing',
      lat: routeStart.lat,
      lng: routeStart.lng,
      type: 'route',
      color: '#8b5cf6', // violet
      radius: 0.6,
      imageUrl: '', status: 'approved', submittedBy: '', createdAt: null, updatedAt: null
    });
  }
  
  if (routeEnd) {
    points.push({
      id: 'routeEnd',
      name: 'End',
      description: '',
      category: 'Routing',
      lat: routeEnd.lat,
      lng: routeEnd.lng,
      type: 'route',
      color: '#8b5cf6', 
      radius: 0.6,
      imageUrl: '', status: 'approved', submittedBy: '', createdAt: null, updatedAt: null
    });
  }

  (dynamicOverlays || []).forEach(overlay => {
    points.push({
      id: overlay.id,
      name: overlay.title,
      description: overlay.description,
      category: overlay.type,
      lat: overlay.lat,
      lng: overlay.lng,
      type: overlay.type,
      color: overlay.type === 'traffic' ? '#ea580c' : '#9333ea', // orange vs purple
      radius: 0.6,
      imageUrl: '', status: 'approved', submittedBy: '', createdAt: null, updatedAt: null
    });
  });

  const hasElevation = activeLayers.includes('Elevation');
  const hasBorders = activeLayers.includes('Borders');
  const hasHistorical = activeLayers.includes('Historical Maps');
  const hasPopulation = activeLayers.includes('Population Density');

  const [worldBorders, setWorldBorders] = useState<any[]>([]);

  useEffect(() => {
    if (hasBorders && worldBorders.length === 0) {
      fetch('https://raw.githubusercontent.com/vasturiano/react-globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson')
        .then(res => res.json())
        .then(data => setWorldBorders(data.features || []))
        .catch(console.error);
    }
  }, [hasBorders]);

  let baseImage = "//unpkg.com/three-globe/example/img/earth-day.jpg"; // Default
  if (mapType === 'Satellite') {
    baseImage = "//unpkg.com/three-globe/example/img/earth-blue-marble.jpg";
  } else if (mapType === 'Terrain') {
    baseImage = "//unpkg.com/three-globe/example/img/earth-topology.png";
  }

  // fallback image logic prioritizing specific themes
  const globeImage = hasPopulation
      ? "//unpkg.com/three-globe/example/img/earth-night.jpg"
      : hasHistorical 
        ? "//unpkg.com/three-globe/example/img/earth-dark.jpg" 
        : hasElevation
          ? "//unpkg.com/three-globe/example/img/earth-water.png" 
          : baseImage;

  // Combine boundaries
  worldEvents.filter(e => e.active && e.lat && e.lng).forEach(e => {
    points.push({
      id: e.id,
      name: e.title,
      description: e.description,
      category: 'World Event',
      lat: e.lat as number,
      lng: e.lng as number,
      imageUrl: '',
      status: 'approved',
      submittedBy: '',
      createdAt: null,
      updatedAt: null,
      type: 'world_event',
      color: '#facc15',
      radius: 1.2
    });
  });

  const polygons = [];
  if (boundary) {
    polygons.push({ ...boundary, isSelection: true });
  }
  if (hasBorders) {
    polygons.push(...worldBorders.map(f => ({ ...f, isBorder: true })));
  }

  // For routes on 3d globe, map geojson to paths
  const paths = [];
  if (routeData && routeData.geometry) {
    paths.push({
      coords: routeData.geometry.coordinates.map((c: any) => ({ lat: c[1], lng: c[0] })),
      color: 'rgba(139, 92, 246, 0.8)'
    });
  }

  let mapEffects = '';
  if (worldEvents.some(e => e.active && e.effect === 'winter')) {
    mapEffects += ' grayscale-[0.6] sepia-[0.2] hue-rotate-[180deg] brightness-110';
  } else if (worldEvents.some(e => e.active && e.effect === 'spring')) {
    mapEffects += ' sepia-[0.3] hue-rotate-[-30deg] saturate-[1.5]';
  }

  return (
    <div className={`transition-all duration-1000 ${mapEffects}`} style={{ width: '100%', height: '100%', cursor: 'crosshair', backgroundColor: '#f8fafc' }}>
      <Globe
        ref={globeRef}
        width={dimensions.width}
        height={dimensions.height}
        globeImageUrl={globeImage}
        bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
        backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
        backgroundColor="#0f172a" // Real space color
        atmosphereColor="#3b82f6"
        atmosphereAltitude={0.15}
        onGlobeClick={(coords: any) => {
          lastSelected.current = { lat: coords.lat, lng: coords.lng };
          onLocationSelect({ lat: coords.lat, lng: coords.lng });
        }}
        pointsData={points}
        pointLat="lat"
        pointLng="lng"
        pointColor="color"
        pointAltitude={0.01}
        pointRadius="radius"
        pointLabel="name"
        onPointClick={(point: any) => {
          if (point.type === 'poi') {
            onPoiSelect(point as Poi);
          }
        }}
        polygonsData={polygons}
        polygonCapColor={(d: any) => d.isSelection ? 'rgba(59, 130, 246, 0.4)' : 'rgba(0, 0, 0, 0)'}
        polygonSideColor={(d: any) => d.isSelection ? 'rgba(59, 130, 246, 0.1)' : 'rgba(0, 0, 0, 0)'}
        polygonStrokeColor={(d: any) => d.isSelection ? '#2563eb' : 'rgba(255, 255, 255, 0.3)'}
        polygonAltitude={(d: any) => d.isSelection ? 0.012 : 0.005}
        pathsData={paths}
        pathPoints="coords"
        pathPointLat="lat"
        pathPointLng="lng"
        pathColor={() => 'rgba(139, 92, 246, 0.8)'}
        pathStroke={3}
      />
    </div>
  );
}
