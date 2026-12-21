import styles from "./ThemeArtwork.module.css";

export interface ThemeArtworkProps {
  readonly lightSrc: string;
  readonly darkSrc: string;
  readonly className?: string;
  readonly loading?: "eager" | "lazy";
}

export function ThemeArtwork({ lightSrc, darkSrc, className, loading }: ThemeArtworkProps) {
  const classes = [className, styles.light].filter(Boolean).join(" ");
  const darkClasses = [className, styles.dark].filter(Boolean).join(" ");

  return (
    <>
      <img
        src={lightSrc}
        alt=""
        aria-hidden="true"
        loading={loading}
        className={classes}
        data-theme-art="light"
      />
      <img
        src={darkSrc}
        alt=""
        aria-hidden="true"
        loading={loading}
        className={darkClasses}
        data-theme-art="dark"
      />
    </>
  );
}
