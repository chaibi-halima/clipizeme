export const PLATFORMS = ["TikTok", "Instagram", "YouTube", "Snapchat"] as const;
export type Platform = (typeof PLATFORMS)[number];
export const NETWORKS = ["Meta", "TikTok"] as const;
export type Network = (typeof NETWORKS)[number];
export const STAGES = ["Demande", "Négociation", "Signée", "En production", "À facturer", "Facturée", "Payée"] as const;
export const STATUSES = ["À faire", "À monter", "Prêt à poster", "Posté"] as const;
export const PILLARS = ["Expertise", "Coulisses", "Style de vie", "Tendance"] as const;
export const FORMATS = ["Vidéo", "Reel", "Story", "Carrousel", "Photo", "Short"] as const;

/** Date locale au format AAAA-MM-JJ. */
export type Day = string;

export interface Deliverable { kind: string; dueOn: Day; done: boolean }
/** Les montants sont en euros dans l'interface, en centimes dans la base. */
export interface Deal {
  id: string; brand: string; stage: number; cash: number; gift: number; signed: boolean;
  dueOn: Day | null; usage: string; label: string; items: Deliverable[];
}
export interface Right {
  id: string; title: string; brand: string; network: Network; startsOn: Day; endsOn: Day;
  lastSeenOn: Day | null; monthly: number; claimed: boolean;
}
/** Vidéo à publier : gérée par le serveur (/api/videos), jamais envoyée avec les autres changements. */
export interface Video { name: string; type: string; size: number; version: number }
export interface Post {
  id: string; title: string; platform: Platform; format: string; pillar: string; status: number;
  day: Day; time: string; script: string; caption: string; seriesId: string | null; photo: number | null;
  video: Video | null;
}
export interface Idea { id: string; title: string; pillar: string; platform: Platform }
export interface Goal { id: Platform; target: number; byOn: Day }
export interface Reading { id: string; platform: Platform; day: Day; followers: number }
export interface Rate { id: string; name: string; price: number; position: number }

export interface Collections {
  deals: Deal[]; rights: Right[]; posts: Post[]; ideas: Idea[]; goals: Goal[]; readings: Reading[]; rates: Rate[];
}
export interface Settings { conditions: string; message: string }
export interface Workspace extends Collections { settings: Settings }
export const COLLECTIONS = ["deals", "rights", "posts", "ideas", "goals", "readings", "rates"] as const satisfies readonly (keyof Collections)[];

export interface Changes {
  upsert: Partial<Collections>;
  remove: Partial<Record<keyof Collections, string[]>>;
  settings?: Settings;
}
