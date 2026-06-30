/**
 * auth.js - Firebase Google authentication and guest session helpers for Marsh Warden
 */

import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
};

const hasFirebaseConfig = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

const firebaseApp = hasFirebaseConfig
  ? (getApps()[0] || initializeApp(firebaseConfig))
  : null;

const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null;

export const signInWithGoogle = async () => {
  if (!firebaseAuth) {
    throw new Error("Firebase authentication is not configured. Add the new Firebase web app config to frontend/.env.");
  }

  const provider = new GoogleAuthProvider();
  provider.addScope("profile");
  provider.addScope("email");
  provider.setCustomParameters({ prompt: "select_account" });

  const result = await signInWithPopup(firebaseAuth, provider);
  const idToken = await result.user.getIdToken();
  const googleProfile = result.user.providerData.find(
    profile => profile.providerId === "google.com"
  );
  const photoURL = result.user.photoURL || googleProfile?.photoURL || "";

  return {
    id: result.user.uid,
    name: result.user.displayName || "Google User",
    email: result.user.email || "",
    picture: photoURL,
    photoURL,
    authProvider: "firebase-google",
    firebaseUid: result.user.uid,
    idToken,
    isGuest: false,
  };
};

export const createGuestUser = () => ({
  id: `guest-${Date.now()}`,
  name: "Guest",
  email: "",
  picture: "",
  authProvider: "guest",
  isGuest: true,
});

const STORAGE_KEY = "marsh_warden_user";
const SESSION_TTL = 2 * 60 * 60 * 1000;

export const saveUser = (user) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...user, loginTime: Date.now() }));

export const loadUser = () => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  const user = JSON.parse(raw);
  if (Date.now() - user.loginTime > SESSION_TTL) {
    logoutUser();
    return null;
  }

  return user;
};

export const logoutUser = () => {
  localStorage.removeItem(STORAGE_KEY);
  if (firebaseAuth) {
    signOut(firebaseAuth).catch(() => {});
  }
};
