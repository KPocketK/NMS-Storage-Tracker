/** Web stub for IAP — no-op. Only imported on web. */
export type PurchaseResult = { ok: boolean; message: string; token?: string };

export async function initIAP(): Promise<void> {
  /* no-op on web */
}

export async function buyProduct(_sku: string): Promise<PurchaseResult> {
  return {
    ok: false,
    message: "Compras não disponíveis na web. Usa um build Android via Play Store.",
  };
}
