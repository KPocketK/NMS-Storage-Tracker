/**
 * Native (Android/iOS) IAP wrapper.
 * In Expo Go the required native module is not available: we short-circuit with an informative message.
 */
import Constants from "expo-constants";

export type PurchaseResult = { ok: boolean; message: string; token?: string };
export type RestoredPurchase = { sku: string; token: string };

let initialized = false;

async function ensureInit(): Promise<any | null> {
  if (Constants.appOwnership === "expo") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const iap = require("react-native-iap");
    if (!initialized) {
      await iap.initConnection();
      initialized = true;
    }
    return iap;
  } catch {
    return null;
  }
}

export async function initIAP(): Promise<void> {
  await ensureInit();
}

export async function buyProduct(sku: string): Promise<PurchaseResult> {
  if (Constants.appOwnership === "expo") {
    return {
      ok: false,
      message:
        "Compras dentro da app só funcionam num build real via Play Store (não no preview Expo Go).",
    };
  }
  const iap = await ensureInit();
  if (!iap) return { ok: false, message: "IAP não disponível" };
  try {
    const purchase: any = await iap.requestPurchase({ sku });
    await iap.finishTransaction({ purchase, isConsumable: false });
    return {
      ok: true,
      message: "Compra confirmada",
      token: purchase?.purchaseToken || purchase?.transactionReceipt,
    };
  } catch (e: any) {
    const err = String(e?.message || e || "");
    if (err.toLowerCase().includes("cancel")) {
      return { ok: false, message: "Compra cancelada." };
    }
    return { ok: false, message: `Erro na compra: ${err.slice(0, 100)}` };
  }
}

export async function restorePurchases(): Promise<RestoredPurchase[]> {
  const iap = await ensureInit();
  if (!iap) return [];
  try {
    const purchases: any[] = await iap.getAvailablePurchases();
    return (purchases || []).map((p) => ({
      sku: p.productId || p.sku,
      token: p.purchaseToken || p.transactionReceipt || "",
    }));
  } catch {
    return [];
  }
}
