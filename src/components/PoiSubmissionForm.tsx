import React, { useState, useRef } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../services/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Coordinates } from '../types';
import { X, MapPin, UploadCloud, Image as ImageIcon, Video, Mic } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PoiSubmissionFormProps {
  initialCoords: Coordinates | null;
  onClose: () => void;
}

const CATEGORIES = ['Historical Sites', 'Geological Formations', 'Landmarks', 'Restaurants', 'Natural Wonders', 'Other (Please specify)'];

export default function PoiSubmissionForm({ initialCoords, onClose }: PoiSubmissionFormProps) {
  const { user, isAdmin } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [rating, setRating] = useState(5);
  const [tagsInput, setTagsInput] = useState('');
  const [lat, setLat] = useState(initialCoords?.lat.toString() || '');
  const [lng, setLng] = useState(initialCoords?.lng.toString() || '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const handleMediaChange = (
    e: React.ChangeEvent<HTMLInputElement>, 
    setFile: React.Dispatch<React.SetStateAction<File | null>>, 
    setPreview: React.Dispatch<React.SetStateAction<string | null>>,
    isAudio: boolean = false
  ) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setFile(file);
      setPreview(isAudio ? file.name : URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    try {
      const parsedLat = parseFloat(lat);
      const parsedLng = parseFloat(lng);
      
      if (isNaN(parsedLat) || isNaN(parsedLng)) {
        window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: "Invalid Coordinates. Please enter valid numbers.", type: 'error' }}));
        setSubmitting(false);
        return;
      }

      let finalImageUrl = '';
      let finalVideoUrl = '';
      let finalAudioUrl = '';
      
      if (imageFile) {
        const fileRef = ref(storage, `pois/${Date.now()}_img_${imageFile.name}`);
        await uploadBytes(fileRef, imageFile);
        finalImageUrl = await getDownloadURL(fileRef);
      }
      if (videoFile) {
        const fileRef = ref(storage, `pois/${Date.now()}_vid_${videoFile.name}`);
        await uploadBytes(fileRef, videoFile);
        finalVideoUrl = await getDownloadURL(fileRef);
      }
      if (audioFile) {
        const fileRef = ref(storage, `pois/${Date.now()}_aud_${audioFile.name}`);
        await uploadBytes(fileRef, audioFile);
        finalAudioUrl = await getDownloadURL(fileRef);
      }

      await addDoc(collection(db, 'pois'), {
        name,
        description,
        category: category === 'Other (Please specify)' && customCategory ? customCategory : category,
        rating: Number(rating),
        tags: tagsInput.split(',').map(t => t.trim()).filter(Boolean),
        lat: parsedLat,
        lng: parsedLng,
        imageUrl: finalImageUrl,
        videoUrl: finalVideoUrl,
        audioUrl: finalAudioUrl,
        status: isAdmin ? 'approved' : 'pending',
        submittedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: isAdmin ? 'POI added successfully.' : 'POI submitted for review.', type: 'success' }}));
      onClose();
    } catch (error: any) {
      console.error(error);
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: 'Error submitting POI: ' + error.message, type: 'error' }}));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="fixed bottom-[4.5rem] left-0 right-0 sm:left-4 sm:right-auto sm:w-[26rem] bg-white/95 backdrop-blur-xl rounded-t-3xl sm:rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-slate-200/60 flex flex-col z-[1050] text-slate-900 mx-auto w-full max-w-md max-h-[85vh]"
      >
        <div className="p-4 border-b border-slate-200/60 flex items-center justify-between bg-white/50 rounded-t-3xl sm:rounded-t-2xl sticky top-0 z-10 backdrop-blur-md">
          <span className="text-sm font-black tracking-tight text-slate-800 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
              <MapPin className="w-4 h-4" /> 
            </div>
            Contribute Location
          </span>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center hover:bg-slate-100 rounded-full transition-colors text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="overflow-y-auto custom-scrollbar flex-1 relative">
          <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-6 text-sm">
            {!user ? (
              <div className="text-center py-10 flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                  <MapPin className="w-6 h-6" />
                </div>
                <div className="text-slate-500 font-medium pb-4">Please sign in to submit a POI.</div>
              </div>
            ) : (
              <>
                {/* Basic Info Section */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="h-5 w-1 bg-blue-500 rounded-full" />
                    <h3 className="font-bold text-slate-800">Basic Information</h3>
                  </div>
                  
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">TITLE</label>
                    <input required maxLength={100} value={name} onChange={e => setName(e.target.value)} className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" placeholder="E.g., Mount Everest" />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">CATEGORY</label>
                    <select required value={category} onChange={e => setCategory(e.target.value)} className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 outline-none transition-all appearance-none cursor-pointer">
                      {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </div>
                  {category === 'Other (Please specify)' && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">CUSTOM CATEGORY</label>
                      <input required maxLength={50} value={customCategory} onChange={e => setCustomCategory(e.target.value)} className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" placeholder="Enter custom category" />
                    </div>
                  )}
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">DETAILS</label>
                    <textarea required maxLength={1000} value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 outline-none h-24 resize-none custom-scrollbar transition-all" placeholder="Describe what makes this place special..."></textarea>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">RATING (1-5)</label>
                      <input required type="number" min="1" max="5" value={rating} onChange={e => setRating(Number(e.target.value))} className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">TAGS (comma-separated)</label>
                      <input value={tagsInput} onChange={e => setTagsInput(e.target.value)} className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 outline-none transition-all" placeholder="e.g. nature, hike" />
                    </div>
                  </div>
                </div>

                {/* Location Section */}
                <div className="space-y-4 pt-2">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="h-5 w-1 bg-green-500 rounded-full" />
                    <h3 className="font-bold text-slate-800">Coordinates</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">LATITUDE</label>
                      <input required type="number" step="any" value={lat} onChange={e => setLat(e.target.value)} className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 focus:border-green-500 focus:bg-white focus:ring-4 focus:ring-green-500/10 outline-none transition-all font-mono text-xs" placeholder="0.000000" />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">LONGITUDE</label>
                      <input required type="number" step="any" value={lng} onChange={e => setLng(e.target.value)} className="w-full bg-slate-50/50 border border-slate-200 rounded-xl px-3 py-2.5 focus:border-green-500 focus:bg-white focus:ring-4 focus:ring-green-500/10 outline-none transition-all font-mono text-xs" placeholder="0.000000" />
                    </div>
                  </div>
                </div>
                
                {/* Media Section */}
                <div className="space-y-4 pt-2">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <div className="h-5 w-1 bg-purple-500 rounded-full" />
                    <h3 className="font-bold text-slate-800">Media Attachments</h3>
                  </div>

                  <div className="space-y-3">
                    {/* Image Upload */}
                    <div>
                      <input type="file" accept="image/*" className="hidden" ref={imageInputRef} onChange={(e) => handleMediaChange(e, setImageFile, setImagePreview)} />
                      {imagePreview ? (
                        <div className="relative w-full h-32 rounded-xl overflow-hidden border border-slate-200 group shadow-sm">
                          <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                             <button type="button" onClick={() => imageInputRef.current?.click()} className="bg-white text-slate-800 text-xs px-4 py-2 rounded-full font-bold shadow-md hover:scale-105 transition-transform">Change Image</button>
                          </div>
                        </div>
                      ) : (
                        <div onClick={() => imageInputRef.current?.click()} className="w-full h-14 border border-dashed border-slate-300 hover:border-purple-400 rounded-xl flex items-center justify-center text-slate-500 cursor-pointer transition-colors bg-slate-50 hover:bg-purple-50/50 group">
                          <ImageIcon className="w-5 h-5 mr-2 text-slate-400 group-hover:text-purple-500 transition-colors" />
                          <span className="text-sm font-medium group-hover:text-purple-600 transition-colors">Add Image</span>
                        </div>
                      )}
                    </div>

                    {/* Video Upload */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <input type="file" accept="video/mp4,video/webm,video/ogg" className="hidden" ref={videoInputRef} onChange={(e) => handleMediaChange(e, setVideoFile, setVideoPreview)} />
                        {videoPreview ? (
                          <div className="relative w-full h-20 rounded-xl overflow-hidden border border-slate-200 group shadow-sm bg-black">
                            <video src={videoPreview} className="w-full h-full object-cover opacity-80" muted loop />
                            <div className="absolute inset-0 bg-slate-900/40 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => videoInputRef.current?.click()}>
                              <span className="text-white text-[10px] font-bold px-2 py-1 bg-black/50 rounded-full backdrop-blur-md">Change Video</span>
                            </div>
                          </div>
                        ) : (
                          <div onClick={() => videoInputRef.current?.click()} className="w-full h-20 border border-dashed border-slate-300 hover:border-purple-400 rounded-xl flex flex-col items-center justify-center text-slate-500 cursor-pointer transition-colors bg-slate-50 hover:bg-purple-50/50 group">
                            <Video className="w-5 h-5 mb-1 text-slate-400 group-hover:text-purple-500 transition-colors" />
                            <span className="text-[11px] font-semibold group-hover:text-purple-600 transition-colors">Add Video</span>
                          </div>
                        )}
                      </div>

                      {/* Audio Upload */}
                      <div>
                        <input type="file" accept="audio/mpeg,audio/wav,audio/ogg" className="hidden" ref={audioInputRef} onChange={(e) => handleMediaChange(e, setAudioFile, setAudioPreview, true)} />
                        {audioPreview ? (
                          <div className="relative w-full h-20 rounded-xl border border-slate-200 flex flex-col items-center justify-center px-2 bg-slate-50 shadow-sm group">
                            <Mic className="w-5 h-5 mb-1 text-blue-500" />
                            <span className="text-[10px] text-slate-600 truncate w-full text-center font-medium px-1">{audioPreview}</span>
                            <div className="absolute inset-0 bg-white/80 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-xl cursor-pointer" onClick={() => audioInputRef.current?.click()}>
                                <span className="text-slate-800 text-[10px] font-bold px-2 py-1 bg-white border border-slate-200 rounded-full shadow-sm">Change Audio</span>
                            </div>
                          </div>
                        ) : (
                          <div onClick={() => audioInputRef.current?.click()} className="w-full h-20 border border-dashed border-slate-300 hover:border-purple-400 rounded-xl flex flex-col items-center justify-center text-slate-500 cursor-pointer transition-colors bg-slate-50 hover:bg-purple-50/50 group">
                            <Mic className="w-5 h-5 mb-1 text-slate-400 group-hover:text-purple-500 transition-colors" />
                            <span className="text-[11px] font-semibold group-hover:text-purple-600 transition-colors">Add Audio</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 pb-2 sticky bottom-0 bg-white border-t border-slate-100 mt-2 -mx-5 px-5 z-10">
                  <button type="submit" disabled={submitting} className="w-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 disabled:opacity-50 disabled:bg-blue-600 text-white text-sm font-bold py-3.5 rounded-xl transition-all shadow-[0_4px_14px_0_rgb(37,99,235,0.39)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.23)] hover:-translate-y-0.5 flex justify-center items-center">
                    {submitting ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Publishing Location...
                      </>
                    ) : 'Publish Point of Interest'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
