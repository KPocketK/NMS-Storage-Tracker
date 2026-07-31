import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { LogBox } from "react-native";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { EntitlementsProvider } from "@/src/lib/entitlements";
import { I18nProvider } from "@/src/lib/i18n";
import { initAdMob } from "@/src/lib/admob";
import { initIAP, restorePurchases } from "@/src/lib/iap";
import { API } from "@/src/theme";
import { getOrCreateDeviceId } from "@/src/lib/deviceId";
import UpsellDialog from "@/src/components/UpsellDialog";


// Disable logbox errors etc so that users can see the app
// and agent works as expected.
LogBox.ignoreAllLogs(true);

// Keep the native splash visible from cold start until icon fonts register.
// Required because @expo/vector-icons' componentDidMount fallback fires
// Font.loadAsync against a broken vendor path if any <Icon> mounts before
// the family is registered — which throws on Android Expo Go.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useIconFonts();

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  useEffect(() => {
    initAdMob();
    (async () => {
      await initIAP();
      // Silent auto-restore: if the user reinstalled or switched device with
      // the same Google account, their non-consumed purchases (lifetime /
      // active subscription) are returned by Google Play — we claim them
      // server-side transparently.
      try {
        const purchases = await restorePurchases();
        if (!purchases.length) return;
        const deviceId = await getOrCreateDeviceId();
        const lifetime = purchases.find((p) => p.sku === "premium_lifetime");
        const chosen = lifetime || purchases[0];
        const kind = chosen.sku === "premium_lifetime" ? "lifetime" : "subscription";
        await fetch(`${API}/entitlements/claim`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            device_id: deviceId,
            product_id: chosen.sku,
            kind,
            purchase_token: chosen.token,
          }),
        });
      } catch {
        /* silent */
      }
    })();
  }, []);

  // If the CDN is unreachable we fall through on error rather than wedging
  // the app — icons will tofu, but the app still boots.
  if (!loaded && !error) return null;

  return (
    <I18nProvider>
      <EntitlementsProvider>
        <Stack screenOptions={{ headerShown: false }} />
        <UpsellDialog />
      </EntitlementsProvider>
    </I18nProvider>
  );
}
