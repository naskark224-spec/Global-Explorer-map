import { motion, AnimatePresence } from 'motion/react';
import { X, MapPin, Activity, Cloud, Loader2, Navigation, UserCircle, Droplets, Thermometer, CloudFog, CloudDrizzle, CloudRain, Snowflake, CloudLightning, Sun, Edit3, Video, Mic, Leaf, Briefcase, Users, Landmark } from 'lucide-react';
import { LocationDetails, Poi, WeatherData } from '../types';
import ReviewsSection from './ReviewsSection';

interface LocationPanelProps {
  details: LocationDetails | null;
  poi?: Poi | null;
  weather?: WeatherData | null;
  loading: boolean;
  onClose: () => void;
  onEditClick?: (poi: Poi) => void;
}

export default function LocationPanel({ details, poi, weather, loading, onClose, onEditClick }: LocationPanelProps) {
  const content = poi || details;
  const headerContent = content ? content.name : 'Current Map Area';

  const getWeatherIcon = (iconName: string) => {
    switch (iconName) {
      case 'Sun': return <Sun className="w-8 h-8 text-amber-500" />;
      case 'Cloud': return <Cloud className="w-8 h-8 text-sky-500" />;
      case 'CloudFog': return <CloudFog className="w-8 h-8 text-slate-400" />;
      case 'CloudDrizzle': return <CloudDrizzle className="w-8 h-8 text-blue-400" />;
      case 'CloudRain': return <CloudRain className="w-8 h-8 text-blue-500" />;
      case 'Snowflake': return <Snowflake className="w-8 h-8 text-teal-400" />;
      case 'CloudLightning': return <CloudLightning className="w-8 h-8 text-amber-600" />;
      default: return <Cloud className="w-8 h-8 text-sky-500" />;
    }
  };

  return (
    <AnimatePresence>
      {(content || loading || weather) && (
        <motion.div
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="absolute bottom-16 sm:bottom-20 left-0 right-0 sm:left-1/2 sm:-translate-x-1/2 sm:w-[500px] bg-white rounded-t-3xl sm:rounded-3xl shadow-[0_-8px_30px_rgb(0,0,0,0.12)] flex flex-col overflow-hidden z-[1050] text-slate-900 max-h-[75vh]"
        >
          {/* Drag Handle purely visual */}
          <div className="w-full flex justify-center py-2 bg-transparent absolute top-0 z-10 pointer-events-none">
            <div className="w-10 h-1.5 bg-white/50 backdrop-blur rounded-full"></div>
          </div>

          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin mb-4 text-blue-500" />
              <p className="font-medium animate-pulse text-sm">Analyzing location globally...</p>
            </div>
          ) : (content || weather) ? (
            <>
              {content && ((poi && poi.imageUrl) || (details && details.imageUrl)) ? (
                <div className="h-48 relative shrink-0">
                  <img src={poi ? poi.imageUrl : details?.imageUrl!} alt={headerContent} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                  <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-1.5 bg-black/30 hover:bg-black/50 backdrop-blur border border-white/20 rounded-md transition-colors"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                  {poi && onEditClick && (
                    <button
                      onClick={() => onEditClick(poi)}
                      className="absolute top-4 right-14 flex items-center gap-1 text-xs font-bold text-white bg-black/30 hover:bg-black/50 backdrop-blur border border-white/20 px-2 py-1.5 rounded-md transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                  )}
                  <h2 className="absolute bottom-4 left-5 right-5 text-2xl font-bold text-white drop-shadow-md">{headerContent}</h2>
                </div>
              ) : (
                <div className="relative p-5 border-b border-slate-200 bg-slate-50/50 flex flex-col justify-end shrink-0">
                  <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-1.5 bg-white hover:bg-slate-100 border border-slate-200 shadow-sm rounded-md transition-colors"
                  >
                    <X className="w-4 h-4 text-slate-500" />
                  </button>
                  <div className="flex justify-between items-end mb-2 pt-2 pr-8">
                    <div>
                      <h2 className="text-xl font-semibold text-slate-900">{headerContent}</h2>
                      {details && !poi && (
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5 tracking-wider">
                          {(details as any).id?.replace('-', ', ')}
                        </div>
                      )}
                    </div>
                  </div>
                  {poi && onEditClick && (
                    <button 
                      onClick={() => onEditClick(poi)}
                      className="absolute right-12 top-4 flex items-center gap-1 text-xs font-bold text-blue-600 bg-blue-50 border border-blue-100 px-2 py-1.5 rounded-lg hover:bg-blue-100 transition-colors shadow-sm"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Suggest Edit
                    </button>
                  )}
                  {!poi && details && (
                    <button 
                      onClick={() => {
                        window.dispatchEvent(new CustomEvent('open-poi-submission'));
                      }}
                      className="absolute right-12 top-4 flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-1.5 rounded-lg hover:bg-emerald-100 transition-colors shadow-sm"
                    >
                      <MapPin className="w-3.5 h-3.5" /> Add POI
                    </button>
                  )}
                  {content && (
                    <div className="grid grid-cols-3 gap-2 text-center mt-2">
                      <div className="bg-white border border-slate-200 p-2 rounded-lg shadow-sm">
                        <div className="text-[10px] uppercase text-slate-500">Classification</div>
                        <div className="text-xs font-bold text-slate-700 truncate flex justify-center items-center gap-1">
                          <MapPin className="w-3 h-3" /> {poi ? (content as Poi).category : (content as LocationDetails).type}
                        </div>
                      </div>
                      <div className="bg-white border border-slate-200 p-2 rounded-lg shadow-sm flex flex-col justify-center">
                        <div className="text-[10px] uppercase text-slate-500">Source</div>
                        <div className={`text-xs font-bold font-mono flex items-center justify-center gap-1 ${poi ? 'text-blue-500' : 'text-emerald-500'}`}>
                          {poi ? <><UserCircle className="w-3 h-3"/> USER</> : <>● AI LIVE</>}
                        </div>
                      </div>
                      {!poi && details?.timezone && (
                        <div className="bg-white border border-slate-200 p-2 rounded-lg shadow-sm flex flex-col justify-center">
                          <div className="text-[10px] uppercase text-slate-500">Local Time</div>
                          <div className="text-xs font-bold text-indigo-500 font-mono flex items-center justify-center">
                            {(() => {
                              try {
                                return new Intl.DateTimeFormat('default', {
                                  hour: '2-digit', minute: '2-digit',
                                  timeZone: details.timezone
                                }).format(new Date());
                              } catch(e) {
                                return '--:--';
                              }
                            })()}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
              
              <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar pb-10">
                
                {weather && (
                  <section className="bg-gradient-to-br from-blue-50 to-sky-50 rounded-xl p-4 border border-blue-100 shadow-inner">
                    <h3 className="text-[10px] font-bold text-sky-600 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <Cloud className="w-3 h-3" />
                      Live Weather
                    </h3>
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-3">
                        {getWeatherIcon(weather.icon)}
                        <div>
                          <div className="text-3xl font-bold text-slate-800">{Math.round(weather.temperature)}°</div>
                          <div className="text-sm font-medium text-slate-600 capitalize">{weather.description}</div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 border-l border-blue-200/50 pl-4">
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                          <Thermometer className="w-3.5 h-3.5 text-blue-500" /> {weather.temperature}°C
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                          <Droplets className="w-3.5 h-3.5 text-blue-500" /> {weather.humidity}%
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {poi && (poi.rating !== undefined || (poi.tags && poi.tags.length > 0)) && (
                  <section className="bg-white rounded-lg p-3 border border-slate-200 shadow-sm flex flex-col gap-3">
                    {poi.rating !== undefined && (
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">User Rating</div>
                        <div className="flex items-center gap-1">
                           <span className="text-sm font-bold text-amber-500">{poi.rating.toFixed(1)}</span>
                           <span className="text-amber-500 text-sm">{'★'.repeat(poi.rating)}{'☆'.repeat(5 - poi.rating)}</span>
                        </div>
                      </div>
                    )}
                    {poi.tags && poi.tags.length > 0 && (
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Tags</div>
                        <div className="flex flex-wrap gap-1.5">
                          {poi.tags.map(t => (
                            <span key={t} className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs font-medium text-slate-600">
                              #{t}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {content && (
                  <section className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                      <Navigation className="w-3 h-3" />
                      Overview
                    </h3>
                    <p className="text-sm text-slate-700 leading-relaxed italic whitespace-pre-wrap">
                      "{content.description}"
                    </p>
                  </section>
                )}

                {poi && poi.videoUrl && (
                  <section className="rounded-lg border border-slate-200 overflow-hidden shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider p-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
                      <Video className="w-3 h-3 text-slate-500" />
                      Video Clip
                    </h3>
                    <video src={poi.videoUrl} controls className="w-full aspect-video outline-none bg-black" />
                  </section>
                )}

                {poi && poi.audioUrl && (
                  <section className="rounded-lg border border-slate-200 overflow-hidden shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider p-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
                      <Mic className="w-3 h-3 text-slate-500" />
                      Audio Track
                    </h3>
                    <div className="p-3 bg-white">
                      <audio src={poi.audioUrl} controls className="w-full outline-none" />
                    </div>
                  </section>
                )}

                {!poi && details && (
                  <>
                    <section>
                      <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <Activity className="w-3 h-3" />
                        Points of Interest
                      </h3>
                      <ul className="flex flex-col gap-1">
                        {details.pointsOfInterest.map((p, idx) => (
                          <li key={idx} className="flex items-start gap-3 p-2 hover:bg-slate-50 rounded-lg border border-transparent hover:border-slate-200 cursor-default transition-colors">
                            <div className="w-2 h-2 mt-1.5 rounded-full bg-blue-500 shrink-0 shadow-[0_0_8px_rgba(59,130,246,0.4)]"></div>
                            <span className="text-sm text-slate-700 leading-tight">{p}</span>
                          </li>
                        ))}
                      </ul>
                    </section>

                    {details.population && (
                      <section>
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                          <Users className="w-3 h-3" />
                          Population & Demographics
                        </h3>
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-sm text-slate-700 font-medium flex items-center gap-3">
                          <Users className="w-5 h-5 text-indigo-500 shrink-0" />
                          {details.population}
                        </div>
                      </section>
                    )}

                    {details.economicActivity && (
                      <section>
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                          <Briefcase className="w-3 h-3" />
                          Economic Profile
                        </h3>
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-sm text-slate-700 font-medium flex items-center gap-3">
                          <Briefcase className="w-5 h-5 text-amber-600 shrink-0" />
                          {details.economicActivity}
                        </div>
                      </section>
                    )}

                    {details.culturalSignificance && (
                      <section>
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                          <Landmark className="w-3 h-3" />
                          Cultural & Historical Context
                        </h3>
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-sm text-slate-700 font-medium flex items-center gap-3">
                          <Landmark className="w-5 h-5 text-rose-500 shrink-0" />
                          {details.culturalSignificance}
                        </div>
                      </section>
                    )}

                    {details.biodiversity && (
                      <section>
                        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                          <Leaf className="w-3 h-3" />
                          Ecological Context
                        </h3>
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-sm text-slate-700 font-medium flex items-center gap-3">
                          <Leaf className="w-5 h-5 text-green-500 shrink-0" />
                          {details.biodiversity}
                        </div>
                      </section>
                    )}

                    <section>
                      <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <Cloud className="w-3 h-3" />
                        Climate Category
                      </h3>
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-sm text-slate-700 font-medium flex items-center gap-3">
                        <Cloud className="w-5 h-5 text-emerald-500 shrink-0" />
                        {details.climate}
                      </div>
                    </section>
                  </>
                )}

                {poi && (
                  <ReviewsSection poiId={poi.id} />
                )}
              </div>
            </>
          ) : null}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
