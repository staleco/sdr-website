import type { SdrTheme } from "@staleco/sdr-style";
import { type ReactNode, useId } from "react";
import styles from "./Selection.module.css";

export interface Choice<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
  count?: number;
  tone?: "mint" | "pink" | "gold";
}

export interface SelectionProps<T extends string> {
  label: string;
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  name?: string;
  disabled?: boolean;
}

type Treatment = "segment" | "range" | "series" | "tabs" | "theme";

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
  name,
  disabled,
  treatment,
}: SelectionProps<T> & { treatment: Treatment }) {
  const group = useId();
  return (
    <fieldset
      className={styles.choices}
      data-treatment={treatment}
      aria-label={label}
      disabled={disabled}
    >
      {options.map((option) => (
        <label key={option.value} className={styles.option}>
          <input
            type="radio"
            name={name ?? group}
            disabled={option.disabled}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {treatment === "theme" && (
            <span className={styles.preview} data-theme-option={option.value} aria-hidden="true" />
          )}
          <span data-swatch={treatment === "series" ? option.tone : undefined}>
            {option.label}
            {option.count !== undefined && ` (${option.count})`}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function Segments<T extends string>(props: SelectionProps<T>) {
  return <Choices {...props} treatment="segment" />;
}

export function RangeSelector<T extends string>(props: SelectionProps<T>) {
  return <Choices {...props} treatment="range" />;
}

export function SeriesFilter<T extends string>(props: SelectionProps<T>) {
  return <Choices {...props} treatment="series" />;
}

export function FilterTabs<T extends string>(props: SelectionProps<T>) {
  return <Choices {...props} treatment="tabs" />;
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className={styles.bar}>{children}</div>;
}

export type ThemePreference = SdrTheme | "system";

const themes: Choice<ThemePreference>[] = [
  { value: "light", label: "Paper" },
  { value: "dark", label: "Obsidian" },
  { value: "system", label: "System" },
];

export function ThemeSelector({
  label = "Theme",
  ...props
}: Omit<SelectionProps<ThemePreference>, "options" | "label"> & { label?: string }) {
  return <Choices {...props} label={label} options={themes} treatment="theme" />;
}
