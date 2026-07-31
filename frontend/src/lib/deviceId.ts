import { storage } from "@/src/utils/storage";

const KEY = "nms_device_id";

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await storage.getItem<string>(KEY, "");
  if (existing) return existing as string;
  const id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  await storage.setItem(KEY, id);
  return id;
}
