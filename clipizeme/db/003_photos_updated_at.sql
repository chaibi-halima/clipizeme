-- Date du dernier envoi d'une photo : les photos retirées, ou dont le contenu a été supprimé, sont effacées
-- un jour plus tard (le délai laisse le temps d'annuler), comme les vidéos.
ALTER TABLE photos ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
