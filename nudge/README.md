# Nudge

From meeting once to meeting again. Nudge helps you turn a good first conversation into a real second meetup:
connect by QR code, remember where you met, get a suggested activity, and send an invite the other person can accept or decline.

This is a Progressive Web App (PWA): plain HTML/CSS/JS, no build step. Backend is Firebase (Authentication + Cloud Firestore).

Live site: https://nudge609.netlify.app

## Run it on your computer

You need a local web server (opening `index.html` by double-clicking won't work fully).

**Mac (Python is already installed):**
```bash
cd path/to/nudge
python3 -m http.server 8000
```
Then open http://localhost:8000 in your browser. Stop it with `Ctrl+C`.

**Or with Node:** `npx serve .` and open the address it prints.

**Or in VS Code:** install the "Live Server" extension, right-click `index.html` > Open with Live Server.

Google sign-in on localhost: add `localhost` in Firebase console > Authentication > Settings > Authorized domains.
Email/password sign-in works without that.

## Project structure

| File | What it is |
|---|---|
| `index.html` | The whole app: screens, styles and logic |
| `config.js` | Firebase project keys (safe to be public, the security rules protect the data) |
| `firestore.rules` | Database security rules. After changing them, paste into Firebase console > Firestore > Rules > Publish |
| `vendor/nudge-firebase.js` | Prebuilt Firebase code (don't edit by hand) |
| `vendor/nudge-qr.js` | Prebuilt QR code maker + scanner |
| `backend-src/` | Source for the two vendor files. Only needed if you change them: `cd backend-src && npm install && npm run build` |
| `sw.js`, `manifest.webmanifest`, `icons/` | Makes it installable on phones and work offline |

When you change `index.html`, bump the version in `sw.js` (`nudge-pwa-v8` > `v9`) so phones load the new version.

## Data in Firestore

| Collection | What's in it | Who can read it |
|---|---|---|
| `users/{uid}` | profile + sharing choices, $10/month answer, saved people, plans | only that user |
| `publicProfiles/{uid}` | small preview shown after scanning a QR (name, photo, bio, interests) | any signed-in user |
| `connections/{id}` | connection request: how you met, what each person shared, status | the two people involved |
| `invites/{id}` | activity invite: activity, date, message, reply, status | the two people involved |

## Deploying

The site is on Netlify. If the Netlify site is linked to this GitHub repo, every push to `main` updates the live site automatically.
Netlify settings: no build command, publish directory `/` (the repo root).
