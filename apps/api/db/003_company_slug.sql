-- Сохраняем старые публичные адреса и выдаём читаемые слаги существующим компаниям.
ALTER TABLE companies RENAME COLUMN slug TO legacy_slug;
ALTER TABLE companies ADD COLUMN slug text UNIQUE;

CREATE FUNCTION company_slug(title text) RETURNS text
LANGUAGE plpgsql IMMUTABLE STRICT AS $$
DECLARE
  value text := lower(title);
BEGIN
  value := replace(replace(replace(replace(value, 'щ', 'shch'), 'ш', 'sh'), 'ч', 'ch'), 'ж', 'zh');
  value := replace(replace(replace(replace(value, 'ц', 'ts'), 'х', 'kh'), 'ю', 'yu'), 'я', 'ya');
  value := translate(value, 'абвгдеёзийклмнопрстуфыэьъ', 'abvgdeezijklmnoprstufye');
  value := trim(both '-' from left(regexp_replace(value, '[^a-z0-9]+', '-', 'g'), 80));
  IF value = '' THEN RETURN 'studio'; END IF;
  IF value = 'setup' OR value ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN 'studio-' || value;
  END IF;
  RETURN value;
END;
$$;

CREATE FUNCTION available_company_slug(title text) RETURNS text
LANGUAGE plpgsql VOLATILE STRICT AS $$
DECLARE
  base text := company_slug(title);
  candidate text := base;
  suffix integer := 1;
BEGIN
  WHILE EXISTS (SELECT 1 FROM companies WHERE slug = candidate) LOOP
    suffix := suffix + 1;
    candidate := base || '-' || suffix;
  END LOOP;
  RETURN candidate;
END;
$$;

DO $$
DECLARE
  item record;
BEGIN
  FOR item IN SELECT id, name FROM companies ORDER BY id LOOP
    UPDATE companies SET slug = available_company_slug(item.name) WHERE id = item.id;
  END LOOP;
END;
$$;
ALTER TABLE companies ALTER COLUMN slug SET NOT NULL;
