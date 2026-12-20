/**
 * Dev-only: hides known, harmless warnings so they don't crowd the in-app
 * popups or the debugger console. Imported first in index.ts, ahead of the
 * app, because require-cycle warnings print while modules are still loading.
 *
 * Add a line to QUIET only for a warning that's understood and accepted;
 * anything new still shows.
 */
import { LogBox } from 'react-native';

/** Where native warnings arrive in JS — a deep, untyped module, but it's how RN routes them: see below. */
type NativeLog = { logIfNoNativeHook: (level: string, ...args: unknown[]) => void };
// eslint-disable-next-line @typescript-eslint/no-var-requires
const rctLogModule = require('react-native/Libraries/Utilities/RCTLog');
// An ES default export: the object native calls into is `.default`.
const RCTLog: NativeLog = rctLogModule.default ?? rctLogModule;

const QUIET = [
  // Metro: import loops between app files. None use an import while loading,
  // so they're harmless. The ones through toPerson and carPreview were broken
  // by moving those helpers to utils/; what's left (the header → drawer →
  // settings → dashboard → header loop) is screens rendering one another.
  'Require cycle:',
  // React Native: an Animated value updated after its listener went away.
  'Sending `onAnimatedValueUpdate` with no listeners registered',
  // React Native: the dev tools' websocket got a message nothing subscribed
  // to — dev-only plumbing, nothing in the app.
  'Sending `websocketMessage` with no listeners registered',
  // React Native: our own reach into RCTLog, below — the only way to catch a
  // native warning before LogBox prints it; RN has no public hook for that.
  // Named exactly, so a deep import anywhere else still warns.
  "Deep imports from the 'react-native' package are deprecated ('react-native/Libraries/Utilities/RCTLog')",
  // Expo: Fast Refresh's socket to Metro dropped after connecting (Metro
  // restarted, the Mac slept, the phone changed network) — said once, with
  // "Error: undefined". Dev builds only; reload to reconnect.
  'Cannot connect to Expo CLI',
];

if (__DEV__) {
  LogBox.ignoreLogs(QUIET);
  const quiet = (args: unknown[]) =>
    typeof args[0] === 'string' && QUIET.some((q) => (args[0] as string).includes(q));
  (['warn', 'log', 'error'] as const).forEach((level) => {
    const original = console[level];
    console[level] = (...args: unknown[]) => {
      if (!quiet(args)) original(...args);
    };
  });
  // A warning from native (onAnimatedValueUpdate is one) comes in through
  // RCTLog, which hands it to LogBox — and LogBox prints it with the console
  // it saved at startup, before the patch above, and only then checks
  // ignoreLogs (which keeps it out of the popups, not the console). So the
  // quiet ones are dropped here, before LogBox sees them.
  const fromNative = RCTLog.logIfNoNativeHook;
  RCTLog.logIfNoNativeHook = (level: string, ...args: unknown[]) => {
    if (!quiet(args)) fromNative(level, ...args);
  };
}
