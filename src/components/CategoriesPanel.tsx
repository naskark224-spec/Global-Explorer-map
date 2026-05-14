import { useState } from 'react';
import { ArrowLeft, Utensils, Coffee, ShoppingBag, Music, ShieldAlert, Monitor, Activity, Zap, ShoppingCart, Cross, Camera, Store, Heart, Truck, Moon, Sunrise, Navigation, Fuel, Briefcase, Plus, HeartPulse, Building2, Trees, Film, Ticket, Car, Banknote, CarFront } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CategoriesPanelProps {
  onClose: () => void;
  onSelectCategory: (category: string) => void;
}

const CATEGORIES = {
  'Food & drink': [
    { name: 'Restaurants', icon: Utensils },
    { name: 'Takeout', icon: ShoppingBag },
    { name: 'Bars', icon: Coffee },
    { name: 'Delivery', icon: Truck },
    { name: 'Coffee', icon: Coffee },
  ],
  'Things to do': [
    { name: 'Parks', icon: Trees },
    { name: 'Live music', icon: Music },
    { name: 'Gyms', icon: Activity },
    { name: 'Films', icon: Film },
    { name: 'Art', icon: Camera },
    { name: 'Museums', icon: Building2 },
    { name: 'Attractions', icon: Ticket },
    { name: 'Libraries', icon: Store },
    { name: 'Nightlife', icon: Moon },
  ],
  'Shopping': [
    { name: 'Groceries', icon: ShoppingCart },
    { name: 'Shopping centers', icon: Store },
    { name: 'Beauty supplies', icon: Heart },
    { name: 'Electronics', icon: Monitor },
    { name: 'Car dealers', icon: CarFront },
    { name: 'Sporting goods', icon: Activity },
    { name: 'Home & garden', icon: Trees },
    { name: 'Convenience stores', icon: Store },
    { name: 'Clothing', icon: ShoppingBag },
  ],
  'Services': [
    { name: 'Food shelters', icon: HeartPulse },
    { name: 'Dry cleaning', icon: Briefcase },
    { name: 'Night shelters', icon: Moon },
    { name: 'Charging stations', icon: Zap },
    { name: 'Hotels', icon: Building2 },
    { name: 'Petrol', icon: Fuel },
    { name: 'ATMs', icon: Banknote },
    { name: 'Hospitals & clinics', icon: HeartPulse },
    { name: 'Beauty salons', icon: Heart },
    { name: 'Post', icon: Store },
    { name: 'Car hire', icon: Car },
    { name: 'Parking', icon: Navigation },
    { name: 'Car repair', icon: CarFront },
    { name: 'Chemists', icon: Cross },
    { name: 'Car wash', icon: Car },
  ]
};

type TabName = keyof typeof CATEGORIES;

export default function CategoriesPanel({ onClose, onSelectCategory }: CategoriesPanelProps) {
  const [activeTab, setActiveTab] = useState<TabName>('Food & drink');
  const tabs = Object.keys(CATEGORIES) as TabName[];

  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-0 bg-white z-[2000] flex flex-col overflow-hidden text-slate-800"
    >
      <div className="flex items-center px-4 py-3 border-b border-slate-100 shrink-0 bg-white sticky top-0 z-10 pt-safe-top">
        <button 
          onClick={onClose}
          className="p-2 hover:bg-slate-100 rounded-full transition-colors shrink-0"
        >
          <ArrowLeft className="w-6 h-6 text-slate-700" />
        </button>
        <h1 className="flex-1 text-[20px] font-normal text-center pr-10 text-slate-800 tracking-tight">More categories</h1>
      </div>

      <div className="flex border-b border-slate-200 shrink-0 bg-white overflow-x-auto no-scrollbar w-full relative pt-2">
        {tabs.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors border-b-2 ${
              activeTab === tab 
                ? 'border-indigo-600 text-indigo-700 bg-slate-100 rounded-t-lg'
                : 'border-transparent text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 pb-20 custom-scrollbar z-0 relative">
        <h2 className="text-[20px] font-medium text-slate-800 mb-4">{activeTab}</h2>
        <div className="flex flex-wrap gap-3 relative">
          {CATEGORIES[activeTab].map(cat => (
             <button
                key={cat.name}
                onClick={() => onSelectCategory(cat.name)}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#e4f6fc] hover:bg-[#d0effb] text-[#00607a] rounded-full transition-colors whitespace-nowrap shrink-0 border border-[#bce4f5]/50"
             >
                <cat.icon className="w-4 h-4" /> 
                <span className="text-[15px] font-medium">{cat.name}</span>
             </button>
          ))}
        </div>
        
        {/* Next Category preview if scrolling down (Optional, matching visual feel) */}
        {tabs.indexOf(activeTab) < tabs.length - 1 && (
           <div className="mt-8 pt-8 border-t border-slate-100 pointer-events-none">
             <h2 className="text-[20px] font-medium text-slate-800 mb-4">{tabs[tabs.indexOf(activeTab) + 1]}</h2>
              <div className="flex flex-wrap gap-3 opacity-50 relative pointer-events-auto">
                {CATEGORIES[tabs[tabs.indexOf(activeTab) + 1]].slice(0, 3).map(cat => (
                   <button
                      key={cat.name}
                      onClick={() => {
                        setActiveTab(tabs[tabs.indexOf(activeTab) + 1]);
                        onSelectCategory(cat.name);
                      }}
                      className="flex items-center gap-2 px-4 py-2.5 bg-[#e4f6fc] text-[#00607a] rounded-full whitespace-nowrap shrink-0 border border-[#bce4f5]/50"
                   >
                      <cat.icon className="w-4 h-4" /> 
                      <span className="text-[15px] font-medium">{cat.name}</span>
                   </button>
                ))}
              </div>
           </div>
        )}
      </div>
    </motion.div>
  );
}
