// يبني ملف الهجرة 0002_seed_examples.sql من src/catalog.js
// التشغيل: node tools/gen-seed.mjs
import { writeFileSync } from "node:fs";
import { TUTORS } from "../src/catalog.js";

const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const avail = (a) => a.map((x) => `${x.day} ${x.time}`).join(" · ");

let sql = `-- 0002_seed_examples.sql — ملفات توضيحية (is_example = 1)
-- مولّد من tools/gen-seed.mjs. كل الأوامر idempotent: إعادة التشغيل مش بتكرر الصفوف.
-- لإخفاء الأمثلة كلها مرة واحدة: UPDATE tutors SET status='hidden' WHERE is_example=1;
-- أو من لوحة الإدارة: زر «إخفاء كل الأمثلة».

`;
for (const t of TUTORS) {
  sql += `INSERT OR IGNORE INTO tutors (slug,name,subject,city,areas,price,mode,bio,availability,whatsapp,is_example,status)
VALUES (${q(t.slug)},${q(t.name)},${q(t.subject)},${q(t.city)},${q(t.areas.join("، "))},${t.price},${q(t.mode)},${q(t.bio)},${q(avail(t.availability))},NULL,1,'published');
`;
  for (const lv of t.levels) {
    sql += `INSERT OR IGNORE INTO tutor_levels (tutor_id,level) SELECT id,${q(lv)} FROM tutors WHERE slug=${q(t.slug)};
`;
  }
  sql += `\n`;
}
writeFileSync(new URL("../migrations/0002_seed_examples.sql", import.meta.url), sql);
console.log("wrote 0002_seed_examples.sql", sql.length, "bytes,", TUTORS.length, "tutors");
