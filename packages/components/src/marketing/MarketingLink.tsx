import type { ComponentType, ReactNode } from "react";

export interface MarketingLinkProps {
  readonly to: "/" | "/capabilities" | "/privacy" | "/terms" | "/cookies";
  readonly hash?: string;
  readonly className?: string;
  readonly children: ReactNode;
  readonly onClick?: () => void;
}

export interface NavigationProps {
  readonly Link?: ComponentType<MarketingLinkProps>;
}

export function MarketingLink({ to, hash, ...props }: MarketingLinkProps) {
  return <a href={hash ? `${to}#${hash}` : to} {...props} />;
}
