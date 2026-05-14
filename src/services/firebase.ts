import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut as firebaseSignOut, browserPopupRedirectResolver } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

// Use the databaseId provided in the config for the applet
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId); 
export const auth = getAuth(app);
export const storage = getStorage(app);
const provider = new GoogleAuthProvider();

let isSignInPending = false;

export const signIn = async () => {
  if (isSignInPending) return;
  isSignInPending = true;
  try {
    await signInWithPopup(auth, provider, browserPopupRedirectResolver);
  } catch (error: any) {
    console.error("Sign in failed", error);
    if (error.code === 'auth/popup-blocked') {
      window.dispatchEvent(new CustomEvent('show-toast', { detail: { message: "Please allow popups for this site to sign in. The popup was blocked by your browser.", type: 'error' }}));
    }
  } finally {
    isSignInPending = false;
  }
};

export const signOut = async () => {

  try {
    await firebaseSignOut(auth);
  } catch (error) {
    console.error("Sign out failed", error);
  }
};
