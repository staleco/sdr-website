import { createFileRoute } from "@tanstack/react-router";
import { Overview } from "../overview/Overview";

export const Route = createFileRoute("/")({
  // /api/me verifies identity only. Missing account data is not a new account.
  component: () => <Overview snapshot={null} />,
});
