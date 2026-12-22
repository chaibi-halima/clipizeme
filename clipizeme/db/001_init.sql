-- Montants en centimes. Chaque ligne appartient à un compte (user_id).
CREATE TABLE users (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  pass_hash   text NOT NULL,
  conditions  text NOT NULL DEFAULT '',
  message     text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_name_key ON users (lower(name));

CREATE TABLE sessions (
  token_hash  text PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE deals (
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id          uuid NOT NULL,
  brand       text NOT NULL,
  stage       smallint NOT NULL CHECK (stage BETWEEN 0 AND 6),
  cash_cents  integer NOT NULL CHECK (cash_cents >= 0),
  gift_cents  integer NOT NULL CHECK (gift_cents >= 0),
  signed      boolean NOT NULL DEFAULT false,
  due_on      date,
  usage_terms text NOT NULL DEFAULT '',
  label       text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE deliverables (
  user_id     uuid NOT NULL,
  deal_id     uuid NOT NULL,
  position    smallint NOT NULL,
  kind        text NOT NULL,
  due_on      date NOT NULL,
  done        boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, deal_id, position),
  FOREIGN KEY (user_id, deal_id) REFERENCES deals ON DELETE CASCADE
);

CREATE TABLE rights (
  user_id       uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id            uuid NOT NULL,
  title         text NOT NULL,
  brand         text NOT NULL,
  network       text NOT NULL CHECK (network IN ('Meta', 'TikTok')),
  starts_on     date NOT NULL,
  ends_on       date NOT NULL,
  last_seen_on  date,
  monthly_cents integer NOT NULL CHECK (monthly_cents >= 0),
  claimed       boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id),
  CHECK (ends_on >= starts_on)
);

CREATE TABLE posts (
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id          uuid NOT NULL,
  title       text NOT NULL,
  platform    text NOT NULL CHECK (platform IN ('TikTok', 'Instagram', 'YouTube', 'Snapchat')),
  format      text NOT NULL,
  pillar      text NOT NULL,
  status      smallint NOT NULL CHECK (status BETWEEN 0 AND 3),
  post_on     date NOT NULL,
  post_time   text NOT NULL DEFAULT '',
  script      text NOT NULL DEFAULT '',
  caption     text NOT NULL DEFAULT '',
  series_id   uuid,
  photo       integer,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);
CREATE INDEX posts_by_day ON posts (user_id, post_on);

CREATE TABLE photos (
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  post_id     uuid NOT NULL,
  data        bytea NOT NULL,
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE ideas (
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id          uuid NOT NULL,
  title       text NOT NULL,
  pillar      text NOT NULL,
  platform    text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE goals (
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id          text NOT NULL,
  target      integer NOT NULL CHECK (target > 0),
  by_on       date NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE readings (
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id          text NOT NULL,
  platform    text NOT NULL,
  read_on     date NOT NULL,
  followers   integer NOT NULL CHECK (followers >= 0),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE rates (
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  id          uuid NOT NULL,
  name        text NOT NULL,
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  position    smallint NOT NULL,
  PRIMARY KEY (user_id, id)
);
