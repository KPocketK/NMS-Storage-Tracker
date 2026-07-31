import { storage } from "@/src/utils/storage";

const DISMISS_KEY = "nms_upsell_dismissed_at";
const SESSION_KEY_MEM = "__nms_upsell_session_shown__";

const DISMISS_MS = 10 * 24 * 60 * 60 * 1000; // 10 days

/** Should the upsell popup be shown right now? */
export async function shouldShowUpsell(premium: boolean): Promise<boolean> {
  if (premium) return false;
  const g = globalThis as any;
  if (g[SESSION_KEY_MEM]) return false; // shown once this session
  const raw = await storage.getItem<string>(DISMISS_KEY, "");
  const last = Number(raw || 0);
  if (last && Date.now() - last < DISMISS_MS) return false;
  return true;
}

export function markShownThisSession(): void {
  (globalThis as any)[SESSION_KEY_MEM] = true;
}

export async function dismissUpsellForTenDays(): Promise<void> {
  await storage.setItem(DISMISS_KEY, String(Date.now()));
  markShownThisSession();
}
