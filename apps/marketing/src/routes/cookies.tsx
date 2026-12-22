import { createFileRoute } from "@tanstack/react-router";
import policy from "../../../../docs/legal/waitlist/cookie-policy.md?raw";
import { LegalDocument } from "../components/LegalDocument";

export const Route = createFileRoute("/cookies")({
  component: () => <LegalDocument source={policy} />,
});
