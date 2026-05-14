import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db, auth } from '../services/firebase';
import { Review } from '../types';
import { Star, MessageSquare, Send, User } from 'lucide-react';

interface ReviewsSectionProps {
  poiId: string;
}

export default function ReviewsSection({ poiId }: ReviewsSectionProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const user = auth.currentUser;

  useEffect(() => {
    if (!poiId) return;
    const q = query(
      collection(db, 'pois', poiId, 'reviews'),
      orderBy('createdAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const revs: Review[] = [];
      snapshot.forEach((doc) => {
        revs.push({ id: doc.id, ...doc.data() } as Review);
      });
      setReviews(revs);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching reviews:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [poiId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || rating === 0 || !comment.trim() || submitting) return;
    
    setSubmitting(true);
    try {
      if (!user.emailVerified) {
        // Just mock it passing if not enforced fully in local testing, but rules check emailVerified()
        // We'll proceed and let rules reject it if needed
      }

      await addDoc(collection(db, 'pois', poiId, 'reviews'), {
        poiId,
        rating,
        comment: comment.trim(),
        userId: user.uid,
        userName: user.displayName || user.email?.split('@')[0] || 'Anonymous',
        userPhoto: user.photoURL || `https://ui-avatars.com/api/?name=${user.email?.replace(/[^a-zA-Z]/g, '') || 'U'}&background=random`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setRating(0);
      setComment('');
    } catch (error) {
      console.error("Error adding review:", error);
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: "Failed to submit review. You must be signed in with a verified email.", type: 'error' }}));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-6 pt-4 border-t border-slate-200">
      <h3 className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
        <MessageSquare className="w-4 h-4" />
        Reviews
      </h3>

      {user ? (
        <form onSubmit={handleSubmit} className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div className="mb-3">
            <label className="block text-xs font-semibold text-slate-600 mb-2">Rating</label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  className={`p-1 hover:scale-110 transition-transform ${star <= rating ? 'text-amber-400' : 'text-slate-300'}`}
                >
                  <Star className="w-6 h-6" fill={star <= rating ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
          </div>
          <div className="mb-3">
            <textarea
              className="w-full bg-white border border-slate-200 rounded-lg p-3 text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition"
              rows={3}
              placeholder="Share your experience..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
            ></textarea>
          </div>
          <button
            type="submit"
            disabled={submitting || rating === 0 || !comment.trim()}
            className="flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 transition-colors"
          >
            {submitting ? 'Submitting...' : <><Send className="w-4 h-4" /> Post Review</>}
          </button>
        </form>
      ) : (
        <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200 text-center text-sm text-slate-600">
          Please sign in to leave a review.
        </div>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="text-sm text-slate-500 text-center py-4 animate-pulse">Loading reviews...</div>
        ) : reviews.length > 0 ? (
          reviews.map((rev) => (
            <div key={rev.id} className="bg-white border text-left border-slate-100 p-4 rounded-xl shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {rev.userPhoto ? (
                    <img src={rev.userPhoto} alt={rev.userName} className="w-8 h-8 rounded-full border border-slate-200" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200">
                      <User className="w-4 h-4 text-slate-400" />
                    </div>
                  )}
                  <span className="font-semibold text-slate-800 text-sm">{rev.userName}</span>
                </div>
                <div className="flex text-amber-400">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} className="w-3.5 h-3.5" fill={star <= rev.rating ? "currentColor" : "none"} />
                  ))}
                </div>
              </div>
              <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-wrap">{rev.comment}</p>
            </div>
          ))
        ) : (
          <div className="text-sm text-slate-500 text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            No reviews yet. Be the first to share your thoughts!
          </div>
        )}
      </div>
    </div>
  );
}
