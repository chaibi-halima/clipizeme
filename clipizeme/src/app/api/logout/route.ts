import { closeSession } from "@/lib/server/auth.ts";
import { preflight, route } from "@/lib/server/http.ts";

export const POST = route(async () => { await closeSession(); return Response.json({ ok: true }); });
export const OPTIONS = preflight;
