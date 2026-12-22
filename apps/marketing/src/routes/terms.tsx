import { createFileRoute } from "@tanstack/react-router";
import terms from "../../../../docs/legal/waitlist/terms-of-service.md?raw";
import { LegalDocument } from "../components/LegalDocument";

export const Route = createFileRoute("/terms")({
  component: () => <LegalDocument source={terms} />,
});
