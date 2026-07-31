import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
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
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import QRCode from "react-native-qrcode-svg";
import { API, COLORS, Container, Item } from "@/src/theme";
import AdBanner from "@/src/components/AdBanner";
import { useT } from "@/src/lib/i18n";
import { encodeShare } from "@/src/lib/share";
import { copyToClipboard } from "@/src/lib/clipboard";

const ALL = "__all__";

export default function ContainerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const t = useT();
  const number = Number(id);

  const [container, setContainer] = useState<Container | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTag, setActiveTag] = useState<string>(ALL);

  const [addOpen, setAddOpen] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [newItemTags, setNewItemTags] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [editTarget, setEditTarget] = useState<Item | null>(null);
  const [editTagsInput, setEditTagsInput] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [sharePayload, setSharePayload] = useState<string>("");
  const [copyMsg, setCopyMsg] = useState<string>("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API}/containers/${number}`);
      const data: Container = await res.json();
      setContainer(data);
    } catch (e) {
      console.log("load container failed", e);
    } finally {
      setLoading(false);
    }
  }, [number]);

  useEffect(() => {
    load();
  }, [load]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    container?.items.forEach((it) => it.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [container]);

  const filteredItems = useMemo(() => {
    if (!container) return [];
    if (activeTag === ALL) return container.items;
    return container.items.filter((it) => it.tags.includes(activeTag));
  }, [container, activeTag]);

  const parseTags = (s: string) =>
    s.split(",").map((t) => t.trim()).filter(Boolean);

  const handleAdd = async () => {
    const name = newItemName.trim();
    if (!name) {
      setErrorMsg("Nome do item obrigatório");
      return;
    }
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${API}/containers/${number}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item: name, tags: parseTags(newItemTags) }),
      });
      if (!res.ok) throw new Error("bad");
      const updated: Container = await res.json();
      setContainer(updated);
      setNewItemName("");
      setNewItemTags("");
      setAddOpen(false);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      setErrorMsg("Falha ao guardar. Tenta novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (item: Item) => {
    if (!container) return;
    const prev = container;
    setContainer({ ...container, items: container.items.filter((i) => i.name !== item.name) });
    try {
      const res = await fetch(`${API}/containers/${number}/items`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item: item.name }),
      });
      if (!res.ok) throw new Error("bad");
      const updated: Container = await res.json();
      setContainer(updated);
      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch (e) {
      setContainer(prev);
    }
  };

  const startEditTags = (item: Item) => {
    setEditTarget(item);
    setEditTagsInput(item.tags.join(", "));
  };

  const submitEditTags = async () => {
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`${API}/containers/${number}/items`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item: editTarget.name, tags: parseTags(editTagsInput) }),
      });
      if (!res.ok) throw new Error("bad");
      const updated: Container = await res.json();
      setContainer(updated);
      setEditTarget(null);
    } catch (e) {
      // keep open
    } finally {
      setSavingEdit(false);
    }
  };

  const generateShare = useCallback(() => {
    if (!container) return;
    // Fully offline — no server round-trip. Timestamp guarantees a fresh
    // code each generation even when the container content is identical.
    const token = encodeShare({
      number: container.number,
      name: container.name,
      items: container.items.map((i) => ({ name: i.name, tags: i.tags })),
    });
    setSharePayload(token);
    setCopyMsg("");
  }, [container]);

  const openShare = () => {
    generateShare();
    setShareOpen(true);
  };

  const copyShare = async () => {
    if (!sharePayload) return;
    const ok = await copyToClipboard(sharePayload);
    setCopyMsg(ok ? t("copied_ok") : t("copy_failed"));
    if (ok && Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setTimeout(() => setCopyMsg(""), 2500);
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
            <Text style={styles.headerLabel}>{t("container")}</Text>
            <View style={styles.headerRow}>
              <Text style={styles.headerNum}>{String(number).padStart(2, "0")}</Text>
              <Text style={styles.headerName} numberOfLines={2}>{container?.name || ""}</Text>
            </View>
          </View>
          <Pressable testID="share-btn" onPress={openShare} style={styles.iconBtn} hitSlop={8}>
            <Ionicons name="share-social-outline" size={20} color={COLORS.cyan} />
          </Pressable>
        </View>

        {/* Tag filter chip row (sticky) */}
        {allTags.length > 0 && (
          <View style={styles.chipRowWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRowContent}
            >
              <TagChip
                label={t("all_tags")}
                active={activeTag === ALL}
                onPress={() => setActiveTag(ALL)}
                testID="tag-chip-all"
              />
              {allTags.map((t) => (
                <TagChip
                  key={t}
                  label={t}
                  active={activeTag === t}
                  onPress={() => setActiveTag(t)}
                  testID={`tag-chip-${t}`}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={COLORS.cyan} />
          </View>
        ) : (
          <FlatList
            testID="items-list"
            data={filteredItems}
            keyExtractor={(it, i) => `${it.name}-${i}`}
            contentContainerStyle={styles.listPad}
            ListHeaderComponent={
              <View style={styles.statsRow}>
                <Text style={styles.statsText}>
                  {filteredItems.length} {filteredItems.length === 1 ? t("items_one") : t("items_many")}
                  {activeTag !== ALL ? `  ·  #${activeTag}` : ""}
                </Text>
                <Text style={styles.hintText}>{t("long_press_tags_hint")}</Text>
              </View>
            }
            ListEmptyComponent={
              <View style={styles.emptyBox} testID="empty-container">
                <Ionicons name="cube-outline" size={40} color={COLORS.onSurface2} />
                <Text style={styles.emptyTitle}>
                  {activeTag === ALL ? t("empty_container") : t("no_items_tag")}
                </Text>
                {activeTag === ALL && (
                  <>
                    <Text style={styles.emptySub}>{t("empty_container_sub")}</Text>
                    <Pressable testID="empty-add-btn" onPress={() => setAddOpen(true)} style={styles.emptyBtn}>
                      <Ionicons name="add" size={16} color="#000" />
                      <Text style={styles.emptyBtnText}>{t("add_item")}</Text>
                    </Pressable>
                  </>
                )}
              </View>
            }
            renderItem={({ item }) => (
              <Pressable
                testID={`item-row-${item.name}`}
                onLongPress={() => startEditTags(item)}
                delayLongPress={350}
                style={({ pressed }) => [styles.itemRow, pressed && { borderColor: COLORS.cyan }]}
              >
                <View style={styles.itemDot} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemText} numberOfLines={2}>{item.name}</Text>
                  {item.tags.length > 0 && (
                    <View style={styles.itemTagsRow}>
                      {item.tags.map((t) => (
                        <View key={t} style={styles.miniTag}>
                          <Text style={styles.miniTagText}>{t}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
                <Pressable
                  testID={`edit-tags-${item.name}`}
                  onPress={() => startEditTags(item)}
                  hitSlop={8}
                  style={styles.iconMini}
                >
                  <Ionicons name="pricetag-outline" size={16} color={COLORS.onSurface2} />
                </Pressable>
                <Pressable
                  testID={`remove-${item.name}`}
                  onPress={() => handleRemove(item)}
                  hitSlop={8}
                  style={styles.iconMini}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                </Pressable>
              </Pressable>
            )}
          />
        )}

        <Pressable
          testID="fab-add"
          onPress={() => setAddOpen(true)}
          style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={26} color="#000" />
        </Pressable>
      </SafeAreaView>

      <AdBanner />

      {/* Add item modal */}
      <Modal transparent visible={addOpen} animationType="slide" onRequestClose={() => setAddOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAddOpen(false)} />
          <View style={styles.sheet} testID="add-sheet">
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t("sheet_add_title")}</Text>
            <Text style={styles.sheetSub}>
              {t("container")} {String(number).padStart(2, "0")} · {container?.name}
            </Text>
            <TextInput
              testID="add-input"
              value={newItemName}
              onChangeText={(t) => { setNewItemName(t); if (errorMsg) setErrorMsg(""); }}
              placeholder={t("sheet_item_name_ph") as unknown as string}
              placeholderTextColor={COLORS.onSurface2}
              style={styles.sheetInput}
              autoFocus
              autoCorrect={false}
              returnKeyType="next"
            />
            <TextInput
              testID="add-tags-input"
              value={newItemTags}
              onChangeText={setNewItemTags}
              placeholder={t("sheet_item_tags_ph")}
              placeholderTextColor={COLORS.onSurface2}
              style={[styles.sheetInput, { marginTop: 10 }]}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={handleAdd}
            />
            {errorMsg ? <Text style={styles.errText} testID="add-error">{errorMsg}</Text> : null}
            <View style={styles.sheetRow}>
              <Pressable testID="add-cancel" onPress={() => { setAddOpen(false); setNewItemName(""); setNewItemTags(""); setErrorMsg(""); }} style={[styles.sheetBtn, styles.sheetBtnGhost]}>
                <Text style={styles.sheetBtnGhostText}>{t("cancel")}</Text>
              </Pressable>
              <Pressable testID="add-submit" onPress={handleAdd} disabled={saving} style={[styles.sheetBtn, styles.sheetBtnPrimary, saving && { opacity: 0.6 }]}>
                {saving ? <ActivityIndicator color="#000" /> : <Text style={styles.sheetBtnPrimaryText}>{t("save")}</Text>}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit tags modal */}
      <Modal transparent visible={!!editTarget} animationType="slide" onRequestClose={() => setEditTarget(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEditTarget(null)} />
          <View style={styles.sheet} testID="edit-sheet">
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t("edit_tags")}</Text>
            <Text style={styles.sheetSub}>{editTarget?.name}</Text>
            <TextInput
              testID="edit-tags-input"
              value={editTagsInput}
              onChangeText={setEditTagsInput}
              placeholder={t("tags_ph")}
              placeholderTextColor={COLORS.onSurface2}
              style={styles.sheetInput}
              autoFocus
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={submitEditTags}
            />
            <View style={styles.sheetRow}>
              <Pressable testID="edit-cancel" onPress={() => setEditTarget(null)} style={[styles.sheetBtn, styles.sheetBtnGhost]}>
                <Text style={styles.sheetBtnGhostText}>{t("cancel")}</Text>
              </Pressable>
              <Pressable testID="edit-submit" onPress={submitEditTags} disabled={savingEdit} style={[styles.sheetBtn, styles.sheetBtnPrimary, savingEdit && { opacity: 0.6 }]}>
                {savingEdit ? <ActivityIndicator color="#000" /> : <Text style={styles.sheetBtnPrimaryText}>{t("save")}</Text>}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Share modal (offline) */}
      <Modal transparent visible={shareOpen} animationType="slide" onRequestClose={() => setShareOpen(false)}>
        <View style={styles.modalRoot}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShareOpen(false)} />
          <View style={styles.sheet} testID="share-sheet">
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t("share_container")}</Text>
            <Text style={styles.sheetSub}>{t("container")} {String(number).padStart(2, "0")} · {container?.name}</Text>
            {sharePayload ? (
              <>
                <View style={styles.qrBox}>
                  <QRCode value={sharePayload} size={200} color="#000" backgroundColor="#fff" />
                </View>
                <Text style={styles.shareHint}>{t("share_hint")}</Text>
                <View style={styles.codeBox} testID="share-code">
                  <Text style={styles.codeText} numberOfLines={2} selectable>{sharePayload}</Text>
                </View>
                <View style={styles.shareBtnRow}>
                  <Pressable
                    testID="share-regenerate"
                    onPress={generateShare}
                    style={[styles.sheetBtn, styles.sheetBtnGhost, { flex: 1 }]}
                  >
                    <Ionicons name="refresh" size={14} color={COLORS.onSurface2} />
                    <Text style={[styles.sheetBtnGhostText, { marginLeft: 6 }]}>{t("regenerate")}</Text>
                  </Pressable>
                  <Pressable
                    testID="share-copy"
                    onPress={copyShare}
                    style={[styles.sheetBtn, styles.sheetBtnPrimary, { flex: 1.4 }]}
                  >
                    <Text style={styles.sheetBtnPrimaryText}>{t("copy_code")}</Text>
                  </Pressable>
                </View>
                {copyMsg ? (
                  <Text
                    testID="copy-msg"
                    style={[
                      styles.copyMsg,
                      copyMsg === t("copied_ok") ? styles.copyMsgOk : styles.copyMsgErr,
                    ]}
                  >
                    {copyMsg}
                  </Text>
                ) : null}
              </>
            ) : (
              <Text style={styles.errText}>{t("share_fail")}</Text>
            )}
            <Pressable testID="share-close" onPress={() => setShareOpen(false)} style={[styles.sheetBtn, styles.sheetBtnGhost, { marginTop: 10 }]}>
              <Text style={styles.sheetBtnGhostText}>{t("close")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function TagChip({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={[chipStyles.chip, active && chipStyles.chipActive]}
    >
      <Text style={[chipStyles.chipText, active && chipStyles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const chipStyles = StyleSheet.create({
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface2,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  chipActive: { borderColor: COLORS.brand, backgroundColor: "rgba(255,140,0,0.15)" },
  chipText: { color: COLORS.onSurface2, fontSize: 12, fontWeight: "700", letterSpacing: 0.5 },
  chipTextActive: { color: COLORS.brand },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface },
  header: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 12, paddingTop: 8, paddingBottom: 16,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
    backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.border,
  },
  headerLabel: { color: COLORS.brand, fontSize: 10, letterSpacing: 2, fontWeight: "700", marginLeft: 4 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginLeft: 4 },
  headerNum: { color: COLORS.cyan, fontSize: 34, fontWeight: "800", letterSpacing: 1, minWidth: 48 },
  headerName: { color: COLORS.onSurface, fontSize: 16, fontWeight: "700", flex: 1, letterSpacing: 0.3 },
  chipRowWrap: {
    height: 56,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    justifyContent: "center",
  },
  chipRowContent: { gap: 8, paddingHorizontal: 16, alignItems: "center" },
  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center" },
  listPad: { padding: 16, paddingBottom: 120 },
  statsRow: { marginBottom: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statsText: { color: COLORS.onSurface2, fontSize: 11, letterSpacing: 2, fontWeight: "700" },
  hintText: { color: COLORS.onSurface2, fontSize: 10, opacity: 0.7 },
  itemRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 12, paddingHorizontal: 14,
    backgroundColor: COLORS.surface2,
    borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, marginBottom: 8,
  },
  itemDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.cyan },
  itemText: { color: COLORS.onSurface, fontSize: 15, fontWeight: "500" },
  itemTagsRow: { flexDirection: "row", gap: 4, marginTop: 6, flexWrap: "wrap" },
  miniTag: {
    backgroundColor: "rgba(255,140,0,0.12)",
    borderWidth: 1, borderColor: "rgba(255,140,0,0.4)",
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999,
  },
  miniTagText: { color: COLORS.brand, fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  iconMini: { padding: 6 },
  emptyBox: { marginTop: 80, alignItems: "center", gap: 10, paddingHorizontal: 24 },
  emptyTitle: { color: COLORS.onSurface, fontSize: 18, fontWeight: "700" },
  emptySub: { color: COLORS.onSurface2, fontSize: 13, textAlign: "center" },
  emptyBtn: {
    marginTop: 12, flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: COLORS.brand, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10,
  },
  emptyBtnText: { color: "#000", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  fab: {
    position: "absolute", right: 20, bottom: 24,
    width: 56, height: 56, borderRadius: 999,
    backgroundColor: COLORS.brand,
    alignItems: "center", justifyContent: "center",
    shadowColor: COLORS.brand, shadowOpacity: 0.6, shadowRadius: 12, elevation: 8,
  },

  modalRoot: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: COLORS.surface2,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, paddingBottom: 32,
    borderTopWidth: 1, borderColor: COLORS.border,
    maxHeight: "90%",
  },
  sheetHandle: { alignSelf: "center", width: 44, height: 4, borderRadius: 999, backgroundColor: COLORS.surface3, marginBottom: 16 },
  sheetTitle: { color: COLORS.onSurface, fontSize: 20, fontWeight: "800", letterSpacing: 0.3 },
  sheetSub: { color: COLORS.onSurface2, fontSize: 12, marginTop: 4, marginBottom: 16 },
  sheetInput: {
    backgroundColor: COLORS.surface3, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 10, paddingHorizontal: 14, height: 48,
    color: COLORS.onSurface, fontSize: 15,
  },
  errText: { color: COLORS.error, marginTop: 8, fontSize: 12 },
  sheetRow: { flexDirection: "row", gap: 10, marginTop: 20 },
  sheetBtn: { flex: 1, height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sheetBtnGhost: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: "transparent" },
  sheetBtnGhostText: { color: COLORS.onSurface2, fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  sheetBtnPrimary: { backgroundColor: COLORS.brand },
  sheetBtnPrimaryText: { color: "#000", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  qrBox: { alignSelf: "center", padding: 12, backgroundColor: "#fff", borderRadius: 12 },
  shareHint: { color: COLORS.onSurface2, fontSize: 12, textAlign: "center", marginTop: 12 },
  codeBox: {
    marginTop: 10, backgroundColor: COLORS.surface3,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 8,
    padding: 10,
  },
  codeText: { color: COLORS.cyan, fontSize: 11, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  shareBtnRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  copyMsg: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    textAlign: "center",
  },
  copyMsgOk: { color: COLORS.cyan },
  copyMsgErr: { color: COLORS.error },
});
