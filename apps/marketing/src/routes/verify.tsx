import { createFileRoute } from "@tanstack/react-router";
import { useMarketingInteraction } from "../components/MarketingAnalytics";
import { type Message, WaitlistMessage, failure } from "../components/WaitlistMessage";
import { useWaitlistLink } from "../lib/use-waitlist-link";
import { verifyEmail } from "../lib/waitlist";

export const Route = createFileRoute("/verify")({ component: VerificationPage });

const minimumVerifyingMs = 1_000;

const messages = {
  ready: {
    label: "Email verification",
    title: ["Confirm", "your email."],
    detail:
      "Confirm your email to join the SDR waitlist. We'll email you when SDR becomes available.",
    action: "confirm",
    icon: "verify",
  },
  pending: {
    label: "Verifying",
    title: ["Verifying", "your email…"],
    detail: "Please wait while we confirm your email.",
    action: "verifying",
    icon: "spinner",
  },
  joined: {
    label: "Waitlist confirmed",
    title: ["You're on the", "SDR waitlist."],
    detail: "Your email is confirmed. We'll email you when SDR becomes available.",
    action: "home",
    icon: "check",
  },
  already_confirmed: {
    label: "Email confirmed",
    title: ["Already on", "the waitlist."],
    detail: "You've already confirmed your email. Your place on the SDR waitlist is saved.",
    action: "home",
    icon: "check",
  },
  expired: {
    label: "Link expired",
    title: ["This link", "has expired."],
    detail:
      "Verification links expire after 24 hours. Enter your email on the signup form to request a new link.",
    action: "request",
    icon: "invalid",
  },
  invalid: {
    label: "Invalid link",
    title: ["This link", "isn't valid."],
    detail:
      "Open the full link in your verification email or request a new one from the signup form.",
    action: "request",
    icon: "invalid",
  },
  error: { ...failure, label: "Verification failed", title: ["We couldn't", "verify your email."] },
} satisfies Record<string, Message>;

function VerificationPage() {
  const { status, confirm } = useWaitlistLink("/verify", verifyEmail, minimumVerifyingMs);
  const track = useMarketingInteraction();
  async function join() {
    if ((await confirm()) === "joined") track?.({ name: "waitlist_registration_completed" });
  }
  return <WaitlistMessage message={messages[status]} confirm={join} />;
}
