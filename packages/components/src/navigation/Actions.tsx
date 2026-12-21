import type { AnchorHTMLAttributes } from "react";
import { Icon } from "../brand/Icon";
import { Button, type ButtonProps } from "../components/Button";
import styles from "./Actions.module.css";

export interface ActionLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  treatment?: "standard" | "destructive" | "external" | "arrow-row";
}

export function ActionLink({
  treatment = "standard",
  children,
  className,
  ...props
}: ActionLinkProps) {
  return (
    <a {...props} className={[styles.link, className].join(" ")} data-treatment={treatment}>
      {children}
      {treatment === "external" && <Icon name="arrow-up-right" size={14} />}
      {treatment === "arrow-row" && <Icon name="arrow-right" size={20} />}
    </a>
  );
}

export function InlineArrowButton({
  children,
  className,
  variant = "primary",
  ...props
}: Omit<ButtonProps, "variant"> & { variant?: "primary" | "secondary" }) {
  return (
    <Button
      {...props}
      variant={variant}
      data-variant={variant}
      className={[styles.arrow, className].join(" ")}
    >
      {children}
      <Icon name="arrow-right" size={16} />
    </Button>
  );
}
