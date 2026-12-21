import type { MarketingLinkProps } from "@staleco/sdr-components/marketing";
import { Link } from "@tanstack/react-router";

export function MarketingLink(props: MarketingLinkProps) {
  return (
    <Link
      {...props}
      activeOptions={props.to === "/" ? { exact: true, includeHash: true } : undefined}
    />
  );
}
