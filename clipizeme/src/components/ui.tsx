"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "./store.tsx";

/** Prénom affichable : premier mot du nom, avec une majuscule. */
export const firstName = (name: string) => { const w = name.trim().split(/\s+/)[0] ?? ""; return w.charAt(0).toUpperCase() + w.slice(1); };

export const COLORS: Record<string, string> = { TikTok: "#131b30", Instagram: "#e0457b", YouTube: "#d3202f", Snapchat: "#e3c400" };
export const color = (platform: string) => COLORS[platform] ?? "#ffe4c4";
export const Dot = ({ of }: { of: string }) => <i className="dot" style={{ background: color(of) }} />;
export const Tag = ({ alert, children }: { alert?: boolean; children: ReactNode }) => <span className={alert ? "tag alert" : "tag"}>{children}</span>;

export function Toast() {
  const { toast } = useStore();
  return toast && <div className="toast" role="status"><span>{toast.text}</span>{toast.undo && <button onClick={toast.undo}>Annuler</button>}</div>;
}
/** Panneau modal. À ouvrir avec open(<MonPanneau />). */
export function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const { close } = useStore(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={close} onClick={(e) => e.target === ref.current && close()}>
      <div className="stack">
        <div className="row between nowrap"><h2>{title}</h2><button className="round" onClick={close} aria-label="Fermer">×</button></div>
        {children}
      </div>
      <Toast />
    </dialog>
  );
}
export function Chips<T extends string>({ options, value, onPick, dots }: { options: readonly T[]; value: T; onPick: (v: T) => void; dots?: boolean }) {
  return <div className="chips">{options.map((o) => <button key={o} aria-pressed={o === value} onClick={() => onPick(o)}>{dots && COLORS[o] ? <Dot of={o} /> : null}{o}</button>)}</div>;
}
export const Options = ({ of }: { of: readonly string[] }) => of.map((o) => <option key={o}>{o}</option>);
export function Field({ label, full, children }: { label: string; full?: boolean; children: ReactNode }) {
  return <label className={full ? "full" : undefined}>{label}{children}</label>;
}
export function useCopy() {
  const { notify } = useStore();
  return async (text: string) => {
    try { await navigator.clipboard.writeText(text); notify("Texte copié"); }
    catch { notify("Copie impossible ici : sélectionne le texte à la main"); }
  };
}
/** Texte proposé, modifiable, avec un bouton pour le copier. */
export function CopyText({ label, text, action = "Copier", children }: { label: string; text: string; action?: string; children?: ReactNode }) {
  const [value, setValue] = useState(text), copy = useCopy();
  return <><Field label={label}><textarea rows={12} value={value} onChange={(e) => setValue(e.target.value)} /></Field><div className="row"><button className="button" onClick={() => copy(value)}>{action}</button>{children}</div></>;
}
/** Lit un formulaire : texte, nombre positif. */
export function reader(form: HTMLFormElement) {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "").trim();
  return { text, number: (name: string, max = 10_000_000) => Math.min(max, Math.max(0, Number(text(name)) || 0)), all: (name: string) => data.getAll(name).map(String) };
}
