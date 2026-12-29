CREATE TABLE locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  name text NOT NULL,
  address text NOT NULL DEFAULT '',
  UNIQUE (company_id, name),
  UNIQUE (company_id, id)
);

INSERT INTO locations (id, company_id, name)
SELECT CASE WHEN id IN ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002')
  THEN ('30000000-0000-4000-8000-00000000000' || right(id::text, 1))::uuid
  ELSE gen_random_uuid() END, id, 'Основная площадка' FROM companies;

ALTER TABLE halls ADD COLUMN location_id uuid;
UPDATE halls h SET location_id = l.id FROM locations l WHERE l.company_id = h.company_id;
UPDATE locations SET name = 'Центр', address = 'Невский проспект, 10'
WHERE company_id IN ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002');
INSERT INTO locations (id, company_id, name, address)
SELECT '30000000-0000-4000-8000-000000000003', id, 'Петроградская', 'Большой проспект П. С., 20'
FROM companies WHERE id = '00000000-0000-4000-8000-000000000001';
UPDATE halls SET location_id = '30000000-0000-4000-8000-000000000003'
WHERE company_id = '00000000-0000-4000-8000-000000000001' AND id::text LIKE '20000000-0000-4000-8000-1%'
  AND right(id::text, 2) > '03';
ALTER TABLE halls ALTER COLUMN location_id SET NOT NULL;
ALTER TABLE halls ADD CONSTRAINT hall_location_company
  FOREIGN KEY (company_id, location_id) REFERENCES locations(company_id, id);

CREATE TABLE promos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id),
  code text NOT NULL,
  percent integer NOT NULL CHECK (percent BETWEEN 1 AND 100),
  active boolean NOT NULL DEFAULT true,
  UNIQUE (company_id, code)
);

ALTER TABLE bookings
  ADD COLUMN discount jsonb,
  ADD COLUMN series_id uuid,
  ADD COLUMN series_size integer NOT NULL DEFAULT 1 CHECK (series_size BETWEEN 1 AND 12),
  ADD COLUMN payment text NOT NULL DEFAULT 'unpaid' CHECK (payment IN ('unpaid', 'paid', 'refunded')),
  ADD CONSTRAINT valid_series CHECK ((series_size = 1) = (series_id IS NULL));

ALTER TABLE bookings DROP CONSTRAINT bookings_total_check;
ALTER TABLE bookings ADD CONSTRAINT bookings_total_check CHECK (total >= 0);
CREATE INDEX bookings_by_series ON bookings (company_id, series_id) WHERE series_id IS NOT NULL;
