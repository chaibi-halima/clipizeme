"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { diff } from "@/lib/domain.ts";
import type { Collections, Workspace } from "@/lib/types.ts";
import { api, ApiError } from "./api.ts";

type Update = (ws: Workspace) => Workspace;
interface Store {
  ws: Workspace; name: string; sync: string; toast: { text: string; undo?: () => void } | null; sheet: ReactNode;
  /** Modifie les données. Avec un message, propose aussi d'annuler. */
  commit: (update: Update, message?: string) => void;
  notify: (text: string) => void;
  open: (sheet: ReactNode) => void; close: () => void;
  /** Envoie tout de suite ce qui reste. Répond false si rien n'a pu être enregistré. */
  flush: () => Promise<boolean>;
}
const Context = createContext<Store | null>(null);
export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useStore doit être utilisé dans StoreProvider");
  return store;
}
/** Remplace un élément d'une collection, sans toucher aux autres. */
export const patch = <K extends keyof Collections>(key: K, id: string, change: Partial<Collections[K][number]>): Update => (ws) =>
  ({ ...ws, [key]: (ws[key] as { id: string }[]).map((x) => (x.id === id ? { ...x, ...change } : x)) });
export const add = <K extends keyof Collections>(key: K, ...items: Collections[K][number][]): Update => (ws) => ({ ...ws, [key]: [...ws[key], ...items] });
export const drop = (key: keyof Collections, id: string): Update => (ws) => ({ ...ws, [key]: (ws[key] as { id: string }[]).filter((x) => x.id !== id) });

const noop = () => () => {};
export function StoreProvider({ name, initial, children }: { name: string; initial: Workspace; children: ReactNode }) {
  const [ws, setWs] = useState(initial);
  const [sync, setSync] = useState("Enregistré");
  const [toast, setToast] = useState<Store["toast"]>(null);
  const [sheet, setSheet] = useState<ReactNode>(null);
  const current = useRef(initial), saved = useRef(initial), running = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback((): Promise<boolean> => {
    if (running.current) return running.current;
    clearTimeout(timer.current);
    const work = async () => {
      for (;;) {
        const target = current.current, changes = diff(saved.current, target);
        if (!changes) { setSync("Enregistré"); return true; }
        setSync("Enregistrement…");
        try {
          await api("/api/changes", "POST", changes);
          saved.current = target;
        } catch (error) {
          const status = error instanceof ApiError ? error.status : 0;
          if (status === 401) { location.assign("/connexion"); return false; } // session expirée : rien ne peut plus être enregistré
          setSync(status === 400 ? `Non enregistré : ${(error as Error).message}` : "Non enregistré. Nouvel essai en cours…");
          if (status !== 400) timer.current = setTimeout(() => void flush(), 4000);
          return false;
        }
      }
    };
    running.current = work().finally(() => { running.current = null; });
    return running.current;
  }, []);

  const show = useCallback((next: NonNullable<Store["toast"]>) => {
    clearTimeout(toastTimer.current);
    setToast(next);
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  }, []);
  const set = useCallback((next: Workspace) => {
    current.current = next;
    setWs(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 250);
  }, [flush]);
  const commit = useCallback((update: Update, message?: string) => {
    const before = current.current;
    set(update(before));
    if (message) show({ text: message, undo: () => { set(before); setToast(null); } });
  }, [set, show]);

  useEffect(() => {
    const leaving = (event: BeforeUnloadEvent) => {
      if (diff(saved.current, current.current)) { void flush(); event.preventDefault(); }
    };
    addEventListener("beforeunload", leaving);
    return () => removeEventListener("beforeunload", leaving);
  }, [flush]);

  const value = useMemo<Store>(() => ({
    ws, name, sync, toast, sheet, commit, flush, notify: (text) => show({ text }), open: setSheet, close: () => setSheet(null),
  }), [ws, name, sync, toast, sheet, commit, flush, show]);
  // Les dates dépendent du fuseau du navigateur : l'affichage commence donc côté navigateur.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  return <Context value={value}>{ready ? children : <p className="wrap" style={{ paddingBlock: 40 }}>Ouverture de ClipizeMe…</p>}</Context>;
}
