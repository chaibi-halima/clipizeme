/** Adresse du serveur. Vide sur le site (même origine) ; l'adresse complète (https://…) dans l'app mobile. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
/** Dans l'app mobile, la session est un jeton envoyé avec chaque requête, pas un cookie. */
export const IN_APP = API_URL !== "";

const KEY = "clipizeme.token";
/** Le jeton de l'app mobile. Sur le site, il n'y en a jamais : c'est le cookie httpOnly qui sert. */
export const session = {
  get: (): string | null => (IN_APP ? localStorage.getItem(KEY) : null),
  set: (token: string | undefined) => { if (IN_APP && token) localStorage.setItem(KEY, token); },
  clear: () => { if (IN_APP) localStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export type Method = "GET" | "POST" | "PUT" | "DELETE";
async function send(url: string, method: Method, body?: unknown, extra: Record<string, string> = {}): Promise<Response> {
  const raw = body instanceof Blob, headers: Record<string, string> = { ...extra }, token = session.get();
  if (body !== undefined && !raw) headers["Content-Type"] = "application/json";
  if (IN_APP) headers["X-Clipizeme-Client"] = "app";
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(API_URL + url, { method, headers, body: raw ? body : body === undefined ? undefined : JSON.stringify(body) });
  if (!response.ok && !(response.status === 409 && extra["X-Video-Offset"])) { // 409 vidéo : position de reprise, pas une erreur
    if (response.status === 401) session.clear();
    const data = await response.json().catch(() => ({}));
    throw new ApiError(response.status, data.error ?? "Erreur");
  }
  return response;
}
export async function api<T = unknown>(url: string, method: Method, body?: unknown, headers?: Record<string, string>): Promise<T> {
  return (await (await send(url, method, body, headers)).json().catch(() => ({}))) as T;
}
/** Pour un fichier (photo, export) : le jeton doit être envoyé, donc pas de simple lien. */
export async function apiBlob(url: string): Promise<Blob> {
  return (await send(url, "GET")).blob();
}
