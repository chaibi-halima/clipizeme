export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export async function api<T = unknown>(url: string, method: "GET" | "POST" | "PUT", body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  const response = await fetch(url, { method, headers: body && !raw ? { "Content-Type": "application/json" } : {}, body: raw ? body : body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, data.error ?? "Erreur");
  return data as T;
}
