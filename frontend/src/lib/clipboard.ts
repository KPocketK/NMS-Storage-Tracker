/** Cross-platform clipboard with feedback + web fallback via document.execCommand. */
import { Platform } from "react-native";
import * as Clipboard from "expo-clipboard";

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text);
    // expo-clipboard resolves undefined on both platforms — validate on web
    if (Platform.OS === "web" && typeof navigator !== "undefined") {
      // Re-read to confirm (best effort)
      try {
        const read = await Clipboard.getStringAsync();
        if (read === text) return true;
      } catch {
        /* continue to fallback */
      }
    } else {
      return true;
    }
  } catch {
    /* fall through to legacy fallback */
  }

  // Web fallback for insecure contexts / permission denied
  if (Platform.OS === "web" && typeof document !== "undefined") {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-10000px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}
