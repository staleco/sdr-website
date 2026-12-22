import { createFileRoute } from "@tanstack/react-router";
import { Usage } from "../usage/Usage";

export const Route = createFileRoute("/usage")({
  component: () => <Usage snapshot={null} />,
});
