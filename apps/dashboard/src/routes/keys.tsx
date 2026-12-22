import { createFileRoute } from "@tanstack/react-router";
import { KeyInventory } from "../keys/KeyInventory";

export const Route = createFileRoute("/keys")({
  component: () => <KeyInventory snapshot={null} />,
});
