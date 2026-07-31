/**
 * Native AdMob wrapper (Android/iOS).
 * In Expo Go the native module is not available: `NativeBanner` returns null and
 * `initAdMob` is a no-op — the caller renders a placeholder instead.
 */
import React from "react";
import Constants from "expo-constants";

export function initAdMob(): void {
  if (Constants.appOwnership === "expo") return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mobileAds = require("react-native-google-mobile-ads").default;
    mobileAds().initialize().catch(() => {});
  } catch {
    /* silent */
  }
}

export function NativeBanner(): React.ReactElement | null {
  if (Constants.appOwnership === "expo") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ads = require("react-native-google-mobile-ads");
    const BannerAd = ads.BannerAd;
    const BannerAdSize = ads.BannerAdSize;
    const TestIds = ads.TestIds;
    const unitId = __DEV__
      ? TestIds.BANNER
      : (process.env.EXPO_PUBLIC_ADMOB_BANNER_UNIT_ID_ANDROID || TestIds.BANNER);
    return React.createElement(BannerAd, {
      unitId,
      size: BannerAdSize.ANCHORED_ADAPTIVE_BANNER,
      requestOptions: { requestNonPersonalizedAdsOnly: true },
    });
  } catch {
    return null;
  }
}
