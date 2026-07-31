import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { COLORS } from "@/src/theme";
import { useEntitlements } from "@/src/lib/entitlements";
import { NativeBanner } from "@/src/lib/admob";

/**
 * Bottom banner ad.
 * - Hidden entirely for premium users
 * - In Expo Go / web: shows a compact placeholder
 * - In dev/production build: renders a real AdMob BannerAd
 */
export default function AdBanner() {
  const { premium, loading } = useEntitlements();
  if (loading || premium) return null;

  const isExpoGo = Constants.appOwnership === "expo";
  const showPlaceholder = Platform.OS === "web" || isExpoGo;

  if (showPlaceholder) {
    return (
      <View style={styles.placeholder} testID="ad-banner-placeholder">
        <Text style={styles.tag}>AD</Text>
        <Text style={styles.text} numberOfLines={1}>
          {isExpoGo
            ? "Preview: anúncio real aparece no build Android"
            : "Preview web: anúncios desativados"}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap} testID="ad-banner">
      <NativeBanner />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface2,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 4,
  },
  placeholder: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: COLORS.surface2,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 12,
  },
  tag: {
    color: COLORS.brand,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    borderWidth: 1,
    borderColor: COLORS.brand,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  text: {
    color: COLORS.onSurface2,
    fontSize: 11,
    letterSpacing: 0.5,
  },
});
