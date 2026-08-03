-- LTREE için GIST: ancestor/descendant sorguları (`@>`, `<@`, `~`) için zorunlu.
CREATE INDEX idx_tasks_path_gist   ON tasks USING GIST (path);

-- Eşitlik ve sıralama için BTREE.
CREATE INDEX idx_tasks_path_btree  ON tasks USING BTREE (path);

-- Sık kullanılan filtreler
CREATE INDEX idx_tasks_assignee    ON tasks (assignee_id)
    WHERE assignee_id IS NOT NULL AND archived_at IS NULL;

CREATE INDEX idx_tasks_status_order ON tasks (status, kanban_order)
    WHERE archived_at IS NULL;

CREATE INDEX idx_tasks_parent      ON tasks (parent_id)
    WHERE parent_id IS NOT NULL;

CREATE INDEX idx_tasks_due_date    ON tasks (due_date)
    WHERE due_date IS NOT NULL AND archived_at IS NULL;

-- Kanban sıralamasında versiyon çakışmalarını hızlı bulmak için
CREATE INDEX idx_tasks_id_version  ON tasks (id, version);
