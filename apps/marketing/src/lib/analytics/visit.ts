import type { AnalyticsConsent } from "./consent";
import { createMarketingAnalytics } from "./controller";
import { type Interaction, marketingPage } from "./events";
import { postHogSender } from "./posthog";
import { createAnalyticsPreferences } from "./preferences";

export function createVisit(location: () => { pathname: string; searchStr: string }) {
  const send = postHogSender(() => location().searchStr);
  if (!send) return;

  const store = createAnalyticsPreferences();
  let navigation = { id: 0, pathname: "" };
  const controller = createMarketingAnalytics({
    enabled: true,
    currentNavigation: () => navigation,
    send,
  });

  function track(interaction: Interaction, consent: AnalyticsConsent) {
    const page = marketingPage(navigation.pathname);
    if (!page || location().pathname !== navigation.pathname || consent.state !== "granted") return;
    if (page === "verify" && interaction.name !== "waitlist_registration_completed") return;
    // A storage event may not have reached this tab yet.
    const saved = store.read();
    if (saved.state !== "granted" || saved.expiresAt !== consent.expiresAt) return saved;
    void controller.track({ ...interaction, page });
  }

  function navigate(pathname: string) {
    if (navigation.pathname !== pathname) navigation = { id: navigation.id + 1, pathname };
  }

  return { store, track, navigate, setConsent: controller.setConsent, dispose: controller.dispose };
}
