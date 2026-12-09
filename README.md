# Open Road Society: alfa

Mobile app (React Native / Expo).

## Run locally

```bash
yarn
yarn dev               # build + boot the iOS app (simulator)
yarn dev --android     # the same on Android
```

- Needs **gandini** built beside this folder: `cd ../gandini && yarn && yarn build`.
- To use a local horacio, put `EXPO_PUBLIC_API_URL=http://<your-mac-ip>:4000` in `.env.local`.
- Extra arguments go to expo, e.g. `yarn dev -d "iPhone 17 Pro"`. `yarn start` runs only the Metro server.

## Release
yarn bump          # bump the version before an EAS build
