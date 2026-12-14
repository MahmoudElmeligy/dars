import initSql from "../migrations/0001_init.sql";
import seedSql from "../migrations/0002_seed_examples.sql";

const json = (data, init = {}) =>
  new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(init.headers || {}),
    },
  });

const str = (v) => (v == null ? "" : String(v).trim());
const digits = (v) => str(v).replace(/[^\d]/g, "");
const clamp = (v, n) => str(v).slice(0, n);

// رقم موبايل مصري: 010/011/012/015 + 8 أرقام. بيقبل +20 و 0020.
function egyptMobile(raw) {
  let d = digits(raw);
  if (d.startsWith("0020")) d = d.slice(4);
  else if (d.startsWith("20") && d.length === 12) d = d.slice(2);
  return /^01[0125]\d{8}$/.test(d) ? d : null;
}

const parseLevels = (s) => str(s).split("·").map((x) => x.trim()).filter(Boolean);

const parseAvail = (s) => {
  const out = [];
  for (const part of str(s).split("·").map((x) => x.trim()).filter(Boolean)) {
    const i = part.indexOf(" ");
    if (i === -1) out.push({ day: part, time: "" });
    else out.push({ day: part.slice(0, i), time: part.slice(i + 1) });
  }
  return out;
};

function tutorOut(r) {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    subject: r.subject,
    levels: parseLevels(r.levels),
    city: r.city,
    areas: r.areas,
    price: r.price,
    mode: r.mode,
    bio: r.bio,
    availability: parseAvail(r.availability),
    whatsapp: r.whatsapp || null,
    is_example: !!r.is_example,
    status: r.status,
  };
}

const TUTOR_COLS = `t.id, t.slug, t.name, t.subject, t.city, t.areas, t.price, t.mode, t.bio,
  t.availability, t.whatsapp, t.is_example, t.status,
  (SELECT group_concat(l.level, ' · ') FROM tutor_levels l WHERE l.tutor_id = t.id) AS levels`;

/* ----------------------------- حد المعدل ----------------------------- */

async function hashIp(request, env) {
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for") ||
    "0.0.0.0";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.RATE_SALT || "dars"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  return [...new Uint8Array(sig)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// عدّاد في KV: تقريبي بسبب الانتشار اللحظي، ومقصود إنه طبقة أولى مش الحماية الوحيدة.
async function limited(env, bucket, id, max, windowSec) {
  if (!env.RATE) return false;
  const slot = Math.floor(Date.now() / (windowSec * 1000));
  const key = `rl:${bucket}:${id}:${slot}`;
  const cur = Number(await env.RATE.get(key)) || 0;
  if (cur >= max) return true;
  await env.RATE.put(key, String(cur + 1), { expirationTtl: windowSec * 2 });
  return false;
}

/* ------------------------------ الإدارة ------------------------------ */

const enc = new TextEncoder();
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const same = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let o = 0;
  for (let i = 0; i < a.length; i++) o |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return o === 0;
};
function cookie(request, name) {
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return "";
}
async function authed(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const token = cookie(request, "dars_admin");
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return same(sig, await hmac(env.ADMIN_PASSWORD, exp));
}
async function audit(env, actor, action, target, detail = "") {
  await env.DB.prepare(
    "INSERT INTO audit_log (actor, action, target, detail) VALUES (?, ?, ?, ?)"
  ).bind(actor, action, target == null ? null : String(target), clamp(detail, 200)).run();
}

/* -------------------------------- API -------------------------------- */

async function api(request, env, url) {
  const path = url.pathname;
  const method = request.method;
  const sp = url.searchParams;

  /* --- بيانات الفلاتر --- */
  if (path === "/api/meta" && method === "GET") {
    const [subs, cities, counts] = await env.DB.batch([
      env.DB.prepare("SELECT DISTINCT subject AS v FROM tutors WHERE status='published' ORDER BY subject"),
      env.DB.prepare("SELECT DISTINCT city AS v FROM tutors WHERE status='published' ORDER BY city"),
      env.DB.prepare(
        "SELECT (SELECT COUNT(*) FROM tutors WHERE status='published') AS tutors, (SELECT COUNT(*) FROM signups) AS signups"
      ),
    ]);
    return json({
      subjects: subs.results.map((r) => r.v),
      cities: cities.results.map((r) => r.v),
      levels: ["ابتدائي", "إعدادي", "ثانوي", "جامعي"],
      counts: counts.results[0],
    });
  }

  /* --- البحث: كله بـ parameters، مفيش دمج نص من المستخدم في الاستعلام --- */
  if (path === "/api/search" && method === "GET") {
    const subject = str(sp.get("subject"));
    const level = str(sp.get("level"));
    const city = str(sp.get("city"));
    const mode = str(sp.get("mode"));
    const q = str(sp.get("q"));
    const limit = Math.min(Math.max(Number.parseInt(sp.get("limit") || "60", 10) || 60, 1), 100);

    const where = ["t.status = 'published'"];
    const params = [];
    if (subject) { where.push("t.subject = ?"); params.push(subject); }
    if (city) { where.push("t.city = ?"); params.push(city); }
    if (mode) { where.push("t.mode = ?"); params.push(mode); }
    if (level) {
      where.push("EXISTS (SELECT 1 FROM tutor_levels l WHERE l.tutor_id = t.id AND l.level = ?)");
      params.push(level);
    }
    if (q) {
      const like = `%${q}%`;
      where.push("(t.name LIKE ? OR t.subject LIKE ? OR t.city LIKE ? OR t.areas LIKE ? OR t.bio LIKE ?)");
      params.push(like, like, like, like, like);
    }

    const sql = `SELECT ${TUTOR_COLS} FROM tutors t WHERE ${where.join(" AND ")} ORDER BY t.price ASC, t.id ASC LIMIT ?`;
    const { results } = await env.DB.prepare(sql).bind(...params, limit).all();
    return json({ count: results.length, results: results.map(tutorOut) });
  }

  if (path.startsWith("/api/tutor/") && method === "GET") {
    const slug = decodeURIComponent(path.slice("/api/tutor/".length));
    const row = await env.DB.prepare(
      `SELECT ${TUTOR_COLS} FROM tutors t WHERE t.slug = ? AND t.status = 'published'`
    ).bind(slug).first();
    if (!row) return json({ error: "not_found" }, { status: 404 });
    return json(tutorOut(row));
  }

  /* --- فورم الانضمام --- */
  if (path === "/api/signup" && method === "POST") {
    const ipHash = await hashIp(request, env);
    if (await limited(env, "signup", ipHash, 4, 600)) {
      return json({ error: "rate_limited" }, { status: 429 });
    }
    if (await limited(env, "signup-global", "all", 120, 3600)) {
      return json({ error: "rate_limited" }, { status: 429 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "bad_json" }, { status: 400 });
    }
    if (str(body.website)) return json({ ok: true, id: "ok" }); // فخ بوتات

    const levelsAllowed = ["ابتدائي", "إعدادي", "ثانوي", "جامعي"];
    const name = clamp(body.name, 80);
    const phone = egyptMobile(body.phone);
    const subject = clamp(body.subject, 60);
    const levels = Array.isArray(body.levels) ? [...new Set(body.levels.filter((l) => levelsAllowed.includes(l)))] : [];
    const city = str(body.city);
    const areas = clamp(body.areas, 120);
    const price = Number.parseInt(digits(body.price), 10);
    const mode = str(body.mode);
    const availability = clamp(body.availability, 400);
    const bio = clamp(body.bio, 900);

    const errors = {};
    if (name.length < 3) errors.name = "اكتب اسمك كامل";
    if (!phone) errors.phone = "رقم واتساب مش صحيح، اكتبه زي 01012345678";
    if (subject.length < 2) errors.subject = "اكتب المادة اللي بتدرّسها";
    if (!levels.length) errors.levels = "اختار مستوى واحد على الأقل";
    if (!city) errors.city = "اختار المحافظة";
    if (!Number.isFinite(price) || price < 30 || price > 3000) errors.price = "اكتب سعر الحصة بالجنيه، بين 30 و3000";
    if (!["في البيت", "أونلاين", "في البيت أو أونلاين"].includes(mode)) errors.mode = "اختار طريقة الحضور";
    if (bio.length < 20) errors.bio = "اكتب سطرين عن طريقة شرحك (20 حرف على الأقل)";
    if (body.agree !== true) errors.agree = "لازم توافق على الشروط";
    if (Object.keys(errors).length) return json({ error: "validation", errors }, { status: 422 });

    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO signups (id,name,phone,subject,levels,city,areas,price,mode,availability,bio,status,ip_hash,country)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,'new',?,?)`
    )
      .bind(
        id, name, phone, subject, levels.join(" · "), city, areas, price, mode, availability, bio,
        ipHash, str(request.headers.get("cf-ipcountry"))
      )
      .run();

    return json({ ok: true, id });
  }

  /* --- دخول الإدارة --- */
  if (path === "/api/admin/login" && method === "POST") {
    if (!env.ADMIN_PASSWORD) return json({ error: "not_configured" }, { status: 500 });
    let body;
    try { body = await request.json(); } catch { return json({ error: "bad_json" }, { status: 400 }); }
    const ipHash = await hashIp(request, env);
    if (await limited(env, "login", ipHash, 8, 900)) return json({ error: "rate_limited" }, { status: 429 });
    if (!same(str(body.password), env.ADMIN_PASSWORD)) return json({ error: "wrong_password" }, { status: 401 });
    const exp = Date.now() + 12 * 3600 * 1000;
    const token = `${exp}.${await hmac(env.ADMIN_PASSWORD, String(exp))}`;
    return json({ ok: true }, {
      headers: { "set-cookie": `dars_admin=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200` },
    });
  }
  if (path === "/api/admin/logout" && method === "POST") {
    return json({ ok: true }, { headers: { "set-cookie": "dars_admin=; Path=/; Max-Age=0" } });
  }

  /* --- كل ما تحت هنا محمي --- */
  if (path.startsWith("/api/admin/")) {
    if (!(await authed(request, env))) return json({ error: "unauthorized" }, { status: 401 });
  }

  if (path === "/api/admin/signups" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT id,created_at,name,phone,subject,levels,city,areas,price,mode,availability,bio,status,tutor_id
       FROM signups ORDER BY created_at DESC LIMIT 500`
    ).all();
    return json({ count: results.length, rows: results });
  }

  if (path === "/api/admin/signups.csv" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT created_at,name,phone,subject,levels,city,areas,price,mode,availability,bio,status
       FROM signups ORDER BY created_at DESC LIMIT 5000`
    ).all();
    const cols = [
      ["created_at", "التاريخ"], ["name", "الاسم"], ["phone", "الواتساب"], ["subject", "المادة"],
      ["levels", "المستويات"], ["city", "المحافظة"], ["areas", "المناطق"], ["price", "سعر الحصة"],
      ["mode", "طريقة الحضور"], ["availability", "المواعيد"], ["bio", "نبذة"], ["status", "الحالة"],
    ];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = "\uFEFF" + [cols.map(([, l]) => esc(l)).join(",")]
      .concat(results.map((r) => cols.map(([k]) => esc(r[k])).join(",")))
      .join("\r\n");
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="dars-signups-${new Date().toISOString().slice(0, 10)}.csv"`,
        "cache-control": "no-store",
      },
    });
  }

  if (path === "/api/admin/tutors" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT ${TUTOR_COLS}, t.created_at, t.updated_at FROM tutors t ORDER BY t.is_example ASC, t.id DESC LIMIT 500`
    ).all();
    return json({ count: results.length, rows: results });
  }

  // نشر طلب: إدخال مدرّس + مستوياته + تحديث الطلب، في معاملة واحدة (batch = transaction)
  const approve = path.match(/^\/api\/admin\/signups\/([\w-]+)\/approve$/);
  if (approve && method === "POST") {
    const s = await env.DB.prepare("SELECT * FROM signups WHERE id = ?").bind(approve[1]).first();
    if (!s) return json({ error: "not_found" }, { status: 404 });
    if (!s.phone) return json({ error: "no_phone" }, { status: 422 });
    if (s.status === "approved" && s.tutor_id) return json({ ok: true, tutor_id: s.tutor_id });

    const slug = `t-${crypto.randomUUID().slice(0, 8)}`;
    const stmts = [
      env.DB.prepare(
        `INSERT INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status,signup_id)
         VALUES (?,?,?,?,?,?,?,?,?,?,0,'published',?)`
      ).bind(slug, s.name, s.subject, s.city, s.areas || "", s.price || 0, s.mode || "في البيت",
             s.bio || "", s.availability || "", s.phone, s.id),
    ];
    for (const lv of parseLevels(s.levels)) {
      stmts.push(
        env.DB.prepare(
          "INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,? FROM tutors WHERE slug=?"
        ).bind(lv, slug)
      );
    }
    stmts.push(
      env.DB.prepare(
        "UPDATE signups SET status='approved', tutor_id=(SELECT id FROM tutors WHERE slug=?) WHERE id=?"
      ).bind(slug, s.id)
    );
    const res = await env.DB.batch(stmts);
    await audit(env, "admin", "approve_signup", s.id, `tutor ${slug}`);
    const tutorId = res[0].meta?.last_row_id || null;
    return json({ ok: true, slug, tutor_id: tutorId });
  }

  const reject = path.match(/^\/api\/admin\/signups\/([\w-]+)\/reject$/);
  if (reject && method === "POST") {
    await env.DB.prepare("UPDATE signups SET status='rejected' WHERE id=?").bind(reject[1]).run();
    await audit(env, "admin", "reject_signup", reject[1]);
    return json({ ok: true });
  }

  // مسح طلب سبام (مش منشور): صف واحد بس
  const del = path.match(/^\/api\/admin\/signups\/([\w-]+)$/);
  if (del && method === "DELETE") {
    const row = await env.DB.prepare("SELECT status FROM signups WHERE id=?").bind(del[1]).first();
    if (!row) return json({ error: "not_found" }, { status: 404 });
    if (row.status === "approved") return json({ error: "approved_row" }, { status: 409 });
    await env.DB.prepare("DELETE FROM signups WHERE id=?").bind(del[1]).run();
    await audit(env, "admin", "delete_signup", del[1]);
    return json({ ok: true });
  }

  // تعديل جراحي: بيحدّث الأعمدة المبعوتة بس، على الصف ده لوحده
  const tutorPatch = path.match(/^\/api\/admin\/tutors\/(\d+)$/);
  if (tutorPatch && method === "PATCH") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "bad_json" }, { status: 400 }); }
    const allowed = { name: 120, subject: 60, city: 40, areas: 140, availability: 400, bio: 1200 };
    const sets = [];
    const params = [];
    for (const [k, max] of Object.entries(allowed)) {
      if (body[k] != null) { sets.push(`${k} = ?`); params.push(clamp(body[k], max)); }
    }
    if (body.price != null) {
      const p = Number.parseInt(digits(body.price), 10);
      if (!Number.isFinite(p) || p < 0 || p > 10000) return json({ error: "bad_price" }, { status: 422 });
      sets.push("price = ?"); params.push(p);
    }
    if (body.status && ["published", "hidden"].includes(body.status)) {
      sets.push("status = ?"); params.push(body.status);
    }
    if (!sets.length) return json({ error: "nothing_to_update" }, { status: 422 });
    sets.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')");
    const info = await env.DB.prepare(`UPDATE tutors SET ${sets.join(", ")} WHERE id = ?`)
      .bind(...params, Number(tutorPatch[1])).run();
    if (!info.meta?.changes) return json({ error: "not_found" }, { status: 404 });
    await audit(env, "admin", "update_tutor", tutorPatch[1], sets.map((s) => s.split(" ")[0]).join(","));
    return json({ ok: true, changes: info.meta.changes });
  }

  const toggle = path.match(/^\/api\/admin\/tutors\/(\d+)\/toggle$/);
  if (toggle && method === "POST") {
    await env.DB.prepare(
      `UPDATE tutors SET status = CASE status WHEN 'published' THEN 'hidden' ELSE 'published' END,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`
    ).bind(Number(toggle[1])).run();
    await audit(env, "admin", "toggle_tutor", toggle[1]);
    return json({ ok: true });
  }

  // مسح ملف من السوق (سبام أو ملف اتحذف بطلب صاحبه)
  const delTutor = path.match(/^\/api\/admin\/tutors\/(\d+)$/);
  if (delTutor && method === "DELETE") {
    // معاملة واحدة: نفك ربط الطلبات، نمسح المستويات، وبعدها الملف
    await env.DB.batch([
      env.DB.prepare("UPDATE signups SET tutor_id = NULL WHERE tutor_id = ?").bind(Number(delTutor[1])),
      env.DB.prepare("DELETE FROM tutor_levels WHERE tutor_id = ?").bind(Number(delTutor[1])),
      env.DB.prepare("DELETE FROM tutors WHERE id = ?").bind(Number(delTutor[1])),
    ]);
    await audit(env, "admin", "delete_tutor", delTutor[1]);
    return json({ ok: true });
  }

  if (path === "/api/admin/examples/hide" && method === "POST") {
    const info = await env.DB.prepare(
      "UPDATE tutors SET status='hidden', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE is_example = 1 AND status='published'"
    ).run();
    await audit(env, "admin", "hide_examples", "all", String(info.meta?.changes || 0));
    return json({ ok: true, hidden: info.meta?.changes || 0 });
  }

  // مسار الهجرة مقفول في الإنتاج: MIGRATE_ENABLED مش متظبّط هناك، فبيرجع 410 لكل حد.
  // في بيئة staging بس (MIGRATE_ENABLED=1) بيشغّل ملفات الهجرة نفسها اللي في migrations/.
  if (path.startsWith("/api/admin/migrate")) {
    if (env.MIGRATE_ENABLED !== "1") {
      return json({ error: "disabled", detail: "run migrations from the Cloudflare D1 console, or wrangler d1 with a D1-scoped token" }, { status: 410 });
    }
    const run = async (sql) => {
      const stmts = sql
        .replace(/^\s*--.*$/gm, "")
        .split(";")
        .map((x) => x.trim())
        .filter((x) => x && !/^PRAGMA\b/i.test(x));
      for (let i = 0; i < stmts.length; i += 40) {
        await env.DB.batch(stmts.slice(i, i + 40).map((x) => env.DB.prepare(x)));
      }
      return stmts.length;
    };
    const n1 = await run(initSql);
    const n2 = await run(seedSql);
    await audit(env, "admin", "migrate", "schema");
    const t = await env.DB.prepare("SELECT COUNT(*) AS n FROM tutors").first();
    const s2 = await env.DB.prepare("SELECT COUNT(*) AS n FROM signups").first();
    return json({ ok: true, statements: n1 + n2, tutors: t.n, signups: s2.n });
  }

  return json({ error: "not_found" }, { status: 404 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const out = url.pathname.startsWith("/api/")
      ? await (async () => {
          try {
            return await api(request, env, url);
          } catch (err) {
            return json({ error: "server_error", message: String(err && err.message || err).slice(0, 200) }, { status: 500 });
          }
        })()
      : await env.ASSETS.fetch(request);

    // بيئة staging متظبّط عليها STAGING=1: مبتتأرشفش في محركات البحث
    if (env.STAGING === "1") {
      const r = new Response(out.body, out);
      r.headers.set("x-robots-tag", "noindex, nofollow");
      return r;
    }
    return out;
  },
};
