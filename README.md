# دَرْس — سوق مدرّسين خصوصيين

موقع عربي (RTL) للبحث عن مدرّس خصوصي بالمادة والمستوى والمحافظة، وملف لكل مدرّس، وفورم انضمام بيتخزن في قاعدة بيانات حقيقية.

**مباشر:** https://dars.awel-shoghlana.workers.dev

## المكدس

- **Cloudflare Workers** — الـ Worker بيخدم الموقع كله: `/api/*` للبيانات، والباقي من الملفات الثابتة (`ASSETS`).
- **D1** (SQLite) — كل بيانات المدرّسين والطلبات. مفيش بيانات أساسية في الكود.
- **KV** — عدّاد حد المعدل بس (`RATE`)، مش سجل بيانات.
- **بدون فريمورك** — HTML + CSS + JS عادي، خطوط عربية مستضافة مع الموقع.

## التشغيل محليًا

```bash
npx wrangler dev
```

محتاج `wrangler.toml` فيه `database_id` بتاع D1 (موجود)، وتوكن Cloudflare في `CLOUDFLARE_API_TOKEN`.

## النشر

```bash
npx wrangler deploy
```

النشر بيغيّر كود الـ Worker بس. **قاعدة البيانات مش بتتمسح مع النشر** لأنها مورد مستقل على Cloudflare.

## قاعدة البيانات والهجرات

الملفات في `migrations/`:

| الملف | إيه فيه |
| --- | --- |
| `0001_init.sql` | `tutors`, `tutor_levels`, `signups`, `audit_log` + الفهارس |
| `0002_seed_examples.sql` | ١٢ ملف توضيحي (`is_example = 1`) |

الطريقة العادية:

```bash
npx wrangler d1 migrations apply dars-db --remote
```

**ملاحظة مهمة:** توكن `awel-deploy` المستخدم في النشر **مش مسموح له بـ D1** (بيرجع Authentication error على `/d1/database`). فـ `wrangler d1 migrations apply` هيفشل لحد ما صلاحية D1:Edit تتضاف للتوكن. الهجرات بتتشغّل دلوقتي من مسار الإدارة اللي تحت.

لو التوكن المستخدم مش مسموح له بـ D1 من الـ CLI، فيه مسار بديل جوه الـ Worker بيشغّل نفس ملفات الهجرة (نفس النص المستورد من `migrations/`):

```bash
curl -X POST https://dars.awel-shoghlana.workers.dev/api/admin/migrate -b cookie.txt
```

كل الأوامر idempotent (`CREATE TABLE IF NOT EXISTS` / `INSERT OR IGNORE`)، فتتشغيلها أكتر من مرة آمن.

### الشكل

- `tutors` — صف لكل مدرّس: `slug` فريد، المادة، المحافظة، المناطق، السعر، طريقة الحضور، النبذة، المواعيد، `whatsapp`، `is_example`، `status` (`published` / `hidden`)، `signup_id`، `created_at`، `updated_at`.
- `tutor_levels` — `(tutor_id, level)`، جدول منفصل عشان فلتر المستوى يبقى استعلام على فهرس.
- `signups` — طلب لكل صف، `status` (`new` / `approved` / `rejected`)، وبيتحفظ حتى بعد النشر.
- `audit_log` — مين عمل إيه وامتى، من غير بيانات شخصية.

### التعديل والكتابة المتوازية

- تعديل مدرّس = `UPDATE tutors SET <الأعمدة المبعوتة بس> WHERE id = ?` — صف واحد، مش إعادة كتابة للمجموعة.
- نشر طلب = `INSERT` للمدرّس + `INSERT` لمستوياته + `UPDATE` للطلب، كلهم في `DB.batch()` واحد = **معاملة واحدة** (يا كلهم يا مفيش).
- SQLite بيقفل الكتابة على مستوى القاعدة، فالكتابات بتتصفّ ورا بعض؛ ومفيش هنا `SELECT ... ثم UPDATE` بيحسب قيمة من قراءة سابقة، فمفيش lost update.

### البحث

`GET /api/search?subject=&level=&city=` بيبني `WHERE` بـ parameters (`?`)، مفيش أي دمج نص من المستخدم في الاستعلام. الفلترة بتحصل في SQL على `tutors` و`tutor_levels`، مش على مصفوفة في الكود.

## لوحة الإدارة

`/admin` — الدخول بكلمة السر (`ADMIN_PASSWORD` كـ Worker secret، مش في الكود ولا في الريبو). الكوكي موقّع HMAC وصالح ١٢ ساعة.

- **الطلبات**: تشوف كل طلب، تنشره (بيتحول لمدرّس حقيقي في نفس المعاملة)، ترفضه، أو تمسحه لو سبام.
- **المدرّسين**: تعديل أي ملف، إخفاء/نشر، وزر **إخفاء كل الأمثلة** مرة واحدة (`UPDATE ... WHERE is_example = 1`).
- **CSV**: `/api/admin/signups.csv` بينزّل كل الطلبات بترميز UTF-8 مع BOM.

```bash
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put RATE_SALT
```

## الحد من الطلبات

- فورم الانضمام: ٤ طلبات لكل IP كل ١٠ دقايق، و١٢٠ طلب في الساعة على مستوى الموقع.
- دخول الإدارة: ٨ محاولات كل ١٥ دقيقة.
- العدّاد في KV (تقريبي بسبب الانتشار اللحظي) + فخ حقل مخفي + تحقق صارم من كل حقل.

## الخصوصية

بناخد الاسم، رقم واتساب، المادة، المستويات، المحافظة والمناطق، سعر الحصة، طريقة الحضور، المواعيد، ونبذة. مفيش صور، ولا بيانات دفع، ولا رقم قومي. بنحفظ `ip_hash` (HMAC مش IP خام) لأغراض الحد من الإساءة بس.

## الصدق في البيانات

- مفيش تقييمات ولا آراء ولا أعداد طلبة — سوق جديد مفيهاش.
- الملفات التوضيحية معلّمة `is_example = 1` وبتظهر بشارة «مثال» على الموقع، ومن غير أرقام تواصل. زر واتساب بيتفتح للملفات الحقيقية بس.
- مفيش دفع على الموقع: الحجز والاتفاق على واتساب.

## الملفات

```
migrations/       هجرات D1
src/worker.js     الـ Worker: /api/* + الإدارة
src/catalog.js    مصدر بيانات الملفات التوضيحية (بيتولّد منه 0002)
tools/gen-seed.mjs  بيولّد 0002_seed_examples.sql من src/catalog.js
public/           الموقع: index.html، assets/app.js، assets/styles.css، fonts/
```
