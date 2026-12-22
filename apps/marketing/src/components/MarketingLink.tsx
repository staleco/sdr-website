import type { MarketingLinkProps } from "@staleco/sdr-components/marketing";
import { Link } from "@tanstack/react-router";
import { useMarketingInteraction } from "./MarketingAnalytics";

export function MarketingLink(props: MarketingLinkProps) {
  const track = useMarketingInteraction();
  function onClick() {
    props.onClick?.();
    if (props.to === "/capabilities") {
      track?.({ name: "marketing_navigation_clicked", target: "capabilities" });
    } else if (props.to === "/") {
      const target = props.hash ?? "home";
      if (target === "waitlist") {
        track?.({ name: "waitlist_cta_clicked", placement: "navigation" });
      } else if (target === "developers" || target === "agents" || target === "home") {
        track?.({ name: "marketing_navigation_clicked", target });
      }
    }
  }
  return (
    <Link
      {...props}
      onClick={onClick}
      activeOptions={{ exact: true, includeHash: props.to === "/", includeSearch: false }}
    />
  );
}
