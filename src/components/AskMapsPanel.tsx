import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { Send, Sparkles, X, User, Image as ImageIcon, Paperclip } from 'lucide-react';
import { askMapsQuery } from '../services/gemini';

interface Message {
  role: 'user' | 'model';
  content: string;
  attachment?: { mimeType: string; data: string; url?: string };
}

interface AskMapsPanelProps {
  onClose: () => void;
  contextData: {
    center: { lat: number; lng: number } | null;
    selectedLocation: { name: string } | null;
    pois: any[];
    drawnArea?: any;
  };
}

export default function AskMapsPanel({ onClose, contextData, initialQuery }: AskMapsPanelProps & { initialQuery?: string }) {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', content: "Hi! I'm your AI guide here. Let me know if you want to know more about what's around, need recommendations, or facts about places!" }
  ]);
  const [input, setInput] = useState(initialQuery || '');
  const [loading, setLoading] = useState(false);
  const [attachment, setAttachment] = useState<{ file: File; base64: string } | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoSubmitRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  useEffect(() => {
    if (initialQuery && !autoSubmitRef.current) {
      autoSubmitRef.current = true;
      handleSubmit(undefined, initialQuery);
    }
  }, [initialQuery]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: "File is too large. Please select a file under 10MB.", type: 'error' }}));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      // result is "data:image/jpeg;base64,...", extract just the base64 part
      const base64 = result.split(',')[1];
      setAttachment({ file, base64 });
    };
    reader.readAsDataURL(file);
  };

  const removeAttachment = () => {
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e?: React.FormEvent, overrideInput?: string) => {
    if (e) e.preventDefault();
    const finalInput = overrideInput || input;
    if (!finalInput.trim() && !attachment) return;
    if (loading) return;

    const userMessage = finalInput.trim();
    const currentAttachmentData = attachment ? { mimeType: attachment.file.type, data: attachment.base64, url: URL.createObjectURL(attachment.file) } : undefined;
    
    setInput('');
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    setMessages(prev => [...prev, { role: 'user', content: userMessage, attachment: currentAttachmentData }]);
    setLoading(true);

    try {
      const historyItems = messages.map(msg => ({ 
        role: msg.role, 
        text: msg.content,
        attachment: msg.attachment
      }));
      const responseText = await askMapsQuery(userMessage, historyItems, contextData, currentAttachmentData);
      setMessages(prev => [...prev, { role: 'model', content: responseText }]);
    } catch (error: any) {
      const errorStr = JSON.stringify(error) + String(error?.message || '') + String(error);
      const isRateLimit = errorStr.includes('429') || errorStr.includes('EXHAUSTED');
      setMessages(prev => [...prev, { 
        role: 'model', 
        content: isRateLimit 
          ? "AI services are currently over capacity due to high demand. Please try again later."
          : "Sorry, I had trouble thinking about that. Try again?" 
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-0 sm:inset-auto sm:right-4 sm:top-24 sm:bottom-24 sm:w-[400px] sm:rounded-2xl bg-white z-[2000] flex flex-col shadow-[0_4px_30px_rgb(0,0,0,0.15)] border-t sm:border border-slate-100 overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-indigo-100/50 pt-safe-top sm:pt-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
            <Sparkles className="w-4 h-4" />
          </div>
          <h2 className="font-semibold text-slate-800">Ask Maps AI</h2>
        </div>
        <button onClick={onClose} className="p-2 text-slate-500 hover:bg-white/50 rounded-full transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 font-sans text-[15px] bg-slate-50/50">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex max-w-[85%] ${msg.role === 'user' ? 'self-end justify-end' : 'self-start justify-start'}`}>
            <div className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className="shrink-0 pt-1">
                {msg.role === 'model' ? (
                  <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center border border-blue-200">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                ) : (
                  <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center border border-slate-300">
                    <User className="w-4 h-4 text-slate-500" />
                  </div>
                )}
              </div>
              
              <div className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                {msg.attachment && (
                  <div className="rounded-xl overflow-hidden mb-1 border border-black/10 shadow-sm max-w-[200px]">
                    {msg.attachment.mimeType.startsWith('video/') ? (
                      <video src={msg.attachment.url || `data:${msg.attachment.mimeType};base64,${msg.attachment.data}`} className="w-full object-cover" controls />
                    ) : (
                      <img src={msg.attachment.url || `data:${msg.attachment.mimeType};base64,${msg.attachment.data}`} alt="User attachment" className="w-full object-cover" />
                    )}
                  </div>
                )}
                {msg.content && (
                  <div className={`px-4 py-2.5 rounded-2xl ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-sm' : 'bg-white text-slate-800 shadow-sm border border-slate-100 rounded-tl-sm'}`}>
                    {msg.content}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex self-start justify-start max-w-[85%]">
             <div className="flex gap-3 flex-row">
               <div className="shrink-0 pt-1">
                 <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center border border-blue-200">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                 </div>
               </div>
               <div className="px-4 py-3.5 bg-white shadow-sm border border-slate-100 rounded-2xl rounded-tl-sm flex gap-1 items-center">
                 <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce"></div>
                 <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                 <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
               </div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 bg-white border-t border-slate-100 pb-safe-bottom sm:pb-3 flex flex-col gap-2">
        {contextData.drawnArea && (
          <div className="flex overflow-x-auto gap-2 pb-1 scrollbar-hide px-1">
             <button onClick={() => setInput("Smart fill this drawn area with POI suggestions")} className="shrink-0 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-full text-xs font-semibold hover:bg-blue-100 transition-colors border border-blue-100">
               ✨ Smart Fill
             </button>
             <button onClick={() => setInput("Identify interesting historical facts about this area")} className="shrink-0 px-3 py-1.5 bg-purple-50 text-purple-600 rounded-full text-xs font-semibold hover:bg-purple-100 transition-colors border border-purple-100">
               🏛️ History
             </button>
             <button onClick={() => setInput("What kind of geological features or terrains are here?")} className="shrink-0 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-full text-xs font-semibold hover:bg-emerald-100 transition-colors border border-emerald-100">
               🌲 Terrain
             </button>
          </div>
        )}
        {attachment && (
          <div className="mb-2 px-3 py-2 bg-slate-50 rounded-lg border border-slate-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded shrink-0 overflow-hidden bg-slate-200 flex items-center justify-center select-none">
              {attachment.file.type.startsWith('video/') ? (
                   <video src={URL.createObjectURL(attachment.file)} className="w-full h-full object-cover" />
              ) : attachment.file.type.startsWith('image/') ? (
                   <img src={URL.createObjectURL(attachment.file)} className="w-full h-full object-cover" />
              ) : (
                <Paperclip className="w-4 h-4 text-slate-500" />
              )}
            </div>
            <div className="flex-1 min-w-0">
               <p className="text-xs font-medium text-slate-700 truncate">{attachment.file.name}</p>
               <p className="text-[10px] text-slate-500">{(attachment.file.size / 1024 / 1024).toFixed(1)} MB</p>
            </div>
            <button onClick={removeAttachment} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors" type="button">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <form onSubmit={handleSubmit} className="flex items-center gap-2 relative">
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*,video/mp4,video/webm" onChange={handleFileChange} />
          <button 
            type="button" 
            onClick={() => fileInputRef.current?.click()}
            className="w-10 h-10 flex shrink-0 items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
          >
            <ImageIcon className="w-5 h-5" />
          </button>
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about here..."
            className="flex-1 bg-slate-100 border-none outline-none px-4 py-3 rounded-full text-[15px] pr-12 focus:ring-2 focus:ring-blue-100 transition-shadow min-w-0"
            disabled={loading}
          />
          <button 
            type="submit"
            disabled={(!input.trim() && !attachment) || loading}
            className="absolute right-1 w-10 h-10 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 text-white rounded-full flex items-center justify-center transition-colors shadow-sm"
          >
            <Send className="w-4 h-4 ml-0.5" />
          </button>
        </form>
      </div>
    </motion.div>
  );
}
