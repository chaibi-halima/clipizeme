import { format, daysUntil } from "./dates.ts";
import { amountToAsk, brandTotal, CONTRACT_LIMIT, describe, euros, overrun, overrunMonths, plural, referencePrice } from "./domain.ts";
import type { Deal, Right, Workspace } from "./types.ts";

type Proposal = Pick<Deal, "brand" | "cash" | "gift" | "usage" | "items"> & { id?: string };
const join = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} et ${list.at(-1)}` : (list[0] ?? ""));

export function replyText(ws: Workspace, deal: Proposal): string {
  const price = referencePrice(ws.rates, deal.items), what = describe(deal.items);
  const missing = [!deal.items.length && "les contenus attendus", !deal.cash && "le budget prévu", !deal.usage && "la durée et les supports d’utilisation de mes contenus"].filter((x) => x !== false);
  const offer = deal.cash && price > deal.cash ? `Pour ${what}, mon tarif est de ${euros(price)} HT. Je vous propose de partir sur cette base.`
    : deal.cash ? `Le budget de ${euros(deal.cash)} HT me convient${deal.items.length ? ` pour ${what}` : ""}.`
    : price ? `Pour ${what}, mon tarif est de ${euros(price)} HT.` : "J’aimerais en savoir plus avant de vous faire une proposition.";
  const others = ws.deals.filter((d) => d.id !== deal.id);
  const contract = brandTotal(others, deal.brand) + Math.max(deal.cash, price) + deal.gift >= CONTRACT_LIMIT;
  return ["Bonjour,", "Merci pour votre message, le projet me plaît !", offer,
    missing.length && `Pouvez-vous me préciser ${join(missing)} ?`,
    contract && "Nous aurons aussi besoin d’un contrat écrit avant de démarrer.",
    ws.settings.conditions.trim() && `Mes conditions :\n${ws.settings.conditions.trim()}`, "À bientôt"].filter(Boolean).join("\n\n");
}
export function reminderText(deal: Deal): string {
  const due = deal.dueOn ?? "";
  const line = daysUntil(due) < 0
    ? `Sauf erreur de ma part, la facture de ${euros(deal.cash)} HT, arrivée à échéance le ${format(due)}, n’a pas encore été réglée. Pouvez-vous m’indiquer la date de paiement prévue ?`
    : `Je vous rappelle que la facture de ${euros(deal.cash)} HT arrive à échéance le ${format(due)}.`;
  return `Bonjour,\n\nJ’espère que la campagne se passe bien de votre côté.\n\n${line}\n\nMerci d’avance`;
}
export function claimText(r: Right): string {
  return `Bonjour,\n\nJ’espère que vous allez bien. J’ai vu que la vidéo « ${r.title} » est toujours diffusée en publicité sur ${r.network}, et c’est une bonne nouvelle qu’elle vous soit utile.\n\nLes droits d’utilisation prévus se terminaient le ${format(r.endsOn)}, et la publicité était encore active le ${format(r.lastSeenOn ?? r.endsOn)}, soit ${plural(overrun(r), "jour")} plus tard.\n\nJe vous propose de régulariser avec une prolongation de ${overrunMonths(r)} mois, au tarif de ${euros(amountToAsk(r))} HT. Si vous préférez arrêter la diffusion, dites-moi à quelle date elle prendra fin, et nous réglerons la période déjà diffusée.\n\nPouvez-vous me donner votre retour sous 7 jours ?\n\nMerci d’avance`;
}
export function contractText(d: Deal): string {
  const missions = d.items.map((i) => `- ${i.kind}, publication le ${format(i.dueOn)}`).join("\n") || d.label || "[contenus à préciser]";
  return `PROJET DE CONTRAT D’INFLUENCE COMMERCIALE\n\nParties\n${d.brand} : [adresse, e-mail, pays de résidence fiscale]\nLe créateur : [nom, adresse, e-mail, pays de résidence fiscale]\n\nMissions\n${missions}\n\nContrepartie\n${euros(d.cash)} HT${d.gift ? `, et avantage en nature d’une valeur de ${euros(d.gift)}` : ""}\n\nDroits d’utilisation\n${d.usage || "[durée, supports et territoires]"}\n\nObligations\nLe créateur signale clairement le caractère commercial de chaque contenu.\n\nDroit applicable\nDroit français.`;
}
