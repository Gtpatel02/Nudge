// Nudge backend (Firebase Auth + Cloud Firestore)
// Bundled into vendor/nudge-firebase.js with: npm run build
// Exposes window.NudgeFirebase for index.html to use.
import { initializeApp } from 'firebase/app';
import {
  getAuth, connectAuthEmulator, onAuthStateChanged,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail,
  updateProfile, signOut, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  browserLocalPersistence, setPersistence
} from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, addDoc, getDocs,
  collection, query, where, serverTimestamp
} from 'firebase/firestore/lite';

function start(config, opts = {}) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (opts.emulator) {
    connectAuthEmulator(auth, `http://${opts.emulator}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, opts.emulator, 8080);
  }
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  getRedirectResult(auth).catch(() => {}); // finishes Google redirect sign-in on iPhone home-screen apps

  const userDoc = uid => doc(db, 'users', uid);

  // Load the profile for a signed-in Firebase user, creating it the first time.
  async function loadProfile(fbUser, extra = {}) {
    const ref = userDoc(fbUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return { uid: fbUser.uid, email: fbUser.email, name: d.name, provider: d.provider,
               picture: d.picture || fbUser.photoURL || null, people: d.people || [], plans: d.plans || [],
               profile: d.profile || null, launch: d.launch || null, isNew: false };
    }
    const profile = {
      name: extra.name || fbUser.displayName || (fbUser.email || '').split('@')[0],
      email: fbUser.email,
      provider: extra.provider || (fbUser.providerData[0]?.providerId === 'google.com' ? 'google' : 'email'),
      picture: fbUser.photoURL || null,
      people: extra.people || [], plans: [],
      createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    };
    await setDoc(ref, profile);
    return { uid: fbUser.uid, ...profile, isNew: true };
  }

  let pendingExtra = null;

  return {
    // cb(profile|null) runs on page load and whenever the user signs in or out
    onSession(cb) {
      return onAuthStateChanged(auth, async fbUser => {
        if (!fbUser) return cb(null);
        try {
          // Wait for signUp to finish writing the name before reading it
          if (pendingExtra?.promise) await pendingExtra.promise.catch(() => {});
          const p = await loadProfile(fbUser, pendingExtra || {});
          pendingExtra = null;
          cb(p);
        } catch (e) { console.error(e); cb(null, e); }
      });
    },
    async signUp(name, email, password, seedPeople) {
      pendingExtra = { name, provider: 'email', people: seedPeople };
      pendingExtra.promise = (async () => {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: name });
      })();
      try { await pendingExtra.promise; } catch (e) { pendingExtra = null; throw e; }
    },
    signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
    async google(seedPeople) {
      pendingExtra = { provider: 'google', people: seedPeople };
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
      try {
        if (standalone) return await signInWithRedirect(auth, provider);
        await signInWithPopup(auth, provider);
      } catch (e) {
        if (e.code === 'auth/popup-blocked') return signInWithRedirect(auth, provider);
        pendingExtra = null; throw e;
      }
    },
    resetPassword: email => sendPasswordResetEmail(auth, email),
    signOut: () => signOut(auth),
    // Save the people + plans lists for the signed-in user
    save(data) {
      const u = auth.currentUser;
      if (!u) return Promise.resolve();
      // JSON round-trip drops undefined values, which Firestore rejects
      const clean = JSON.parse(JSON.stringify({ name: data.name, picture: data.picture || null,
        people: data.people, plans: data.plans, profile: data.profile || null, launch: data.launch || null }));
      return setDoc(userDoc(u.uid), { ...clean, updatedAt: serverTimestamp() }, { merge: true });
    },

    // ---------- Connections between two Nudge users ----------
    uid: () => auth.currentUser?.uid || null,
    // The small preview anyone signed in can see after scanning your QR (no contact details)
    publishPublic(pub) {
      const u = auth.currentUser; if (!u) return Promise.resolve();
      return setDoc(doc(db, 'publicProfiles', u.uid), { ...JSON.parse(JSON.stringify(pub)), updatedAt: serverTimestamp() });
    },
    async getPublic(uid) {
      const snap = await getDoc(doc(db, 'publicProfiles', uid));
      return snap.exists() ? { uid, ...snap.data() } : null;
    },
    // Send a connection request. fromCard = the details the sender chose to share.
    async sendRequest(toUid, context, fromCard) {
      const me = auth.currentUser.uid;
      const data = JSON.parse(JSON.stringify({ participants: [me, toUid], fromUid: me, toUid, status: 'pending', context, fromCard }));
      const ref = await addDoc(collection(db, 'connections'), { ...data, createdAt: serverTimestamp() });
      return ref.id;
    },
    // Every request I sent or received
    async listConnections() {
      const me = auth.currentUser?.uid; if (!me) return [];
      const snap = await getDocs(query(collection(db, 'connections'), where('participants', 'array-contains', me)));
      return snap.docs.map(d => {
        const x = d.data();
        return { id: d.id, ...x, createdAt: x.createdAt?.toMillis?.() || 0, respondedAt: x.respondedAt?.toMillis?.() || 0 };
      });
    },
    // Recipient answers: status 'accepted' or 'declined'
    respond(id, status, toCard, context, reply) {
      const upd = { status, respondedAt: serverTimestamp() };
      if (status === 'accepted') Object.assign(upd, JSON.parse(JSON.stringify({ toCard, context, reply: reply || '' })));
      return updateDoc(doc(db, 'connections', id), upd);
    },
    cancelRequest: id => updateDoc(doc(db, 'connections', id), { status: 'cancelled' }),

    // ---------- Activity invites between two Nudge users ----------
    async sendInvite(toUid, activity, message, fromName) {
      const me = auth.currentUser.uid;
      const data = JSON.parse(JSON.stringify({ participants: [me, toUid], fromUid: me, toUid, status: 'pending', activity, message, fromName }));
      const ref = await addDoc(collection(db, 'invites'), { ...data, createdAt: serverTimestamp() });
      return ref.id;
    },
    async listInvites() {
      const me = auth.currentUser?.uid; if (!me) return [];
      const snap = await getDocs(query(collection(db, 'invites'), where('participants', 'array-contains', me)));
      return snap.docs.map(d => { const x = d.data(); return { id: d.id, ...x, createdAt: x.createdAt?.toMillis?.() || 0 }; });
    },
    // Invitee answers: 'accepted' or 'declined', with an optional reply
    respondInvite: (id, status, reply) => updateDoc(doc(db, 'invites', id), { status, reply: reply || '', respondedAt: serverTimestamp() }),
    cancelInvite: id => updateDoc(doc(db, 'invites', id), { status: 'cancelled' })
  };
}

window.NudgeFirebase = { start };
