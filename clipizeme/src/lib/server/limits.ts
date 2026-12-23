// Limites contre les abus : nombre d'essais par clé (nom, adresse IP, compte) et calculs coûteux en parallèle.
// Gardées en mémoire : elles repartent à zéro au redémarrage et valent pour un seul serveur (voir LISEZ-MOI).
import { HttpError } from "./errors.ts";

type Entry = { n: number; since: number };

/** Au plus `max` coups par clé sur une fenêtre de `windowMs`, comptée depuis le premier coup. */
export class Limiter {
  #hits = new Map<string, Entry>();
  readonly max: number;
  readonly windowMs: number;
  readonly capacity: number;
  readonly now: () => number;
  constructor(max: number, windowMs: number, capacity = 10_000, now: () => number = Date.now) {
    this.max = max; this.windowMs = windowMs; this.capacity = capacity; this.now = now;
  }

  #current(key: string): Entry | undefined {
    const entry = this.#hits.get(key);
    if (entry && this.now() - entry.since < this.windowMs) return entry;
    if (entry) this.#hits.delete(key);
    return undefined;
  }
  blocked(key: string): boolean {
    return (this.#current(key)?.n ?? 0) >= this.max;
  }
  hit(key: string): void {
    const entry = this.#current(key);
    // Supprimer puis remettre place la clé en dernier : la plus récemment touchée part en dernier.
    this.#hits.delete(key);
    this.#hits.set(key, { n: (entry?.n ?? 0) + 1, since: entry?.since ?? this.now() });
    // Plein : on retire les plus anciennes, une à une. Jamais tout d'un coup : sinon, en inondant la table de
    // clés inventées, on remettrait à zéro le compteur d'un compte qu'on essaie de deviner.
    for (const old of this.#hits.keys()) {
      if (this.#hits.size <= this.capacity) break;
      this.#hits.delete(old);
    }
  }
  reset(key: string): void {
    this.#hits.delete(key);
  }
  get size(): number {
    return this.#hits.size;
  }
}

/**
 * Au plus `max` calculs en même temps, `waiting` en attente ; au-delà, refus 503.
 * Sert au hachage des mots de passe (scrypt : du calcul et 16 Mo de mémoire à chaque fois).
 */
export function concurrency(max: number, waiting: number) {
  let running = 0;
  const queue: (() => void)[] = [];
  return async function run<T>(work: () => Promise<T>): Promise<T> {
    if (running < max) running++;
    else {
      if (queue.length >= waiting) throw new HttpError(503, "Le serveur est occupé, réessaie dans un instant.");
      await new Promise<void>((resolve) => queue.push(resolve)); // la place est passée directement à l'appel suivant
    }
    try {
      return await work();
    } finally {
      const next = queue.shift();
      if (next) next();
      else running--;
    }
  };
}

/**
 * Adresse du client : la dernière de X-Forwarded-For, celle qu'ajoute le proxy placé devant l'app (Caddy, Nginx…).
 * Sans proxy, Next.js ne remplit cet en-tête que s'il est absent : un client peut alors en inventer une.
 * D'où les plafonds globaux à côté des limites par adresse (voir les routes de connexion et d'inscription).
 */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "inconnue";
}
