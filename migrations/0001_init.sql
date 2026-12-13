-- 0001_init.sql — الجداول الأساسية لسوق دَرْس
-- التشغيل: npx wrangler d1 migrations apply dars-db --remote
-- ملاحظة: كل الأوامر idempotent عشان تتشغّل أكتر من مرة من غير ما تفشل.

PRAGMA foreign_keys = ON;

-- المدرّسين: صف واحد لكل مدرّس، والملفات التوضيحية معلّمة بـ is_example = 1
CREATE TABLE IF NOT EXISTS tutors (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT    NOT NULL UNIQUE,
  name          TEXT    NOT NULL,
  subject       TEXT    NOT NULL,
  city          TEXT    NOT NULL,
  areas         TEXT    NOT NULL DEFAULT '',   -- مناطق مفصولة بفاصلة، للعرض
  price         INTEGER NOT NULL,              -- سعر الحصة بالجنيه
  mode          TEXT    NOT NULL DEFAULT 'في البيت',
  bio           TEXT    NOT NULL DEFAULT '',
  availability  TEXT    NOT NULL DEFAULT '',   -- "السبت ٤–٩ م · الثلاثاء ٤–٩ م"
  whatsapp      TEXT,                          -- رقم المدرّس الحقيقي، NULL للملفات التوضيحية
  is_example    INTEGER NOT NULL DEFAULT 0 CHECK (is_example IN (0,1)),
  status        TEXT    NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden')),
  signup_id     TEXT,                          -- الطلب اللي اتحوّل لملف، لو موجود
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- المستويات في جدول لوحده عشان الفلترة تبقى استعلام حقيقي على فهرس
CREATE TABLE IF NOT EXISTS tutor_levels (
  tutor_id INTEGER NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
  level    TEXT    NOT NULL,
  PRIMARY KEY (tutor_id, level)
);

CREATE INDEX IF NOT EXISTS idx_tutors_status     ON tutors(status, is_example);
CREATE INDEX IF NOT EXISTS idx_tutors_subject    ON tutors(subject);
CREATE INDEX IF NOT EXISTS idx_tutors_city       ON tutors(city);
CREATE INDEX IF NOT EXISTS idx_levels_level      ON tutor_levels(level);

-- طلبات الانضمام: كل طلب صف مستقل، وميتحذفش لما المدرّس يترشح
CREATE TABLE IF NOT EXISTS signups (
  id           TEXT    PRIMARY KEY,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  name         TEXT    NOT NULL,
  phone        TEXT    NOT NULL,               -- واتساب المدرّس، رقم مصري
  subject      TEXT    NOT NULL,
  levels       TEXT    NOT NULL,               -- "إعدادي · ثانوي"
  city         TEXT    NOT NULL,
  areas        TEXT    NOT NULL DEFAULT '',
  price        INTEGER,
  mode         TEXT,
  availability TEXT    NOT NULL DEFAULT '',
  bio          TEXT    NOT NULL DEFAULT '',
  status       TEXT    NOT NULL DEFAULT 'new' CHECK (status IN ('new','approved','rejected')),
  tutor_id     INTEGER REFERENCES tutors(id),
  ip_hash      TEXT,                           -- بصمة مشفّرة للحد من التكرار، مش IP خام
  country      TEXT
);

CREATE INDEX IF NOT EXISTS idx_signups_created ON signups(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_signups_status  ON signups(status);

-- سجل تغييرات بسيط: مين عمل إيه وامتى، من غير بيانات شخصية
CREATE TABLE IF NOT EXISTS audit_log (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  actor   TEXT    NOT NULL,
  action  TEXT    NOT NULL,
  target  TEXT,
  detail  TEXT
);

CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at DESC);
