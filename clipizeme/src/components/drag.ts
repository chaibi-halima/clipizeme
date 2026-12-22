"use client";
import type { PointerEvent as ReactPointerEvent } from "react";

// Glisser-déposer d'une carte vers une colonne d'un tableau (.board > [data-column]).
// Souris : la carte part dès qu'on bouge de quelques pixels. Doigt : appui long, pour laisser le défilement normal.
// Fait à la main (événements pointer) car le glisser-déposer HTML ne marche pas au doigt dans l'app Android.
const HOLD = 350, SLOP = 8, EDGE = 48, SPEED = 14;

export function dragCard(e: ReactPointerEvent<HTMLElement>, onDrop: (id: string, column: number) => void) {
  if (!e.isPrimary || e.button !== 0) return;
  const card = e.currentTarget, board = card.closest<HTMLElement>(".board"), from = card.closest<HTMLElement>("[data-column]");
  if (!board || !from || !card.dataset.id) return;
  const pointer = e.pointerId, touch = e.pointerType !== "mouse", x0 = e.clientX, y0 = e.clientY;
  let x = x0, y = y0, ghost: HTMLElement | null = null, target: HTMLElement | null = null, frame = 0;

  const begin = () => {
    const r = card.getBoundingClientRect();
    ghost = card.cloneNode(true) as HTMLElement;
    ghost.classList.add("lifted");
    ghost.removeAttribute("data-id");
    Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
    document.body.append(ghost);
    card.classList.add("dragged");
    board.classList.add("dragging");
    getSelection()?.removeAllRanges();
    navigator.vibrate?.(12);
    frame = requestAnimationFrame(tick);
  };
  const place = () => {
    if (!ghost) return;
    ghost.style.transform = `translate(${x - x0}px, ${y - y0}px) rotate(1.5deg)`;
    // la colonne sous le doigt, jugée sur l'horizontale seulement, tant qu'on reste à hauteur du tableau
    const b = board.getBoundingClientRect(), inside = y >= b.top - EDGE && y <= b.bottom + EDGE;
    const next = inside ? [...board.querySelectorAll<HTMLElement>(":scope > [data-column]")].find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right; }) ?? null : null;
    if (next !== target) { target?.classList.remove("over"); target = next; target?.classList.add("over"); }
  };
  const tick = () => { // fait défiler le tableau et la page quand la carte approche d'un bord
    const b = board.getBoundingClientRect();
    if (x < b.left + EDGE) board.scrollLeft -= SPEED; else if (x > b.right - EDGE) board.scrollLeft += SPEED;
    if (y < EDGE) scrollBy(0, -SPEED); else if (y > innerHeight - EDGE * 2) scrollBy(0, SPEED);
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
  const holdTouch = (ev: TouchEvent) => { if (ghost && ev.cancelable) ev.preventDefault(); }; // pas de défilement pendant le glisser
  const noMenu = (ev: Event) => ev.preventDefault();
  const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
  const timer = touch ? setTimeout(begin, HOLD) : 0;

  const finish = (dropped = false) => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", up);
    removeEventListener("touchmove", holdTouch);
    removeEventListener("contextmenu", noMenu);
    if (!ghost) return;
    ghost.remove();
    card.classList.remove("dragged");
    board.classList.remove("dragging");
    target?.classList.remove("over");
    addEventListener("click", swallow, true); // le clic qui suit le lâcher n'ouvre pas la fiche
    setTimeout(() => removeEventListener("click", swallow, true), 100);
    const to = Number(target?.dataset.column);
    if (dropped && target && to !== Number(from.dataset.column)) onDrop(card.dataset.id!, to);
  };

  addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  addEventListener("touchmove", holdTouch, { passive: false });
  addEventListener("contextmenu", noMenu);
}
