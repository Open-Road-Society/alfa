# Open Road Society: alfa

Mobile app (React Native / Expo).

## Run locally

```bash
npm install
npm start 
```

- Needs **gandini** built beside this folder: `cd ../gandini && npm install && npm run build`.
- To use a local horacio, put `EXPO_PUBLIC_API_URL=http://<your-mac-ip>:4000` in `.env.local`.
- Native builds on your machine: `npm run ios` / `npm run android` (Xcode / Android Studio).

## Release
npm run bump       # bump the version before an EAS build
