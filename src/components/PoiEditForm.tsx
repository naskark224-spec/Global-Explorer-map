import React, { useState, useRef } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../services/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Poi } from '../types';
import { X, Edit3, UploadCloud, Video, Mic } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PoiEditFormProps {
  poi: Poi;
  onClose: () => void;
}

const CATEGORIES = ['Historical Sites', 'Geological Formations', 'Landmarks', 'Restaurants', 'Natural Wonders', 'Weather'];

export default function PoiEditForm({ poi, onClose }: PoiEditFormProps) {
  const { user, isAdmin } = useAuth();
  const [name, setName] = useState(poi.name);
  const [description, setDescription] = useState(poi.description);
  const [category, setCategory] = useState(poi.category || CATEGORIES[0]);
  const [rating, setRating] = useState(poi.rating || 5);
  const [tagsInput, setTagsInput] = useState(poi.tags?.join(', ') || '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(poi.imageUrl || null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(poi.videoUrl || null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(poi.audioUrl || null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setVideoFile(file);
      setVideoPreview(URL.createObjectURL(file));
    }
  };

  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAudioFile(file);
      setAudioPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    try {
      let finalImageUrl = poi.imageUrl || '';
      let finalVideoUrl = poi.videoUrl || '';
      let finalAudioUrl = poi.audioUrl || '';
      if (imageFile) {
        const fileRef = ref(storage, `poi_edits/${Date.now()}_img_${imageFile.name}`);
        await uploadBytes(fileRef, imageFile);
        finalImageUrl = await getDownloadURL(fileRef);
      }
      if (videoFile) {
        const fileRef = ref(storage, `poi_edits/${Date.now()}_vid_${videoFile.name}`);
        await uploadBytes(fileRef, videoFile);
        finalVideoUrl = await getDownloadURL(fileRef);
      }
      if (audioFile) {
        const fileRef = ref(storage, `poi_edits/${Date.now()}_aud_${audioFile.name}`);
        await uploadBytes(fileRef, audioFile);
        finalAudioUrl = await getDownloadURL(fileRef);
      }

      await addDoc(collection(db, 'poi_edits'), {
        poiId: poi.id,
        name,
        description,
        category,
        rating: Number(rating),
        tags: tagsInput.split(',').map(t => t.trim()).filter(Boolean),
        imageUrl: finalImageUrl,
        videoUrl: finalVideoUrl,
        audioUrl: finalAudioUrl,
        status: isAdmin ? 'approved' : 'pending',
        submittedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: isAdmin ? 'Edit suggestion auto-approved (Please review in Moderation manually for now).' : 'Edit suggestion submitted for review.', type: 'success' }}));
      onClose();
    } catch (error: any) {
      console.error(error);
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: 'Error submitting edit: ' + error.message, type: 'error' }}));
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
        className="fixed bottom-[4.5rem] left-0 right-0 sm:left-4 sm:right-auto sm:w-80 bg-white/95 backdrop-blur-md rounded-t-2xl sm:rounded-xl shadow-2xl border border-slate-200 flex flex-col z-[1050] text-slate-900 mx-auto w-full max-w-md max-h-[80vh] overflow-y-auto"
      >
        <div className="p-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
            <Edit3 className="w-3 h-3 text-blue-500" /> Suggest Edit
          </span>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded transition-colors text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-4 flex flex-col gap-3 text-sm">
          {!user ? (
            <div className="text-center text-slate-400 py-4 text-xs">Please sign in to suggest edits.</div>
          ) : (
            <>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">Title</label>
                <input required maxLength={100} value={name} onChange={e => setName(e.target.value)} className="w-full bg-white border border-slate-200 rounded px-2 py-1.5 focus:border-blue-500 outline-none shadow-inner" placeholder="E.g., Mount Everest" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">Category</label>
                <select required value={category} onChange={e => setCategory(e.target.value)} className="w-full bg-white border border-slate-200 rounded px-2 py-1.5 focus:border-blue-500 outline-none shadow-inner">
                  {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">Details</label>
                <textarea required maxLength={1000} value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-white border border-slate-200 rounded px-2 py-1.5 focus:border-blue-500 outline-none h-20 resize-none custom-scrollbar shadow-inner" placeholder="Description..."></textarea>
              </div>
              
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">RATING</label>
                  <input required type="number" min="1" max="5" value={rating} onChange={e => setRating(Number(e.target.value))} className="w-full bg-white border border-slate-200 rounded px-2 py-1.5 focus:border-blue-500 outline-none shadow-inner" />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">TAGS</label>
                  <input value={tagsInput} onChange={e => setTagsInput(e.target.value)} className="w-full bg-white border border-slate-200 rounded px-2 py-1.5 focus:border-blue-500 outline-none shadow-inner" placeholder="e.g. nature, hike" />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">Update Image (Optional)</label>
                <input 
                  type="file" 
                  accept="image/*" 
                  className="hidden" 
                  ref={fileInputRef} 
                  onChange={handleImageChange} 
                />
                
                {imagePreview ? (
                  <div className="relative w-full h-32 rounded-lg overflow-hidden border border-slate-200 group">
                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                       <button type="button" onClick={() => fileInputRef.current?.click()} className="bg-white/90 text-slate-800 text-xs px-3 py-1.5 rounded-full font-bold shadow-sm backdrop-blur">Change Image</button>
                    </div>
                  </div>
                ) : (
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-16 border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-lg flex items-center justify-center text-slate-500 cursor-pointer transition-colors bg-slate-50 hover:bg-blue-50/50 gap-2"
                  >
                    <UploadCloud className="w-5 h-5 text-slate-400" />
                    <span className="text-xs font-medium text-slate-600">Click to upload image</span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">Update Video (Optional)</label>
                <input 
                  type="file" 
                  accept="video/*" 
                  className="hidden" 
                  ref={videoInputRef} 
                  onChange={handleVideoChange} 
                />
                
                {videoPreview ? (
                  <div className="relative w-full h-32 rounded-lg overflow-hidden border border-slate-200 group bg-black">
                    <video src={videoPreview} className="w-full h-full object-contain" controls />
                    <div className="absolute top-2 right-2 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
                       <button type="button" onClick={() => videoInputRef.current?.click()} className="bg-white/90 text-slate-800 text-xs px-3 py-1.5 rounded-full font-bold shadow-sm backdrop-blur">Change Video</button>
                    </div>
                  </div>
                ) : (
                  <div 
                    onClick={() => videoInputRef.current?.click()}
                    className="w-full h-16 border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-lg flex items-center justify-center text-slate-500 cursor-pointer transition-colors bg-slate-50 hover:bg-blue-50/50 gap-2"
                  >
                    <Video className="w-5 h-5 text-slate-400" />
                    <span className="text-xs font-medium text-slate-600">Click to upload video</span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 mb-1 block">Update Audio (Optional)</label>
                <input 
                  type="file" 
                  accept="audio/*" 
                  className="hidden" 
                  ref={audioInputRef} 
                  onChange={handleAudioChange} 
                />
                
                {audioPreview ? (
                  <div className="relative w-full rounded-lg overflow-hidden border border-slate-200 group bg-slate-100 p-2">
                    <audio src={audioPreview} className="w-full h-8" controls />
                    <div className="mt-2 flex justify-end">
                       <button type="button" onClick={() => audioInputRef.current?.click()} className="bg-white text-slate-800 text-[10px] px-2 py-1 rounded-full font-bold shadow-sm border border-slate-200">Change Audio</button>
                    </div>
                  </div>
                ) : (
                  <div 
                    onClick={() => audioInputRef.current?.click()}
                    className="w-full h-12 border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-lg flex items-center justify-center text-slate-500 cursor-pointer transition-colors bg-slate-50 hover:bg-blue-50/50 gap-2"
                  >
                    <Mic className="w-4 h-4 text-slate-400" />
                    <span className="text-xs font-medium text-slate-600">Click to upload audio</span>
                  </div>
                )}
              </div>

              <button type="submit" disabled={submitting} className="mt-2 w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold py-2.5 rounded transition-colors shadow-sm">
                {submitting ? 'Submitting...' : 'Submit Editing Suggestion'}
              </button>
            </>
          )}
        </form>
      </motion.div>
    </AnimatePresence>
  );
}
