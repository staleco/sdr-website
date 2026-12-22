export type SdrTheme = "dark" | "light";
export type ThemePreference = SdrTheme | "system";

const STORAGE_KEY = "sdr-theme";

export function readThemePreference(): ThemePreference {
  if (
    typeof document !== "undefined" &&
    document.documentElement.dataset.themePreference === "system"
  ) {
    return "system";
  }
  try {
    if (
      typeof window !== "undefined" &&
      window.localStorage.getItem("sdr-follow-system") === "true"
    ) {
      return "system";
    }
  } catch {
    // A restricted browser can still use the in-memory choice.
  }
  return readInitialTheme();
}

export function storeThemePreference(value: ThemePreference) {
  document.documentElement.dataset.themePreference = value;
  try {
    if (value === "system") window.localStorage.setItem("sdr-follow-system", "true");
    else window.localStorage.removeItem("sdr-follow-system");
  } catch {
    // The document remains the source of truth for this tab.
  }
}

export function readInitialTheme(): SdrTheme {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") {
      return attr;
    }
  }
  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "light" || stored === "dark") {
        return stored;
      }
    } catch {
      // Ignore storage access errors in restricted browser contexts.
    }
  }
  return "dark";
}

export function applyTheme(theme: SdrTheme): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", theme);
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors in restricted browser contexts.
    }
  }
}
