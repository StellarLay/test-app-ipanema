BEGIN;
INSERT INTO users (phone) VALUES ('+79000000001') ON CONFLICT DO NOTHING;
INSERT INTO companies (id, name, slug) VALUES
  ('00000000-0000-4000-8000-000000000001', 'Ipanema', '10000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002', 'Атмосфера', '10000000-0000-4000-8000-000000000002')
ON CONFLICT DO NOTHING;
INSERT INTO memberships
SELECT u.id, c.id FROM users u CROSS JOIN companies c
WHERE u.phone = '+79000000001' AND c.slug IN ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002')
ON CONFLICT DO NOTHING;
INSERT INTO halls (id, company_id, settings)
SELECT ('20000000-0000-4000-8000-' || right(c.id::text, 1) || lpad(n::text, 11, '0'))::uuid, c.id, jsonb_build_object(
  'name', CASE n WHEN 1 THEN 'Большой зал' WHEN 2 THEN 'Зеркальный' WHEN 3 THEN 'Солнечный'
    ELSE 'Зал ' || lpad(n::text, 2, '0') END,
  'price', 1000 + (n - 1) % 4 * 200,
  'hours', (SELECT jsonb_agg(jsonb_build_object('day', d, 'start', 540, 'end', 1320)) FROM generate_series(1,7) d),
  'rates', '[{"days":[1,2,3,4,5,6,7],"start":1080,"end":1320,"price":1800,"minDuration":30},
             {"days":[1,2,3,4,5,6,7],"start":1080,"end":1320,"price":1600,"minDuration":120}]'::jsonb
)
FROM companies c CROSS JOIN generate_series(1,30) n
WHERE c.slug = '10000000-0000-4000-8000-000000000001'
   OR (c.slug = '10000000-0000-4000-8000-000000000002' AND n <= 3)
ON CONFLICT DO NOTHING;
COMMIT;
