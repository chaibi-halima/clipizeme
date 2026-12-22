-- Vidéo à publier, une par contenu. Le fichier est dans VIDEO_DIR/<user_id>/<post_id>, pas dans la base.
-- Pas de lien vers posts : supprimer un contenu peut s'annuler ; les vidéos orphelines sont retirées plus tard.
CREATE TABLE videos (
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  post_id     uuid NOT NULL,
  name        text NOT NULL,
  type        text NOT NULL,
  size        bigint NOT NULL CHECK (size > 0),
  version     bigint NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, post_id)
);
