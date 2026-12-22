import { createFileRoute } from "@tanstack/react-router";
import { type Message, WaitlistMessage, failure } from "../components/WaitlistMessage";
import { useWaitlistLink } from "../lib/use-waitlist-link";
import { removeFromWaitlist } from "../lib/waitlist";

export const Route = createFileRoute("/unsubscribe")({ component: UnsubscribePage });

const messages = {
  ready: {
    label: "Waitlist preferences",
    title: ["Leave the", "SDR waitlist?"],
    detail: "You'll stop receiving waitlist updates and early access invitations from SDR.",
    action: "leave",
    icon: "leave",
  },
  pending: {
    label: "Processing",
    title: ["Leaving the", "waitlist…"],
    detail: "Please wait while we process your request.",
    action: "leaving",
    icon: "pending",
  },
  done: {
    label: "Unsubscribed",
    title: ["You're off", "the waitlist."],
    detail:
      "You won't receive any more SDR waitlist updates or invitations. You're welcome to join again anytime.",
    action: "home",
    icon: "check",
  },
  invalid: {
    label: "Invalid link",
    title: ["This link", "isn't valid."],
    detail: "Open the original unsubscribe link in your welcome email. If you need help, contact",
    support: true,
    action: "home",
    icon: "invalid",
  },
  error: { ...failure, label: "Request failed", title: ["We couldn't process", "your request."] },
} satisfies Record<string, Message>;

async function leave(token: string, signal: AbortSignal): Promise<"done" | "error"> {
  return (await removeFromWaitlist(token, signal)) ? "done" : "error";
}

function UnsubscribePage() {
  const { status, confirm } = useWaitlistLink("/unsubscribe", leave);
  return <WaitlistMessage message={messages[status]} confirm={confirm} />;
}
