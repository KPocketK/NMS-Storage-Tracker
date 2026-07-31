import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import { COLORS } from "@/src/theme";
import { useEntitlements } from "@/src/lib/entitlements";
import { buyProduct } from "@/src/lib/iap";

const PRODUCTS = {
  monthly: { id: "premium_monthly", price: "€0,99 / mês", label: "Mensal" },
  lifetime: { id: "premium_lifetime", price: "€4,99 uma vez", label: "Vitalício" },
};

export default function PaywallScreen() {
  const router = useRouter();
  const { premium, kind, ownerUnlock, claimPurchase, deviceId } = useEntitlements();

  const [ownerCode, setOwnerCode] = useState("");
  const [ownerBusy, setOwnerBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [buying, setBuying] = useState<string | null>(null);

  const isExpoGo = Constants.appOwnership === "expo";

  const doOwnerUnlock = async () => {
    if (!ownerCode.trim()) {
      setMsg({ ok: false, text: "Introduz o código" });
      return;
    }
    setOwnerBusy(true);
    const res = await ownerUnlock(ownerCode.trim());
    setMsg({ ok: res.ok, text: res.message });
    setOwnerBusy(false);
    if (res.ok) setOwnerCode("");
  };

  const doPurchase = async (productKey: "monthly" | "lifetime") => {
    const product = PRODUCTS[productKey];
    setBuying(product.id);
    setMsg(null);
    const result = await buyProduct(product.id);
    if (!result.ok) {
      setMsg({ ok: false, text: result.message });
      setBuying(null);
      return;
    }
    const kindArg = productKey === "monthly" ? "subscription" : "lifetime";
    const ok = await claimPurchase(product.id, kindArg, result.token);
    setMsg(
      ok
        ? { ok: true, text: "Compra confirmada. Sem anúncios!" }
        : { ok: false, text: "Compra registada, mas falhou o servidor." }
    );
    setBuying(null);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <Pressable testID="back-btn" onPress={() => router.back()} style={styles.iconBtn} hitSlop={12}>
            <Ionicons name="chevron-back" size={22} color={COLORS.onSurface} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerLabel}>PREMIUM</Text>
            <Text style={styles.headerTitle}>Remover anúncios</Text>
          </View>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {/* Hero */}
            <View style={styles.hero}>
              <Ionicons name="planet-outline" size={40} color={COLORS.cyan} />
              <Text style={styles.heroTitle}>Zero anúncios. Zero distrações.</Text>
              <Text style={styles.heroSub}>
                Suporta o desenvolvimento e desbloqueia a experiência limpa.
              </Text>
            </View>

            {premium ? (
              <View style={styles.premiumBox} testID="premium-active">
                <Ionicons name="checkmark-circle" size={22} color={COLORS.cyan} />
                <Text style={styles.premiumText}>
                  Premium ativo{kind ? ` · ${kind}` : ""}
                </Text>
              </View>
            ) : (
              <>
                {/* Products */}
                <ProductCard
                  testID="buy-monthly"
                  label={PRODUCTS.monthly.label}
                  price={PRODUCTS.monthly.price}
                  hint="Cancela quando quiseres"
                  busy={buying === PRODUCTS.monthly.id}
                  onPress={() => doPurchase("monthly")}
                />
                <ProductCard
                  testID="buy-lifetime"
                  label={PRODUCTS.lifetime.label}
                  price={PRODUCTS.lifetime.price}
                  hint="Pagas uma vez. Para sempre."
                  highlight
                  busy={buying === PRODUCTS.lifetime.id}
                  onPress={() => doPurchase("lifetime")}
                />

                {isExpoGo && (
                  <View style={styles.noteBox}>
                    <Ionicons name="information-circle-outline" size={16} color={COLORS.brand} />
                    <Text style={styles.noteText}>
                      No preview do Expo Go só se veem placeholders. As compras funcionam depois do build Android via Play Store.
                    </Text>
                  </View>
                )}
              </>
            )}

            {/* Owner code */}
            {!premium && (
              <View style={styles.section} testID="section-owner">
                <View style={styles.sectionHead}>
                  <Ionicons name="key-outline" size={18} color={COLORS.brand} />
                  <Text style={styles.sectionTitle}>Código do dono</Text>
                </View>
                <Text style={styles.sectionSub}>
                  Se és o dono da app, introduz o teu código secreto para desbloqueares premium neste dispositivo.
                </Text>
                <TextInput
                  testID="owner-code-input"
                  value={ownerCode}
                  onChangeText={setOwnerCode}
                  placeholder="Código de desbloqueio"
                  placeholderTextColor={COLORS.onSurface2}
                  style={styles.input}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  secureTextEntry
                />
                <Pressable
                  testID="owner-unlock-btn"
                  onPress={doOwnerUnlock}
                  disabled={ownerBusy}
                  style={[styles.btnPrimary, ownerBusy && { opacity: 0.6 }]}
                >
                  {ownerBusy ? (
                    <ActivityIndicator color="#000" />
                  ) : (
                    <Text style={styles.btnPrimaryText}>DESBLOQUEAR</Text>
                  )}
                </Pressable>
              </View>
            )}

            {msg && (
              <Text
                testID="paywall-msg"
                style={[styles.msg, msg.ok ? styles.msgOk : styles.msgErr]}
              >
                {msg.text}
              </Text>
            )}

            <Text style={styles.footer}>
              Device ID: {deviceId ? deviceId.slice(0, 22) + "…" : "—"}
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function ProductCard({
  label, price, hint, highlight, busy, onPress, testID,
}: {
  label: string; price: string; hint: string;
  highlight?: boolean; busy?: boolean;
  onPress: () => void; testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [
        styles.product,
        highlight && styles.productHighlight,
        pressed && { opacity: 0.85 },
        busy && { opacity: 0.6 },
      ]}
    >
      <View style={{ flex: 1 }}>
        <View style={styles.productLabelRow}>
          <Text style={styles.productLabel}>{label}</Text>
          {highlight && (
            <View style={styles.bestPill}>
              <Text style={styles.bestPillText}>MELHOR VALOR</Text>
            </View>
          )}
        </View>
        <Text style={styles.productHint}>{hint}</Text>
      </View>
      <View style={styles.productPriceCol}>
        {busy ? (
          <ActivityIndicator color={COLORS.brand} />
        ) : (
          <Text style={[styles.productPrice, highlight && { color: COLORS.brand }]}>
            {price}
          </Text>
        )}
        <Ionicons name="arrow-forward" size={16} color={highlight ? COLORS.brand : COLORS.onSurface2} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface },
  header: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 12, paddingTop: 8, paddingBottom: 16,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
    backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.border,
  },
  headerLabel: { color: COLORS.brand, fontSize: 10, letterSpacing: 2, fontWeight: "700" },
  headerTitle: { color: COLORS.onSurface, fontSize: 20, fontWeight: "800", letterSpacing: 0.3, marginTop: 2 },
  scroll: { padding: 16, paddingBottom: 60, gap: 14 },
  hero: {
    alignItems: "center", gap: 8, paddingVertical: 20,
    backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 14,
  },
  heroTitle: {
    color: COLORS.onSurface, fontSize: 18, fontWeight: "800",
    textAlign: "center", letterSpacing: 0.3, marginTop: 4,
  },
  heroSub: {
    color: COLORS.onSurface2, fontSize: 13, textAlign: "center",
    paddingHorizontal: 32, lineHeight: 18,
  },
  premiumBox: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 14,
    backgroundColor: "rgba(0,243,231,0.08)",
    borderWidth: 1, borderColor: COLORS.cyan, borderRadius: 12,
  },
  premiumText: { color: COLORS.cyan, fontSize: 14, fontWeight: "700", letterSpacing: 0.3 },
  product: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 16, backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
  },
  productHighlight: { borderColor: COLORS.brand, backgroundColor: "rgba(255,140,0,0.06)" },
  productLabelRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  productLabel: { color: COLORS.onSurface, fontSize: 16, fontWeight: "800", letterSpacing: 0.3 },
  productHint: { color: COLORS.onSurface2, fontSize: 12, marginTop: 4 },
  bestPill: {
    backgroundColor: "rgba(255,140,0,0.15)",
    borderWidth: 1, borderColor: COLORS.brand,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
  },
  bestPillText: { color: COLORS.brand, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  productPriceCol: { alignItems: "flex-end", gap: 4 },
  productPrice: { color: COLORS.onSurface, fontSize: 14, fontWeight: "800", letterSpacing: 0.3 },
  noteBox: {
    flexDirection: "row", gap: 8, alignItems: "flex-start",
    padding: 12,
    backgroundColor: "rgba(255,140,0,0.08)",
    borderWidth: 1, borderColor: "rgba(255,140,0,0.3)", borderRadius: 10,
  },
  noteText: { color: COLORS.onSurface2, fontSize: 12, lineHeight: 18, flex: 1 },
  section: {
    backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    padding: 16, gap: 10,
  },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { color: COLORS.onSurface, fontSize: 15, fontWeight: "800", letterSpacing: 0.3 },
  sectionSub: { color: COLORS.onSurface2, fontSize: 12, lineHeight: 18 },
  input: {
    backgroundColor: COLORS.surface3, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, paddingHorizontal: 14, height: 48,
    color: COLORS.onSurface, fontSize: 15, letterSpacing: 2,
  },
  btnPrimary: {
    backgroundColor: COLORS.brand, height: 46, borderRadius: 10,
    alignItems: "center", justifyContent: "center", marginTop: 4,
  },
  btnPrimaryText: { color: "#000", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  msg: { fontSize: 13, textAlign: "center", marginTop: 4 },
  msgOk: { color: COLORS.cyan },
  msgErr: { color: COLORS.error },
  footer: { color: COLORS.onSurface2, fontSize: 10, textAlign: "center", opacity: 0.5, marginTop: 12 },
});
