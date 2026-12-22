"use client";
import type { PointerEvent as ReactPointerEvent } from "react";

// Glisser-déposer d'un élément (portant data-id) vers une zone de dépôt.
// Souris : l'élément part dès qu'on bouge de quelques pixels. Doigt : appui long, pour laisser le défilement normal.
// Fait à la main (événements pointer) car le glisser-déposer HTML ne marche pas au doigt dans l'app Android.
const HOLD = 350, SLOP = 8, EDGE = 56, SPEED = 14, FLIP = 700;

interface Options {
  zones: string; // sélecteur CSS des zones de dépôt
  // Tableau à colonnes : la zone est la colonne sous le doigt, jugée sur l'horizontale, et le tableau défile tout seul.
  // Sans lui, la zone est l'élément sous le doigt.
  columns?: HTMLElement | null;
  compact?: boolean; // petite étiquette au-dessus du doigt, pour voir la zone visée (cases du calendrier)
  describe?: (zone: HTMLElement) => string; // texte ajouté à l'étiquette selon la zone visée
  onDrop: (id: string, zone: HTMLElement) => void;
}

// Une zone portant data-flip (ex. : flèche du mois suivant) est « cliquée » quand on s'y attarde.
export function dragItem(e: ReactPointerEvent<HTMLElement>, { zones, columns, compact, describe, onDrop }: Options) {
  if (!e.isPrimary || e.button !== 0) return;
  const item = e.currentTarget, id = item.dataset.id;
  if (!id) return;
  const pointer = e.pointerId, touch = e.pointerType !== "mouse", x0 = e.clientX, y0 = e.clientY;
  let x = x0, y = y0, ghost: HTMLElement | null = null, label: HTMLElement | null = null, target: HTMLElement | null = null, frame = 0, flip = 0;

  const begin = () => {
    const r = item.getBoundingClientRect();
    ghost = item.cloneNode(true) as HTMLElement;
    ghost.classList.add("lifted");
    ghost.removeAttribute("data-id");
    if (compact) { ghost.classList.add("compact"); Object.assign(ghost.style, { left: `${x0 - 24}px`, top: `${y0 - 96}px` }); }
    else Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
    if (describe) { label = document.createElement("small"); ghost.append(label); }
    document.body.append(ghost);
    item.classList.add("dragged");
    document.documentElement.classList.add("dragging");
    getSelection()?.removeAllRanges();
    navigator.vibrate?.(12);
    frame = requestAnimationFrame(tick);
  };
  const zoneAt = (): HTMLElement | null => {
    if (!columns) return document.elementFromPoint(x, y)?.closest<HTMLElement>(zones) ?? null;
    const b = columns.getBoundingClientRect();
    if (y < b.top - EDGE || y > b.bottom + EDGE) return null;
    return [...columns.querySelectorAll<HTMLElement>(zones)].find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right; }) ?? null;
  };
  const place = () => {
    if (!ghost) return;
    ghost.style.transform = `translate(${x - x0}px, ${y - y0}px) rotate(1.5deg)`;
    const next = zoneAt();
    if (next === target) return;
    target?.classList.remove("drop-target");
    target = next;
    target?.classList.add("drop-target");
    clearInterval(flip);
    if (target?.dataset.flip !== undefined) { const t = target; flip = window.setInterval(() => t.click(), FLIP); }
    if (label) label.textContent = target && target.dataset.flip === undefined && describe ? describe(target) : "";
  };
  const tick = () => { // fait défiler le tableau et la page quand l'élément approche d'un bord
    if (columns) { const b = columns.getBoundingClientRect(); if (x < b.left + EDGE) columns.scrollLeft -= SPEED; else if (x > b.right - EDGE) columns.scrollLeft += SPEED; }
    if (y < EDGE) scrollBy(0, -SPEED); else if (y > innerHeight - EDGE * 2) scrollBy(0, SPEED);
    target = target && !target.isConnected ? null : target; // la zone a pu disparaître (changement de mois)
    place();
    frame = requestAnimationFrame(tick);
  };

  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== pointer) return;
    x = ev.clientX; y = ev.clientY;
    if (ghost) return place();
    if (Math.hypot(x - x0, y - y0) <= SLOP) return;
    if (touch) return finish(); // au doigt, bouger avant l'appui long = défiler
    begin();
    place();
  };
  const up = (ev: PointerEvent) => { if (ev.pointerId !== pointer) return; x = ev.clientX; y = ev.clientY; place(); finish(ev.type === "pointerup"); };
  // Pas de défilement pendant le glisser, ni pendant l'appui long : sinon un léger tremblement du doigt
  // fait partir le défilement et Android annule le geste (pointercancel) juste quand l'élément se soulève.
  // Si le doigt part vraiment avant la fin de l'appui, move() arrête tout et le défilement normal reprend.
  const holdTouch = (ev: TouchEvent) => { if (ev.cancelable) ev.preventDefault(); };
  const noMenu = (ev: Event) => ev.preventDefault();
  const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
  const timer = touch ? setTimeout(begin, HOLD) : 0;

  const finish = (dropped = false) => {
    clearTimeout(timer);
    clearInterval(flip);
    cancelAnimationFrame(frame);
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", up);
    removeEventListener("touchmove", holdTouch);
    removeEventListener("contextmenu", noMenu);
    if (!ghost) return;
    ghost.remove();
    item.classList.remove("dragged");
    document.documentElement.classList.remove("dragging");
    target?.classList.remove("drop-target");
    addEventListener("click", swallow, true); // le clic qui suit le lâcher n'ouvre pas la fiche
    setTimeout(() => removeEventListener("click", swallow, true), 100);
    if (dropped && target && target.dataset.flip === undefined) onDrop(id, target);
  };

  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  addEventListener("touchmove", holdTouch, { passive: false });
  addEventListener("contextmenu", noMenu);
}
