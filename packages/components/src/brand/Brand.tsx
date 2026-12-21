import { BrandMark } from "../components/BrandMark";
import { Button, type ButtonProps } from "../components/Button";
import styles from "./Brand.module.css";
import { providerPaths } from "./provider-paths";

const markSizes = { wide: 24, standard: 24, compact: 22, small: 20 };

export function BrandLockup({
  size = "standard",
  tag = size === "wide" || size === "standard" ? "STALE CO." : undefined,
}: { size?: keyof typeof markSizes; tag?: string }) {
  return (
    <span className={styles.lockup} data-size={size}>
      <BrandMark size={markSizes[size]} wordmarkClassName={styles.wordmark} />
      {tag && <span className={styles.tag}>{tag}</span>}
    </span>
  );
}

export function TricolorStripe() {
  return <span className={styles.stripe} aria-hidden="true" />;
}

export type Provider = "github" | "google";

export function ProviderMark({ provider, size = 18 }: { provider: Provider; size?: 18 | 32 }) {
  const { width, height, paths } = providerPaths[`${provider}${size}`];
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fillRule="evenodd"
    >
      {paths.map((path) => (
        <path key={path.fill} {...path} />
      ))}
    </svg>
  );
}

export interface ProviderButtonProps extends Omit<ButtonProps, "variant"> {
  provider: Provider;
  loading?: boolean;
}

export function ProviderButton({
  provider,
  loading,
  children,
  className,
  disabled,
  ...props
}: ProviderButtonProps) {
  const name = provider === "github" ? "GitHub" : "Google";
  return (
    <Button
      {...props}
      variant="secondary"
      className={[styles.provider, className].join(" ")}
      disabled={disabled || loading}
      aria-busy={loading}
    >
      <ProviderMark provider={provider} />
      {loading ? `Connecting to ${name}…` : (children ?? `Continue with ${name}`)}
    </Button>
  );
}
