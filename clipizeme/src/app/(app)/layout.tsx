import type { ReactNode } from "react";
import { Gate } from "@/components/Gate.tsx";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <Gate>{children}</Gate>;
}
