// First: sets the app config (API base, app id) before the store — which
// includes the core API — or any screen is created.
import './src/appSetup';
import './src/global.css';
import React from 'react';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Provider } from 'react-redux';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { ShopifyCheckoutSheetProvider, ColorScheme } from '@shopify/checkout-sheet-kit';
import { ProPurchaseProvider } from './src/providers/ProPurchaseProvider';
import { ThemeRoot } from './src/theme/ThemeRoot';
import { PortalHost } from './src/components/Portal';
import { enableAppFonts } from './src/theme/Text';
import { FONT_FILES } from './src/constants/fonts';
import { store } from './src/store/store';
import RootNavigator from './src/navigation/RootNavigator';
import OfflineOverlay from './src/components/ui/OfflineOverlay';
import HeaderNoticeHost from './src/components/ui/HeaderNoticeHost';
import AppErrorBoundary from './src/components/ui/AppErrorBoundary';
import { AppPushView } from './src/components/ui/SlidePanel';
import { applyOrientationRule } from './src/utils/orientation';
import { configureImageMemory } from './src/components/ui/AppImage';
// Registers the route background-location task. Imported for its side
// effect: defineTask must run before React mounts, because the OS can
// relaunch the app directly into the task with no UI.
import './src/hooks/routeBackgroundTask';
// Side effect: makes Android's alerts dismissible by back / tapping outside.
import './src/utils/alertDefaults';

// Held until the fonts are in (see App), so the first screen draws in them
// rather than flashing the system font first.
SplashScreen.preventAutoHideAsync().catch(() => {});
// A cap on the image cache, and a purge when the OS is short of memory.
configureImageMemory();
// Phones upright, tablets free — before the first screen draws.
applyOrientationRule();

export default function App() {
  /**
   * Comfortaa and Inter, before anything draws. The shared Text sets every
   * string in them once enabled (see theme/Text). A font that fails to
   * load isn't worth a blank app: the splash lifts anyway, and text stays in
   * the system font.
   */
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  if (fontsLoaded) enableAppFonts();
  // The splash lifts in ThemeRoot, once the theme is known as well — so the
  // first screen is drawn in the member's theme, not dark and then switched.
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Edge-to-edge on Android (always, from Expo 57), so both bars are
            translucent as far as the keyboard is concerned. */}
        <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
        <Provider store={store}>
        {/* Shopify's native checkout sheet, for the shop. The URL to present
            comes from horacio per product; see screens/shop/ProductDetailScreen. */}
        <ShopifyCheckoutSheetProvider configuration={{ colorScheme: ColorScheme.automatic, preloading: true, title: 'Checkout' }}>
          {/* The member's light or dark theme, and the status bar to match — see theme/ThemeRoot. */}
          <ThemeRoot>
          {/* Floating lists (autocompletes) draw here, over the screens; each
              Modal has a host of its own. */}
          {/* In-app purchase of Pro — off until horacio's iap config says
              otherwise. See providers/ProPurchaseProvider. */}
          <ProPurchaseProvider>
          {/* The app slides left as the main menu comes in from the right — see SlidePanel. */}
          <AppPushView>
          <PortalHost>
          <AppErrorBoundary>
          <RootNavigator />
          </AppErrorBoundary>
          </PortalHost>
          </AppPushView>
          {/* gandini's header notices ("Following @…"), over whatever screen is up. */}
          <HeaderNoticeHost />
          </ProPurchaseProvider>
          {/* Last child, so it covers the navigator rather than being covered
              by it — an outage has to be answerable from whatever screen the
              app happens to be on. */}
          <OfflineOverlay />
          </ThemeRoot>
        </ShopifyCheckoutSheetProvider>
        </Provider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
