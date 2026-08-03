-- =====================================================================
-- Refresh Tokens
-- Güvenli refresh token yönetimi:
--   * Ham token'ı ASLA saklamayız; SHA-256 hash'i tutulur.
--   * Token rotation için family_id: aynı oturum zincirindeki tokenlar
--     aynı aileye aittir. Reuse tespit edilirse tüm aile iptal edilebilir.
--   * revoked_at + replaced_by: rotasyon zinciri denetlenebilir.
-- =====================================================================
CREATE TABLE refresh_tokens (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    -- SHA-256 hex digest (64 karakter). Ham token asla saklanmaz.
    token_hash      CHAR(64)    NOT NULL UNIQUE
                    CHECK (token_hash ~ '^[a-f0-9]{64}$'),

    -- Aynı oturumun rotate edilmiş kopyalarını birbirine bağlar.
    family_id       UUID        NOT NULL,

    -- İstemci bağlamı (opsiyonel; audit ve şüpheli aktivite için).
    user_agent      VARCHAR(500),
    ip_address      INET,

    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    replaced_by     UUID        REFERENCES refresh_tokens(id) ON DELETE SET NULL,

    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_refresh_token_expiry CHECK (expires_at > created_at),
    CONSTRAINT chk_refresh_token_revoke CHECK (
        revoked_at IS NULL OR revoked_at >= created_at
    )
);

CREATE INDEX idx_refresh_tokens_user_active
    ON refresh_tokens (user_id)
    WHERE revoked_at IS NULL;

CREATE INDEX idx_refresh_tokens_family
    ON refresh_tokens (family_id);

CREATE INDEX idx_refresh_tokens_expires_at
    ON refresh_tokens (expires_at)
    WHERE revoked_at IS NULL;


-- =====================================================================
-- Audit Logs
-- Tüm domain değişikliklerinin merkezî tarihçesi.
--   * entity_type generic: 'task' ile başlıyoruz, sonra genişleyebilir.
--   * changed_fields: sadece değişen alanların adları (hızlı listeleme).
--   * old_values / new_values: JSONB — sadece değişen alanları içerir
--     (tam satırı iki kez saklamak yerine diff mantığı).
--   * actor_id NULL olabilir: sistem/migration kaynaklı değişikliklerde.
-- =====================================================================
CREATE TYPE audit_operation AS ENUM ('INSERT', 'UPDATE', 'DELETE');

CREATE TABLE audit_logs (
    id              BIGSERIAL   PRIMARY KEY,

    entity_type     VARCHAR(50) NOT NULL,
    entity_id       UUID        NOT NULL,

    operation       audit_operation NOT NULL,
    actor_id        UUID        REFERENCES users(id) ON DELETE SET NULL,

    changed_fields  TEXT[],
    old_values      JSONB,
    new_values      JSONB,

    -- İzlenebilirlik: uygulama katmanı session variable üzerinden
    -- request_id set ederse burada görünür.
    request_id      VARCHAR(64),

    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity
    ON audit_logs (entity_type, entity_id, created_at DESC);

CREATE INDEX idx_audit_logs_actor
    ON audit_logs (actor_id, created_at DESC)
    WHERE actor_id IS NOT NULL;

CREATE INDEX idx_audit_logs_created_at
    ON audit_logs (created_at DESC);

-- JSONB alanlarında değere göre arama için GIN (opsiyonel ama ucuz kazanç).
CREATE INDEX idx_audit_logs_new_values_gin
    ON audit_logs USING GIN (new_values);
