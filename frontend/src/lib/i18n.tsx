import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { storage } from "@/src/utils/storage";

export type Lang = "pt" | "en";

const KEY = "nms_lang";

type Dict = Record<string, string>;

const PT: Dict = {
  // Home
  brand: "NMS · STORAGE TRACKER",
  home_title: "Onde guardar?",
  home_subtitle: "Pesquisa um item em inglês",
  search_placeholder: "e.g. Chromatic Metal",
  containers: "Contentores",
  long_press_rename_hint: "Long-press para renomear",
  results_none: "0 resultados",
  result_one: "resultado",
  results_many: "resultados",
  searching: "A pesquisar…",
  not_found_title: "Item não encontrado",
  not_found_sub: "Adiciona-o num contentor ou usa os genéricos:",
  quick_add: "Adicionar a…",
  overflow_08: "Overflow (08)",
  special_09: "Especial (09)",
  loading_containers: "A carregar contentores…",
  explore: "EXPLORAR",

  // Container detail
  container: "CONTENTOR",
  items_zero: "0 items",
  items_one: "item",
  items_many: "items",
  long_press_tags_hint: "Long-press para editar tags",
  empty_container: "Contentor vazio",
  empty_container_sub: "Adiciona o primeiro item.",
  add_item: "ADICIONAR ITEM",
  no_items_tag: "Sem itens com esta tag",
  all_tags: "Todas",

  // Add item sheet
  sheet_add_title: "Adicionar Item",
  sheet_item_name_ph: "Nome do item (em inglês)",
  sheet_item_tags_ph: "Tags (separadas por vírgula) — opcional",
  cancel: "CANCELAR",
  save: "GUARDAR",
  item_name_required: "Nome do item obrigatório",
  save_failed: "Falha ao guardar. Tenta novamente.",

  // Edit tags
  edit_tags: "Editar Tags",
  tags_ph: "ex: raro, combustível, refinado",

  // Rename container
  rename_container: "Renomear Contentor",
  new_container_name_ph: "Novo nome do contentor",

  // Share
  share_container: "Partilhar Contentor",
  share_hint: "Outro jogador pode ler este QR ou colar o código na sua app.",
  copy_code: "COPIAR CÓDIGO",
  regenerate: "GERAR NOVO",
  copied_ok: "COPIADO ✓",
  copy_failed: "FALHA AO COPIAR",
  close: "FECHAR",
  share_fail: "Falha ao gerar link.",

  // Settings
  settings: "DEFINIÇÕES",
  settings_title: "Backup & Partilha",
  remove_ads: "Remover anúncios",
  premium_active_short: "Sem anúncios",
  ads_price_hint: "€0,99/mês ou €14,99 vitalício",
  section_share_import: "Importar contentor partilhado",
  section_share_import_sub: "Cola o código recebido (começa por \"nms1:\") e escolhe o contentor destino (0-9). Os itens serão adicionados (merge, sem duplicados).",
  share_import_input_ph: "nms1:...",
  target_container_ph: "Contentor destino (0-9)",
  section_export: "Exportar inventário",
  section_export_sub: "Gera um JSON com todos os contentores para backup.",
  generate_json: "GERAR JSON",
  copy_json: "COPIAR JSON",
  section_import: "Importar inventário",
  section_import_sub: "Cola um JSON de backup para restaurar os contentores (substitui os existentes com o mesmo número).",
  import_action: "IMPORTAR",
  section_language: "Idioma",
  section_language_sub: "Escolhe o idioma da interface. Os nomes dos itens permanecem em inglês.",

  // Paywall
  premium_label: "PREMIUM",
  paywall_title: "Remover anúncios",
  paywall_hero_title: "Zero anúncios. Zero distrações.",
  paywall_hero_sub: "Suporta o desenvolvimento e desbloqueia a experiência limpa.",
  premium_active: "Premium ativo",
  plan_monthly: "Mensal",
  plan_monthly_price: "€0,99 / mês",
  plan_monthly_hint: "Cancela quando quiseres",
  plan_lifetime: "Vitalício",
  plan_lifetime_price: "€14,99 uma vez",
  plan_lifetime_hint: "Pagas uma vez. Para sempre.",
  best_value: "MELHOR VALOR",
  restore_purchases: "RESTAURAR COMPRAS",
  legal_text:
    "Compras processadas pelo Google Play e associadas à tua conta Google. Podes cancelar a subscrição mensal a qualquer altura em Play Store → Subscrições. A compra vitalícia fica associada à tua conta para sempre — usa \"Restaurar compras\" se mudares de dispositivo.",
  preview_note: "Preview: as compras funcionam depois do build Android via Play Store.",

  // Owner sheet
  owner_mode: "Modo owner",
  owner_hint: "Introduz o código secreto para desbloquear premium neste dispositivo.",
  owner_code_ph: "Código",
  unlock: "DESBLOQUEAR",
  invalid_code: "Código inválido",
  unlock_success: "Desbloqueado! Sem anúncios.",
  network_error: "Erro de rede",
  code_required: "Introduz o código",

  // Upsell popup
  upsell_title: "Ajuda-nos a desenvolver esta app",
  upsell_sub: "Escolhe um plano premium e joga sem anúncios.",
  upsell_snooze: "Continuar com anúncios · desativa este pop-up durante 10 dias",
};

const EN: Dict = {
  brand: "NMS · STORAGE TRACKER",
  home_title: "Where to store?",
  home_subtitle: "Search an item name (English)",
  search_placeholder: "e.g. Chromatic Metal",
  containers: "Containers",
  long_press_rename_hint: "Long-press to rename",
  results_none: "0 results",
  result_one: "result",
  results_many: "results",
  searching: "Searching…",
  not_found_title: "Item not found",
  not_found_sub: "Add it to a container or use the generic ones:",
  quick_add: "Add to…",
  overflow_08: "Overflow (08)",
  special_09: "Special (09)",
  loading_containers: "Loading containers…",
  explore: "EXPLORE",

  container: "CONTAINER",
  items_zero: "0 items",
  items_one: "item",
  items_many: "items",
  long_press_tags_hint: "Long-press to edit tags",
  empty_container: "Empty container",
  empty_container_sub: "Add your first item.",
  add_item: "ADD ITEM",
  no_items_tag: "No items with this tag",
  all_tags: "All",

  sheet_add_title: "Add Item",
  sheet_item_name_ph: "Item name (in English)",
  sheet_item_tags_ph: "Tags (comma-separated) — optional",
  cancel: "CANCEL",
  save: "SAVE",
  item_name_required: "Item name is required",
  save_failed: "Save failed. Please try again.",

  edit_tags: "Edit Tags",
  tags_ph: "e.g. rare, fuel, refined",

  rename_container: "Rename Container",
  new_container_name_ph: "New container name",

  share_container: "Share Container",
  share_hint: "Another player can scan the QR or paste the code in their app.",
  copy_code: "COPY CODE",
  regenerate: "REGENERATE",
  copied_ok: "COPIED ✓",
  copy_failed: "COPY FAILED",
  close: "CLOSE",
  share_fail: "Failed to generate link.",

  settings: "SETTINGS",
  settings_title: "Backup & Share",
  remove_ads: "Remove ads",
  premium_active_short: "Ad-free",
  ads_price_hint: "€0.99/mo or €14.99 lifetime",
  section_share_import: "Import shared container",
  section_share_import_sub: "Paste the received code (starts with \"nms1:\") and pick the target container (0-9). Items will be merged (no duplicates).",
  share_import_input_ph: "nms1:...",
  target_container_ph: "Target container (0-9)",
  section_export: "Export inventory",
  section_export_sub: "Generates a JSON of all containers for backup.",
  generate_json: "GENERATE JSON",
  copy_json: "COPY JSON",
  section_import: "Import inventory",
  section_import_sub: "Paste a backup JSON to restore containers (replaces existing ones with the same number).",
  import_action: "IMPORT",
  section_language: "Language",
  section_language_sub: "Choose the interface language. Item names stay in English.",

  premium_label: "PREMIUM",
  paywall_title: "Remove ads",
  paywall_hero_title: "Zero ads. Zero distractions.",
  paywall_hero_sub: "Support development and unlock the clean experience.",
  premium_active: "Premium active",
  plan_monthly: "Monthly",
  plan_monthly_price: "€0.99 / month",
  plan_monthly_hint: "Cancel any time",
  plan_lifetime: "Lifetime",
  plan_lifetime_price: "€14.99 once",
  plan_lifetime_hint: "Pay once. Forever.",
  best_value: "BEST VALUE",
  restore_purchases: "RESTORE PURCHASES",
  legal_text:
    "Purchases are processed by Google Play and tied to your Google account. You can cancel the monthly subscription any time from Play Store → Subscriptions. The lifetime purchase is bound to your account forever — use \"Restore purchases\" if you switch device.",
  preview_note: "Preview: purchases only work after the Android build via Play Store.",

  owner_mode: "Owner mode",
  owner_hint: "Enter the secret code to unlock premium on this device.",
  owner_code_ph: "Code",
  unlock: "UNLOCK",
  invalid_code: "Invalid code",
  unlock_success: "Unlocked! Ad-free.",
  network_error: "Network error",
  code_required: "Enter the code",

  upsell_title: "Help us develop this app",
  upsell_sub: "Pick a premium plan and play ad-free.",
  upsell_snooze: "Continue with ads · hide this popup for 10 days",
};

const DICTS: Record<Lang, Dict> = { pt: PT, en: EN };

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => Promise<void>;
  t: (key: keyof typeof PT) => string;
};

const I18nContext = createContext<Ctx>({
  lang: "pt",
  setLang: async () => {},
  t: (k) => String(k),
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("pt");

  useEffect(() => {
    (async () => {
      const stored = await storage.getItem<Lang>(KEY, "pt");
      if (stored === "pt" || stored === "en") setLangState(stored);
    })();
  }, []);

  const setLang = useCallback(async (l: Lang) => {
    setLangState(l);
    await storage.setItem(KEY, l);
  }, []);

  const t = useCallback(
    (key: keyof typeof PT) => DICTS[lang][key] ?? DICTS.pt[key] ?? String(key),
    [lang],
  );

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

export function useT() {
  return useContext(I18nContext).t;
}
