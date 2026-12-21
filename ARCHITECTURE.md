# Architecture (current prototype)

## Frontend

`frontend/index.html` contains the page structure and loads Tailwind CSS, Leaflet, the custom stylesheet, and the two JavaScript files. `frontend/css/styles.css` contains the original custom CSS. `frontend/js/app.js` contains UI behavior, local state, rendering, profile, trip, map, and chat functions.

## Firebase / data

`frontend/js/firebase.js` initializes the Firebase web app and uses Cloud Firestore. It currently creates group documents in the `groups` collection, looks up groups by `inviteCode`, updates group membership, appends chat messages, and listens to the active group document for updates.

## Persistence and identity

The app currently keeps its primary app state and prototype account data in browser `localStorage`. The visible login/register flow is not backed by Firebase Authentication. Firestore group writes are separate from that local identity, so the current prototype must not be treated as production-secure multi-user authentication.

## Recommended production sequence

1. Implement Firebase Authentication and use `uid` rather than display names as identity.
2. Model groups, memberships, trips, and messages with authorization boundaries.
3. Add Firestore Security Rules and emulator tests.
4. Move high-trust operations to Cloud Functions if required.
5. Add a real calling provider/WebRTC signaling service for group audio/video calls.
6. Add automated tests, monitoring, and privacy review.
