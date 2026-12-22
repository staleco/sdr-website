import { createFileRoute } from "@tanstack/react-router";
import policy from "../../../../docs/legal/waitlist/privacy-policy.md?raw";
import { LegalDocument } from "../components/LegalDocument";

export const Route = createFileRoute("/privacy")({
  component: () => <LegalDocument source={policy} />,
});
