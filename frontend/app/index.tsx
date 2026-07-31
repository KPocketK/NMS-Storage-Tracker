import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { API, COLORS, Container, SearchHit } from "@/src/theme";
import AdBanner from "@/src/components/AdBanner";
import { useT } from "@/src/lib/i18n";

const NEBULA =
  "https://images.unsplash.com/photo-1707588884167-c482104c6e4b?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200";

export default function HomeScreen() {
  const router = useRouter();
  const t = useT();
  const [query, setQuery] = useState("");
  const [containers, setContainers] = useState<Container[]>([]);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [renameTarget, setRenameTarget] = useState<Container | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [addTarget, setAddTarget] = useState<{ number: number; name: string } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [quickAdding, setQuickAdding] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadContainers = useCallback(async () => {
    try {
      const res = await fetch(`${API}/containers`);
      const data: Container[] = await res.json();
      setContainers(data);
    } catch (e) {
      console.log("load containers failed", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadContainers(); }, [loadContainers]);
  useFocusEffect(useCallback(() => { loadContainers(); }, [loadContainers]));

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = query.trim();
    if (!q) { setHits([]); setSearching(false); return; }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`${API}/search?q=${encodeURIComponent(q)}`);
        const data: SearchHit[] = await res.json();
        setHits(data);
      } catch (e) { console.log("search failed", e); }
      finally { setSearching(false); }
    }, 200);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  const openContainer = (num: number) => {
    if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
    router.push(`/container/${num}`);
  };

  const startRename = (c: Container) => {
    if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
    setRenameTarget(c); setRenameValue(c.name);
  };

  const submitRename = async () => {
    if (!renameTarget) return;
    const name = renameValue.trim();
    if (!name) return;
    setSavingName(true);
    try {
      const res = await fetch(`${API}/containers/${renameTarget.number}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("bad");
      await loadContainers();
      setRenameTarget(null);
    } catch {} finally { setSavingName(false); }
  };

  const quickAddToContainer = async (number: number) => {
    const item = query.trim();
    if (!item) return;
    setQuickAdding(true);
    try {
      const res = await fetch(`${API}/containers/${number}/items`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item, tags: [] }),
      });
      if (!res.ok) throw new Error("bad");
      setPickerOpen(false);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // Navigate to the container after adding
      router.push(`/container/${number}`);
      setQuery("");
    } catch {} finally { setQuickAdding(false); }
  };

  const showingResults = query.trim().length > 0;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View pointerEvents="none" style={styles.heroWrap}>
        <Image source={NEBULA} style={styles.hero} contentFit="cover" transition={300} />
        <LinearGradient
          colors={["rgba(13,16,23,0.4)", "rgba(13,16,23,0.85)", COLORS.surface]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.brandDot} />
            <Text style={styles.brandText}>{t("brand")}</Text>
            <View style={{ flex: 1 }} />
            <Pressable
              testID="settings-btn" onPress={() => router.push("/settings")}
              style={styles.iconBtn} hitSlop={8}
            >
              <Ionicons name="ellipsis-vertical" size={20} color={COLORS.onSurface} />
            </Pressable>
          </View>
          <Text style={styles.title}>{t("home_title")}</Text>
          <Text style={styles.subtitle}>{t("home_subtitle")}</Text>

          <View style={styles.searchWrap} testID="search-bar">
            <Ionicons name="search" size={18} color={COLORS.cyan} style={{ marginRight: 8 }} />
            <TextInput
              testID="search-input"
              value={query}
              onChangeText={setQuery}
              placeholder={t("search_placeholder")}
              placeholderTextColor={COLORS.onSurface2}
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable testID="search-clear" onPress={() => setQuery("")} style={styles.clearBtn} hitSlop={10}>
                <Ionicons name="close-circle" size={18} color={COLORS.onSurface2} />
              </Pressable>
            )}
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={COLORS.cyan} />
            <Text style={styles.loadingText}>{t("loading_containers")}</Text>
          </View>
        ) : showingResults ? (
          <FlatList
            key="search"
            testID="search-results"
            keyboardShouldPersistTaps="handled"
            data={hits}
            keyExtractor={(h, i) => `${h.container_number}-${h.item}-${i}`}
            contentContainerStyle={styles.listPad}
            ListHeaderComponent={
              <Text style={styles.sectionLabel}>
                {searching
                  ? t("searching")
                  : `${hits.length} ${hits.length === 1 ? t("result_one") : t("results_many")}`}
              </Text>
            }
            ListEmptyComponent={
              !searching ? (
                <View style={styles.emptyBox} testID="empty-search">
                  <Ionicons name="warning-outline" size={28} color={COLORS.brand} />
                  <Text style={styles.emptyTitle}>{t("not_found_title")}</Text>
                  <Text style={styles.emptyItem} numberOfLines={2}>{query.trim()}</Text>
                  <Text style={styles.emptySub}>{t("not_found_sub")}</Text>

                  <View style={styles.quickRow}>
                    <Pressable
                      testID="quick-add-08"
                      onPress={() => quickAddToContainer(8)}
                      disabled={quickAdding}
                      style={({ pressed }) => [styles.quickBtn, pressed && { opacity: 0.75 }]}
                    >
                      <Ionicons name="archive-outline" size={16} color={COLORS.cyan} />
                      <Text style={styles.quickBtnText}>{t("overflow_08")}</Text>
                    </Pressable>
                    <Pressable
                      testID="quick-add-09"
                      onPress={() => quickAddToContainer(9)}
                      disabled={quickAdding}
                      style={({ pressed }) => [styles.quickBtn, pressed && { opacity: 0.75 }]}
                    >
                      <Ionicons name="sparkles-outline" size={16} color={COLORS.cyan} />
                      <Text style={styles.quickBtnText}>{t("special_09")}</Text>
                    </Pressable>
                  </View>

                  <Pressable
                    testID="quick-pick"
                    onPress={() => setPickerOpen(true)}
                    disabled={quickAdding}
                    style={({ pressed }) => [styles.pickBtn, pressed && { opacity: 0.85 }]}
                  >
                    {quickAdding ? (
                      <ActivityIndicator color="#000" />
                    ) : (
                      <>
                        <Ionicons name="add" size={16} color="#000" />
                        <Text style={styles.pickBtnText}>{t("quick_add")}</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              ) : null
            }
            renderItem={({ item }) => (
              <Pressable
                testID={`hit-${item.container_number}-${item.item}`}
                onPress={() => openContainer(item.container_number)}
                style={({ pressed }) => [styles.hitRow, pressed && { opacity: 0.7 }]}
              >
                <View style={styles.hitBadge}>
                  <Text style={styles.hitBadgeText}>{item.container_number}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.hitItem} numberOfLines={1}>{item.item}</Text>
                  <Text style={styles.hitContainer} numberOfLines={1}>
                    {t("container")} · {item.container_name}
                  </Text>
                  {item.tags.length > 0 && (
                    <View style={styles.hitTagsRow}>
                      {item.tags.slice(0, 3).map((tg) => (
                        <View key={tg} style={styles.miniTag}>
                          <Text style={styles.miniTagText}>{tg}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.onSurface2} />
              </Pressable>
            )}
          />
        ) : (
          <FlatList
            key="grid"
            testID="container-grid"
            data={containers}
            keyExtractor={(c) => String(c.number)}
            numColumns={2}
            columnWrapperStyle={{ gap: 12 }}
            contentContainerStyle={styles.gridPad}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => { setRefreshing(true); loadContainers(); }}
                tintColor={COLORS.cyan}
              />
            }
            ListHeaderComponent={
              <View style={styles.gridHeaderRow}>
                <Text style={styles.sectionLabel}>{t("containers")}</Text>
                <Text style={styles.hintText}>{t("long_press_rename_hint")}</Text>
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                testID={`container-card-${item.number}`}
                onPress={() => openContainer(item.number)}
                onLongPress={() => startRename(item)}
                delayLongPress={350}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
              >
                <View style={styles.cardTopRow}>
                  <Text style={styles.cardNum}>{String(item.number).padStart(2, "0")}</Text>
                  <View style={styles.cardCountPill}>
                    <Text style={styles.cardCountText}>{item.items.length}</Text>
                  </View>
                </View>
                <Text style={styles.cardName} numberOfLines={2}>{item.name}</Text>
                <View style={styles.cardFoot}>
                  <Text style={styles.cardFootText}>{t("explore")}</Text>
                  <Ionicons name="arrow-forward" size={14} color={COLORS.brand} />
                </View>
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>

      <AdBanner />

      {/* Rename modal */}
      <Modal transparent visible={!!renameTarget} animationType="slide" onRequestClose={() => setRenameTarget(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setRenameTarget(null)} />
          <View style={styles.sheet} testID="rename-sheet">
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t("rename_container")}</Text>
            <Text style={styles.sheetSub}>{t("container")} {String(renameTarget?.number ?? 0).padStart(2, "0")}</Text>
            <TextInput
              testID="rename-input"
              value={renameValue}
              onChangeText={setRenameValue}
              style={styles.sheetInput}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={submitRename}
              placeholderTextColor={COLORS.onSurface2}
              placeholder={t("new_container_name_ph")}
            />
            <View style={styles.sheetRow}>
              <Pressable testID="rename-cancel" onPress={() => setRenameTarget(null)} style={[styles.sheetBtn, styles.sheetBtnGhost]}>
                <Text style={styles.sheetBtnGhostText}>{t("cancel")}</Text>
              </Pressable>
              <Pressable testID="rename-submit" onPress={submitRename} disabled={savingName} style={[styles.sheetBtn, styles.sheetBtnPrimary, savingName && { opacity: 0.6 }]}>
                {savingName ? <ActivityIndicator color="#000" /> : <Text style={styles.sheetBtnPrimaryText}>{t("save")}</Text>}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Container picker for quick-add */}
      <Modal transparent visible={pickerOpen} animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPickerOpen(false)} />
          <View style={[styles.sheet, { maxHeight: "70%" }]} testID="picker-sheet">
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t("quick_add")}</Text>
            <Text style={styles.sheetSub}>{query.trim()}</Text>
            <FlatList
              data={containers}
              keyExtractor={(c) => String(c.number)}
              contentContainerStyle={{ paddingBottom: 12 }}
              renderItem={({ item }) => (
                <Pressable
                  testID={`pick-${item.number}`}
                  onPress={() => quickAddToContainer(item.number)}
                  disabled={quickAdding}
                  style={({ pressed }) => [styles.pickRow, pressed && { borderColor: COLORS.brand }]}
                >
                  <View style={styles.pickBadge}>
                    <Text style={styles.pickBadgeText}>{String(item.number).padStart(2, "0")}</Text>
                  </View>
                  <Text style={styles.pickName} numberOfLines={1}>{item.name}</Text>
                  <Ionicons name="add-circle-outline" size={20} color={COLORS.brand} />
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface },
  heroWrap: { position: "absolute", top: 0, left: 0, right: 0, height: 320 },
  hero: { width: "100%", height: "100%", opacity: 0.75 },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  brandDot: { width: 8, height: 8, borderRadius: 999, backgroundColor: COLORS.brand },
  brandText: { color: COLORS.brand, fontSize: 11, letterSpacing: 2, fontWeight: "700" },
  iconBtn: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(26,29,36,0.7)",
    borderWidth: 1, borderColor: COLORS.border,
  },
  title: { color: COLORS.onSurface, fontSize: 28, fontWeight: "800", letterSpacing: 0.5 },
  subtitle: { color: COLORS.onSurface2, fontSize: 13, marginTop: 4, marginBottom: 16, letterSpacing: 0.5 },
  searchWrap: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "rgba(26,29,36,0.92)",
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    paddingHorizontal: 12, height: 48,
  },
  searchInput: { flex: 1, color: COLORS.onSurface, fontSize: 15, paddingVertical: 0 },
  clearBtn: { paddingLeft: 8 },
  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { color: COLORS.onSurface2, letterSpacing: 1 },
  sectionLabel: { color: COLORS.onSurface2, fontSize: 11, letterSpacing: 2, fontWeight: "700" },
  gridHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12, marginTop: 4 },
  hintText: { color: COLORS.onSurface2, fontSize: 10, letterSpacing: 1, opacity: 0.7 },
  listPad: { padding: 16, paddingBottom: 40 },
  gridPad: { padding: 16, paddingBottom: 40, gap: 12 },
  card: {
    flex: 1, backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    padding: 14, minHeight: 130, justifyContent: "space-between",
  },
  cardPressed: { borderColor: COLORS.brand, backgroundColor: COLORS.surface3 },
  cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardNum: { color: COLORS.cyan, fontSize: 34, fontWeight: "800", letterSpacing: 1 },
  cardCountPill: {
    backgroundColor: COLORS.surface3, borderRadius: 999,
    paddingHorizontal: 8, paddingVertical: 3,
    borderWidth: 1, borderColor: COLORS.border,
  },
  cardCountText: { color: COLORS.onSurface2, fontSize: 11, fontWeight: "700" },
  cardName: { color: COLORS.onSurface, fontSize: 13, fontWeight: "600", lineHeight: 18, marginTop: 6 },
  cardFoot: { marginTop: 10, flexDirection: "row", alignItems: "center", gap: 6 },
  cardFootText: { color: COLORS.brand, fontSize: 10, fontWeight: "800", letterSpacing: 2 },
  hitRow: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 12,
    backgroundColor: COLORS.surface2, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, marginBottom: 8,
  },
  hitBadge: {
    width: 44, height: 44, borderRadius: 8,
    backgroundColor: "rgba(0,243,231,0.08)",
    borderWidth: 1, borderColor: COLORS.cyan,
    alignItems: "center", justifyContent: "center",
  },
  hitBadgeText: { color: COLORS.cyan, fontSize: 20, fontWeight: "800", letterSpacing: 1 },
  hitItem: { color: COLORS.onSurface, fontSize: 15, fontWeight: "700" },
  hitContainer: { color: COLORS.onSurface2, fontSize: 12, marginTop: 2 },
  hitTagsRow: { flexDirection: "row", gap: 4, marginTop: 6, flexWrap: "wrap" },
  miniTag: {
    backgroundColor: "rgba(255,140,0,0.12)",
    borderWidth: 1, borderColor: "rgba(255,140,0,0.4)",
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999,
  },
  miniTagText: { color: COLORS.brand, fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  emptyBox: { marginTop: 40, alignItems: "center", gap: 8, paddingHorizontal: 16 },
  emptyTitle: { color: COLORS.onSurface, fontSize: 16, fontWeight: "700", letterSpacing: 0.5, marginTop: 4 },
  emptyItem: { color: COLORS.cyan, fontSize: 15, fontWeight: "700", marginTop: 2, textAlign: "center" },
  emptySub: { color: COLORS.onSurface2, fontSize: 12, textAlign: "center", marginTop: 4 },
  quickRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  quickBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "rgba(0,243,231,0.08)",
    borderWidth: 1, borderColor: COLORS.cyan,
  },
  quickBtnText: { color: COLORS.cyan, fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  pickBtn: {
    marginTop: 8, flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: COLORS.brand,
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10,
  },
  pickBtnText: { color: "#000", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  pickRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 12, marginBottom: 8,
    backgroundColor: COLORS.surface3,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 10,
  },
  pickBadge: {
    width: 36, height: 36, borderRadius: 8,
    backgroundColor: "rgba(0,243,231,0.08)",
    borderWidth: 1, borderColor: COLORS.cyan,
    alignItems: "center", justifyContent: "center",
  },
  pickBadgeText: { color: COLORS.cyan, fontSize: 14, fontWeight: "800", letterSpacing: 1 },
  pickName: { flex: 1, color: COLORS.onSurface, fontSize: 14, fontWeight: "600" },

  modalRoot: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: COLORS.surface2,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, paddingBottom: 32,
    borderTopWidth: 1, borderColor: COLORS.border,
    maxHeight: "80%",
  },
  sheetHandle: { alignSelf: "center", width: 44, height: 4, borderRadius: 999, backgroundColor: COLORS.surface3, marginBottom: 16 },
  sheetTitle: { color: COLORS.onSurface, fontSize: 20, fontWeight: "800", letterSpacing: 0.3 },
  sheetSub: { color: COLORS.onSurface2, fontSize: 12, marginTop: 4, marginBottom: 16 },
  sheetInput: {
    backgroundColor: COLORS.surface3, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, paddingHorizontal: 14, height: 48,
    color: COLORS.onSurface, fontSize: 15,
  },
  sheetRow: { flexDirection: "row", gap: 10, marginTop: 20 },
  sheetBtn: { flex: 1, height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sheetBtnGhost: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: "transparent" },
  sheetBtnGhostText: { color: COLORS.onSurface2, fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  sheetBtnPrimary: { backgroundColor: COLORS.brand },
  sheetBtnPrimaryText: { color: "#000", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
});
