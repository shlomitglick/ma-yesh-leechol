# מה יש לאכול?

אפליקציית בית למלאי המטבח ולמתכונים (PWA בעברית).

- `src/main.js` – כל הלוגיקה (Firebase Auth + Firestore)
- `index.html` – המסכים והעיצוב
- `firestore.rules` – חוקי האבטחה (להדביק ב-Firebase Console ← Firestore ← Rules)
- `./build.sh` – בונה את האתר לתיקייה `docs/`, שמוגשת ב-GitHub Pages
- בדיקות חוקים: `npx firebase emulators:exec --only firestore,auth "node test/rules.mjs"`
