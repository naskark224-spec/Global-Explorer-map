import { useEffect, useRef } from 'react';
import { FeatureGroup, MapContainer, TileLayer, Marker, Popup, useMapEvents, GeoJSON, WMSTileLayer, ZoomControl } from 'react-leaflet';
import L from 'leaflet';
import { Coordinates, Poi, DynamicOverlay } from '../types';

function isValidLatLng(lat: any, lng: any) {
  if (lat == null || lng == null) return false;
  const l1 = Number(lat);
  const l2 = Number(lng);
  return !isNaN(l1) && isFinite(l1) && !isNaN(l2) && isFinite(l2);
}

// Fix typical Leaflet icon routing issues in bundlers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom POI Icon for user submitted locations
const poiIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png', 
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
  className: 'hue-rotate-[150deg] filter' 
});

const selectedPoiIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [35, 51], // bigger
  iconAnchor: [17, 51],
  popupAnchor: [1, -34],
  shadowSize: [51, 51],
  className: 'hue-rotate-[300deg] brightness-125 filter' // reddish/pink
});

const routingIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
  className: 'hue-rotate-[200deg] opacity-75 filter' // light blue
});

const userIcon = L.divIcon({
  html: `<div class="relative flex items-center justify-center w-6 h-6">
           <div class="absolute w-full h-full bg-blue-500 rounded-full opacity-40 animate-ping"></div>
           <div class="absolute w-4 h-4 bg-white rounded-full shadow-[0_0_8px_rgba(0,0,0,0.4)] flex items-center justify-center">
             <div class="w-2.5 h-2.5 bg-blue-500 rounded-full"></div>
           </div>
         </div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const homeIcon = L.divIcon({
  html: `<div class="relative flex flex-col items-center justify-center">
           <div class="relative flex items-center justify-center w-10 h-10 bg-emerald-500 text-white rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.3)] border-2 border-white z-10">
             <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
           </div>
           <div class="w-1.5 h-3 bg-emerald-600 rounded-b-sm shadow-sm -mt-1"></div>
         </div>`,
  className: '',
  iconSize: [40, 52],
  iconAnchor: [20, 52],
  popupAnchor: [0, -52]
});

const trafficIcon = L.divIcon({
  html: `<div class="relative flex items-center justify-center w-6 h-6">
           <div class="absolute w-full h-full bg-orange-500 rounded-full opacity-60 animate-ping"></div>
           <div class="absolute w-4 h-4 bg-orange-500 rounded-full shadow-md flex items-center justify-center border-2 border-white"></div>
         </div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const eventIcon = L.divIcon({
  html: `<div class="relative flex items-center justify-center w-6 h-6">
           <div class="absolute w-full h-full bg-purple-500 rounded-full opacity-30"></div>
           <div class="absolute w-4 h-4 bg-purple-600 rounded-full shadow-md flex items-center justify-center border border-white text-[8px] text-white font-bold">★</div>
         </div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const getWorldEventIcon = (effect: string) => {
  let emoji = '🌟';
  let color = 'bg-yellow-500';
  
  if (effect === 'aurora') { emoji = '🌌'; color = 'bg-teal-500'; }
  if (effect === 'fireworks') { emoji = '🎆'; color = 'bg-orange-500'; }
  if (effect === 'meteor') { emoji = '🌠'; color = 'bg-indigo-500'; }
  if (effect === 'spring') { emoji = '🌸'; color = 'bg-pink-400'; }

  return L.divIcon({
    html: `<div class="relative flex items-center justify-center w-8 h-8 animate-bounce">
             <div class="absolute w-full h-full ${color} rounded-full opacity-40 animate-ping"></div>
             <div class="absolute w-6 h-6 ${color} rounded-full shadow-lg flex items-center justify-center border-2 border-white text-[12px] text-white">${emoji}</div>
           </div>`,
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
};

interface MapViewProps {
  onLocationSelect: (coords: Coordinates) => void;
  onPoiSelect: (poi: Poi) => void;
  onCenterChange: (center: Coordinates) => void;
  selectedLocation: Coordinates | null;
  selectedPoi?: Poi | null;
  pois: Poi[];
  boundary?: any | null;
  activeLayers?: string[];
  layerOpacities?: Record<string, number>;
  mapType?: string;
  userLocation?: Coordinates | null;
  routeData?: any | null;
  routeStart?: Coordinates | null;
  routeEnd?: Coordinates | null;
  homeLocation?: Coordinates | null;
  dynamicOverlays?: DynamicOverlay[];
  weatherRadarTime?: number | null;
  worldEvents?: import('../types').WorldEvent[];
  onZoomChange?: (zoom: number) => void;
}

function MapEventsHandler({ onLocationSelect, onCenterChange, onZoomChange, userLocation, routeData, selectedLocation }: { onLocationSelect: (coords: Coordinates) => void, onCenterChange: (center: Coordinates) => void, onZoomChange?: (zoom: number) => void, userLocation?: Coordinates | null, routeData?: any | null, selectedLocation?: Coordinates | null }) {
  const lastSelected = useRef<{lat: number, lng: number} | null>(null);

  const map = useMapEvents({
    click(e) {
      lastSelected.current = { lat: e.latlng.lat, lng: e.latlng.lng };
      onLocationSelect({
        lat: e.latlng.lat,
        lng: e.latlng.lng,
      });
    },
    moveend(e) {
      const center = e.target.getCenter();
      onCenterChange({ lat: center.lat, lng: center.lng });
    },
    zoomend(e) {
      if (onZoomChange) {
        onZoomChange(e.target.getZoom());
      }
    }
  });

  useEffect(() => {
    if (userLocation && isValidLatLng(userLocation.lat, userLocation.lng)) {
      const currentZoom = map.getZoom();
      const targetZoom = (currentZoom == null || isNaN(currentZoom) || currentZoom < 12) ? 18 : currentZoom;
      map.flyTo([userLocation.lat, userLocation.lng], targetZoom, { duration: 1 });
    }
  }, [userLocation, map]);

  useEffect(() => {
    if (selectedLocation) {
      if (lastSelected.current && lastSelected.current.lat === selectedLocation.lat && lastSelected.current.lng === selectedLocation.lng) {
        // Do not fly if the user just clicked on the map at this exact location
        return;
      }
      if (isValidLatLng(selectedLocation.lat, selectedLocation.lng)) {
        const currentZoom = map.getZoom();
        const targetZoom = (currentZoom == null || isNaN(currentZoom)) ? 18 : Math.max(currentZoom, 18);
        map.flyTo([selectedLocation.lat, selectedLocation.lng], targetZoom, { duration: 1 });
      }
    }
  }, [selectedLocation, map]);

  useEffect(() => {
    if (routeData && routeData.geometry) {
       // Fit bounds to route
       const g = L.geoJSON(routeData.geometry);
       const bounds = g.getBounds();
       if (bounds.isValid()) {
         map.fitBounds(bounds, { padding: [50, 50] });
       }
    }
  }, [routeData, map]);

  useEffect(() => {
    map.setMaxZoom(22);
  }, [map]);

  return null;
}

export default function MapView({ onLocationSelect, onPoiSelect, onCenterChange, onZoomChange, selectedLocation, selectedPoi, pois, boundary, activeLayers = [], layerOpacities = {}, mapType = 'Default', userLocation, routeData, routeStart, routeEnd, homeLocation, dynamicOverlays = [], weatherRadarTime, worldEvents = [] }: MapViewProps) {
  const featureGroupRef = useRef<any>(null);

  useEffect(() => {
    const handleClearBoundary = () => {
       if (featureGroupRef.current) featureGroupRef.current.clearLayers();
    };
    window.addEventListener('clear-drawn-area', handleClearBoundary);
    return () => window.removeEventListener('clear-drawn-area', handleClearBoundary);
  }, []);

  
  // Combine CSS effects for global events
  let mapEffects = '';
  if (worldEvents.some(e => e.active && e.effect === 'winter')) {
    mapEffects += ' grayscale-[0.6] sepia-[0.2] hue-rotate-[180deg] brightness-110';
  } else if (worldEvents.some(e => e.active && e.effect === 'spring')) {
    mapEffects += ' sepia-[0.3] hue-rotate-[-30deg] saturate-[1.5]';
  }

  return (
    <div className={`relative w-full h-full transition-all duration-1000 ${mapEffects}`}>
      <MapContainer
        center={[20, 0]}
        zoom={3}
        maxZoom={22}
        style={{ height: '100%', width: '100%', zIndex: 0 }}
        zoomControl={false}
        wheelPxPerZoomLevel={120}
        zoomAnimation={true}
        zoomSnap={0.5}
        zoomDelta={0.5}
      >
        <ZoomControl position="topright" />
      {mapType === 'Default' && (
        <TileLayer
          attribution='&copy; <a href="https://maps.google.com">Google Maps</a>'
          url="https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}"
          maxZoom={22}
          maxNativeZoom={20}
        />
      )}
      
      {mapType === 'Satellite' && (
        <TileLayer
          attribution='&copy; <a href="https://maps.google.com">Google Maps</a>'
          url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
          maxZoom={22}
          maxNativeZoom={20}
        />
      )}

      {mapType === 'Terrain' && (
        <TileLayer
          attribution='Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a>'
          url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
          maxZoom={22}
          maxNativeZoom={17}
        />
      )}

      {activeLayers.includes('Elevation') && (
        <TileLayer
          attribution='&copy; Esri'
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}"
          opacity={layerOpacities['Elevation'] ?? 0.6}
          maxZoom={22}
          maxNativeZoom={14}
        />
      )}

      {activeLayers.includes('Historical Maps') && (
        <TileLayer
          attribution='&copy; Esri'
          url="https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}"
          opacity={layerOpacities['Historical Maps'] ?? 1.0}
          maxZoom={22}
          maxNativeZoom={16}
        />
      )}

      {activeLayers.includes('Population Density') && (
        <WMSTileLayer
          attribution="&copy; SEDAC"
          url="https://sedac.ciesin.columbia.edu/geoserver/ows"
          layers="gpw-v4:gpw-v4-population-density-rev11_2020"
          format="image/png"
          transparent={true}
          opacity={layerOpacities['Population Density'] ?? 0.6}
        />
      )}

      {activeLayers.includes('Weather') && weatherRadarTime && (
        <TileLayer
          attribution='&copy; RainViewer'
          url={`https://tilecache.rainviewer.com/v2/radar/${weatherRadarTime}/256/{z}/{x}/{y}/2/1_1.png`}
          opacity={layerOpacities['Weather'] ?? 0.6}
        />
      )}

      <FeatureGroup ref={featureGroupRef}>
      </FeatureGroup>

      <MapEventsHandler 
        onLocationSelect={onLocationSelect} 
        onCenterChange={onCenterChange} 
        onZoomChange={onZoomChange}
        userLocation={userLocation} 
        routeData={routeData} 
        selectedLocation={selectedLocation}
      />
      
      {boundary && (
        <GeoJSON 
          key={JSON.stringify(boundary)} 
          data={boundary} 
          pathOptions={{
            color: '#3b82f6', 
            weight: 3,
            fillColor: '#3b82f6',
            fillOpacity: 0.15,
            className: 'animate-pulse' 
          }} 
        />
      )}

      {routeData?.geometry && (
        <GeoJSON 
          key={`route-${JSON.stringify(routeData.geometry.coordinates)}`}
          data={routeData.geometry}
          pathOptions={{
            color: '#8b5cf6', // Violet
            weight: 5,
            opacity: 0.8,
            dashArray: '10, 10'
          }}
        />
      )}

      {routeStart && isValidLatLng(routeStart.lat, routeStart.lng) && (
        <Marker position={[routeStart.lat, routeStart.lng]} icon={routingIcon} zIndexOffset={500} />
      )}
      {routeEnd && isValidLatLng(routeEnd.lat, routeEnd.lng) && (
        <Marker position={[routeEnd.lat, routeEnd.lng]} icon={routingIcon} zIndexOffset={500} />
      )}

      {homeLocation && isValidLatLng(homeLocation.lat, homeLocation.lng) && (
        <Marker position={[homeLocation.lat, homeLocation.lng]} icon={homeIcon} zIndexOffset={1500} />
      )}

      {userLocation && isValidLatLng(userLocation.lat, userLocation.lng) && (
        <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon} zIndexOffset={2000}>
        </Marker>
      )}

      {(dynamicOverlays || []).filter(overlay => isValidLatLng(overlay?.lat, overlay?.lng)).map(overlay => (
        <Marker 
          key={overlay.id}
          position={[overlay.lat, overlay.lng]} 
          icon={overlay.type === 'traffic' ? trafficIcon : eventIcon}
          zIndexOffset={800}
        >
          <Popup closeButton={false} className="custom-popup" offset={[0, -10]}>
            <div className="w-48 overflow-hidden rounded-lg p-3">
              <h3 className="font-bold text-[14px] leading-tight mb-1" style={{ color: overlay.type === 'traffic' ? '#ea580c' : '#9333ea' }}>
                 {overlay.type === 'traffic' ? '🚧 ' : '✨ '}{overlay.title}
              </h3>
              <p className="text-xs text-slate-600 mb-1">{overlay.description}</p>
              {overlay.severity && (
                 <div className="text-[10px] uppercase font-bold text-slate-400">Severity: {overlay.severity}</div>
              )}
              {overlay.date && (
                 <div className="text-[10px] uppercase font-bold text-slate-400">Date: {overlay.date}</div>
              )}
            </div>
          </Popup>
        </Marker>
      ))}

      {pois.filter(poi => isValidLatLng(poi.lat, poi.lng)).map(poi => (
        <Marker 
          key={poi.id}
          position={[poi.lat, poi.lng]} 
          icon={selectedPoi?.id === poi.id ? selectedPoiIcon : poiIcon}
          zIndexOffset={selectedPoi?.id === poi.id ? 1000 : 0}
          eventHandlers={{
            click: (e) => {
              // Just let the popup open, do not trigger the side panel automatically
              // so the user can see the popup first.
            }
          }}
        >
          <Popup closeButton={false} className="custom-popup" offset={[0, -30]}>
            <div className="w-48 overflow-hidden rounded-lg cursor-pointer" onClick={() => onPoiSelect(poi)}>
              {poi.imageUrl && (
                <img src={poi.imageUrl} alt={poi.name} className="w-full h-24 object-cover object-center bg-slate-100" />
              )}
              <div className="p-3">
                <h3 className="font-bold text-[14px] text-slate-800 leading-tight mb-1">{poi.name}</h3>
                <p className="text-xs text-slate-500 line-clamp-2">{poi.description}</p>
                {poi.rating !== undefined && (
                  <div className="flex items-center gap-1 mt-2">
                    <span className="text-amber-500 text-xs">{'★'.repeat(poi.rating)}{'☆'.repeat(5 - poi.rating)}</span>
                    <span className="text-xs font-bold text-amber-600">{poi.rating.toFixed(1)}</span>
                  </div>
                )}
              </div>
            </div>
          </Popup>
        </Marker>
      ))}

      {selectedLocation && isValidLatLng(selectedLocation.lat, selectedLocation.lng) && (
        <Marker position={[selectedLocation.lat, selectedLocation.lng]} />
      )}

      {worldEvents.filter(e => e.active && e.lat && e.lng && isValidLatLng(e.lat, e.lng)).map(evt => (
        <Marker 
          key={evt.id}
          position={[evt.lat as number, evt.lng as number]} 
          icon={getWorldEventIcon(evt.effect || '')}
          zIndexOffset={1800}
        >
          <Popup closeButton={false} className="custom-popup" offset={[0, -10]}>
            <div className="w-48 overflow-hidden rounded-lg p-3">
              <h3 className="font-bold text-[14px] leading-tight mb-1 text-indigo-700">
                 {evt.title}
              </h3>
              <p className="text-xs text-slate-600 mb-1">{evt.description}</p>
              <div className="text-[10px] uppercase font-bold text-indigo-400 mt-2">World Event Active</div>
            </div>
          </Popup>
        </Marker>
      ))}
      </MapContainer>
    </div>
  );
}
