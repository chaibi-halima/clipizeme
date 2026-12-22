import { ZodError } from "zod";
import { currentUser } from "./auth.ts";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Refuse les écritures venues d'un autre site, et transforme les erreurs en réponses claires. */
export function route<C>(work: (request: Request, context: C) => Promise<Response>) {
  return async (request: Request, context: C): Promise<Response> => {
    try {
      const origin = request.headers.get("origin");
      if (request.method !== "GET" && origin && URL.parse(origin)?.host !== request.headers.get("host")) return fail(403, "Origine refusée");
      return await work(request, context);
    } catch (error) {
      if (error instanceof HttpError) return fail(error.status, error.message);
      if (error instanceof ZodError) return fail(400, error.issues[0]?.message ?? "Données invalides");
      if (error instanceof SyntaxError) return fail(400, "Données illisibles");
      console.error(error);
      return fail(500, "Erreur du serveur");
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
