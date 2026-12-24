import { type AnchorHTMLAttributes, type ReactNode, useId, useRef, useState } from "react";
import { BrandLockup, TricolorStripe } from "../brand/Brand";
import { Icon } from "../brand/Icon";
import { useMediaQuery } from "../use-media-query";
import styles from "./Navigation.module.css";

export interface NavigationItemProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  active?: boolean;
  accent?: boolean;
  disabled?: boolean;
  count?: number;
}

export function NavigationItem({
  active,
  accent,
  disabled,
  count,
  href,
  children,
  className,
  onClick,
  ...props
}: NavigationItemProps) {
  return (
    <a
      {...props}
      href={disabled ? undefined : href}
      role={disabled ? "link" : undefined}
      aria-disabled={disabled}
      aria-current={active ? "page" : undefined}
      data-accent={accent}
      onClick={disabled ? undefined : onClick}
      className={[styles.item, className].join(" ")}
    >
      {children}
      {count !== undefined && <span className={styles.count}>{count}</span>}
    </a>
  );
}

export function NumberedRow({
  index,
  className,
  ...props
}: NavigationItemProps & { index: number }) {
  return (
    <NavigationItem {...props} className={[styles.numbered, className].join(" ")}>
      {props.children}
      <span className={styles.index}>{String(index).padStart(2, "0")}</span>
    </NavigationItem>
  );
}

interface NavigationProps {
  label: string;
  children: ReactNode;
  brand?: ReactNode;
  actions?: ReactNode;
}

export function TopBar({
  label,
  brand,
  children,
  actions,
  segmented,
  menuIcon,
}: NavigationProps & { segmented?: boolean; menuIcon?: "menu-grid" | "menu-lines" }) {
  const compact = useMediaQuery(segmented ? "(max-width: 63.99rem)" : "(max-width: 47.99rem)");
  return (
    <header className={styles.bar} data-segmented={segmented && !compact} data-compact={compact}>
      {(!segmented || compact) && (
        <>
          <TricolorStripe />
          {brand === undefined ? <BrandLockup size={compact ? "small" : "compact"} /> : brand}
        </>
      )}
      {!compact && <nav aria-label={label}>{children}</nav>}
      {actions && <div className={styles.actions}>{actions}</div>}
      {compact && (
        <CompactMenu label={label} icon={menuIcon}>
          {children}
        </CompactMenu>
      )}
    </header>
  );
}

function CompactMenu({
  label,
  children,
  icon = "menu-grid",
}: Pick<NavigationProps, "label" | "children"> & { icon?: "menu-grid" | "menu-lines" }) {
  const [open, setOpen] = useState(false);
  const menu = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  function closeOnEscape(event: React.KeyboardEvent) {
    if (event.key !== "Escape" || !open) return;
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-controls={menu}
        aria-expanded={open}
        aria-label={`Toggle ${label}`}
        onKeyDown={closeOnEscape}
        onClick={() => setOpen(!open)}
      >
        <Icon name={open ? "close-x" : icon} />
      </button>
      <nav
        aria-label={label}
        id={menu}
        hidden={!open}
        onKeyDown={closeOnEscape}
        onClick={(event) => {
          if (!(event.target instanceof Element && event.target.closest("a[href]"))) return;
          if (event.currentTarget.contains(document.activeElement)) trigger.current?.focus();
          setOpen(false);
        }}
      >
        {children}
      </nav>
    </>
  );
}

export function NavigationRail({
  label,
  brand,
  children,
  actions,
  wide,
  compact,
}: NavigationProps & { wide?: boolean; compact?: boolean }) {
  return (
    <aside className={styles.rail} data-wide={wide} data-compact={compact}>
      <TricolorStripe />
      {brand === undefined ? <BrandLockup size={wide ? "wide" : "standard"} /> : brand}
      <nav aria-label={label}>{children}</nav>
      {actions}
    </aside>
  );
}

export function AccountFooter({
  name,
  detail,
  children,
}: { name: string; detail: string; children: ReactNode }) {
  return (
    <footer className={styles.footer}>
      <strong>{name}</strong>
      <span>{detail}</span>
      <div>{children}</div>
    </footer>
  );
}
