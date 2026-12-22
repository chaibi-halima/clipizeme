import { ZodError } from "zod";
import { CLIENT_HEADER, currentUser } from "./auth.ts";
import { source } from "./origins.ts";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Pour l'app mobile : autorise sa propre origine à lire la réponse (CORS). Jamais de cookies entre origines. */
function allowApp(request: Request, response: Response): Response {
  const origin = request.headers.get("origin");
  if (origin && source(request.headers) === "app") {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Expose-Headers", "Content-Disposition, Content-Range, Content-Length");
  }
  response.headers.append("Vary", "Origin");
  return response;
}
/** Réponse aux vérifications (OPTIONS) que le navigateur de l'app envoie avant ses requêtes. */
export function preflight(request: Request): Response {
  if (source(request.headers) !== "app") return new Response(null, { status: 403 });
  return allowApp(request, new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, DELETE",
    "Access-Control-Allow-Headers": `Content-Type, Authorization, ${CLIENT_HEADER}, X-Video-Offset, X-Video-Size, X-Video-Type, X-Video-Name`,
    "Access-Control-Max-Age": "600",
  } }));
}
/** Refuse les écritures venues d'un autre site (sauf l'app mobile), et transforme les erreurs en réponses claires. */
export function route<C>(work: (request: Request, context: C) => Promise<Response>) {
  return async (request: Request, context: C): Promise<Response> => {
    try {
      if (request.method !== "GET" && source(request.headers) === "foreign") return fail(403, "Origine refusée");
      return allowApp(request, await work(request, context));
    } catch (error) {
      if (error instanceof HttpError) return allowApp(request, fail(error.status, error.message));
      if (error instanceof ZodError) return allowApp(request, fail(400, error.issues[0]?.message ?? "Données invalides"));
      if (error instanceof SyntaxError) return allowApp(request, fail(400, "Données illisibles"));
      console.error(error);
      return allowApp(request, fail(500, "Erreur du serveur"));
    }
  };
}
export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Connexion requise");
  return user;
}
/** Lit le corps sans dépasser la taille permise. */
export async function readBody(request: Request, max: number): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > max) throw new HttpError(413, "Envoi trop lourd");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export const readJson = async (request: Request, max = 10e6): Promise<unknown> => JSON.parse((await readBody(request, max)).toString("utf8"));
