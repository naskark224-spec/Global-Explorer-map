import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { X, Globe2, Search, Layers, LogIn, LogOut, ShieldAlert, Plus, Map as MapIcon, Globe, MapPin, Compass, Navigation, Sparkles, Home, Fuel, Utensils, Target, CornerDownRight, Bookmark, PlusCircle, Mic, Shield, Coffee, ShoppingCart, Banknote, MoreHorizontal, Sun, Cloud, CloudRain, Wand2, Info, Download, Share2, SlidersHorizontal, User } from 'lucide-react';

function TerraMindLogo() {
  return (
    <div className="flex items-center gap-2.5 pointer-events-auto select-none">
      <div className="relative w-[42px] h-[42px] rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 shadow-[0_4px_16px_rgba(79,70,229,0.3)] flex items-center justify-center p-[1px] group cursor-pointer hover:shadow-[0_8px_24px_rgba(79,70,229,0.4)] transition-all duration-300">
        <div className="w-full h-full bg-gradient-to-br from-indigo-600 to-purple-700 rounded-[15px] flex items-center justify-center relative overflow-hidden">
          {/* Subtle rotation effect */}
          <div className="absolute w-[200%] h-[200%] bg-[conic-gradient(from_0deg,transparent_0_310deg,rgba(255,255,255,0.4)_360deg)] animate-[spin_4s_linear_infinite] opacity-30 origin-center mix-blend-overlay"></div>
          <Compass className="w-[22px] h-[22px] text-white relative z-10" strokeWidth={2.5} />
          <Sparkles className="w-3 h-3 text-pink-200 absolute top-2 right-2 z-10" strokeWidth={3} />
        </div>
      </div>
      <div className="flex flex-col drop-shadow-md bg-white/30 backdrop-blur-sm px-1.5 py-1 rounded-lg -ml-1.5 pl-2.5">
        <span className="font-black text-[15px] leading-none tracking-tight text-slate-800 font-sans whitespace-nowrap">
          Global <span className="text-transparent bg-clip-text bg-gradient-to-br from-indigo-600 to-purple-600">Explorer</span> Maps
        </span>
        <span className="font-bold text-[8px] tracking-[0.08em] text-indigo-500 uppercase ml-[1px] mt-[3px] whitespace-nowrap">Terra Mind Explorer AI</span>
      </div>
    </div>
  );
}

// Ensure type definitions for document.getElementById are valid throughout the App
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import MapView from './components/MapView';
import GlobeView from './components/GlobeView';
import LocationPanel from './components/LocationPanel';
import PoiSubmissionForm from './components/PoiSubmissionForm';
import PoiEditForm from './components/PoiEditForm';
import ModerationPanel from './components/ModerationPanel';
import CategoriesPanel from './components/CategoriesPanel';
import AskMapsPanel from './components/AskMapsPanel';
import { WorldEventsPanel } from './components/WorldEventsPanel';
import { Coordinates, LocationDetails, Poi, WeatherData, DynamicOverlay, WorldEvent } from './types';
import { getLocationDetails, getAreaVibeInsight, getSmartInsight, fetchDynamicOverlays, smartSearchLocations } from './services/gemini';
import { fetchWikipediaImage, fetchAreaBoundary, fetchLiveWeather, fetchWeatherRadarTime, fetchRouteData, searchLocation, reverseGeocode, RouteData } from './services/external';
import { auth, db, signIn, signOut } from './services/firebase';
import { useAuth } from './contexts/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { getDistance } from './utils/distance';
import { exportToGeoJSON } from './utils/exportGeoJSON';

const ALL_LAYERS = ['Historical Sites', 'Geological Formations', 'Landmarks', 'Restaurants', 'Natural Wonders', 'Weather', 'Live Traffic', 'Local Events', 'Population Density', 'Elevation', 'Historical Maps'];

export default function App() {
  const { user, isAdmin } = useAuth();
  const [pois, setPois] = useState<Poi[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategoryFilter, setSearchCategoryFilter] = useState('All');
  const [searchRatingFilter, setSearchRatingFilter] = useState(0);
  const [showMineOnly, setShowMineOnly] = useState(false);

  const uniqueCategories = useMemo(() => {
    const cats = new Set(pois.map(p => p.category));
    return ['All', ...Array.from(cats)].filter(Boolean) as string[];
  }, [pois]);
  
  const [externalResults, setExternalResults] = useState<{lat: number; lng: number; displayName: string}[]>([]);
  const [isSearchingExternal, setIsSearchingExternal] = useState(false);
  const [activeLayers, setActiveLayers] = useState<string[]>(['Historical Sites', 'Geological Formations', 'Weather', 'Natural Wonders']);
  const [mapType, setMapType] = useState<string>('Default');

  const [selectedCoords, setSelectedCoords] = useState<Coordinates | null>(null);
  const [mapCenter, setMapCenter] = useState<Coordinates>({ lat: 20, lng: 0 });
  const [mapZoom, setMapZoom] = useState<number>(3);
  const [showZoomToast, setShowZoomToast] = useState(false);
  const initialZoomRef = useRef(true);
  
  useEffect(() => {
    if (initialZoomRef.current) {
      initialZoomRef.current = false;
      return;
    }
    setShowZoomToast(true);
    const timer = setTimeout(() => {
      setShowZoomToast(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [mapZoom]);

  const [details, setDetails] = useState<LocationDetails | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  
  const [selectedPoi, setSelectedPoi] = useState<Poi | null>(null);
  const [centerWeather, setCenterWeather] = useState<WeatherData | null>(null);
  const [drawnArea, setDrawnArea] = useState<any | null>(null);
  const [dynamicOverlays, setDynamicOverlays] = useState<DynamicOverlay[]>([]);
  const [weatherRadarTime, setWeatherRadarTime] = useState<number | null>(null);

  useEffect(() => {
    if (activeLayers.includes('Weather') && !weatherRadarTime) {
      fetchWeatherRadarTime().then(t => { if(t) setWeatherRadarTime(t) });
    }
  }, [activeLayers, weatherRadarTime]);

  useEffect(() => {
    let active = true;
    const needsFetch = activeLayers.includes('Live Traffic') || activeLayers.includes('Local Events');
    if (needsFetch) {
      const timer = setTimeout(async () => {
        const overlays = await fetchDynamicOverlays(mapCenter, activeLayers);
        if (active) {
          setDynamicOverlays(overlays);
        }
      }, 1500); // 1.5s debounce to save quota
      return () => { active = false; clearTimeout(timer); };
    } else {
      setDynamicOverlays([]);
    }
    return () => { active = false; };
  }, [mapCenter, activeLayers]);

  const [showSubmissionForm, setShowSubmissionForm] = useState(false);
  const [poiToEdit, setPoiToEdit] = useState<Poi | null>(null);
  const [showModeration, setShowModeration] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [showSmartFilters, setShowSmartFilters] = useState(false);
  const [showAskMaps, setShowAskMaps] = useState(false);
  const [askMapsInitialQuery, setAskMapsInitialQuery] = useState('');
  const [toast, setToast] = useState<{ message: string, type?: 'success'|'error'|'info' } | null>(null);

  const showToast = (message: string, type: 'success'|'error'|'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  useEffect(() => {
    const handleGlobalToast = (e: Event) => {
      const customEvent = e as CustomEvent<{ message: string, type?: 'success'|'error'|'info' }>;
      showToast(customEvent.detail.message, customEvent.detail.type || 'info');
    };
    window.addEventListener('show-toast', handleGlobalToast);
    return () => window.removeEventListener('show-toast', handleGlobalToast);
  }, []);
  const [showLayersMenu, setShowLayersMenu] = useState(false);
  const [showWorldEventsPanel, setShowWorldEventsPanel] = useState(false);
  const [worldEvents, setWorldEvents] = useState<WorldEvent[]>([]);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [localVibeState, setLocalVibeState] = useState<'hidden' | 'collapsed' | 'expanded'>('collapsed');
  const [aiVibeInsight, setAiVibeInsight] = useState<string | null>(null);
  const [aiVibeLoading, setAiVibeLoading] = useState(false);
  
  const [smartInsightData, setSmartInsightData] = useState<{type: string, text: string} | null>(null);
  const [smartInsightLoading, setSmartInsightLoading] = useState(false);
  const [layerOpacities, setLayerOpacities] = useState<Record<string, number>>({
    'Elevation': 0.6,
    'Population Density': 0.6,
    'Historical Maps': 1.0
  });

  const updateLayerOpacity = (layer: string, opacity: number) => {
    setLayerOpacities(prev => ({ ...prev, [layer]: opacity }));
  };

  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [homeLocation, setHomeLocation] = useState<Coordinates | null>(() => {
    try {
      const saved = localStorage.getItem('maps_home_location');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.lat === 'number' && !isNaN(parsed.lat) && typeof parsed.lng === 'number' && !isNaN(parsed.lng)) {
          return parsed;
        }
      }
    } catch (e) {}
    return null;
  });
  const [routingMode, setRoutingMode] = useState(false);
  const [routeStart, setRouteStart] = useState<Coordinates | null>(null);
  const [routeEnd, setRouteEnd] = useState<Coordinates | null>(null);
  const [routeData, setRouteData] = useState<RouteData | null>(null);

  const handleSetHome = async () => {
    const newHome = selectedCoords || mapCenter;
    setHomeLocation(newHome);
    localStorage.setItem('maps_home_location', JSON.stringify(newHome));
    showToast("Saving home...", "info");
    const address = await reverseGeocode(newHome.lat, newHome.lng);
    showToast(address ? `Home set to: ${address}` : "Home location saved!", "success");
  };

  const handleGoHome = () => {
    if (homeLocation) {
      setMapCenter(homeLocation);
      handleLocationSelect(homeLocation);
    } else {
      showToast("Please set a home location first.", "error");
    }
  };

  const handleExportData = () => {
    const isFiltering = searchQuery.trim() !== '' || searchCategoryFilter !== 'All' || searchRatingFilter !== 0;
    const dataToExport = isFiltering ? searchResults : pois;
    exportToGeoJSON(dataToExport, details?.boundary);
    showToast(`Exported ${dataToExport.length} locations to GeoJSON`);
  };

  const handleShareLocation = async () => {
    const loc = selectedCoords || selectedPoi;
    const lat = loc ? loc.lat : mapCenter.lat;
    const lng = loc ? loc.lng : mapCenter.lng;
    
    let title = 'Explore Map';
    let text = 'Check out this area on the map!';
    
    if (loc && details) {
      title = details.name || 'Map Location';
      text = `Check out ${title} on the map!`;
    }

    const url = new URL(window.location.href);
    url.searchParams.set('lat', lat.toString());
    url.searchParams.set('lng', lng.toString());
    const shareUrl = url.toString();
    
    if (navigator.share) {
       try {
         await navigator.share({
           title,
           text,
           url: shareUrl,
         });
         return;
       } catch (err) {
         if ((err as Error).name !== 'AbortError') {
           console.log("Error sharing:", err);
         }
       }
    }
    
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Location link copied to clipboard!');
    } catch (err) {
      showToast('Failed to copy link', 'error');
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const latParam = params.get('lat');
    const lngParam = params.get('lng');
    if (latParam && lngParam) {
      const lat = parseFloat(latParam);
      const lng = parseFloat(lngParam);
      if (!isNaN(lat) && !isNaN(lng)) {
        setMapCenter({ lat, lng });
        setSelectedCoords({ lat, lng });
      }
    }
  }, []);

  useEffect(() => {
    const q1 = query(collection(db, 'pois'), where('status', '==', 'approved'));
    const unsub = onSnapshot(q1, (snapshot) => {
      const results: Poi[] = [];
      snapshot.forEach(doc => results.push({ id: doc.id, ...doc.data() } as Poi));
      setPois(results);
    });
    return () => unsub();
  }, []);

  const handleCenterChange = useCallback((coords: Coordinates) => {
    setMapCenter(prev => {
      if (Math.abs(prev.lat - coords.lat) > 0.2 || Math.abs(prev.lng - coords.lng) > 0.2) {
        return coords;
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    setAiVibeInsight(null);
    setSmartInsightData(null);
    let active = true;
    if (activeLayers.includes('Weather')) {
      const timer = setTimeout(async () => {
        const targetLat = selectedCoords?.lat || selectedPoi?.lat || mapCenter.lat;
        const targetLng = selectedCoords?.lng || selectedPoi?.lng || mapCenter.lng;
        const w = await fetchLiveWeather(targetLat, targetLng);
        if (active && w) {
          setCenterWeather(w);
        }
      }, 500);
      return () => { active = false; clearTimeout(timer); };
    } else {
      setCenterWeather(null);
    }
    return () => { active = false; };
  }, [mapCenter, activeLayers, selectedCoords, selectedPoi]);

  const handleLocationSelect = async (coords: Coordinates) => {
    if (routingMode) {
      if (!routeStart) {
        setRouteStart(coords);
      } else if (!routeEnd) {
        setRouteEnd(coords);
        const rData = await fetchRouteData(routeStart.lat, routeStart.lng, coords.lat, coords.lng);
        setRouteData(rData);
      } else {
        // Reset routing and start over
        setRouteStart(coords);
        setRouteEnd(null);
        setRouteData(null);
      }
      return;
    }

    setSelectedPoi(null);
    setSelectedCoords(coords);
    setShowSubmissionForm(false);
    setAiLoading(true);
    setDetails(null);
    try {
      // Fetch Gemini base data
      const result = await getLocationDetails(coords);
      
      // Fetch supplementary data in parallel
      const [imageUrl, boundary] = await Promise.all([
        fetchWikipediaImage(result.imageQuery),
        fetchAreaBoundary(coords.lat, coords.lng)
      ]);

      setDetails({
        ...result,
        imageUrl,
        boundary
      });
    } catch (error: any) {
      const errorStr = JSON.stringify(error) + String(error?.message || '') + String(error);
      const isRateLimit = errorStr.includes('429') || errorStr.includes('EXHAUSTED');
      if (!isRateLimit) {
        console.error(error);
      }
      setDetails({
        name: isRateLimit ? "Quota Exceeded" : "Location Error",
        type: "Error",
        description: isRateLimit 
          ? "AI services are currently over capacity. Please check your API quota or try again later."
          : "Failed to fetch details for this location. Please try again.",
        pointsOfInterest: [],
        climate: "Unknown",
        imageQuery: "Empty",
        imageUrl: undefined,
        boundary: undefined
      });
    } finally {
      setAiLoading(false);
    }
  };

  const generateLocalInsight = async () => {
    setAiVibeLoading(true);
    const nearbyPois = pois.filter(p => getDistance(p.lat, p.lng, mapCenter.lat, mapCenter.lng) < 5).slice(0, 5).map(p => p.name);
    try {
      const insight = await getAreaVibeInsight(mapCenter, nearbyPois);
      setAiVibeInsight(insight);
    } catch (e: any) {
      const errorStr = JSON.stringify(e) + String(e?.message || '') + String(e);
      const isRateLimit = errorStr.includes('429') || errorStr.includes('EXHAUSTED');
      setAiVibeInsight(isRateLimit 
        ? "AI services are currently over capacity. Please try again later." 
        : "Couldn't generate an insight for this area right now.");
    } finally {
      setAiVibeLoading(false);
    }
  };

  const generateSmartInsightAction = async (type: 'evening' | 'photo' | 'history' | 'eat' | 'nature' | 'shopping' | 'coffee') => {
    setSmartInsightLoading(true);
    setSmartInsightData(null);
    const nearbyPois = pois.filter(p => getDistance(p.lat, p.lng, mapCenter.lat, mapCenter.lng) < 5).slice(0, 5).map(p => p.name);
    try {
      const text = await getSmartInsight(mapCenter, nearbyPois, type);
      setSmartInsightData({ type, text });
    } catch (e: any) {
      setSmartInsightData({ type, text: "Feature temporarily unavailable. Please try again." });
    } finally {
      setSmartInsightLoading(false);
    }
  };



  useEffect(() => {
    const handleOpenPoiSubmission = () => {
      setShowSubmissionForm(true);
    };
    const handleMapAreaDrawn = (e: any) => {
      const { bounds, center } = e.detail;
      setMapCenter({ lat: center.lat, lng: center.lng });
      setDrawnArea({ _southWest: bounds._southWest, _northEast: bounds._northEast });
      setShowAskMaps(true);
    };
    window.addEventListener('open-poi-submission', handleOpenPoiSubmission);
    window.addEventListener('map-area-drawn', handleMapAreaDrawn);
    return () => {
      window.removeEventListener('open-poi-submission', handleOpenPoiSubmission);
      window.removeEventListener('map-area-drawn', handleMapAreaDrawn);
    };
  }, []);

  const handlePoiSelect = (poi: Poi) => {
    setSelectedCoords(null);
    setDetails(null);
    setShowSubmissionForm(false);
    setSelectedPoi(poi);
  };

  const closePanels = () => {
    setSelectedCoords(null);
    setDetails(null);
    setSelectedPoi(null);
    setLocalVibeState('collapsed');
  };

  const filteredPois = useMemo(() => {
    return pois.filter(poi => {
      if (showMineOnly && poi.submittedBy !== user?.uid) return false;

      if (searchCategoryFilter !== 'All') {
        if (poi.category !== searchCategoryFilter) return false;
      } else {
        if (!activeLayers.includes(poi.category)) return false;
      }

      if (searchRatingFilter !== 0 && (poi.rating || 0) < searchRatingFilter) return false;

      const lowerQuery = searchQuery.toLowerCase().trim();
      if (lowerQuery) {
        const matchText = (poi.name?.toLowerCase() || '').includes(lowerQuery) || 
          (poi.category?.toLowerCase() || '').includes(lowerQuery) ||
          ((poi.tags || []).some(t => t.toLowerCase().includes(lowerQuery)));
        if (!matchText) return false;
      }

      return true;
    });
  }, [pois, activeLayers, searchCategoryFilter, searchRatingFilter, searchQuery, showMineOnly, user]);

  // Sort search results by proximity + relevance
  const searchResults = useMemo(() => {
    if (!searchQuery.trim() && searchCategoryFilter === 'All' && searchRatingFilter === 0 && !showMineOnly) return [];
    
    const lowerQuery = searchQuery.toLowerCase().trim();
    const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordBoundaryRegex = lowerQuery ? new RegExp(`\\b${escapeRegExp(lowerQuery)}`, 'i') : null;

    const results = pois.filter(poi => {
      if (showMineOnly && poi.submittedBy !== user?.uid) return false;
      const matchCat = searchCategoryFilter === 'All' || poi.category === searchCategoryFilter;
      const matchRating = searchRatingFilter === 0 || (poi.rating && poi.rating >= searchRatingFilter);
      if (!lowerQuery) return matchCat && matchRating;
      
      const matchText = (poi.name?.toLowerCase() || '').includes(lowerQuery) || 
        (poi.category?.toLowerCase() || '').includes(lowerQuery) ||
        ((poi.tags || []).some(t => t.toLowerCase().includes(lowerQuery)));

      return matchCat && matchRating && matchText;
    });
    
    const scoredResults = results.map(poi => {
       const distance = getDistance(mapCenter.lat, mapCenter.lng, poi.lat, poi.lng);
       let score = 0;
       
       if (lowerQuery) {
         const nameLower = poi.name?.toLowerCase() || '';
         const categoryLower = poi.category?.toLowerCase() || '';
         
         if (nameLower === lowerQuery) {
           score = 100; // Exact name match
         } else if (categoryLower === lowerQuery) {
           score = 90; // Exact category match
         } else if (nameLower.startsWith(lowerQuery)) {
           score = 80; // Name starts with
         } else if (categoryLower.startsWith(lowerQuery)) {
           score = 70; // Category starts with
         } else if (wordBoundaryRegex && wordBoundaryRegex.test(nameLower)) {
           score = 60; // Name word starts with
         } else if (wordBoundaryRegex && wordBoundaryRegex.test(categoryLower)) {
           score = 50; // Category word starts with
         } else if (nameLower.includes(lowerQuery)) {
           score = 40; // Name contains
         } else {
           score = 30; // Category contains
         }
       }
       
       return { ...poi, distance, score };
    });

    scoredResults.sort((a, b) => {
       if (a.score !== b.score) return b.score - a.score; // Higher score first
       return a.distance - b.distance; // Then smaller distance
    });

    return scoredResults;
  }, [pois, searchQuery, mapCenter, searchCategoryFilter, searchRatingFilter, showMineOnly, user]);

  useEffect(() => {
    let active = true;
    if (searchQuery.length > 2) {
      setIsSearchingExternal(true);
      const timer = setTimeout(async () => {
        try {
          const [smartResults, nomResults] = await Promise.all([
            smartSearchLocations(searchQuery, mapCenter),
            searchLocation(searchQuery)
          ].map(p => p.catch(e => [] as any[])));
          
          if (active) {
            // Merge results, removing duplicates by name or near locations
            const merged = [...nomResults];
            smartResults.forEach((sr: any) => {
              if (!merged.some(m => Math.abs(m.lat - sr.lat) < 0.01 && Math.abs(m.lng - sr.lng) < 0.01)) {
                merged.push(sr);
              }
            });
            setExternalResults(merged);
            setIsSearchingExternal(false);
          }
        } catch (e) {
          if (active) {
            setExternalResults([]);
            setIsSearchingExternal(false);
          }
        }
      }, 500);
      return () => { active = false; clearTimeout(timer); };
    } else {
      setExternalResults([]);
      setIsSearchingExternal(false);
      return () => { active = false; };
    }
  }, [searchQuery]);

  const toggleLayer = (layer: string) => {
    setActiveLayers(prev => prev.includes(layer) ? prev.filter(l => l !== layer) : [...prev, layer]);
  };

  return (
    <div className="relative w-full h-screen bg-slate-900 overflow-hidden font-sans text-slate-900 select-none">
      <AnimatePresence>
        {viewMode === '2d' && showZoomToast && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute bottom-24 right-4 sm:bottom-6 sm:right-6 z-[2000] px-3 py-1.5 bg-slate-800/80 backdrop-blur-md text-white rounded-lg font-medium text-xs shadow-md pointer-events-none"
          >
            Zoom level: {mapZoom}
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Map Content (Background layer) */}
      <div className="absolute inset-0 z-0">
        {viewMode === '2d' ? (
          <MapView 
            onLocationSelect={handleLocationSelect} 
            onPoiSelect={handlePoiSelect}
            onCenterChange={handleCenterChange}
            onZoomChange={(z) => setMapZoom(Math.round(z))}
            selectedLocation={selectedCoords} 
            selectedPoi={selectedPoi}
            pois={filteredPois}
            boundary={details?.boundary}
            activeLayers={activeLayers}
            layerOpacities={layerOpacities}
            mapType={mapType}
            userLocation={userLocation}
            homeLocation={homeLocation}
            routeData={routeData}
            routeStart={routeStart}
            routeEnd={routeEnd}
            dynamicOverlays={dynamicOverlays}
            weatherRadarTime={weatherRadarTime}
            worldEvents={worldEvents}
          />
        ) : (
          <GlobeView 
            onLocationSelect={handleLocationSelect} 
            onPoiSelect={handlePoiSelect}
            onCenterChange={handleCenterChange}
            selectedLocation={selectedCoords} 
            selectedPoi={selectedPoi}
            pois={filteredPois}
            boundary={details?.boundary}
            activeLayers={activeLayers}
            mapType={mapType}
            routingModeActive={routingMode}
            userLocation={userLocation}
            homeLocation={homeLocation}
            routeData={routeData}
            routeStart={routeStart}
            routeEnd={routeEnd}
            dynamicOverlays={dynamicOverlays}
            weatherRadarTime={weatherRadarTime}
            worldEvents={worldEvents}
          />
        )}
      </div>

      {/* Top Brand & Search Container */}
      <div className="absolute top-3 left-3 md:top-4 md:left-4 z-[1000] flex flex-col gap-3 pointer-events-none w-[calc(100%-24px)] md:w-auto">
        {/* Brand Logo - Top Left */}
        <div className="hidden md:block select-none pointer-events-auto">
          <TerraMindLogo />
        </div>
      </div>

      {/* Top Floating Search & Quick Actions */}
      <div className="absolute top-3 md:top-4 left-3 right-3 md:left-1/2 md:-translate-x-1/2 md:right-auto z-[1000] flex flex-col gap-3 pointer-events-none md:w-[480px]">
        {/* Mobile Logo */}
        <div className="md:hidden flex justify-center mb-1 -mt-1 pointer-events-auto">
          <TerraMindLogo />
        </div>
        {/* Search Input Pill */}
        <div className="flex items-center bg-white rounded-full shadow-md p-2 pointer-events-auto border border-slate-100">
          <MapPin className="w-6 h-6 text-blue-500 ml-2 shrink-0" />
          <input 
            type="text"
            placeholder="Search here..."
            className="flex-1 min-w-0 bg-transparent border-none outline-none px-3 text-[17px] text-slate-800 placeholder-slate-500 font-normal"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchQuery.trim().length > 0) {
                setAskMapsInitialQuery(searchQuery);
                setShowAskMaps(true);
                setShowSmartFilters(false);
                setSearchQuery('');
              }
            }}
          />
          <button 
            type="button"
            onClick={() => setShowSmartFilters(!showSmartFilters)}
            className={`px-3 py-1.5 rounded-full transition shrink-0 flex items-center gap-1.5 text-sm font-medium ${showSmartFilters || searchCategoryFilter !== 'All' || searchRatingFilter !== 0 || showMineOnly ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <SlidersHorizontal className="w-5 h-5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">
               {searchCategoryFilter !== 'All' ? searchCategoryFilter : 'Filters'} 
               {searchRatingFilter > 0 ? ` • ${searchRatingFilter}+ ★` : ''}
               {showMineOnly ? ` • Mine` : ''}
            </span>
            {(searchCategoryFilter !== 'All' || searchRatingFilter !== 0 || showMineOnly) && (
              <span className="w-2.5 h-2.5 sm:w-2 sm:h-2 rounded-full bg-indigo-500 absolute sm:static top-2 right-2 border border-white shrink-0"></span>
            )}
          </button>
          
          <div className="w-px h-6 bg-slate-200 mx-1"></div>
          
          <div className="pr-1 pl-1 shrink-0">
            {user ? (
              <div className="relative group">
                <img 
                  src={user.photoURL || `https://ui-avatars.com/api/?name=${user.email?.replace(/[^a-zA-Z]/g, '') || 'U'}&background=random`} 
                  alt="User" 
                  className="w-8 h-8 rounded-full shadow-sm cursor-pointer border border-slate-200" 
                />
                <div className="absolute right-0 top-10 w-48 bg-white rounded-lg shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-opacity z-50 border border-slate-100">
                  <div className="p-3 border-b border-slate-100">
                    <p className="font-medium text-sm text-slate-800 truncate">{user.displayName || 'User'}</p>
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                  </div>
                  {isAdmin && (
                    <button onClick={() => setShowModeration(!showModeration)} className="w-full text-left px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                      <Shield className="w-4 h-4" /> Moderation
                    </button>
                  )}
                  <button onClick={signOut} className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-slate-50 flex items-center gap-2 rounded-b-lg">
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <button onClick={signIn} className="w-8 h-8 flex items-center justify-center bg-[#fadb5f] rounded-full cursor-pointer hover:bg-[#f2c730] shadow-sm pointer-events-auto transition-colors border border-yellow-500/30">
                 <span className="text-yellow-800 text-sm font-bold">In</span>
              </button>
            )}
          </div>
        </div>

        {/* Smart Filters Panel */}
        <AnimatePresence>
          {showSmartFilters && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-16 left-0 right-0 sm:left-auto sm:right-0 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200/60 p-5 z-[1001] pointer-events-auto backdrop-blur-xl bg-white/95"
            >
              <div className="flex justify-between items-center mb-5">
                <h3 className="font-semibold text-slate-800 text-[15px] flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-500" /> Smart Filters
                </h3>
                {(searchCategoryFilter !== 'All' || searchRatingFilter !== 0 || showMineOnly) && (
                  <button 
                    onClick={() => {
                      setSearchCategoryFilter('All');
                      setSearchRatingFilter(0);
                      setShowMineOnly(false);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full transition-colors"
                  >
                    Reset all
                  </button>
                )}
              </div>
              
              <div className="space-y-5">
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-2.5">Category</label>
                  <div className="relative">
                    <select 
                       value={searchCategoryFilter} 
                       onChange={(e) => setSearchCategoryFilter(e.target.value)}
                       className="w-full bg-slate-50 border border-slate-200 outline-none text-sm text-slate-800 px-4 py-2.5 rounded-xl cursor-pointer font-medium appearance-none hover:bg-slate-100 transition-colors focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300"
                    >
                      {uniqueCategories.map(cat => (
                        <option key={cat} value={cat}>{cat === 'All' ? 'Any Category' : cat}</option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                      <CornerDownRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </div>
                </div>
                
                {user && (
                  <div>
                    <label className="block text-[13px] font-semibold text-slate-700 mb-2.5">Ownership</label>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => setShowMineOnly(!showMineOnly)}
                        className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2 ${
                          showMineOnly
                            ? 'bg-indigo-500 text-white shadow-indigo-200 hover:bg-indigo-600 scale-[1.02]'
                            : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-500'
                        }`}
                      >
                        <User className="w-4 h-4" />
                        My Places Only
                      </button>
                    </div>
                  </div>
                )}
                
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-2.5">Minimum Rating</label>
                  <div className="flex gap-2">
                    {[5, 4, 3, 2, 1].map(rating => (
                      <button
                        key={rating}
                        type="button"
                        onClick={() => setSearchRatingFilter(rating === searchRatingFilter ? 0 : rating)}
                        className={`flex-1 py-2 rounded-xl text-sm font-semibold flex flex-col items-center justify-center transition-all shadow-sm ${
                          searchRatingFilter >= rating 
                            ? 'bg-amber-400 text-white shadow-amber-200 hover:bg-amber-500 scale-[1.02]'
                            : 'bg-white border border-slate-200 text-slate-500 hover:border-amber-300 hover:text-amber-500'
                        }`}
                      >
                        <span>{rating}+</span>
                        <span className="text-[10px] mt-0.5 opacity-80 leading-none">★</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search Results Dropdown */}
        {(searchQuery || searchCategoryFilter !== 'All' || searchRatingFilter !== 0) && (
          <div className="bg-white rounded-2xl shadow-xl mt-0 overflow-hidden border border-slate-100 flex flex-col max-h-[40vh] overflow-y-auto custom-scrollbar pointer-events-auto">
            {searchQuery.length > 2 && (
              <div 
                className="px-4 py-3 bg-indigo-50/50 hover:bg-indigo-50 cursor-pointer flex gap-3 items-center border-b border-slate-100 transition-colors group"
                onClick={() => {
                   setAskMapsInitialQuery(searchQuery);
                   setShowAskMaps(true);
                   setShowSmartFilters(false);
                   setSearchQuery('');
                }}
              >
                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-indigo-600 group-hover:scale-110 transition-transform"/>
                </div>
                <div>
                   <div className="text-sm font-semibold text-indigo-800">Ask Map AI about "{searchQuery}"</div>
                   <div className="text-[11px] text-indigo-500">Get intelligent suggestions for this area</div>
                </div>
              </div>
            )}
            {searchResults.map(poi => (
              <div 
                key={poi.id} 
                onClick={() => {
                  setSearchQuery(''); 
                  setShowSmartFilters(false);
                  if (typeof poi.lat === 'number' && !isNaN(poi.lat) && typeof poi.lng === 'number' && !isNaN(poi.lng)) {
                    setMapCenter({lat: poi.lat, lng: poi.lng});
                  }
                  handlePoiSelect(poi);
                }}
                className="px-4 py-3 hover:bg-slate-50 border-b border-slate-100 last:border-0 cursor-pointer flex justify-between items-center transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-slate-500"/>
                  </div>
                  <div className="overflow-hidden">
                    <div className="text-sm font-semibold text-slate-800 truncate">{poi.name}</div>
                    <div className="text-[11px] text-slate-500">{poi.category}</div>
                  </div>
                </div>
                <div className="text-xs font-medium text-slate-500 shrink-0">
                  {poi.distance < 100 ? poi.distance.toFixed(1) : Math.round(poi.distance)} km
                </div>
              </div>
            ))}
            {isSearchingExternal && (
               <div className="p-4 flex items-center justify-center gap-2 text-sm text-slate-500 italic">
                 <div className="w-4 h-4 border-2 border-slate-300 border-t-blue-500 rounded-full animate-spin"></div>
                 Searching worldwide...
               </div>
            )}
            {!isSearchingExternal && externalResults.map((ext, idx) => (
              <div 
                key={`ext-${idx}`} 
                onClick={() => {
                  setSearchQuery(''); 
                  setShowSmartFilters(false);
                  if (typeof ext.lat === 'number' && !isNaN(ext.lat) && typeof ext.lng === 'number' && !isNaN(ext.lng)) {
                    setMapCenter({lat: ext.lat, lng: ext.lng});
                    handleLocationSelect({lat: ext.lat, lng: ext.lng});
                  }
                }}
                className="px-4 py-3 hover:bg-slate-50 border-b border-slate-100 last:border-0 cursor-pointer flex items-center transition-colors"
              >
                <div className="flex items-center gap-3 w-full">
                  <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
                    <Globe2 className="w-4 h-4 text-blue-500"/>
                  </div>
                  <div className="overflow-hidden">
                    <div className="text-sm font-semibold text-slate-800 truncate">{ext.displayName.split(',')[0]}</div>
                    <div className="text-[11px] text-slate-500 truncate">{ext.displayName}</div>
                  </div>
                </div>
              </div>
            ))}
            
            {!isSearchingExternal && searchResults.length === 0 && externalResults.length === 0 && (
              <div className="p-4 text-center text-sm text-slate-500">
                No results found {searchQuery ? `for "${searchQuery}"` : 'matching your criteria'}
              </div>
            )}
          </div>
        )}

        {/* Quick Action Pills horizontally scrollable */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pointer-events-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          <button 
            onClick={() => setShowAskMaps(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0"
          >
            <Sparkles className="w-4 h-4 text-blue-500" /> Ask Maps
          </button>
          <button onClick={handleShareLocation} className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0">
            <Share2 className="w-4 h-4 text-slate-600" /> Share Location
          </button>
          <button onClick={handleExportData} className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0">
            <Download className="w-4 h-4 text-slate-600" /> Export Data
          </button>
          <button onClick={handleSetHome} className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0">
            <Home className="w-4 h-4 text-slate-600" /> Set home
          </button>
          <button onClick={() => setSearchQuery('Restaurant')} className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0">
            <Utensils className="w-4 h-4 text-slate-600" /> Restaurant
          </button>
          <button onClick={() => setSearchQuery('Coffee')} className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0">
             <Coffee className="w-4 h-4 text-slate-600" /> Coffee
          </button>
          <button onClick={() => setSearchQuery('Groceries')} className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0">
             <ShoppingCart className="w-4 h-4 text-slate-600" /> Groceries
          </button>
          <button onClick={() => setSearchQuery('ATM')} className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0">
             <span className="text-[11px] font-bold tracking-tight text-slate-600 border border-slate-600 rounded-[3px] px-[2px]">ATM</span> ATMs
          </button>
          <button 
            onClick={() => setShowCategories(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-slate-100 whitespace-nowrap text-sm font-medium text-slate-800 hover:bg-slate-50 transition shrink-0"
          >
             <MoreHorizontal className="w-4 h-4 text-slate-600" /> More
          </button>
        </div>
      </div>

      {/* Map Actions Top Right */}
      <div className="absolute right-4 top-36 sm:top-28 z-[1000] flex flex-col gap-3">
        <button 
          onClick={() => setShowWorldEventsPanel(!showWorldEventsPanel)}
          className="w-[42px] h-[42px] bg-indigo-50 text-indigo-600 rounded-full shadow-md flex items-center justify-center hover:bg-indigo-100 transition border border-indigo-200 relative group pointer-events-auto"
          title="World Events"
        >
          <Sparkles className="w-5 h-5" />
          <div className="absolute right-12 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition whitespace-nowrap pointer-events-none">
            World Events
          </div>
        </button>

        <button 
          onClick={() => setViewMode(viewMode === '2d' ? '3d' : '2d')}
          className="w-[42px] h-[42px] bg-slate-800 text-white rounded-full shadow-md flex items-center justify-center hover:bg-slate-700 transition border border-slate-700 relative group pointer-events-auto"
          title="Toggle 3D View"
        >
          {viewMode === '2d' ? <Globe className="w-5 h-5" /> : <MapIcon className="w-5 h-5" />}
          <div className="absolute right-12 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition whitespace-nowrap pointer-events-none">
            Switch to {viewMode === '2d' ? '3D Globe' : '2D Map'}
          </div>
        </button>

        {/* Layer picker drop-left */}
        <div className="group relative pointer-events-auto">
          <button 
            onClick={() => setShowLayersMenu(!showLayersMenu)}
            className="w-[42px] h-[42px] bg-[#a8dbd6] rounded-full shadow-md flex items-center justify-center text-[#156e66] hover:bg-[#8ecfc8] transition border border-[#8ecfc8]"
            title="Map Layers"
          >
            <Layers className="w-5 h-5" />
          </button>
          
          <div className={`absolute right-14 top-0 w-[420px] max-w-[calc(100vw-80px)] bg-white border border-slate-200 shadow-2xl rounded-2xl p-4 transition-all duration-200 ease-in-out ${showLayersMenu ? 'opacity-100 translate-x-0 pointer-events-auto' : 'opacity-0 translate-x-4 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 group-hover:pointer-events-auto'} max-h-[80vh] overflow-y-auto`}>
            
            <div className="flex justify-between items-center mb-3">
              <div className="text-[11px] font-bold text-slate-800 uppercase tracking-widest">Map type</div>
              <button onClick={() => setShowLayersMenu(false)} className="p-1 hover:bg-slate-100 rounded text-slate-500 transition-colors sm:hidden">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="grid grid-cols-3 gap-3 mb-6 border-b border-slate-100 pb-6">
               {['Default', 'Satellite', 'Terrain'].map(type => {
                 let previewImg = '';
                 if (type === 'Default') previewImg = 'https://basemaps.cartocdn.com/rastertiles/voyager/3/4/3.png';
                 else if (type === 'Satellite') previewImg = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/3/3/4';
                 else previewImg = 'https://tile.opentopomap.org/3/4/3.png';
                 
                 return (
                  <div 
                    key={type}
                    onClick={() => setMapType(type)}
                    className="flex flex-col items-center gap-2 cursor-pointer group/type"
                  >
                    <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 flex items-center justify-center bg-slate-100 overflow-hidden outline transition-all ${mapType === type ? 'border-blue-500 outline-blue-500/20 outline-[4px]' : 'border-transparent outline-transparent group-hover/type:border-slate-300'}`}>
                      <img src={previewImg} alt={type} className="w-full h-full object-cover" />
                    </div>
                    <span className={`text-xs font-semibold ${mapType === type ? 'text-blue-600' : 'text-slate-600'}`}>{type}</span>
                  </div>
                 );
               })}
            </div>

            <div className="text-[11px] font-bold text-slate-800 uppercase tracking-widest mb-3">Map details</div>
            <div className="flex flex-col gap-1 mt-2">
            {ALL_LAYERS.map(layer => {
              const hasOpacity = layerOpacities[layer] !== undefined;
              return (
                <div key={layer} className="p-2 hover:bg-slate-50 rounded-lg transition-colors">
                  <div 
                    onClick={() => toggleLayer(layer)}
                    className="flex items-center gap-3 cursor-pointer"
                  >
                    <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${activeLayers.includes(layer) ? 'bg-blue-500 border-blue-500' : 'bg-white border-slate-300'}`}>
                       {activeLayers.includes(layer) && <div className="w-1.5 h-1.5 bg-white rounded-sm"></div>}
                    </div>
                    <span className="text-[13px] text-slate-700 font-medium whitespace-nowrap">{layer}</span>
                  </div>
                  {activeLayers.includes(layer) && hasOpacity && (
                    <div className="mt-2 ml-7 flex items-center gap-2">
                       <span className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Opacity</span>
                       <input 
                         type="range" 
                         min="0" max="1" step="0.05"
                         value={layerOpacities[layer]} 
                         onChange={(e) => updateLayerOpacity(layer, parseFloat(e.target.value))}
                         className="flex-1 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
                       />
                       <span className="text-[10px] text-slate-500 font-medium w-6 text-right">{Math.round(layerOpacities[layer] * 100)}%</span>
                    </div>
                  )}
                </div>
              );
            })}
            </div>
          </div>
        </div>
      </div>

      {/* Map Actions Bottom Right */}
      <motion.div 
        className="absolute right-4 z-[1000] flex flex-col gap-4 pointer-events-none"
        animate={{ 
          bottom: (!selectedCoords && !selectedPoi && !routingMode && localVibeState === 'expanded') ? '85vh' : 
                  (!selectedCoords && !selectedPoi && !routingMode && localVibeState === 'collapsed') ? '150px' : '90px' 
        }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      >
        <div className="pointer-events-auto flex flex-col gap-4">
          <button 
            onClick={() => setRoutingMode(!routingMode)}
            className={`w-[50px] h-[50px] rounded-full shadow-lg flex items-center justify-center transition-colors ${routingMode ? 'bg-[#0f8a81] text-white border-2 border-white' : 'bg-[#159a90] text-white hover:bg-[#0f8a81]'}`}
            title="Directions / Navigate"
          >
            <CornerDownRight className="w-6 h-6" strokeWidth={2.5} />
          </button>
        </div>
      </motion.div>

      {routingMode && !routeData && (
        <div className="absolute bottom-[90px] left-1/2 -translate-x-1/2 z-[1050] bg-indigo-600 text-white pl-6 pr-2 py-2 rounded-full shadow-lg font-bold text-sm flex items-center gap-3">
          <Navigation className="w-4 h-4 text-indigo-200" />
          <span>{!routeStart ? "Select Starting Point on map" : "Select Destination on map"}</span>
          <button 
            onClick={() => {
              setRoutingMode(false);
              setRouteStart(null);
              setRouteEnd(null);
              setRouteData(null);
            }}
            className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors pointer-events-auto ml-1"
            title="Cancel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {routeData && (
        <AnimatePresence>
          <motion.div 
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            className="absolute bottom-16 sm:bottom-20 left-0 right-0 sm:left-4 sm:w-[400px] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden z-[1050] border border-slate-200"
          >
            <div className="p-4 bg-indigo-50 border-b border-indigo-100 flex justify-between items-center">
              <h3 className="font-bold text-indigo-900 flex items-center gap-2 tracking-tight">
                <Navigation className="w-4 h-4 text-indigo-500" />
                Directions
              </h3>
              <button onClick={() => { setRoutingMode(false); setRouteData(null); setRouteStart(null); setRouteEnd(null); }} className="text-indigo-400 hover:text-indigo-600 text-xs font-bold uppercase">Clear</button>
            </div>
            <div className="p-4 flex gap-4 text-sm font-medium border-b border-slate-100 bg-white">
              <div className="flex flex-col gap-1 text-slate-500">
                <span className="text-[10px] uppercase font-bold text-slate-400">Distance</span>
                <span className="text-slate-800">{(routeData.distance / 1000).toFixed(1)} km</span>
              </div>
              <div className="flex flex-col gap-1 text-slate-500">
                <span className="text-[10px] uppercase font-bold text-slate-400">Est. Time</span>
                <span className="text-slate-800">{Math.round(routeData.duration / 60)} min</span>
              </div>
            </div>
            <div className="max-h-60 overflow-y-auto p-4 flex flex-col gap-3 custom-scrollbar bg-slate-50 text-sm">
              <h4 className="text-[10px] uppercase font-bold text-slate-400 tracking-wide mb-1">Turn-by-turn</h4>
              {routeData.steps.map((step: any, idx: number) => (
                <div key={idx} className="flex gap-3 items-start border-l-2 border-indigo-200 pl-3 py-1">
                  <div className="w-2 h-2 mt-1.5 rounded-full bg-indigo-500 shrink-0 -ml-4 border-2 border-slate-50"></div>
                  <span className="text-slate-700 leading-snug">{step.maneuver.instruction || 'Continue straight'}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* Persistent Bottom Sheet Peek (Local vibe) */}
      {!selectedCoords && !selectedPoi && !routingMode && localVibeState === 'hidden' && (
        <motion.button 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 20, opacity: 0 }}
          className="absolute bottom-20 left-4 z-[990] bg-white text-slate-700 px-4 py-3 rounded-full shadow-[0_4px_20px_rgb(0,0,0,0.15)] font-medium text-sm flex items-center gap-2 border border-slate-100"
          onClick={() => setLocalVibeState('collapsed')}
        >
          <Sparkles className="w-4 h-4 text-indigo-500" />
          Show Vibe
        </motion.button>
      )}
      {!selectedCoords && !selectedPoi && !routingMode && (
        <motion.div 
          className="absolute left-0 right-0 z-[1000] bg-white rounded-t-3xl shadow-[0_-4px_20px_rgb(0,0,0,0.08)] px-5 pt-3 pointer-events-auto border-t border-slate-100 flex flex-col"
          animate={{ 
            height: localVibeState === 'expanded' ? '80vh' : '75px', 
            bottom: '64px',
            y: localVibeState === 'hidden' ? '120%' : '0%'
          }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          drag={localVibeState === 'collapsed' ? "y" : false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0.2}
          onDragEnd={(e, info) => {
            if (info.offset.y < -50) setLocalVibeState('expanded');
            else if (info.offset.y > 100) setLocalVibeState('hidden');
            else if (info.offset.y > 50 && localVibeState === 'expanded') setLocalVibeState('collapsed');
            else if (info.offset.y > 20 && localVibeState === 'collapsed') setLocalVibeState('hidden');
          }}
          onClick={() => {
            if (localVibeState === 'collapsed') setLocalVibeState('expanded');
          }}
          style={{ touchAction: localVibeState === 'expanded' ? 'auto' : 'none' }}
        >
          <div className="w-9 h-1.5 bg-slate-200 rounded-full mx-auto mb-3 cursor-grab active:cursor-grabbing shrink-0"></div>
          
          <div className="flex justify-between items-center shrink-0">
            <h2 className="text-[20px] font-medium text-slate-800 tracking-tight cursor-default">Local Vibe</h2>
            {localVibeState === 'expanded' ? (
              <button onClick={(e) => { e.stopPropagation(); setLocalVibeState('collapsed'); }} className="p-2 rounded-full hover:bg-slate-100 transition">
                <CornerDownRight className="w-5 h-5 text-slate-500 transform rotate-90" />
              </button>
            ) : (
               <button onClick={(e) => { e.stopPropagation(); setLocalVibeState('hidden'); }} className="p-1 rounded-full hover:bg-slate-100 transition opacity-60 hover:opacity-100">
                 <X className="w-4 h-4 text-slate-500" />
               </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto mt-4 pb-12 opacity-100 transition-opacity flex flex-col gap-4">
            {localVibeState === 'expanded' && (
              <>
                {/* AI Insight Section */}
                <div className="shrink-0 bg-gradient-to-br from-indigo-50 via-white to-purple-50 rounded-2xl p-4 border border-indigo-100/50 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                    <Wand2 className="w-24 h-24 text-indigo-500" />
                  </div>
                  <div className="flex items-start gap-3 relative z-10">
                    <div className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5 text-indigo-500" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-sm font-bold text-slate-800 tracking-tight mb-2">AI Area Insight</h3>
                      {aiVibeLoading ? (
                        <div className="animate-pulse space-y-2">
                           <div className="h-3 bg-indigo-100 rounded w-3/4"></div>
                           <div className="h-3 bg-indigo-100 rounded w-1/2"></div>
                        </div>
                      ) : aiVibeInsight ? (
                        <p className="text-sm text-slate-700 leading-relaxed font-medium mb-3">{aiVibeInsight}</p>
                      ) : (
                        <div>
                          <p className="text-xs text-slate-500 mb-3">Discover the hidden atmosphere of this location using AI.</p>
                          <button onClick={generateLocalInsight} className="text-xs font-semibold bg-white px-3 py-1.5 rounded-lg border border-indigo-100 text-indigo-600 shadow-sm hover:bg-indigo-50 transition w-auto inline-flex items-center gap-1.5">
                             Generate Insight
                          </button>
                        </div>
                      )}
                      
                      {/* SMART OPTIONS ALWAYS VISIBLE */}
                      <div className="mt-4 pt-3 border-t border-indigo-100/50">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Smart Options</p>
                        <div className="flex flex-wrap gap-2">
                          <button onClick={() => generateSmartInsightAction('evening')} disabled={smartInsightLoading} className="text-[11px] font-semibold bg-white px-2.5 py-1.5 rounded border border-indigo-200 text-indigo-700 shadow-sm hover:bg-indigo-50 transition w-auto inline-flex items-center gap-1">
                            🌙 Evening Plan
                          </button>
                          <button onClick={() => generateSmartInsightAction('photo')} disabled={smartInsightLoading} className="text-[11px] font-semibold bg-white px-2.5 py-1.5 rounded border border-indigo-200 text-indigo-700 shadow-sm hover:bg-indigo-50 transition w-auto inline-flex items-center gap-1">
                            📸 Photo Spots
                          </button>
                          <button onClick={() => generateSmartInsightAction('history')} disabled={smartInsightLoading} className="text-[11px] font-semibold bg-white px-2.5 py-1.5 rounded border border-indigo-200 text-indigo-700 shadow-sm hover:bg-indigo-50 transition w-auto inline-flex items-center gap-1">
                            🏛️ History Fact
                          </button>
                          <button onClick={() => generateSmartInsightAction('eat')} disabled={smartInsightLoading} className="text-[11px] font-semibold bg-white px-2.5 py-1.5 rounded border border-indigo-200 text-indigo-700 shadow-sm hover:bg-indigo-50 transition w-auto inline-flex items-center gap-1">
                            🍽️ Food Scene
                          </button>
                          <button onClick={() => generateSmartInsightAction('nature')} disabled={smartInsightLoading} className="text-[11px] font-semibold bg-white px-2.5 py-1.5 rounded border border-indigo-200 text-indigo-700 shadow-sm hover:bg-indigo-50 transition w-auto inline-flex items-center gap-1">
                            🌲 Outdoors
                          </button>
                          <button onClick={() => generateSmartInsightAction('shopping')} disabled={smartInsightLoading} className="text-[11px] font-semibold bg-white px-2.5 py-1.5 rounded border border-indigo-200 text-indigo-700 shadow-sm hover:bg-indigo-50 transition w-auto inline-flex items-center gap-1">
                            🛍️ Shopping
                          </button>
                          <button onClick={() => generateSmartInsightAction('coffee')} disabled={smartInsightLoading} className="text-[11px] font-semibold bg-white px-2.5 py-1.5 rounded border border-indigo-200 text-indigo-700 shadow-sm hover:bg-indigo-50 transition w-auto inline-flex items-center gap-1">
                            ☕ Coffee
                          </button>
                        </div>
                        
                        {smartInsightLoading && (
                          <div className="mt-3 animate-pulse space-y-2">
                            <div className="h-3 bg-indigo-100 rounded w-2/3"></div>
                            <div className="h-3 bg-indigo-100 rounded w-1/2"></div>
                          </div>
                        )}
                        
                        {smartInsightData && !smartInsightLoading && (
                           <div className="mt-3 bg-white/70 p-3 rounded-xl border border-indigo-100">
                             <div className="text-[10px] uppercase font-bold text-indigo-500 mb-1">{smartInsightData.type} Insight</div>
                             <p className="text-xs text-slate-700 font-medium">{smartInsightData.text}</p>
                           </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 grid grid-cols-2 gap-3 mt-1">
                  {centerWeather ? (
                    <div className="bg-blue-50/50 rounded-2xl p-4 border border-blue-100/50 flex flex-col items-center justify-center relative overflow-hidden transition-all hover:shadow-sm">
                      {centerWeather.icon === 'Sun' ? <Sun className="w-12 h-12 text-amber-500 mb-1" /> : 
                       centerWeather.icon === 'Cloud' ? <Cloud className="w-12 h-12 text-slate-400 mb-1" /> :
                       <CloudRain className="w-12 h-12 text-blue-400 mb-1" />}
                      <span className="text-2xl font-light text-slate-800 tracking-tight">{centerWeather.temperature}°</span>
                      <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">{centerWeather.description}</span>
                    </div>
                  ) : (
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex flex-col items-center justify-center opacity-70">
                      <Cloud className="w-8 h-8 text-slate-300 mb-2" />
                      <span className="text-xs text-slate-400 font-medium">Weather unavail.</span>
                    </div>
                  )}

                  <div className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-100/50 flex flex-col items-center justify-center relative hover:shadow-sm transition-all">
                    <MapPin className="w-12 h-12 text-emerald-400 mb-1 opacity-20 absolute top-2 right-2" />
                    <span className="text-3xl font-light text-emerald-700 mb-1 z-10">{pois.filter(p => getDistance(p.lat, p.lng, mapCenter.lat, mapCenter.lng) < 5).length}</span>
                    <span className="text-[11px] font-medium text-emerald-600 uppercase tracking-wider text-center z-10">POIs nearby</span>
                  </div>
                </div>
                
                <div className="flex items-center justify-between mt-4 mb-2">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Top Highlights Here</h3>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {pois.filter(p => getDistance(p.lat, p.lng, mapCenter.lat, mapCenter.lng) < 5)
                       .sort((a, b) => getDistance(a.lat, a.lng, mapCenter.lat, mapCenter.lng) - getDistance(b.lat, b.lng, mapCenter.lat, mapCenter.lng))
                       .slice(0, 4).map(poi => (
                    <div 
                      key={poi.id} 
                      className="p-3 border border-slate-100 rounded-xl hover:border-slate-300 hover:shadow-sm bg-white cursor-pointer transition flex items-center gap-3"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLocalVibeState('collapsed');
                        setSelectedPoi(poi);
                      }}
                    >
                      <div className="w-10 h-10 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                        {poi.category === 'Historical Sites' ? <Bookmark className="w-5 h-5" /> :
                         poi.category === 'Restaurants' ? <Utensils className="w-5 h-5" /> : 
                         poi.category === 'Geological Formations' ? <Layers className="w-5 h-5" /> :
                         <MapPin className="w-5 h-5" />}
                      </div>
                      <div className="flex-col overflow-hidden">
                        <div className="text-sm font-semibold text-slate-800 truncate">{poi.name}</div>
                        <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider truncate mt-0.5">{poi.category}</div>
                      </div>
                      <div className="ml-auto opacity-40">
                         <CornerDownRight className="w-4 h-4" />
                      </div>
                    </div>
                  ))}
                  {pois.filter(p => getDistance(p.lat, p.lng, mapCenter.lat, mapCenter.lng) < 5).length === 0 && (
                     <div className="text-center py-8 rounded-xl bg-slate-50 border border-slate-100 border-dashed">
                        <Info className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                        <span className="text-sm font-medium text-slate-500 block">It's quiet here</span>
                        <span className="text-xs text-slate-400 block mt-1">Try panning to a different area</span>
                     </div>
                  )}
                </div>
              </>
            )}
          </div>
        </motion.div>
      )}

      {/* Bottom Navigation Bar */}
      <div className="absolute bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-100 z-[1100] flex items-center justify-around px-2 pb-safe-bottom shadow-[0_-8px_20px_rgb(0,0,0,0.02)]">
        <button className="flex flex-col items-center justify-center gap-1 w-[20%] h-full text-slate-800 flex-shrink-0" onClick={closePanels}>
          <div className="w-14 h-8 bg-[#c2e7ff] rounded-full flex items-center justify-center relative">
             <MapPin className="w-5 h-5 text-[#001d35]" fill="currentColor" fillOpacity={0.2} strokeWidth={2} />
          </div>
          <span className="text-[11px] font-medium text-slate-800 tracking-tight">Explore</span>
        </button>

        <button className="flex flex-col items-center justify-center gap-1 w-[20%] h-full text-slate-500 hover:text-slate-800 transition flex-shrink-0" onClick={handleGoHome}>
          <div className="w-14 h-8 rounded-full flex items-center justify-center">
            <Home className="w-5 h-5" strokeWidth={2} />
          </div>
          <span className="text-[11px] font-medium tracking-tight">Home</span>
        </button>

        <button className="flex flex-col items-center justify-center gap-1 w-[20%] h-full text-slate-500 hover:text-indigo-600 transition flex-shrink-0" onClick={() => setShowAskMaps(true)}>
          <div className="w-14 h-8 rounded-full flex items-center justify-center group-hover:bg-indigo-50">
            <Sparkles className="w-5 h-5" strokeWidth={2} />
          </div>
          <span className="text-[11px] font-medium tracking-tight">Smart</span>
        </button>

        {user && (
          <button onClick={() => setShowSubmissionForm(true)} className="flex flex-col items-center justify-center gap-1 w-[20%] h-full text-slate-500 hover:text-slate-800 transition flex-shrink-0">
            <div className="w-14 h-8 rounded-full flex items-center justify-center">
              <PlusCircle className="w-5 h-5" strokeWidth={2} />
            </div>
            <span className="text-[11px] font-medium tracking-tight">Contribute</span>
          </button>
        )}
      </div>

      {/* Modals & Panels */}
      {(selectedCoords || selectedPoi || aiLoading) && (
        <LocationPanel 
          details={details} 
          poi={selectedPoi}
          weather={centerWeather}
          loading={aiLoading} 
          onClose={closePanels}
          onEditClick={(poi) => setPoiToEdit(poi)}
        />
      )}

      {showSubmissionForm && (
        <PoiSubmissionForm 
          initialCoords={selectedCoords || null}
          onClose={() => setShowSubmissionForm(false)} 
        />
      )}

      {poiToEdit && (
        <PoiEditForm 
          poi={poiToEdit}
          onClose={() => setPoiToEdit(null)}
        />
      )}

      {showModeration && (
        <ModerationPanel onClose={() => setShowModeration(false)} />
      )}

      <AnimatePresence>
        {showWorldEventsPanel && (
          <WorldEventsPanel 
            events={worldEvents}
            onTriggerEvent={(e) => {
              setWorldEvents(prev => [...prev.filter(evt => evt.id !== e.id), {...e, active: true}]);
              if (e.lat && e.lng) {
                 setMapCenter({ lat: e.lat, lng: e.lng });
                 setSelectedCoords({ lat: e.lat, lng: e.lng });
              }
            }}
            onClearEvent={(id) => setWorldEvents(prev => prev.filter(e => e.id !== id))}
            onClose={() => setShowWorldEventsPanel(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCategories && (
          <CategoriesPanel 
             onClose={() => setShowCategories(false)} 
             onSelectCategory={(cat) => {
                setSearchQuery(cat);
                setShowCategories(false);
             }}
          />
        )}
        {showAskMaps && (
          <AskMapsPanel 
            initialQuery={askMapsInitialQuery}
            onClose={() => {
              setShowAskMaps(false);
              setAskMapsInitialQuery('');
              setDrawnArea(null);
              window.dispatchEvent(new Event('clear-drawn-area'));
            }}
            contextData={{
              center: mapCenter,
              selectedLocation: details || selectedPoi || null,
              pois: filteredPois,
              drawnArea: drawnArea
            }}
          />
        )}
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className={`fixed bottom-24 sm:bottom-10 left-1/2 -translate-x-1/2 z-[3000] px-4 py-3 rounded-xl shadow-lg border flex items-center gap-3 backdrop-blur-md font-medium text-sm ${
              toast.type === 'error' 
                ? 'bg-red-500/90 border-red-400 text-white' 
                : toast.type === 'info' 
                  ? 'bg-blue-500/90 border-blue-400 text-white' 
                  : 'bg-emerald-500/90 border-emerald-400 text-white'
            }`}
          >
            {toast.type === 'error' ? <ShieldAlert className="w-5 h-5 flex-shrink-0" /> : <Sparkles className="w-5 h-5 flex-shrink-0" />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
