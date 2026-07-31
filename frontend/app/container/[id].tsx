import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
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

const API = `${process.env.EXPO_PUBLIC_BACKEND_URL}/api`;

const COLORS = {
  surface: "#0D1017",
  surface2: "#1A1D24",
  surface3: "#252932",
  onSurface: "#FFFFFF",
  onSurface2: "#A3A8B8",
  brand: "#FF8C00",
  cyan: "#00F3E7",
  border: "#2A2E39",
  error: "#FF4D4D",
};

type Container = { number: number; name: string; items: string[] };

export default function ContainerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const number = Number(id);

  const [container, setContainer] = useState<Container | null>(null);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [newItem, setNewItem] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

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

  const handleAdd = async () => {
    const value = newItem.trim();
    if (!value) {
      setErrorMsg("Nome do item obrigatório");
      return;
    }
    setSaving(true);
    setErrorMsg("");
    try {
      const res = await fetch(`${API}/containers/${number}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item: value }),
      });
      if (!res.ok) throw new Error("bad response");
      const updated: Container = await res.json();
      setContainer(updated);
      setNewItem("");
      setAddOpen(false);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      setErrorMsg("Falha ao guardar. Tenta novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (item: string) => {
    if (!container) return;
    // optimistic
    const prev = container;
    setContainer({ ...container, items: container.items.filter((i) => i !== item) });
    try {
      const res = await fetch(`${API}/containers/${number}/items`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item }),
      });
      if (!res.ok) throw new Error("bad");
      const updated: Container = await res.json();
      setContainer(updated);
      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch (e) {
      setContainer(prev);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <Pressable
            testID="back-btn"
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={12}
          >
            <Ionicons name="chevron-back" size={22} color={COLORS.onSurface} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerLabel}>CONTENTOR</Text>
            <View style={styles.headerRow}>
              <Text style={styles.headerNum}>{String(number).padStart(2, "0")}</Text>
              <Text style={styles.headerName} numberOfLines={2}>
                {container?.name || ""}
              </Text>
            </View>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={COLORS.cyan} />
          </View>
        ) : (
          <FlatList
            testID="items-list"
            data={container?.items || []}
            keyExtractor={(it, i) => `${it}-${i}`}
            contentContainerStyle={styles.listPad}
            ListHeaderComponent={
              <View style={styles.statsRow}>
                <Text style={styles.statsText}>
                  {container?.items.length ?? 0} item{(container?.items.length ?? 0) === 1 ? "" : "s"}
                </Text>
                <View style={styles.divider} />
              </View>
            }
            ListEmptyComponent={
              <View style={styles.emptyBox} testID="empty-container">
                <Ionicons name="cube-outline" size={40} color={COLORS.onSurface2} />
                <Text style={styles.emptyTitle}>Contentor vazio</Text>
                <Text style={styles.emptySub}>Adiciona o primeiro item.</Text>
                <Pressable
                  testID="empty-add-btn"
                  onPress={() => setAddOpen(true)}
                  style={styles.emptyBtn}
                >
                  <Ionicons name="add" size={16} color="#000" />
                  <Text style={styles.emptyBtnText}>ADICIONAR ITEM</Text>
                </Pressable>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.itemRow} testID={`item-row-${item}`}>
                <View style={styles.itemDot} />
                <Text style={styles.itemText} numberOfLines={2}>
                  {item}
                </Text>
                <Pressable
                  testID={`remove-${item}`}
                  onPress={() => handleRemove(item)}
                  hitSlop={8}
                  style={styles.removeBtn}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                </Pressable>
              </View>
            )}
          />
        )}

        {/* FAB */}
        <Pressable
          testID="fab-add"
          onPress={() => setAddOpen(true)}
          style={({ pressed }) => [styles.fab, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={26} color="#000" />
        </Pressable>
      </SafeAreaView>

      {/* Add item modal */}
      <Modal
        transparent
        visible={addOpen}
        animationType="slide"
        onRequestClose={() => setAddOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalRoot}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAddOpen(false)} />
          <View style={styles.sheet} testID="add-sheet">
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Adicionar Item</Text>
            <Text style={styles.sheetSub}>
              Contentor {String(number).padStart(2, "0")} · {container?.name}
            </Text>
            <TextInput
              testID="add-input"
              value={newItem}
              onChangeText={(t) => {
                setNewItem(t);
                if (errorMsg) setErrorMsg("");
              }}
              placeholder="Nome do item (em inglês)"
              placeholderTextColor={COLORS.onSurface2}
              style={styles.sheetInput}
              autoFocus
              autoCorrect={false}
              onSubmitEditing={handleAdd}
              returnKeyType="done"
            />
            {errorMsg ? (
              <Text style={styles.errText} testID="add-error">{errorMsg}</Text>
            ) : null}
            <View style={styles.sheetRow}>
              <Pressable
                testID="add-cancel"
                onPress={() => {
                  setAddOpen(false);
                  setNewItem("");
                  setErrorMsg("");
                }}
                style={[styles.sheetBtn, styles.sheetBtnGhost]}
              >
                <Text style={styles.sheetBtnGhostText}>CANCELAR</Text>
              </Pressable>
              <Pressable
                testID="add-submit"
                onPress={handleAdd}
                disabled={saving}
                style={[styles.sheetBtn, styles.sheetBtnPrimary, saving && { opacity: 0.6 }]}
              >
                {saving ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <Text style={styles.sheetBtnPrimaryText}>GUARDAR</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerLabel: {
    color: COLORS.brand,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
    marginLeft: 4,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginLeft: 4 },
  headerNum: {
    color: COLORS.cyan,
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: 1,
    minWidth: 48,
  },
  headerName: {
    color: COLORS.onSurface,
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
    letterSpacing: 0.3,
  },
  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center" },
  listPad: { padding: 16, paddingBottom: 120 },
  statsRow: { marginBottom: 8 },
  statsText: {
    color: COLORS.onSurface2,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 8,
  },
  divider: { height: 1, backgroundColor: COLORS.border },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    marginBottom: 8,
  },
  itemDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.cyan,
  },
  itemText: { flex: 1, color: COLORS.onSurface, fontSize: 15, fontWeight: "500" },
  removeBtn: { padding: 6 },
  emptyBox: {
    marginTop: 80,
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 24,
  },
  emptyTitle: { color: COLORS.onSurface, fontSize: 18, fontWeight: "700" },
  emptySub: { color: COLORS.onSurface2, fontSize: 13, textAlign: "center" },
  emptyBtn: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.brand,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
  },
  emptyBtnText: { color: "#000", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: COLORS.brand,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.brand,
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 8,
  },

  modalRoot: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface2,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    maxHeight: "80%",
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 4,
    borderRadius: 999,
    backgroundColor: COLORS.surface3,
    marginBottom: 16,
  },
  sheetTitle: { color: COLORS.onSurface, fontSize: 20, fontWeight: "800", letterSpacing: 0.3 },
  sheetSub: { color: COLORS.onSurface2, fontSize: 12, marginTop: 4, marginBottom: 16 },
  sheetInput: {
    backgroundColor: COLORS.surface3,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 48,
    color: COLORS.onSurface,
    fontSize: 15,
  },
  errText: { color: COLORS.error, marginTop: 8, fontSize: 12 },
  sheetRow: { flexDirection: "row", gap: 10, marginTop: 20 },
  sheetBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetBtnGhost: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "transparent",
  },
  sheetBtnGhostText: { color: COLORS.onSurface2, fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  sheetBtnPrimary: { backgroundColor: COLORS.brand },
  sheetBtnPrimaryText: { color: "#000", fontSize: 12, fontWeight: "800", letterSpacing: 2 },
});
