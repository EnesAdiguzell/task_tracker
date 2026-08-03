CREATE TABLE tasks (
    -- Kimlik
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),

    -- LTREE için tiresiz UUID etiketi. Path segmenti olarak bunu kullanırız.
    -- Trigger tarafından id'den türetilir; uygulama koduna sızmaz.
    node_key        VARCHAR(32) NOT NULL UNIQUE
                    CHECK (node_key ~ '^[a-f0-9]{32}$'),

    -- Görev alanları
    title           VARCHAR(200) NOT NULL CHECK (length(trim(title)) > 0),
    description     TEXT,
    status          task_status  NOT NULL DEFAULT 'TODO',
    priority        task_priority NOT NULL DEFAULT 'MEDIUM',

    -- Hiyerarşi
    parent_id       UUID         REFERENCES tasks(id) ON DELETE RESTRICT,
    path            LTREE        NOT NULL, -- kök: 'node_key' / alt: 'parent_path.node_key'

    -- İlişkiler
    assignee_id     UUID         REFERENCES users(id) ON DELETE SET NULL,
    created_by      UUID         NOT NULL REFERENCES users(id) ON DELETE RESTRICT,

    -- Kanban ve zaman
    kanban_order    INTEGER      NOT NULL DEFAULT 0,
    due_date        TIMESTAMPTZ,

    -- Soft delete
    archived_at     TIMESTAMPTZ,

    -- Optimistic Concurrency Control
    version         INTEGER      NOT NULL DEFAULT 1 CHECK (version > 0),

    -- Audit
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- Bütünlük: path son segmenti node_key ile eşleşmeli
    CONSTRAINT chk_path_ends_with_node_key
        CHECK (subpath(path, nlevel(path) - 1, 1) = text2ltree(node_key))
);
