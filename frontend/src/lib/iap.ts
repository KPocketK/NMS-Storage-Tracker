/**
 * Native (Android/iOS) IAP wrapper.
 * In Expo Go the required native module is not available: we short-circuit with an informative message.
 */
import Constants from "expo-constants";

export type PurchaseResult = { ok: boolean; message: string; token?: string };

let initialized = false;

export async function initIAP(): Promise<void> {
  if (Constants.appOwnership === "expo") return; // Expo Go: skip
  if (initialized) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const iap = require("react-native-iap");
    await iap.initConnection();
    initialized = true;
  } catch (e) {
    // silent — buyProduct will report a clean message
  }
}

export async function buyProduct(sku: string): Promise<PurchaseResult> {
  if (Constants.appOwnership === "expo") {
    return {
      ok: false,
      message:
        "Compras dentro da app só funcionam num build real via Play Store (não no preview Expo Go).",
    };
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const iap = require("react-native-iap");
    if (!initialized) {
      await iap.initConnection();
      initialized = true;
    }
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
