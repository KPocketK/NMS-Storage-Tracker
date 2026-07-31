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
import * as Clipboard from "expo-clipboard";
import { API, COLORS } from "@/src/theme";
import { useEntitlements } from "@/src/lib/entitlements";
import { useI18n } from "@/src/lib/i18n";

export default function SettingsScreen() {
  const router = useRouter();
  const { premium, kind } = useEntitlements();
  const { lang, setLang, t } = useI18n();
  const [exportData, setExportData] = useState<string>("");
  const [exportLoading, setExportLoading] = useState(false);

  const [importText, setImportText] = useState("");
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [shareText, setShareText] = useState("");
  const [shareTarget, setShareTarget] = useState<string>("");
  const [shareBusy, setShareBusy] = useState(false);
  const [shareMsg, setShareMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const doExport = async () => {
    setExportLoading(true);
    try {
      const res = await fetch(`${API}/export`);
      const data = await res.json();
      setExportData(JSON.stringify(data, null, 2));
    } catch {
      setExportData("Erro ao exportar");
    } finally {
      setExportLoading(false);
    }
  };

  const copyExport = async () => {
    if (!exportData) return;
    await Clipboard.setStringAsync(exportData);
  };

  const doImport = async () => {
    const text = importText.trim();
    if (!text) {
      setImportMsg({ ok: false, text: "Cola o JSON de backup" });
      return;
    }
    setImportBusy(true);
    setImportMsg(null);
    try {
      const parsed = JSON.parse(text);
      const body = { containers: parsed.containers || parsed };
      const res = await fetch(`${API}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setImportMsg({ ok: true, text: `Importado ${data.length} contentor(es).` });
      setImportText("");
    } catch (e: any) {
      setImportMsg({ ok: false, text: "JSON inválido ou erro no servidor." });
    } finally {
      setImportBusy(false);
    }
  };

  const doShareImport = async () => {
    const text = shareText.trim();
    const targetNum = Number(shareTarget);
    if (!text) {
      setShareMsg({ ok: false, text: "Cola o código do contentor partilhado" });
      return;
    }
    if (isNaN(targetNum) || targetNum < 0 || targetNum > 9) {
      setShareMsg({ ok: false, text: "Contentor destino inválido (0-9)" });
      return;
    }
    setShareBusy(true);
    setShareMsg(null);
    try {
      const res = await fetch(`${API}/share/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: text, target_number: targetNum, mode: "merge" }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setShareMsg({ ok: true, text: `Itens importados para Contentor ${data.number}.` });
      setShareText("");
    } catch {
      setShareMsg({ ok: false, text: "Código inválido ou erro no servidor." });
    } finally {
      setShareBusy(false);
    }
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
            <Text style={styles.headerLabel}>{t("settings")}</Text>
            <Text style={styles.headerTitle}>{t("settings_title")}</Text>
          </View>
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {/* Premium row */}
            <Pressable
              testID="premium-row"
              onPress={() => router.push("/paywall")}
              style={({ pressed }) => [styles.premiumRow, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.premiumIcon}>
                <Ionicons
                  name={premium ? "checkmark-circle" : "sparkles-outline"}
                  size={22}
                  color={premium ? COLORS.cyan : COLORS.brand}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.premiumTitle}>
                  {premium ? t("premium_active") : t("remove_ads")}
                </Text>
                <Text style={styles.premiumSub}>
                  {premium
                    ? `${t("premium_active_short")} · ${kind || "premium"}`
                    : t("ads_price_hint")}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.onSurface2} />
            </Pressable>

            {/* Language section */}
            <View style={styles.section} testID="section-language">
              <View style={styles.sectionHead}>
                <Ionicons name="language" size={18} color={COLORS.cyan} />
                <Text style={styles.sectionTitle}>{t("section_language")}</Text>
              </View>
              <Text style={styles.sectionSub}>{t("section_language_sub")}</Text>
              <View style={styles.langRow}>
                <Pressable
                  testID="lang-pt"
                  onPress={() => setLang("pt")}
                  style={[styles.langChip, lang === "pt" && styles.langChipActive]}
                >
                  <Text style={[styles.langChipText, lang === "pt" && styles.langChipTextActive]}>
                    Português
                  </Text>
                </Pressable>
                <Pressable
                  testID="lang-en"
                  onPress={() => setLang("en")}
                  style={[styles.langChip, lang === "en" && styles.langChipActive]}
                >
                  <Text style={[styles.langChipText, lang === "en" && styles.langChipTextActive]}>
                    English
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Import shared container */}
            <View style={styles.section} testID="section-share-import">
              <View style={styles.sectionHead}>
                <Ionicons name="qr-code-outline" size={18} color={COLORS.cyan} />
                <Text style={styles.sectionTitle}>{t("section_share_import")}</Text>
              </View>
              <Text style={styles.sectionSub}>{t("section_share_import_sub")}</Text>
              <TextInput
                testID="share-import-input"
                value={shareText}
                onChangeText={setShareText}
                placeholder={t("share_import_input_ph")}
                placeholderTextColor={COLORS.onSurface2}
                style={[styles.input, { minHeight: 80 }]}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TextInput
                testID="share-import-target"
                value={shareTarget}
                onChangeText={setShareTarget}
                placeholder={t("target_container_ph")}
                placeholderTextColor={COLORS.onSurface2}
                style={[styles.input, { marginTop: 10 }]}
                keyboardType="number-pad"
                maxLength={1}
              />
              {shareMsg && (
                <Text style={[styles.msg, shareMsg.ok ? styles.msgOk : styles.msgErr]}>
                  {shareMsg.text}
                </Text>
              )}
              <Pressable
                testID="share-import-btn"
                onPress={doShareImport}
                disabled={shareBusy}
                style={[styles.btnPrimary, shareBusy && { opacity: 0.6 }]}
              >
                {shareBusy ? <ActivityIndicator color="#000" /> : <Text style={styles.btnPrimaryText}>{t("import_action")}</Text>}
              </Pressable>
            </View>

            {/* Export */}
            <View style={styles.section} testID="section-export">
              <View style={styles.sectionHead}>
                <Ionicons name="cloud-download-outline" size={18} color={COLORS.cyan} />
                <Text style={styles.sectionTitle}>{t("section_export")}</Text>
              </View>
              <Text style={styles.sectionSub}>{t("section_export_sub")}</Text>
              <Pressable testID="export-btn" onPress={doExport} disabled={exportLoading} style={[styles.btnPrimary, exportLoading && { opacity: 0.6 }]}>
                {exportLoading ? <ActivityIndicator color="#000" /> : <Text style={styles.btnPrimaryText}>{t("generate_json")}</Text>}
              </Pressable>
              {exportData ? (
                <>
                  <View style={styles.codeBlock} testID="export-json">
                    <ScrollView style={{ maxHeight: 220 }}>
                      <Text style={styles.codeText} selectable>{exportData}</Text>
                    </ScrollView>
                  </View>
                  <Pressable testID="export-copy" onPress={copyExport} style={[styles.btnGhost, { marginTop: 10 }]}>
                    <Text style={styles.btnGhostText}>{t("copy_json")}</Text>
                  </Pressable>
                </>
              ) : null}
            </View>

            {/* Import full JSON */}
            <View style={styles.section} testID="section-import">
              <View style={styles.sectionHead}>
                <Ionicons name="cloud-upload-outline" size={18} color={COLORS.cyan} />
                <Text style={styles.sectionTitle}>{t("section_import")}</Text>
              </View>
              <Text style={styles.sectionSub}>{t("section_import_sub")}</Text>
              <TextInput
                testID="import-input"
                value={importText}
                onChangeText={setImportText}
                placeholder='{"containers":[...]}'
                placeholderTextColor={COLORS.onSurface2}
                style={[styles.input, { minHeight: 120 }]}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
              />
              {importMsg && (
                <Text style={[styles.msg, importMsg.ok ? styles.msgOk : styles.msgErr]}>
                  {importMsg.text}
                </Text>
              )}
              <Pressable testID="import-btn" onPress={doImport} disabled={importBusy} style={[styles.btnPrimary, importBusy && { opacity: 0.6 }]}>
                {importBusy ? <ActivityIndicator color="#000" /> : <Text style={styles.btnPrimaryText}>{t("import_action")}</Text>}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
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
  scroll: { padding: 16, paddingBottom: 60, gap: 16 },
  premiumRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 16,
    backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.brand,
    borderRadius: 12,
  },
  premiumIcon: {
    width: 40, height: 40, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,140,0,0.08)",
  },
  premiumTitle: { color: COLORS.onSurface, fontSize: 15, fontWeight: "800", letterSpacing: 0.3 },
  premiumSub: { color: COLORS.onSurface2, fontSize: 12, marginTop: 2 },
  langRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  langChip: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface3,
    alignItems: "center",
    justifyContent: "center",
  },
  langChipActive: {
    borderColor: COLORS.brand,
    backgroundColor: "rgba(255,140,0,0.10)",
  },
  langChipText: { color: COLORS.onSurface2, fontSize: 13, fontWeight: "700", letterSpacing: 0.5 },
  langChipTextActive: { color: COLORS.brand },
  section: {
    backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 12, padding: 16, gap: 10,
  },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { color: COLORS.onSurface, fontSize: 15, fontWeight: "800", letterSpacing: 0.3 },
  sectionSub: { color: COLORS.onSurface2, fontSize: 12, lineHeight: 18 },
  input: {
    backgroundColor: COLORS.surface3, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
    color: COLORS.onSurface, fontSize: 14,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }),
    textAlignVertical: "top",
  },
  btnPrimary: {
    backgroundColor: COLORS.brand, height: 46, borderRadius: 10,
    alignItems: "center", justifyContent: "center", marginTop: 8,
  },
  btnPrimaryText: { color: "#000", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  btnGhost: {
    borderWidth: 1, borderColor: COLORS.border, height: 46, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  btnGhostText: { color: COLORS.onSurface2, fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  codeBlock: {
    backgroundColor: COLORS.surface3, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 8, padding: 10, marginTop: 10,
  },
  codeText: {
    color: COLORS.cyan, fontSize: 11,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }),
  },
  msg: { fontSize: 12, marginTop: 4 },
  msgOk: { color: COLORS.cyan },
  msgErr: { color: COLORS.error },
});
