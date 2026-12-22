"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Workspace } from "@/lib/types.ts";
import { api, ApiError } from "./api.ts";
import { Native } from "./Native.tsx";
import { Shell } from "./Shell.tsx";
import { StoreProvider } from "./store.tsx";

type Account = { name: string; workspace: Workspace };

/** Charge le compte depuis l'API, côté navigateur : la page reste statique (possible dans l'app mobile). */
export function Gate({ children }: { children: ReactNode }) {
  const router = useRouter(), [account, setAccount] = useState<Account | "error" | null>(null);
  const load = useCallback(() => {
    setAccount(null);
    api<Account>("/api/workspace", "GET").then(setAccount, (error) => {
      if (error instanceof ApiError && error.status === 401) router.replace("/connexion");
      else setAccount("error");
    });
  }, [router]);
  useEffect(load, [load]);

  if (account === "error") return (
    <main className="wrap stack" style={{ paddingBlock: 40 }}>
      <p role="alert">ClipizeMe ne répond pas. Vérifie ta connexion.</p>
      <div><button className="button" onClick={load}>Réessayer</button></div>
    </main>
  );
  if (!account) return <p className="wrap" style={{ paddingBlock: 40 }}>Ouverture de ClipizeMe…</p>;
  return <StoreProvider name={account.name} initial={account.workspace}><Native /><Shell>{children}</Shell></StoreProvider>;
}
