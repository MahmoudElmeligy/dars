/* دَرْس — واجهة الموقع. مفيش فريمورك: راوتر صغير + قوالب نصية. */

const app = document.getElementById("app");
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = (name, cls = "ic") => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

const digits = (n) => Number(n || 0).toLocaleString("en-US");
const priceLabel = (p) => `${digits(p)} جنيه`;
// جمع عربي صحيح: 1 ملف، 2 ملفين، 3–10 ملفات، 11+ ملف
function filesWord(n) {
  if (n === 0) return "مفيش ملف";
  if (n === 1) return "ملف واحد";
  if (n === 2) return "ملفين";
  if (n >= 3 && n <= 10) return `${digits(n)} ملفات`;
  return `${digits(n)} ملف`;
}

const state = { meta: null, search: null };

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "content-type": "application/json" },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data };
}

function monoTint(seed) {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return ["", " t2", " t3", " t4"][h % 4];
}
function initials(name) {
  const parts = String(name).replace(/[.]/g, "").trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0]).join(" ");
}

/* ------------------------------------------------------------- التمرير */

let revealObs = null;
function reveal() {
  const nodes = app.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    nodes.forEach((n) => n.classList.add("in"));
    return;
  }
  revealObs?.disconnect();
  revealObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          revealObs.unobserve(e.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  nodes.forEach((n) => revealObs.observe(n));
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

/* --------------------------------------------------------------- قوالب */

function tutorCard(t) {
  return `
  <a class="tcard" href="/t/${encodeURIComponent(t.slug)}" data-reveal>
    ${t.is_example ? '<span class="badge-example badge-corner">مثال</span>' : ""}
    <div class="tcard-top">
      <span class="mono${monoTint(t.slug)}" aria-hidden="true">${esc(initials(t.name))}</span>
      <div>
        <div class="tcard-name">${esc(t.name)}</div>
        <div class="tcard-subject">${esc(t.subject)}</div>
      </div>
    </div>
    <div class="tcard-meta">
      <span>${ic("pin")} ${esc(t.city)}${t.areas ? " · " + esc(t.areas) : ""}</span>
      <span>${ic("cap")} ${esc((t.levels || []).join(" · "))}</span>
    </div>
    <div class="tcard-foot">
      <span class="price">${digits(t.price)} <small>جنيه / الحصة</small></span>
      <span class="tcard-go">شوف الملف ${ic("arrow")}</span>
    </div>
  </a>`;
}

function searchForm({ subject = "", level = "", city = "", action = "search" } = {}) {
  const m = state.meta || { subjects: [], levels: [], cities: [] };
  const opt = (list, val) =>
    list.map((x) => `<option value="${esc(x)}"${x === val ? " selected" : ""}>${esc(x)}</option>`).join("");
  return `
  <form class="searchbar" id="search-form" role="search" novalidate>
    <div class="search-grid">
      <div class="field">
        <label for="f-subject">المادة</label>
        <div class="select-wrap">${ic("book")}
          <select id="f-subject" name="subject"><option value="">كل المواد</option>${opt(m.subjects, subject)}</select>
        </div>
      </div>
      <div class="field">
        <label for="f-level">المستوى</label>
        <div class="select-wrap">${ic("user")}
          <select id="f-level" name="level"><option value="">كل المستويات</option>${opt(m.levels, level)}</select>
        </div>
      </div>
      <div class="field">
        <label for="f-city">المحافظة</label>
        <div class="select-wrap">${ic("pin")}
          <select id="f-city" name="city"><option value="">كل المحافظات</option>${opt(m.cities, city)}</select>
        </div>
      </div>
      <button class="btn btn-primary search-submit" type="submit">${ic("search")} دوّر</button>
    </div>
    <p class="search-note">الفلترة بتشتغل على البيانات نفسها: المادة والمستوى والمحافظة.</p>
  </form>`;
}

function bindSearchForm(root) {
  const form = $("#search-form", root);
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const q = new URLSearchParams();
    for (const k of ["subject", "level", "city"]) {
      const v = (fd.get(k) || "").toString().trim();
      if (v) q.set(k, v);
    }
    const qs = q.toString();
    navigate(`/search${qs ? "?" + qs : ""}`);
  });
}

/* ---------------------------------------------------------------- الرئيسية */

async function viewHome() {
  const [featured, meta] = await Promise.all([
    api("/api/search?limit=6"),
    state.meta ? Promise.resolve({ data: state.meta }) : api("/api/meta"),
  ]);
  state.meta = meta.data;
  const rows = (featured.data?.results || []).slice(0, 6);
  const subjects = (state.meta?.subjects || []).slice(0, 8);

  app.innerHTML = `
  <section class="hero">
    <div class="wrap hero-in">
      <span class="eyebrow">${ic("shield")} مدرّسين بملفات واضحة، من غير وسيط</span>
      <h1>لاقي مدرّس خصوصي <span class="hl">لمادتك</span><br>في محافظتك، وفي سعره.</h1>
      <p class="hero-sub">دَرْس بيجمع مدرّسين خصوصيين في مكان واحد. شوف المادة والمستويات والسعر والمواعيد، وكلّم المدرّس على واتساب على طول. إحنا مش بناخد عمولة، والاتفاق بينك وبينه.</p>
      ${searchForm()}
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <div>
          <span class="kicker">ابدأ من المادة</span>
          <h2>أكتر المواد طلبًا</h2>
        </div>
        <a class="section-link" href="/search">كل المدرّسين ${ic("arrow")}</a>
      </div>
      <div class="chips" data-reveal>
        ${subjects
          .map((s) => `<a class="chip" href="/search?subject=${encodeURIComponent(s)}">${esc(s)}</a>`)
          .join("")}
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <div>
          <span class="kicker">ملفات للعرض</span>
          <h2>شكل الملف على الموقع</h2>
          <p>الملفات اللي تحت دي نماذج توضيحية كتبناها عشان تشوف شكل الصفحة. مش مدرّسين حقيقيين، ومفيش أرقام تواصل عليها.</p>
        </div>
        <a class="section-link" href="/search">شوف الكل ${ic("arrow")}</a>
      </div>
      <div class="grid grid-tutors">
        ${rows.map(tutorCard).join("")}
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <div>
          <span class="kicker">الطريقة</span>
          <h2>تلات خطوات من البحث للاتفاق</h2>
        </div>
      </div>
      <div class="steps">
        <div class="step" data-reveal><div class="step-num"></div><h3>دوّر واختار</h3><p>حدّد المادة والمستوى والمحافظة، وقارن بين الملفات بالسعر والمواعيد.</p></div>
        <div class="step" data-reveal><div class="step-num"></div><h3>شوف الملف</h3><p>كل مدرّس له صفحة فيها المواد اللي بيدرّسها، المستويات، المناطق، السعر، وطريقة شرحه.</p></div>
        <div class="step" data-reveal><div class="step-num"></div><h3>كلّم على واتساب</h3><p>تفتح محادثة واتساب مع المدرّس وتتفقوا على أول حصة. الدفع بينكم، مش على الموقع.</p></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="band" data-reveal>
        <div>
          <h2>بتدرّس؟ اعمل ملفك في ٣ دقايق.</h2>
          <p>الملف مجاني، ومفيش عمولة على الحصص. الطلبة بيوصلوك على واتسابك مباشرة.</p>
          <ul class="band-list">
            <li>${ic("check")} تكتب المادة والمستويات والمحافظة والسعر بنفسك</li>
            <li>${ic("check")} إحنا بنراجع الطلب قبل ما ينشر، عشان السوق يفضل نضيف</li>
            <li>${ic("check")} تقدر تطلب تعديل أو إخفاء ملفك في أي وقت</li>
          </ul>
        </div>
        <div class="band-side">
          <a class="btn btn-primary" href="/join">سجّل كمدرّس</a>
          <a class="btn btn-ghost" href="/search">شوف المدرّسين الأول</a>
          <p class="band-fine">من غير بيانات دفع ومن غير صور شخصية.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <div>
          <span class="kicker">أسئلة متكررة</span>
          <h2>قبل ما تبدأ</h2>
        </div>
      </div>
      <div class="faq">
        <details><summary>الموقع بياخد عمولة على الحصة؟</summary><p>لا. دَرْس بيعرض الملفات والطلبة بتتواصل مع المدرّس على واتساب. السعر والدفع اتفاق بين الطالب والمدرّس، ومفيش أي دفع على الموقع في النسخة دي.</p></details>
        <details><summary>الملفات اللي عليها كلمة «مثال» دي مدرّسين حقيقيين؟</summary><p>لا، دي نماذج توضيحية بتوضح شكل الملف. المدرّسين الحقيقيين بيسجلوا من فورم «انضم كمدرّس»، وبعد المراجعة بيظهر ملفهم في البحث.</p></details>
        <details><summary>إزاي أعرف إن المدرّس مناسب لمستوى ابني؟</summary><p>كل ملف فيه المستويات اللي المدرّس بيدرّسها (ابتدائي، إعدادي، ثانوي، جامعي) وطريقة شرحه. أول حصة بتكون فرصة تسأل وتشوف، والاتفاق على الاستمرار بعدها.</p></details>
        <details><summary>أنا مدرّس، إيه البيانات اللي بتاخدوها؟</summary><p>الاسم، رقم واتساب، المادة، المستويات، المحافظة والمناطق، سعر الحصة، المواعيد، ونبذة قصيرة. مفيش صور ولا بيانات دفع ولا رقم قومي.</p></details>
      </div>
    </div>
  </section>`;

  bindSearchForm(app);
  reveal();
}

/* ------------------------------------------------------------------ البحث */

const EMPTY_ART = `<svg class="empty-art" width="120" height="88" viewBox="0 0 120 88" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
  <rect x="14" y="12" width="72" height="62" rx="10"/><path d="M28 30h40M28 42h32M28 54h22"/>
  <circle cx="86" cy="56" r="17" fill="#FBF9F5"/><path d="M98 68l10 10"/></svg>`;

async function viewSearch(params) {
  if (!state.meta) state.meta = (await api("/api/meta")).data;
  const q = new URLSearchParams();
  for (const k of ["subject", "level", "city"]) {
    const v = (params.get(k) || "").trim();
    if (v) q.set(k, v);
  }
  const { data } = await api(`/api/search?${q.toString()}`);
  const rows = data?.results || [];
  const count = data?.count ?? rows.length;
  const active = [...q.keys()];

  app.innerHTML = `
  <div class="wrap page-head">
    <h1>${active.length ? "نتيجة البحث" : "كل المدرّسين"}</h1>
    <p>${
      active.length
        ? `بتدوّر على ${active.map((k) => `<b>${esc(q.get(k))}</b>`).join(" · ")}`
        : "اختار المادة والمستوى والمحافظة، أو سيبهم فاضيين وشوف الكل."
    }</p>
    ${searchForm({ subject: q.get("subject") || "", level: q.get("level") || "", city: q.get("city") || "" })}
  </div>

  <section class="section" style="padding-top:0;border-top:0">
    <div class="wrap">
      <div class="result-count">${ic("sliders")} <b>${filesWord(count)}</b> ${count === 0 ? "مطابق للفلتر المختار" : active.length ? "مطابق للفلتر المختار" : "متاح على الموقع"}</div>
      ${
        rows.length
          ? `<div class="grid grid-tutors">${rows.map(tutorCard).join("")}</div>`
          : `<div class="empty">
               ${EMPTY_ART}
               <h3>مفيش مدرّس بالمواصفات دي لسه</h3>
               <p>جرّب تشيل فلتر واحد أو تغيّر المحافظة. ولو بتدرّس المادة دي، سجّل ملفك وإحنا بنراجعه.</p>
               <div class="chips">
                 ${active
                   .map(
                     (k) =>
                       `<a class="chip" href="/search?${new URLSearchParams(
                         Object.fromEntries([...q.entries()].filter(([kk]) => kk !== k))
                       ).toString()}">شيل ${esc(k === "subject" ? "المادة" : k === "level" ? "المستوى" : "المحافظة")} ${ic("x")}</a>`
                   )
                   .join("")}
                 <a class="chip" href="/search">كل المدرّسين</a>
               </div>
             </div>`
      }
    </div>
  </section>`;
  bindSearchForm(app);
  reveal();
}

// مسار التعديل أو الحذف: رسالة واتساب لمحمود فيها اسم الملف ورابطه
const OWNER_WA = "201206150188";
function reportLink(t) {
  const msg = `عايز أعدّل أو أشيل ملف «${t.name}» (${t.subject} — ${t.city}) على دَرْس:\nhttps://dars.awel-shoghlana.workers.dev/t/${t.slug}`;
  return `https://wa.me/${OWNER_WA}?text=${encodeURIComponent(msg)}`;
}

/* ------------------------------------------------------------- ملف المدرّس */

async function viewTutor(slug) {
  const { data: t, status } = await api(`/api/tutor/${encodeURIComponent(slug)}`);
  if (status === 404 || !t || t.error) {
    app.innerHTML = `<div class="wrap page-head"><h1>الملف مش موجود</h1>
      <p>يمكن الرابط قديم أو الملف اتشال.</p>
      <p style="margin-top:18px"><a class="btn btn-ghost" href="/search">رجوع لكل المدرّسين</a></p></div>`;
    return;
  }

  const wa = t.whatsapp
    ? `https://wa.me/2${esc(t.whatsapp)}?text=${encodeURIComponent(
        `السلام عليكم، شفت ملفك على دَرْس بخصوص ${t.subject}، عايز أعرف مواعيد الحصص.`
      )}`
    : "";

  app.innerHTML = `
  <div class="wrap profile">
    <a class="back" href="/search">${ic("arrow")} رجوع للبحث</a>
    <div class="profile-grid">
      <div class="pcard">
        <div class="phead">
          <span class="mono${monoTint(t.slug)}" aria-hidden="true">${esc(initials(t.name))}</span>
          <div>
            <h1>${esc(t.name)}</h1>
            <div class="sub">${esc(t.subject)} · ${esc(t.city)}</div>
            ${t.is_example ? `<span class="badge-example" style="margin-top:8px">ملف مثال للعرض</span>` : ""}
          </div>
        </div>

        <div class="pmeta">
          <span>${ic("pin")} ${esc(t.city)}${t.areas ? " — " + esc(t.areas) : ""}</span>
          <span>${ic("cap")} ${esc((t.levels || []).join(" · "))}</span>
          <span>${ic("clock")} ${esc(t.mode || "")}</span>
        </div>

        ${t.is_example ? `<div class="notice">${ic("shield")}<div>ده ملف توضيحي عشان تشوف شكل الصفحة، مش مدرّس حقيقي. البيانات مكتوبة كمثال، ومفيش رقم تواصل عليه. الملفات الحقيقية بتيجي من فورم «انضم كمدرّس» بعد المراجعة.</div></div>` : ""}

        <div class="pblock">
          <h2>طريقة الشرح</h2>
          <p>${esc(t.bio)}</p>
        </div>

        <div class="pblock">
          <h2>المواعيد المتاحة</h2>
          <div class="avail">
            ${(t.availability || [])
              .map(
                (a) =>
                  `<div class="avail-row">${ic("cal")}<b>${esc(a.day)}</b><span>${esc(a.time)}</span></div>`
              )
              .join("")}
          </div>
        </div>

        <div class="pblock">
          <h2>المستويات</h2>
          <div class="tags">${(t.levels || []).map((l) => `<span class="tag">${esc(l)}</span>`).join("")}</div>
        </div>
      </div>

      <aside class="bookcard">
        <div class="price-lg">${digits(t.price)} <small>جنيه / الحصة</small></div>
        <p class="booknote">السعر لكل حصة، والاتفاق النهائي بينك وبين المدرّس. الحجز والتواصل على واتساب، ومفيش دفع على الموقع.</p>
        ${
          t.whatsapp
            ? `<a class="btn btn-primary btn-block" href="${wa}" target="_blank" rel="noopener">${ic("chat")} كلّم المدرّس على واتساب</a>`
            : `<button class="btn btn-muted btn-block" disabled>${ic("chat")} ملف مثال — مفيش تواصل</button>
               <p class="hint" style="margin-top:8px">الملفات الحقيقية بس اللي عليها زر واتساب شغال.</p>`
        }
        <a class="btn btn-ghost btn-block" href="/join">أنا مدرّس وعايز ملف زي ده</a>
        ${
          t.whatsapp
            ? `<a class="report-link" href="${reportLink(t)}" target="_blank" rel="noopener">${ic("chat")} بلّغ عن تعديل أو حذف</a>`
            : ""
        }
        <hr>
        <div class="mini-list">
          <div>${ic("check")} مفيش عمولة على الحصص</div>
          <div>${ic("check")} التواصل مباشر مع المدرّس</div>
          <div>${ic("check")} مفيش بيانات دفع على الموقع</div>
        </div>
      </aside>
    </div>
  </div>`;
  scrollTop();
  reveal();
}

/* -------------------------------------------------------------- انضم كمدرّس */

async function viewJoin() {
  if (!state.meta) state.meta = (await api("/api/meta")).data;
  const m = state.meta || { subjects: [], levels: [], cities: [] };

  app.innerHTML = `
  <div class="wrap page-head">
    <h1>انضم كمدرّس</h1>
    <p>املا البيانات دي، وإحنا بنراجعها قبل النشر. الملف مجاني ومفيش عمولة، والطلبة بيوصلوك على واتسابك.</p>
  </div>
  <section class="section" style="padding-top:26px;border-top:0">
    <div class="wrap">
      <form class="form-card" id="join-form" novalidate>
        <div class="publish-panel">
          <h2 class="publish-title">${ic("shield")} قبل ما تكتب: إيه اللي هيظهر لكل الناس</h2>
          <div class="publish-cols">
            <div>
              <h3>هيظهر في ملفك العام</h3>
              <ul>
                <li>الاسم اللي هتكتبه هنا</li>
                <li>رقم الواتساب، كزر تواصل — أي حد يقدر يفتح محادثة معاك</li>
                <li>المادة، المستويات، المحافظة والمناطق</li>
                <li>سعر الحصة، طريقة الحضور، المواعيد، والنبذة</li>
              </ul>
            </div>
            <div>
              <h3>مش هيظهر</h3>
              <ul>
                <li>وقت إرسال الطلب وبلد الاتصال وبصمة مشفّرة للـ IP (للحد من السبام)</li>
                <li>مفيش صور، ولا إيميل، ولا بيانات دفع — إحنا مش بنطلبهم أصلاً</li>
              </ul>
            </div>
          </div>
          <label class="check publish-check">
            <input type="checkbox" id="j-agree" name="agree" required>
            قرأت اللي فوق، وموافق إن البيانات دي تتنشر في ملفي العام على دَرْس
          </label>
          <div class="err" data-err="agree"></div>
        </div>

        <div class="form-grid">
          <div class="form-row">
            <label for="j-name">الاسم</label>
            <input id="j-name" name="name" type="text" autocomplete="name" placeholder="مثال: أحمد محمود" required>
            <div class="err" data-err="name"></div>
          </div>
          <div class="form-row">
            <label for="j-phone">رقم الواتساب</label>
            <input id="j-phone" name="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" placeholder="01012345678" required>
            <div class="err" data-err="phone"></div>
          </div>
          <div class="form-row">
            <label for="j-subject">المادة</label>
            <input id="j-subject" name="subject" type="text" list="subjects-list" placeholder="رياضيات، فيزياء، إنجليزي…" required>
            <datalist id="subjects-list">${m.subjects.map((s) => `<option value="${esc(s)}"></option>`).join("")}</datalist>
            <div class="err" data-err="subject"></div>
          </div>
          <div class="form-row">
            <label for="j-city">المحافظة</label>
            <div class="select-wrap">${ic("pin")}
              <select id="j-city" name="city" required>
                <option value="">اختار المحافظة</option>
                ${m.cities.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
              </select>
            </div>
            <div class="err" data-err="city"></div>
          </div>
          <div class="form-row span2">
            <label>المستويات اللي بتدرّسها</label>
            <div class="checks">
              ${m.levels
                .map(
                  (l) =>
                    `<label class="check"><input type="checkbox" name="levels" value="${esc(l)}"> ${esc(l)}</label>`
                )
                .join("")}
            </div>
            <div class="err" data-err="levels"></div>
          </div>
          <div class="form-row">
            <label for="j-areas">المناطق</label>
            <input id="j-areas" name="areas" type="text" placeholder="مدينة نصر، مصر الجديدة">
            <div class="hint">المناطق اللي تقدر توصلها، مفصولة بفاصلة.</div>
          </div>
          <div class="form-row">
            <label for="j-price">سعر الحصة (جنيه)</label>
            <input id="j-price" name="price" type="number" min="30" max="3000" step="10" inputmode="numeric" placeholder="250" required>
            <div class="err" data-err="price"></div>
          </div>
          <div class="form-row">
            <label for="j-mode">طريقة الحضور</label>
            <div class="select-wrap">${ic("clock")}
              <select id="j-mode" name="mode">
                <option>في البيت</option>
                <option>أونلاين</option>
                <option>في البيت أو أونلاين</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <label for="j-avail">المواعيد المتاحة</label>
            <input id="j-avail" name="availability" type="text" placeholder="السبت والثلاثاء ٤–٩ م">
          </div>
          <div class="form-row span2">
            <label for="j-bio">نبذة عن طريقة شرحك</label>
            <textarea id="j-bio" name="bio" placeholder="سطرين عن طريقة شرحك، والمواد اللي بتركّز عليها، وإزاي بتتابع الواجب." required></textarea>
            <div class="hint">من غير مبالغة ومن غير وعود درجات. الوصف الواضح بيجيب طلبة أكتر.</div>
            <div class="err" data-err="bio"></div>
          </div>
          <div class="hp" aria-hidden="true"><label>موقعك<input name="website" type="text" tabindex="-1" autocomplete="off"></label></div>
        </div>
        <div class="form-foot">
          <button class="btn btn-primary" type="submit" id="join-submit">ابعت الطلب</button>
          <p class="fine">بناخد الاسم ورقم الواتساب والمادة والمستويات والمحافظة والسعر والمواعيد والنبذة. مفيش صور ولا بيانات دفع.</p>
        </div>
      </form>
    </div>
  </section>`;

  const form = $("#join-form", app);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#join-submit", form);
    const fd = new FormData(form);
    const body = {
      name: fd.get("name"),
      phone: fd.get("phone"),
      subject: fd.get("subject"),
      city: fd.get("city"),
      areas: fd.get("areas"),
      price: fd.get("price"),
      mode: fd.get("mode"),
      availability: fd.get("availability"),
      bio: fd.get("bio"),
      levels: fd.getAll("levels"),
      agree: fd.get("agree") === "on",
      website: fd.get("website"),
    };
    form.querySelectorAll(".err").forEach((el) => (el.textContent = ""));
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    btn.disabled = true;
    btn.textContent = "بنبعت…";
    const { ok, data, status } = await api("/api/signup", { method: "POST", body });
    btn.disabled = false;
    btn.textContent = "ابعت الطلب";

    if (ok && data?.ok) {
      app.innerHTML = `
      <div class="wrap page-head"><h1>وصلنا طلبك</h1></div>
      <section class="section" style="padding-top:20px;border-top:0"><div class="wrap">
        <div class="success">
          <span class="ok">${ic("check")}</span>
          <h2>تمام، طلبك محفوظ</h2>
          <p>بنراجع الطلبات قبل النشر. أول ما ملفك ينشر، هتلاقيه في البحث، والطلبة هيكلموك على واتساب اللي كتبته.</p>
          <p>بعد النشر، لو حبيت تعدّل حاجة أو تشيل ملفك: افتح صفحتك على الموقع واضغط <b>«بلّغ عن تعديل أو حذف»</b>، وهتلاقيها تحت زر الواتساب. الرسالة بتوصل لمحمود مباشرة، وبننفّذ الطلب من لوحة الإدارة.</p>
          <p class="hint">قبل النشر تقدر تبعت أي تعديل على نفس رقم الواتساب اللي سجلت بيه.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">
            <a class="btn btn-ghost" href="/search">شوف المدرّسين</a>
            <a class="btn btn-primary" href="/join">سجّل مدرّس تاني</a>
          </div>
        </div>
      </div></section>`;
      scrollTop();
      return;
    }

    if (status === 429) {
      const err = document.createElement("div");
      err.className = "notice";
      err.innerHTML = `${ic("shield")}<div>بعت طلبات كتير في وقت قصير. استنى شوية وحاول تاني.</div>`;
      form.prepend(err);
      return;
    }
    const errors = data?.errors || {};
    for (const [k, msg] of Object.entries(errors)) {
      const slot = form.querySelector(`[data-err="${k}"]`);
      if (slot) slot.textContent = msg;
      const field = form.querySelector(`[name="${k}"]`);
      if (field) field.setAttribute("aria-invalid", "true");
    }
    const first = form.querySelector("[aria-invalid]");
    first?.focus();
    first?.scrollIntoView({ block: "center", behavior: "smooth" });
  });
  scrollTop();
}

/* ------------------------------------------------------------------ الإدارة */

const admin = { tab: "signups", edit: null, data: null };

async function viewAdmin() {
  const me = await api("/api/admin/signups");
  if (me.status === 401) return adminLogin();

  const [signups, tutors] = await Promise.all([api("/api/admin/signups"), api("/api/admin/tutors")]);
  const sRows = signups.data?.rows || [];
  const tRows = tutors.data?.rows || [];
  admin.data = { sRows, tRows };

  app.innerHTML = `
  <div class="wrap admin-shell">
    <div class="admin-head">
      <div>
        <h1>لوحة إدارة دَرْس</h1>
        <p class="admin-note">الطلبات اللي بتيجي من الفورم، والملفات المنشورة. كل تعديل بيتحفظ في صف واحد بس.</p>
        <p class="admin-note">ملاحظة للنشر: توكن awel-deploy مش مسموح له بـ D1، فالهجرات بتتشغّل من <code>POST /api/admin/migrate</code> مش من wrangler d1.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn btn-ghost btn-sm" href="/api/admin/signups.csv" download>نزّل الطلبات CSV</a>
        <button class="btn btn-ghost btn-sm" id="logout">خروج</button>
      </div>
    </div>

    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-tab="signups" aria-selected="${admin.tab === "signups"}">الطلبات (${sRows.length})</button>
      <button class="tab" role="tab" data-tab="tutors" aria-selected="${admin.tab === "tutors"}">المدرّسين (${tRows.length})</button>
    </div>

    ${admin.tab === "signups" ? signupsTable(sRows) : tutorsTable(tRows)}
  </div>`;

  $("#logout", app)?.addEventListener("click", async () => {
    await api("/api/admin/logout", { method: "POST" });
    navigate("/admin");
  });
  app.querySelectorAll("[data-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      admin.tab = b.dataset.tab;
      admin.edit = null;
      viewAdmin();
    })
  );
  bindAdminActions();
  reveal();
}

function adminLogin() {
  app.innerHTML = `
  <div class="wrap page-head"><h1>لوحة الإدارة</h1><p>الصفحة دي لمحمود بس. الدخول بكلمة السر.</p></div>
  <section class="section" style="padding-top:24px;border-top:0"><div class="wrap">
    <form class="form-card" id="login-form" style="max-width:420px">
      <div class="form-row">
        <label for="a-pass">كلمة السر</label>
        <input id="a-pass" name="password" type="password" autocomplete="current-password" required>
        <div class="err" data-err="password"></div>
      </div>
      <div class="form-foot"><button class="btn btn-primary" type="submit">دخول</button></div>
    </form>
  </div></section>`;
  $("#login-form", app).addEventListener("submit", async (e) => {
    e.preventDefault();
    const pw = new FormData(e.target).get("password");
    const { ok } = await api("/api/admin/login", { method: "POST", body: { password: pw } });
    if (ok) viewAdmin();
    else $('[data-err="password"]', app).textContent = "كلمة السر غلط.";
  });
  scrollTop();
}

function signupsTable(rows) {
  if (!rows.length) return `<div class="empty"><h3>مفيش طلبات لسه</h3><p>كل طلب جديد من فورم «انضم كمدرّس» هيظهر هنا.</p></div>`;
  return `<div class="table-scroll"><table class="admin-table">
    <thead><tr><th>التاريخ</th><th>الاسم</th><th>الواتساب</th><th>المادة</th><th>المستويات</th><th>المحافظة</th><th>السعر</th><th>الحالة</th><th></th></tr></thead>
    <tbody>${rows
      .map(
        (r) => `<tr>
      <td style="white-space:nowrap">${esc((r.created_at || "").slice(0, 10))}</td>
      <td>${esc(r.name)}</td>
      <td dir="ltr" style="text-align:left">${esc(r.phone)}</td>
      <td>${esc(r.subject)}</td>
      <td>${esc(r.levels)}</td>
      <td>${esc(r.city)}</td>
      <td>${r.price ? digits(r.price) : "—"}</td>
      <td><span class="status-pill ${esc(r.status)}">${r.status === "new" ? "جديد" : r.status === "approved" ? "منشور" : "مرفوض"}</span></td>
      <td><div class="row-actions">
        ${r.status !== "approved" ? `<button class="btn btn-soft" data-approve="${esc(r.id)}">انشر</button>` : ""}
        ${r.status !== "rejected" ? `<button class="btn btn-ghost" data-reject="${esc(r.id)}">ارفض</button>` : ""}
      </div></td>
    </tr>`
      )
      .join("")}</tbody></table></div>`;
}

function tutorsTable(rows) {
  const edit = admin.edit ? rows.find((r) => String(r.id) === String(admin.edit)) : null;
  const examples = rows.filter((r) => r.is_example).length;
  return `
  ${edit ? tutorEditPanel(edit) : ""}
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
    ${examples ? `<button class="btn btn-ghost btn-sm" id="hide-examples">إخفاء كل الأمثلة (${examples})</button>` : ""}
  </div>
  <div class="table-scroll"><table class="admin-table">
    <thead><tr><th>#</th><th>الاسم</th><th>المادة</th><th>المحافظة</th><th>السعر</th><th>نوع</th><th>الحالة</th><th></th></tr></thead>
    <tbody>${rows
      .map(
        (r) => `<tr>
      <td>${r.id}</td>
      <td>${esc(r.name)}</td>
      <td>${esc(r.subject)}</td>
      <td>${esc(r.city)}</td>
      <td>${digits(r.price)}</td>
      <td>${r.is_example ? '<span class="status-pill new">مثال</span>' : '<span class="status-pill published">حقيقي</span>'}</td>
      <td><span class="status-pill ${esc(r.status)}">${r.status === "published" ? "منشور" : "مخفي"}</span></td>
      <td><div class="row-actions">
        <button class="btn btn-ghost" data-edit="${r.id}">تعديل</button>
        <button class="btn btn-ghost" data-toggle="${r.id}">${r.status === "published" ? "اخفي" : "انشر"}</button>
      </div></td>
    </tr>`
      )
      .join("")}</tbody></table></div>`;
}

function tutorEditPanel(t) {
  return `
  <form class="form-card" id="edit-form" style="max-width:100%;margin-bottom:18px">
    <div class="form-grid">
      <div class="form-row"><label>الاسم</label><input name="name" value="${esc(t.name)}"></div>
      <div class="form-row"><label>المادة</label><input name="subject" value="${esc(t.subject)}"></div>
      <div class="form-row"><label>المحافظة</label><input name="city" value="${esc(t.city)}"></div>
      <div class="form-row"><label>المناطق</label><input name="areas" value="${esc(t.areas || "")}"></div>
      <div class="form-row"><label>السعر</label><input name="price" type="number" value="${t.price}"></div>
      <div class="form-row"><label>المواعيد</label><input name="availability" value="${esc(t.availability || "")}"></div>
      <div class="form-row span2"><label>نبذة</label><textarea name="bio">${esc(t.bio || "")}</textarea></div>
    </div>
    <div class="form-foot">
      <button class="btn btn-primary" type="submit">احفظ التعديل</button>
      <button class="btn btn-ghost" type="button" id="cancel-edit">إلغاء</button>
      <span class="hint">التعديل بيمس صف المدرّس ده بس.</span>
    </div>
  </form>`;
}

function bindAdminActions() {
  const flash = (msg) => {
    const el = document.createElement("div");
    el.className = "notice";
    el.innerHTML = `${ic("check")}<div>${esc(msg)}</div>`;
    $(".admin-shell", app).prepend(el);
  };

  app.querySelectorAll("[data-approve]").forEach((b) =>
    b.addEventListener("click", async () => {
      b.disabled = true;
      const { ok, data } = await api(`/api/admin/signups/${b.dataset.approve}/approve`, { method: "POST" });
      if (ok) {
        flash("اتنشر الملف");
        viewAdmin();
      } else {
        b.disabled = false;
        flash(data?.error === "no_phone" ? "الطلب ناقصه رقم واتساب" : "مش عارف أنشر الطلب ده");
      }
    })
  );
  app.querySelectorAll("[data-reject]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm("ترفض الطلب ده؟")) return;
      await api(`/api/admin/signups/${b.dataset.reject}/reject`, { method: "POST" });
      viewAdmin();
    })
  );
  app.querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => {
      admin.edit = b.dataset.edit;
      viewAdmin();
    })
  );
  app.querySelectorAll("[data-toggle]").forEach((b) =>
    b.addEventListener("click", async () => {
      await api(`/api/admin/tutors/${b.dataset.toggle}/toggle`, { method: "POST" });
      viewAdmin();
    })
  );
  $("#hide-examples", app)?.addEventListener("click", async () => {
    if (!confirm("هيتم إخفاء كل الملفات التوضيحية مرة واحدة. الملفات الحقيقية مش هتتأثر. تكمل؟")) return;
    await api("/api/admin/examples/hide", { method: "POST" });
    viewAdmin();
  });
  $("#cancel-edit", app)?.addEventListener("click", () => {
    admin.edit = null;
    viewAdmin();
  });
  $("#edit-form", app)?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = Object.fromEntries(fd.entries());
    body.price = Number(body.price);
    const { ok } = await api(`/api/admin/tutors/${admin.edit}`, { method: "PATCH", body });
    if (ok) {
      admin.edit = null;
      viewAdmin();
    }
  });
}

/* ------------------------------------------------------------- راوتر وبوت */

function notFound() {
  app.innerHTML = `<div class="wrap page-head"><h1>الصفحة مش موجودة</h1>
    <p>يمكن الرابط قديم. جرّب من الأول.</p>
    <p style="margin-top:18px"><a class="btn btn-primary" href="/">الصفحة الرئيسية</a></p></div>`;
}

const routes = [
  [/^\/$/, () => viewHome()],
  [/^\/search\/?$/, () => viewSearch(new URLSearchParams(location.search))],
  [/^\/t\/([^/]+)\/?$/, (m) => viewTutor(decodeURIComponent(m[1]))],
  [/^\/join\/?$/, () => viewJoin()],
  [/^\/admin\/?$/, () => viewAdmin()],
];

async function render() {
  const path = location.pathname;
  for (const [re, fn] of routes) {
    const m = path.match(re);
    if (m) {
      app.innerHTML = `<div class="wrap" style="padding-block:60px;color:var(--ink-3)">بنحمّل…</div>`;
      try {
        await fn(m);
      } catch {
        notFound();
      }
      return;
    }
  }
  notFound();
}

function navigate(url, { replace = false } = {}) {
  if (replace) history.replaceState({}, "", url);
  else history.pushState({}, "", url);
  render();
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a) return;
  const href = a.getAttribute("href");
  if (!href || !href.startsWith("/") || a.target === "_blank" || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  navigate(href);
  scrollTop();
});

window.addEventListener("popstate", render);

api("/api/meta").then((r) => {
  state.meta = r.data;
  render();
});
