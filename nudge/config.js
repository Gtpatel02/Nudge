// ===== Nudge config =====
//
// FIREBASE (real accounts that work across phones)
// Paste the "firebaseConfig" object from your Firebase project here.
// Firebase console > Project settings (gear icon) > Your apps > Web app > SDK setup and configuration > Config
// Leave apiKey empty to keep the old on-device demo mode.
window.NUDGE_CONFIG = {
  firebase: {
    apiKey: "AIzaSyBEhdfpx2cCedmarGmKOanQMgGd0PVeNkE",
    authDomain: "nudge-f7620.firebaseapp.com",
    projectId: "nudge-f7620",
    storageBucket: "nudge-f7620.firebasestorage.app",
    messagingSenderId: "812944928463",
    appId: "1:812944928463:web:074c7b2d9d59ace87e51ba",
    measurementId: "G-GL3T3CG589"
  },

  // Only for local testing with the Firebase emulators. Keep this empty for the real site.
  emulatorHost: "",

  // Only used when Firebase is NOT set up (old demo mode). Firebase handles Google itself.
  googleClientId: ""
};
