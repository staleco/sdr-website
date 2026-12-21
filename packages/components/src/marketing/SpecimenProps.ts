import type { ComponentProps, ElementType } from "react";

export type SpecimenProps = Pick<ComponentProps<"div">, "className" | "children" | "aria-label">;
export type SpecimenElement = ElementType<SpecimenProps, "div">;
