import {
  type SdrTheme,
  type ThemePreference,
  applyTheme,
  readThemePreference,
  storeThemePreference,
} from "@staleco/sdr-style";
import { type SetStateAction, useCallback, useEffect, useSyncExternalStore } from "react";
import { useMediaQuery } from "./use-media-query";

const changed = "sdr:theme";
function subscribe(update: () => void) {
  window.addEventListener(changed, update);
  return () => window.removeEventListener(changed, update);
}

function setPreference(value: ThemePreference) {
  storeThemePreference(value);
  if (value !== "system") applyTheme(value);
  window.dispatchEvent(new Event(changed));
}

export function useTheme() {
  const preference = useSyncExternalStore(subscribe, readThemePreference, readThemePreference);
  const dark = useMediaQuery("(prefers-color-scheme: dark)");
  const theme = preference === "system" ? (dark ? "dark" : "light") : preference;

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback(
    (value: SetStateAction<SdrTheme>) => {
      setPreference(typeof value === "function" ? value(theme) : value);
    },
    [theme],
  );
  const toggleTheme = useCallback(
    () => setTheme(theme === "dark" ? "light" : "dark"),
    [theme, setTheme],
  );

  return { theme, setTheme, toggleTheme, preference, setPreference };
}
