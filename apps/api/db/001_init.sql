CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE
);
CREATE TABLE sessions (
  token uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days'
);
CREATE TABLE companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
CREATE TABLE memberships (
  user_id uuid REFERENCES users(id),
  company_id uuid REFERENCES companies(id),
  PRIMARY KEY (user_id, company_id)
);
CREATE TABLE halls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  settings jsonb NOT NULL,
  UNIQUE (company_id, id)
);
CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL,
  hall_id uuid NOT NULL,
  client_id uuid NOT NULL REFERENCES users(id),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  total integer NOT NULL CHECK (total > 0),
  parts jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  CHECK (starts_at < ends_at),
  FOREIGN KEY (company_id, hall_id) REFERENCES halls(company_id, id),
  EXCLUDE USING gist (hall_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
    WHERE (status <> 'cancelled')
);
CREATE INDEX bookings_by_company ON bookings (company_id, starts_at);
CREATE INDEX bookings_by_client ON bookings (client_id, starts_at);
CREATE TABLE requests (
  user_id uuid REFERENCES users(id),
  key uuid,
  payload jsonb NOT NULL,
  response jsonb,
  PRIMARY KEY (user_id, key)
);
CREATE TABLE outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payload jsonb NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  error text
);
CREATE TABLE inbox (id uuid PRIMARY KEY, payload jsonb NOT NULL);
CREATE TABLE crm_bookings (id uuid PRIMARY KEY, version integer NOT NULL, payload jsonb NOT NULL);
