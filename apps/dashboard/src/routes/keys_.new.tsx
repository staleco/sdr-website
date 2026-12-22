import { createFileRoute } from "@tanstack/react-router";
import { CreateKey } from "../keys/CreateKey";

export const Route = createFileRoute("/keys_/new")({
  component: () => <CreateKey snapshot={null} />,
});
