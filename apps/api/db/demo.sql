INSERT INTO users (phone)
SELECT '+790000000' || lpad(n::text, 2, '0') FROM generate_series(1, 10) n
ON CONFLICT DO NOTHING;
INSERT INTO companies (id, name, legacy_slug, slug) VALUES
  ('00000000-0000-4000-8000-000000000001', 'Ipanema', '10000000-0000-4000-8000-000000000001', available_company_slug('Ipanema')),
  ('00000000-0000-4000-8000-000000000002', 'Атмосфера', '10000000-0000-4000-8000-000000000002', available_company_slug('Атмосфера'))
ON CONFLICT DO NOTHING;
INSERT INTO memberships
SELECT u.id, c.id FROM users u CROSS JOIN companies c
WHERE u.phone = '+79000000001' AND c.legacy_slug IN ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002')
ON CONFLICT DO NOTHING;
INSERT INTO locations (id, company_id, name, address)
SELECT ('30000000-0000-4000-8000-00000000000' || right(c.id::text, 1))::uuid, c.id,
       'Центр', 'Невский проспект, 10'
FROM companies c WHERE c.legacy_slug IN ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002')
ON CONFLICT DO NOTHING;
INSERT INTO locations (id, company_id, name, address) VALUES
  ('30000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'Петроградская', 'Большой проспект П. С., 20')
ON CONFLICT DO NOTHING;
INSERT INTO promos (company_id, code, percent) VALUES
  ('00000000-0000-4000-8000-000000000001', 'DANCE10', 10),
  ('00000000-0000-4000-8000-000000000002', 'WELCOME15', 15)
ON CONFLICT DO NOTHING;
INSERT INTO halls (id, company_id, location_id, settings)
SELECT ('20000000-0000-4000-8000-' || right(c.id::text, 1) || lpad(n::text, 11, '0'))::uuid, c.id,
  ('30000000-0000-4000-8000-00000000000' || CASE WHEN n > 3 THEN '3' ELSE right(c.id::text, 1) END)::uuid, jsonb_build_object(
  'name', CASE n WHEN 1 THEN 'Большой зал' WHEN 2 THEN 'Зеркальный' WHEN 3 THEN 'Солнечный'
    WHEN 4 THEN 'Балетный' WHEN 5 THEN 'Лофт' WHEN 6 THEN 'Панорамный'
    ELSE 'Зал ' || lpad(n::text, 2, '0') END,
  'price', 1000 + (n - 1) % 4 * 200,
  'hours', (SELECT jsonb_agg(jsonb_build_object('day', d,
    'start', CASE WHEN n = 2 AND d >= 6 THEN 600 ELSE 540 END,
    'end', CASE WHEN n = 3 THEN 1200 ELSE 1320 END))
    FROM generate_series(1,7) d WHERE n <> 3 OR d <> 7),
  'rates', '[{"days":[1,2,3,4,5,6,7],"start":1080,"end":1320,"price":1800,"minDuration":30},
             {"days":[1,2,3,4,5,6,7],"start":1080,"end":1320,"price":1600,"minDuration":120}]'::jsonb
)
FROM companies c CROSS JOIN generate_series(1,30) n
WHERE c.legacy_slug = '10000000-0000-4000-8000-000000000001'
   OR (c.legacy_slug = '10000000-0000-4000-8000-000000000002' AND n <= 3)
ON CONFLICT DO NOTHING;
