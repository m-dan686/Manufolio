import { STORE_NAMES } from "../database/schema";
import { getRecordByKey, putRecord } from "../database/db";
import { ensureDatabaseSeeded, SETTINGS_KEYS } from "../database/seed";
import { defaultSettings } from "../data/settingsData";
import { getSupabaseClient, isSupabaseConfigured } from "./cms/cmsClient";

const THEME_STORAGE_KEY = "theme";

export function getThemePreference() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) || "dark";
  } catch {
    return "dark";
  }
}

export function setThemePreference(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme === "light" ? "light" : "dark");
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export async function getPortfolioSettings() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from("portfolio_settings")
        .select("value")
        .eq("key", SETTINGS_KEYS.PORTFOLIO)
        .maybeSingle();
      if (!error && data?.value) {
        return {
          ...defaultSettings,
          ...data.value
        };
      }
    } catch (err) {
      console.warn("[SETTINGS] Supabase fetch failed, using IndexedDB fallback:", err.message);
    }
  }

  try {
    await ensureDatabaseSeeded();
    const entry = await getRecordByKey(STORE_NAMES.SETTINGS, SETTINGS_KEYS.PORTFOLIO);
    return {
      ...defaultSettings,
      ...(entry?.value || {})
    };
  } catch (err) {
    console.warn("[SETTINGS] Falling back to defaultSettings:", err);
    return defaultSettings;
  }
}

export async function savePortfolioSettings(nextSettings) {
  const current = await getPortfolioSettings();
  const merged = {
    ...current,
    ...nextSettings,
    socialLinks: Array.isArray(nextSettings.socialLinks)
      ? nextSettings.socialLinks
      : current.socialLinks
  };

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("portfolio_settings").upsert({
      key: SETTINGS_KEYS.PORTFOLIO,
      value: merged
    });
    if (error) throw new Error(error.message || "Failed to save portfolio settings.");
    return merged;
  }

  await ensureDatabaseSeeded();
  await putRecord(STORE_NAMES.SETTINGS, {
    key: SETTINGS_KEYS.PORTFOLIO,
    value: merged
  });
  return merged;
}
