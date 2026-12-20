import { useTheme } from "../use-theme";
import styles from "./ThemeToggle.module.css";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextLabel =
    theme === "dark" ? "Switch to Archival Paper light theme" : "Switch to Obsidian dark theme";

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={toggleTheme}
      aria-label={nextLabel}
      aria-pressed={theme === "light"}
    >
      <span aria-hidden="true">{theme === "dark" ? "☾" : "☀"}</span>
      <span>{theme === "dark" ? "Obsidian" : "Paper"}</span>
    </button>
  );
}
