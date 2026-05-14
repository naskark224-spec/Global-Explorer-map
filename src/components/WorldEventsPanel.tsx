import React from 'react';
import { WorldEvent } from '../types';
import { Sparkles, CloudSnow, Sun, Star, Zap, MapPin, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface WorldEventsPanelProps {
  events: WorldEvent[];
  onTriggerEvent: (event: WorldEvent) => void;
  onClearEvent: (eventId: string) => void;
  onClose: () => void;
}

const PREDEFINED_EVENTS: WorldEvent[] = [
  {
    id: 'sakura_japan',
    type: 'season',
    title: 'Sakura Season in Japan',
    description: 'Experience the beautiful cherry blossoms blooming across Japan.',
    lat: 35.6762,
    lng: 139.6503,
    active: false,
    effect: 'spring'
  },
  {
    id: 'northern_lights',
    type: 'natural_phenomenon',
    title: 'Northern Lights Over Iceland',
    description: 'A spectacular display of the aurora borealis.',
    lat: 64.9631,
    lng: -19.0208,
    active: false,
    effect: 'aurora'
  },
  {
    id: 'oktoberfest',
    type: 'festival',
    title: 'Oktoberfest in Munich',
    description: 'The world\'s largest Volksfest featuring a beer festival and a travelling funfair.',
    lat: 48.1351,
    lng: 11.5820,
    active: false,
    effect: 'fireworks'
  },
  {
    id: 'global_winter',
    type: 'season',
    title: 'Deep Winter Overlay',
    description: 'A massive cold front sweeps across the globe, affecting visuals everywhere.',
    active: false,
    effect: 'winter'
  }
];

export function WorldEventsPanel({ events, onTriggerEvent, onClearEvent, onClose }: WorldEventsPanelProps) {
  return (
    <motion.div 
      initial={{ x: 300, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 300, opacity: 0 }}
      className="absolute top-24 right-4 w-80 bg-white/90 backdrop-blur-xl shadow-2xl rounded-2xl border border-slate-200 overflow-hidden z-[1000] flex flex-col"
      style={{ maxHeight: 'calc(100vh - 120px)' }}
    >
      <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-indigo-50 to-purple-50">
        <h2 className="font-bold text-slate-800 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-purple-500" />
          World Events
        </h2>
        <button onClick={onClose} className="p-1 hover:bg-slate-200 rounded-full transition text-slate-400 hover:text-slate-600">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 overflow-y-auto custom-scrollbar flex-1">
        <p className="text-xs text-slate-500 mb-4 leading-relaxed">
          Trigger dynamic events to see how the world map responds. Events can change seasonal colors, spawn festivals, or simulate natural phenomena.
        </p>
        
        <div className="flex flex-col gap-3">
          {PREDEFINED_EVENTS.map(defEvent => {
            const isActive = events.some(e => e.id === defEvent.id && e.active);
            return (
              <div 
                key={defEvent.id}
                className={`p-3 rounded-xl border transition-all ${isActive ? 'bg-indigo-50 border-indigo-200 shadow-sm' : 'bg-white border-slate-100 hover:border-slate-300'}`}
              >
                <div className="flex justify-between items-start mb-1">
                  <h3 className="font-semibold text-sm text-slate-800">{defEvent.title}</h3>
                  <div className="shrink-0 ml-2">
                     {isActive ? (
                       <button 
                         onClick={() => onClearEvent(defEvent.id)}
                         className="text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-600 px-2 py-1 rounded-md hover:bg-red-200 transition"
                       >
                         Stop
                       </button>
                     ) : (
                       <button 
                         onClick={() => onTriggerEvent(defEvent)}
                         className="text-[10px] font-bold uppercase tracking-wider bg-indigo-600 text-white px-2 py-1 rounded-md hover:bg-indigo-700 transition shadow-sm"
                       >
                         Trigger
                       </button>
                     )}
                  </div>
                </div>
                <p className="text-xs text-slate-500 mb-2">{defEvent.description}</p>
                <div className="flex gap-2">
                   {defEvent.lat && defEvent.lng && (
                     <span className="inline-flex items-center gap-1 text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                       <MapPin className="w-3 h-3" /> Location
                     </span>
                   )}
                   {defEvent.effect && (
                     <span className="inline-flex items-center gap-1 text-[10px] bg-purple-50 text-purple-600 px-1.5 py-0.5 rounded capitalize">
                       <Zap className="w-3 h-3" /> {defEvent.effect}
                     </span>
                   )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
