// Photos des contenus (JPEG, dans la table photos).
import { pool } from "./db.ts";
import { HttpError } from "./errors.ts";

export const MAX_PHOTO = 3_000_000;
/** Place pour les photos d'un compte : environ 1 000 photos, une fois réduites par l'app. */
export const PHOTO_QUOTA = 200 * 1024 * 1024;

/** Enregistre ou remplace la photo d'un contenu, dans la limite de place du compte. */
export async function savePhoto(userId: string, postId: string, data: Buffer, quota = PHOTO_QUOTA): Promise<void> {
  if (data[0] !== 0xff || data[1] !== 0xd8) throw new HttpError(400, "Photo JPEG attendue");
  const { rows } = await pool.query<{ used: number }>(
    "SELECT coalesce(sum(octet_length(data)), 0)::float8 AS used FROM photos WHERE user_id=$1 AND post_id<>$2", [userId, postId]);
  if (rows[0]!.used + data.length > quota)
    throw new HttpError(413, `Plus de place pour les photos : ${Math.round(quota / 1024 / 1024)} Mo au plus par compte. Retire d’anciennes photos.`);
  await pool.query(
    `INSERT INTO photos (user_id, post_id, data) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, post_id) DO UPDATE SET data=excluded.data, updated_at=now()`, [userId, postId, data]);
}

/**
 * Efface les photos qui ne servent plus depuis plus d'un jour : retirées de leur contenu (« Retirer la photo »),
 * ou dont le contenu a été supprimé. Le délai laisse le temps d'annuler. Au plus une fois par heure.
 */
let swept = 0;
export async function sweepPhotos(force = false): Promise<number> {
  if (!force && Date.now() - swept < 3600_000) return 0;
  swept = Date.now();
  const { rowCount } = await pool.query(
    `DELETE FROM photos ph WHERE updated_at < now() - interval '1 day'
       AND NOT EXISTS (SELECT 1 FROM posts p WHERE p.user_id=ph.user_id AND p.id=ph.post_id AND p.photo IS NOT NULL)`);
  return rowCount ?? 0;
}
