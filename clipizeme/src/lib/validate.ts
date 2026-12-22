import { z } from "zod";
import { NETWORKS, PLATFORMS } from "./types.ts";

const text = (max = 300) => z.string().max(max), title = z.string().trim().min(1).max(300), id = z.uuid();
const day = z.iso.date(), money = z.number().min(0).max(10_000_000), whole = (max: number) => z.number().int().min(0).max(max);
const platform = z.enum(PLATFORMS), many = <T extends z.ZodType>(item: T) => z.array(item).max(5000).optional();

export const credentials = z.object({
  name: z.string().trim().min(2, "Le nom doit faire au moins 2 caractères").max(60, "Ce nom est trop long"),
  password: z.string().min(8, "Le mot de passe doit faire au moins 8 caractères").max(200, "Ce mot de passe est trop long"),
});
const key = z.string().max(60), keys = z.array(key).max(5000).optional(), ids = z.array(id).max(5000).optional();
export const changesSchema = z.object({
  upsert: z.object({
    deals: many(z.object({ id, brand: title, stage: whole(6), cash: money, gift: money, signed: z.boolean(), dueOn: day.nullable(), usage: text(), label: text(), items: z.array(z.object({ kind: text(100), dueOn: day, done: z.boolean() })).max(200) })),
    rights: many(z.object({ id, title, brand: title, network: z.enum(NETWORKS), startsOn: day, endsOn: day, lastSeenOn: day.nullable(), monthly: money, claimed: z.boolean() }).refine((r) => r.endsOn >= r.startsOn, "La fin des droits doit suivre le début")),
    posts: many(z.object({ id, title, platform, format: text(50), pillar: text(100), status: whole(3), day, time: z.string().regex(/^(\d\d:\d\d)?$/), script: text(50000), caption: text(5000), seriesId: id.nullable(), photo: whole(2_147_483_647).nullable() })),
    ideas: many(z.object({ id, title, pillar: text(100), platform })),
    goals: many(z.object({ id: platform, target: whole(2_000_000_000).min(1), byOn: day })),
    readings: many(z.object({ id: key, platform, day, followers: whole(2_000_000_000) }).refine((r) => r.id === `${r.platform}:${r.day}`)),
    rates: many(z.object({ id, name: z.string().trim().min(1).max(100), price: money, position: whole(1000) })),
  }),
  remove: z.object({ deals: ids, rights: ids, posts: ids, ideas: ids, goals: keys, readings: keys, rates: ids }),
  settings: z.object({ conditions: text(20000), message: text(20000) }).optional(),
});
