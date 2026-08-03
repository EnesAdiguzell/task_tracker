-- =====================================================================
-- Trigger 1: node_key'i id'den otomatik türet (tireleri kaldır).
-- LTREE label kısıtı gereği tiresiz UUID gerekiyor.
-- =====================================================================
CREATE OR REPLACE FUNCTION tasks_set_node_key()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.node_key IS NULL THEN
        NEW.node_key := replace(NEW.id::text, '-', '');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tasks_set_node_key
BEFORE INSERT ON tasks
FOR EACH ROW EXECUTE FUNCTION tasks_set_node_key();


-- =====================================================================
-- Trigger 2: OCC — her UPDATE'te version'ı otomatik artır, updated_at
-- güncelle. Uygulama katmanı `WHERE version = $expected` ile eski
-- version'ı kontrol eder; 0 satır etkilendiğinde 409 Conflict döner.
-- =====================================================================
CREATE OR REPLACE FUNCTION tasks_bump_version()
RETURNS TRIGGER AS $$
BEGIN
    NEW.version := OLD.version + 1;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tasks_bump_version
BEFORE UPDATE ON tasks
FOR EACH ROW
WHEN (OLD.* IS DISTINCT FROM NEW.*)
EXECUTE FUNCTION tasks_bump_version();


-- =====================================================================
-- Ortak yardımcı: session variable'dan actor_id ve request_id oku.
-- Uygulama katmanı her transaction başında:
--     SET LOCAL app.current_user_id = '<uuid>';
--     SET LOCAL app.request_id     = '<req-id>';
-- çağrısı yapar. Set edilmemişse NULL döner (sistem kaynaklı değişiklik).
-- =====================================================================
CREATE OR REPLACE FUNCTION app_current_actor()
RETURNS UUID AS $$
BEGIN
    RETURN NULLIF(current_setting('app.current_user_id', true), '')::UUID;
EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION app_current_request_id()
RETURNS VARCHAR AS $$
BEGIN
    RETURN NULLIF(current_setting('app.request_id', true), '');
EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;


-- =====================================================================
-- Trigger 3: Audit log yazımı — DB seviyesinde otomatik.
-- Uygulama katmanı audit_logs'a manuel insert atmaz; böylece görev
-- güncellenip audit log yazılmama durumu (kod bug'ı) mümkün değildir.
--
--   * INSERT: new_values = tüm satır, changed_fields = NULL.
--   * UPDATE: sadece gerçekten değişen alanları diff'ler.
--     updated_at ve version alanları her update'te değişse de
--     bunları changed_fields listesinden düşürüyoruz (gürültü azaltma).
--   * DELETE: old_values = tüm satır.
-- =====================================================================
CREATE OR REPLACE FUNCTION tasks_write_audit()
RETURNS TRIGGER AS $$
DECLARE
    v_actor         UUID;
    v_request_id    VARCHAR;
    v_old           JSONB;
    v_new           JSONB;
    v_changed_keys  TEXT[];
    v_old_diff      JSONB;
    v_new_diff      JSONB;
    -- Diff'ten hariç tutulacak "gürültü" alanlar
    c_noise_fields  TEXT[] := ARRAY['updated_at', 'version'];
BEGIN
    v_actor      := app_current_actor();
    v_request_id := app_current_request_id();

    IF TG_OP = 'INSERT' THEN
        INSERT INTO audit_logs (
            entity_type, entity_id, operation, actor_id,
            changed_fields, old_values, new_values, request_id
        )
        VALUES (
            'task', NEW.id, 'INSERT', v_actor,
            NULL, NULL, to_jsonb(NEW), v_request_id
        );
        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        v_old := to_jsonb(OLD);
        v_new := to_jsonb(NEW);

        -- Gerçekten değişen alanları hesapla, gürültü alanlarını ele.
        SELECT array_agg(key ORDER BY key)
          INTO v_changed_keys
        FROM jsonb_each(v_new) AS n(key, value)
        WHERE n.value IS DISTINCT FROM (v_old -> n.key)
          AND NOT (n.key = ANY(c_noise_fields));

        -- Gürültü dışında değişiklik yoksa audit satırı üretme.
        IF v_changed_keys IS NULL OR array_length(v_changed_keys, 1) IS NULL THEN
            RETURN NEW;
        END IF;

        SELECT jsonb_object_agg(k, v_old -> k) INTO v_old_diff
        FROM unnest(v_changed_keys) AS k;

        SELECT jsonb_object_agg(k, v_new -> k) INTO v_new_diff
        FROM unnest(v_changed_keys) AS k;

        INSERT INTO audit_logs (
            entity_type, entity_id, operation, actor_id,
            changed_fields, old_values, new_values, request_id
        )
        VALUES (
            'task', NEW.id, 'UPDATE', v_actor,
            v_changed_keys, v_old_diff, v_new_diff, v_request_id
        );
        RETURN NEW;

    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO audit_logs (
            entity_type, entity_id, operation, actor_id,
            changed_fields, old_values, new_values, request_id
        )
        VALUES (
            'task', OLD.id, 'DELETE', v_actor,
            NULL, to_jsonb(OLD), NULL, v_request_id
        );
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tasks_write_audit
AFTER INSERT OR UPDATE OR DELETE ON tasks
FOR EACH ROW EXECUTE FUNCTION tasks_write_audit();


-- =====================================================================
-- Trigger 4: Değişiklikleri LISTEN/NOTIFY üzerinden yayınla.
-- SSE bridge'i (pg-listener.ts) `task_events` kanalını dinler.
-- Payload küçük tutuluyor; frontend query invalidation için yeterli.
-- =====================================================================
CREATE OR REPLACE FUNCTION tasks_notify_change()
RETURNS TRIGGER AS $$
DECLARE
    payload JSON;
BEGIN
    payload := json_build_object(
        'op',       TG_OP,
        'taskId',   COALESCE(NEW.id, OLD.id),
        'path',     COALESCE(NEW.path, OLD.path)::text,
        'status',   COALESCE(NEW.status, OLD.status),
        'assignee', COALESCE(NEW.assignee_id, OLD.assignee_id),
        'version',  COALESCE(NEW.version, OLD.version),
        'at',       extract(epoch from NOW())
    );
    PERFORM pg_notify('task_events', payload::text);
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tasks_notify
AFTER INSERT OR UPDATE OR DELETE ON tasks
FOR EACH ROW EXECUTE FUNCTION tasks_notify_change();
