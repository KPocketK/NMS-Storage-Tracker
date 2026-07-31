import React, { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { COLORS } from "@/src/theme";
import { useEntitlements } from "@/src/lib/entitlements";
import { useT } from "@/src/lib/i18n";
import {
  dismissUpsellForTenDays,
  markShownThisSession,
  shouldShowUpsell,
} from "@/src/lib/upsell";

/**
 * Non-intrusive premium upsell modal.
 * - Shows once per session, ~4s after first app render
 * - Never shown for premium users
 * - "Continue with ads" button snoozes the popup for 10 days
 */
export default function UpsellDialog() {
  const router = useRouter();
  const pathname = usePathname();
  const t = useT();
  const { premium, loading } = useEntitlements();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (premium) return;
    // Don't ambush the user while they're already on the paywall
    if (pathname && pathname.startsWith("/paywall")) return;
    let cancelled = false;
    (async () => {
      const should = await shouldShowUpsell(false);
      if (cancelled || !should) return;
      // Small delay so it doesn't compete with initial UI render
      setTimeout(() => {
        if (cancelled) return;
        setVisible(true);
        markShownThisSession();
      }, 4000);
    })();
    return () => { cancelled = true; };
  }, [loading, premium, pathname]);

  const close = () => setVisible(false);

  const goToPaywall = () => {
    close();
    router.push("/paywall");
  };

  const snooze = async () => {
    await dismissUpsellForTenDays();
    close();
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={close}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        <View style={styles.card} testID="upsell-dialog">
          <View style={styles.iconWrap}>
            <Ionicons name="heart-outline" size={26} color={COLORS.brand} />
          </View>
          <Text style={styles.title}>{t("upsell_title")}</Text>
          <Text style={styles.sub}>{t("upsell_sub")}</Text>

          <Pressable
            testID="upsell-monthly"
            onPress={goToPaywall}
            style={({ pressed }) => [styles.plan, pressed && { opacity: 0.85 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.planLabel}>{t("plan_monthly")}</Text>
              <Text style={styles.planHint}>{t("plan_monthly_hint")}</Text>
            </View>
            <Text style={styles.planPrice}>{t("plan_monthly_price")}</Text>
          </Pressable>

          <Pressable
            testID="upsell-lifetime"
            onPress={goToPaywall}
            style={({ pressed }) => [
              styles.plan,
              styles.planHighlight,
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={{ flex: 1 }}>
              <View style={styles.rowGap}>
                <Text style={styles.planLabel}>{t("plan_lifetime")}</Text>
                <View style={styles.bestPill}>
                  <Text style={styles.bestPillText}>{t("best_value")}</Text>
                </View>
              </View>
              <Text style={styles.planHint}>{t("plan_lifetime_hint")}</Text>
            </View>
            <Text style={[styles.planPrice, styles.planPriceHighlight]}>
              {t("plan_lifetime_price")}
            </Text>
          </Pressable>

          <Pressable
            testID="upsell-snooze"
            onPress={snooze}
            hitSlop={8}
            style={({ pressed }) => [styles.snooze, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.snoozeText}>{t("upsell_snooze")}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "stretch",
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.surface2,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 10,
  },
  iconWrap: {
    alignSelf: "center",
    width: 52,
    height: 52,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,140,0,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,140,0,0.4)",
    marginBottom: 4,
  },
  title: {
    color: COLORS.onSurface,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: 0.3,
  },
  sub: {
    color: COLORS.onSurface2,
    fontSize: 13,
    textAlign: "center",
    marginBottom: 8,
  },
  plan: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: COLORS.surface3,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  planHighlight: {
    borderColor: COLORS.brand,
    backgroundColor: "rgba(255,140,0,0.08)",
  },
  planLabel: {
    color: COLORS.onSurface,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  planHint: {
    color: COLORS.onSurface2,
    fontSize: 12,
    marginTop: 2,
  },
  planPrice: {
    color: COLORS.onSurface,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  planPriceHighlight: { color: COLORS.brand },
  rowGap: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  bestPill: {
    backgroundColor: "rgba(255,140,0,0.15)",
    borderWidth: 1,
    borderColor: COLORS.brand,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  bestPillText: {
    color: COLORS.brand,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  snooze: {
    marginTop: 6,
    paddingVertical: 10,
    alignItems: "center",
  },
  snoozeText: {
    color: COLORS.onSurface2,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
    ...Platform.select({ ios: { fontVariant: ["small-caps"] as any }, default: {} }),
  },
});
