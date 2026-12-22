import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/server/auth.ts";
import { loadWorkspace } from "@/lib/server/workspace.ts";
import { StoreProvider } from "@/components/store.tsx";
import { Shell } from "@/components/Shell.tsx";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/connexion");
  return <StoreProvider name={user.name} initial={await loadWorkspace(user.id)}><Shell>{children}</Shell></StoreProvider>;
}
