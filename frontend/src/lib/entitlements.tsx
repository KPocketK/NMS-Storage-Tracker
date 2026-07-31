import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { API } from "@/src/theme";
import { getOrCreateDeviceId } from "@/src/lib/deviceId";

type EntitlementState = {
  loading: boolean;
  premium: boolean;
  kind: string | null;
  deviceId: string | null;
  refresh: () => Promise<void>;
  ownerUnlock: (code: string) => Promise<{ ok: boolean; message: string }>;
  claimPurchase: (productId: string, kind: "subscription" | "lifetime", purchaseToken?: string) => Promise<boolean>;
};

const Ctx = createContext<EntitlementState>({
  loading: true, premium: false, kind: null, deviceId: null,
  refresh: async () => {},
  ownerUnlock: async () => ({ ok: false, message: "" }),
  claimPurchase: async () => false,
});

export function EntitlementsProvider({ children }: { children: React.ReactNode }) {
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [premium, setPremium] = useState(false);
  const [kind, setKind] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const id = deviceId || (await getOrCreateDeviceId());
      if (!deviceId) setDeviceId(id);
      const res = await fetch(`${API}/entitlements/status/${id}`);
      const data = await res.json();
      setPremium(Boolean(data.premium));
      setKind(data.kind || null);
    } catch (e) {
      console.log("entitlements refresh failed", e);
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    (async () => {
      const id = await getOrCreateDeviceId();
      setDeviceId(id);
      try {
        const res = await fetch(`${API}/entitlements/status/${id}`);
        const data = await res.json();
        setPremium(Boolean(data.premium));
        setKind(data.kind || null);
      } catch (e) {
        console.log("entitlements init failed", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const ownerUnlock = useCallback(async (code: string) => {
    const id = deviceId || (await getOrCreateDeviceId());
    try {
      const res = await fetch(`${API}/entitlements/owner-unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: id, code }),
      });
      if (!res.ok) {
        return { ok: false, message: "Código inválido" };
      }
      await refresh();
      return { ok: true, message: "Desbloqueado! Sem anúncios." };
    } catch (e) {
      return { ok: false, message: "Erro de rede" };
    }
  }, [deviceId, refresh]);

  const claimPurchase = useCallback(async (productId: string, kindArg: "subscription" | "lifetime", purchaseToken?: string) => {
    const id = deviceId || (await getOrCreateDeviceId());
    try {
      const res = await fetch(`${API}/entitlements/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: id, product_id: productId, kind: kindArg, purchase_token: purchaseToken }),
      });
      if (!res.ok) return false;
      await refresh();
      return true;
    } catch (e) {
      return false;
    }
  }, [deviceId, refresh]);

  return (
    <Ctx.Provider value={{ loading, premium, kind, deviceId, refresh, ownerUnlock, claimPurchase }}>
      {children}
    </Ctx.Provider>
  );
}

export function useEntitlements() {
  return useContext(Ctx);
}
