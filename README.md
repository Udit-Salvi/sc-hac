# Firebase backend

The current frontend connects to Cloud Firestore for group records and chat messages. Firebase configuration is in `frontend/js/firebase.js`. The Firebase web config is visible to browsers by design; secure the project with Firebase Authentication, Firestore Security Rules, and API-key restrictions.

## Important current limitation
The app's login/register flow currently stores its user state in browser `localStorage`. It is **not Firebase Authentication**. Therefore, do not deploy permissive Firestore rules or treat the current client-side login as identity verification. The included `firestore.rules` denies all database access as a safe default.

## Enable Firestore safely
1. Enable Firebase Authentication (for example Google/email sign-in).
2. Replace the local-only login/register flow with Firebase Auth and use the authenticated UID as the owner/member identity.
3. Add owner/member-based Firestore rules for the `groups` collection.
4. Test rules in the Firebase Emulator Suite before deployment.
5. Deploy rules with the Firebase CLI after reviewing them.

The frontend currently expects a `groups` collection with documents containing `id`, `name`, `desc`, `privacy`, `rules`, `inviteCode`, `admin`, `members`, and `messages`.
