import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Poi } from '../types';
import { X, Check, Edit3, MapPin } from 'lucide-react';

export default function ModerationPanel({ onClose }: { onClose: () => void }) {
  const { isAdmin } = useAuth();
  const [pendingPois, setPendingPois] = useState<Poi[]>([]);
  // We don't have a strict type for edits yet, so we use any
  const [pendingEdits, setPendingEdits] = useState<any[]>([]);

  useEffect(() => {
    if (!isAdmin) return;
    const q = query(collection(db, 'pois'), where('status', '==', 'pending'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const results: Poi[] = [];
      snapshot.forEach(doc => {
        results.push({ id: doc.id, ...doc.data() } as Poi);
      });
      setPendingPois(results);
    });

    const qEdits = query(collection(db, 'poi_edits'), where('status', '==', 'pending'));
    const unsubscribeEdits = onSnapshot(qEdits, (snapshot) => {
      const results: any[] = [];
      snapshot.forEach(doc => {
        results.push({ id: doc.id, ...doc.data() });
      });
      setPendingEdits(results);
    });

    return () => {
      unsubscribe();
      unsubscribeEdits();
    };
  }, [isAdmin]);

  const handleUpdateStatus = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'pois', id), {
        status,
        updatedAt: serverTimestamp()
      });
    } catch (e) {
      console.error(e);
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: 'Failed to update status', type: 'error' }}));
    }
  };

  const handleUpdateEditStatus = async (edit: any, status: 'approved' | 'rejected') => {
    try {
      // First update the edit status
      await updateDoc(doc(db, 'poi_edits', edit.id), {
        status,
        updatedAt: serverTimestamp()
      });

      // If approved, apply the changes to the POI
      if (status === 'approved') {
        const updateData: any = {
          name: edit.name,
          category: edit.category,
          description: edit.description,
          imageUrl: edit.imageUrl,
          rating: edit.rating,
          tags: edit.tags,
          updatedAt: serverTimestamp()
        };
        if (edit.videoUrl !== undefined) updateData.videoUrl = edit.videoUrl;
        if (edit.audioUrl !== undefined) updateData.audioUrl = edit.audioUrl;
        
        await updateDoc(doc(db, 'pois', edit.poiId), updateData);
      }
    } catch (e) {
      console.error(e);
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: 'Failed to update edit status', type: 'error' }}));
    }
  };

  if (!isAdmin) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 shadow-2xl rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-slate-900">
        <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50/50">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">Moderation Queue</h2>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded text-slate-500 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
          
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-1"><MapPin className="w-4 h-4"/> New Locations</h3>
            {pendingPois.length === 0 ? (
              <div className="text-center text-slate-400 py-4 text-xs">No pending locations to review.</div>
            ) : (
              <div className="space-y-3">
                {pendingPois.map(poi => (
                  <div key={poi.id} className="bg-slate-50 border border-slate-200 p-3 rounded-lg flex justify-between items-start gap-4 shadow-sm">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-slate-900">{poi.name}</span>
                        <span className="text-[10px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-700 font-mono border border-slate-300">{poi.category}</span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{poi.description}</p>
                      <p className="text-[10px] text-slate-400 mt-1 font-mono">Location: {poi.lat.toFixed(4)}, {poi.lng.toFixed(4)}</p>
                    </div>
                    <div className="flex flex-col gap-2 shrink-0">
                      <button onClick={() => handleUpdateStatus(poi.id, 'approved')} className="bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200 p-1.5 rounded flex justify-center items-center transition-colors">
                        <Check className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleUpdateStatus(poi.id, 'rejected')} className="bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 p-1.5 rounded flex justify-center items-center transition-colors">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase mb-3 flex items-center gap-1"><Edit3 className="w-4 h-4"/> Suggested Edits</h3>
            {pendingEdits.length === 0 ? (
              <div className="text-center text-slate-400 py-4 text-xs">No pending edits to review.</div>
            ) : (
              <div className="space-y-3">
                {pendingEdits.map((edit) => (
                  <div key={edit.id} className="bg-blue-50/50 border border-blue-100 p-3 rounded-lg flex justify-between items-start gap-4 shadow-sm">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-slate-900">{edit.name}</span>
                        <span className="text-[10px] bg-blue-100 px-1.5 py-0.5 rounded text-blue-700 font-mono border border-blue-200">{edit.category}</span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{edit.description}</p>
                      <p className="text-[10px] text-slate-400 mt-1 font-mono">Target POI: {edit.poiId}</p>
                    </div>
                    <div className="flex flex-col gap-2 shrink-0">
                      <button onClick={() => handleUpdateEditStatus(edit, 'approved')} className="bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200 p-1.5 rounded flex justify-center items-center transition-colors">
                        <Check className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleUpdateEditStatus(edit, 'rejected')} className="bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 p-1.5 rounded flex justify-center items-center transition-colors">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
