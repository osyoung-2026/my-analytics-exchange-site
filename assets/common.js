/* =====================================================================
   정기 업무 분석 환경 — 공통 스크립트 (전역 EA 하나)
   페이지는 EA.boot(page, render)만 부르고, 화면은 EA.ui · EA.charts 부품으로만 그린다.
   숫자는 스냅샷(site/data/snapshot_<cycle>.json)에서만 온다. 화면은 통계를 다시 세지 않는다.
   ===================================================================== */
(function () {
  "use strict";
  const EA = (window.EA = {});

  /* ---------- 1. 설정 — 파일 이름은 여기서만 바꾼다 ---------- */
  EA.config = {
    SNAPSHOT_FILES: { weekly: "data/snapshot_weekly.json", monthly: "data/snapshot_monthly.json" },
    VERIFY_FILES: { weekly: "data/verify_weekly.json", monthly: "data/verify_monthly.json" },     // tools/publish_site.py 가 옮긴다
    REPORT_FILES: { weekly: "data/report_weekly.json", monthly: "data/report_monthly.json" },     // pipeline/report.py 가 쓴다(AI 요약 · 담당자 코멘트)
    PERIODS: { weekly: "주간", monthly: "월간" },
  };

  EA.PAGES = [
    { group: "전망", items: [
      { id: "review", href: "review.html", label: "주간 리뷰", icon: "doc" },
      { id: "pace", href: "pace.html", label: "목표 페이스", icon: "target" },
      { id: "schedule", href: "schedule.html", label: "일정과 영향", icon: "run" },
      { id: "plan", href: "plan.html", label: "이슈와 대응안", icon: "flask" } ] },
    { group: "보기", items: [
      { id: "index", href: "index.html", label: "개요", icon: "grid" },
      { id: "change", href: "change.html", label: "변화 판정", icon: "scale" },
      { id: "segments", href: "segments.html", label: "기여도 분석", icon: "split" },
      { id: "experiments", href: "experiments.html", label: "실험 현황", icon: "flask" } ] },
    { group: "점검", items: [
      { id: "quality", href: "quality.html", label: "데이터 품질", icon: "shield" },
      { id: "trends", href: "trends.html", label: "추이", icon: "trend" } ] },
    { group: "정의", items: [
      { id: "definitions", href: "definitions.html", label: "지표 정의 · 계보", icon: "book" } ] },
    { group: "보고서", items: [
      { id: "report", href: "report.html", label: "보고서(A4)", icon: "doc" } ] },
  ];

  /* ---------- 2. 작은 도구 ---------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  EA.esc = esc;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장소가 막혀도 화면은 그린다 */ } },
  };
  EA.$ = (sel, root) => (root || document).querySelector(sel);
  EA.html = (el, markup) => { const t = typeof el === "string" ? EA.$(el) : el; if (t) t.innerHTML = markup; return t; };
  EA.isPrint = () => document.documentElement.classList.contains("is-print") || window.matchMedia("print").matches;
  EA.base = (p) => String(p || "").split("/").pop();
  const isNum = (v) => typeof v === "number" && isFinite(v);

  /* ---------- 3. 아이콘(16px 선 아이콘, currentColor) ---------- */
  const P = {
    real: '<circle cx="8" cy="8" r="7" fill="currentColor" stroke="none" opacity=".18"/><path d="M4.8 8.3l2.2 2.1 4.3-4.6"/>',
    noise: '<path d="M2 6.2c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 2.2-1 3-.4M2 10.2c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 2.2-1 3-.4"/>',
    hold: '<circle cx="8" cy="8" r="6.3"/><path d="M6.4 5.6v4.8M9.6 5.6v4.8"/>',
    pass: '<path d="M3.5 8.4l3 2.9 6-6.6"/>',
    fail: '<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>',
    skip: '<path d="M3 8h10"/>',
    flag: '<path d="M4 14V2.5M4 3h7.5l-1.6 2.7L11.5 8.4H4"/>',
    warn: '<path d="M8 1.8l6.6 11.7H1.4z"/><path d="M8 6.3v3.4M8 11.6v.1"/>',
    gate: '<path d="M8 1.5l5.5 2v4.2c0 3.4-2.4 5.8-5.5 6.8-3.1-1-5.5-3.4-5.5-6.8V3.5z"/><path d="M6 6.2l4 4M10 6.2l-4 4"/>',
    info: '<circle cx="8" cy="8" r="6.3"/><path d="M8 7.3v3.8M8 5v.1"/>',
    sun: '<circle cx="8" cy="8" r="3"/><path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3 3l1.1 1.1M11.9 11.9L13 13M3 13l1.1-1.1M11.9 4.1L13 3"/>',
    moon: '<path d="M13.5 9.6A5.8 5.8 0 0 1 6.4 2.5a5.8 5.8 0 1 0 7.1 7.1z"/>',
    empty: '<path d="M2 9.5l2-6h8l2 6v3.5H2z"/><path d="M2 9.5h3.5l1 1.5h3l1-1.5H14"/>',
    grid: '<rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/>',
    scale: '<path d="M8 2v12M4 14h8M2.5 5h11M2.5 5L1 9a1.8 1.8 0 0 0 3 0zM13.5 5L12 9a1.8 1.8 0 0 0 3 0z"/>',
    split: '<path d="M2 3h4l4 5h4M10 8l-4 5H2M12 6l2 2-2 2"/>',
    flask: '<path d="M6 1.8h4M6.6 2v4.2L2.6 13a1 1 0 0 0 .9 1.3h9a1 1 0 0 0 .9-1.3L9.4 6.2V2M4.4 10h7.2"/>',
    shield: '<path d="M8 1.5l5.5 2v4.2c0 3.4-2.4 5.8-5.5 6.8-3.1-1-5.5-3.4-5.5-6.8V3.5z"/><path d="M5.6 8.1l1.7 1.7 3.2-3.4"/>',
    trend: '<path d="M1.5 12.5l4-4.5 3 2.5 6-7"/><path d="M10.5 3.5h4v4"/>',
    book: '<path d="M2 3.2C3.8 2.4 6 2.4 8 3.6c2-1.2 4.2-1.2 6-.4v10c-1.8-.8-4-.8-6 .4-2-1.2-4.2-1.2-6-.4z"/><path d="M8 3.6v10"/>',
    doc: '<path d="M4 1.5h5.5L13 5v9.5H4z"/><path d="M9.5 1.5V5H13M6 8.5h5M6 11h5"/>',
    run: '<circle cx="8" cy="8" r="6.3"/><path d="M8 4.5V8l2.5 1.5"/>',
    target: '<circle cx="8" cy="8" r="6.3"/><circle cx="8" cy="8" r="3.1"/><path d="M8 8l4.8-4.8"/>',
    arrow: '<path d="M1 6h19M16 2l4 4-4 4"/>',
    logo: '<path d="M2 13.5h12"/><path d="M3.5 11V7.5M6.5 11V4.5M9.5 11V6M12.5 11V2.5"/>',
  };
  EA.icon = (name, cls) => {
    if (name === "arrow") return `<svg class="${cls || ""}" viewBox="0 0 22 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P.arrow}</svg>`;
    return `<svg class="${cls || ""}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}</svg>`;
  };

  /* ---------- 4. 서식(한국어) ---------- */
  const MINUS = "−";
  const nf = (d) => new Intl.NumberFormat("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const F = (EA.fmt = {});
  /** 단위별 소수 자릿수: 비율(%)은 둘째 자리, 개수 · 금액은 정수 — 스냅샷 facts 문장과 같다 */
  F.dec = (unit) => (unit === "%" ? 2 : 0);
  F.num = (v, d = 0) => (!isNum(v) ? "—" : nf(d).format(v).replace("-", MINUS));
  F.signed = (v, d = 0) => (!isNum(v) ? "—" : (v > 0 ? "+" : v < 0 ? MINUS : "±") + nf(d).format(Math.abs(v)));
  F.value = (v, unit, d) => (!isNum(v) ? "—" : F.num(v, d == null ? F.dec(unit) : d) + (unit || ""));
  /** 평균 같은 참고값: 개수는 소수 첫째 자리까지 */
  F.mean = (v, unit) => F.value(v, unit, unit === "%" ? 2 : unit === "원" ? 0 : 1);
  F.pct = (v, d = 1) => F.signed(v, d) + "%";
  F.pp = (v, d = 2) => F.signed(v, d) + "%p";
  /** 차이: 비율 지표는 %p, 나머지는 지표 단위 */
  F.diff = (v, unit, d) => (unit === "%" ? F.pp(v, d == null ? 2 : d) : F.signed(v, d == null ? 0 : d) + (unit || ""));
  F.p = (p) => (!isNum(p) ? "—" : p < 0.001 ? "< 0.001" : nf(3).format(p));
  F.pEq = (p) => (!isNum(p) ? "p —" : p < 0.001 ? "p < 0.001" : "p = " + nf(3).format(p));
  F.share = (x, d = 0) => (!isNum(x) ? "—" : F.num(x * 100, d) + "%");
  F.compact = (v) => (!isNum(v) ? "—" : Math.abs(v) >= 1e8 ? F.num(v / 1e8, 2) + "억" : Math.abs(v) >= 1e4 ? F.num(v / 1e4, 1) + "만" : F.num(v));
  const pd = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return { y, m, d }; };
  F.date = (s) => { if (!s) return "—"; const t = pd(s); return `${t.m}월 ${t.d}일`; };
  F.dateFull = (s) => { if (!s) return "—"; const t = pd(s); return `${t.y}. ${t.m}. ${t.d}.`; };
  F.month = (s) => { const t = pd(s); return `${t.y}년 ${t.m}월`; };
  F.range = (a, b) => { if (!a || !b) return "—"; const x = pd(a), y = pd(b); return x.y === y.y && x.m === y.m ? `${x.y}. ${x.m}. ${x.d}. ~ ${y.d}.` : `${F.dateFull(a)} ~ ${x.y === y.y ? "" : y.y + ". "}${y.m}. ${y.d}.`; };
  F.datetime = (iso) => { const d = new Date(iso); if (isNaN(d)) return String(iso || "—"); const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. ${p(d.getHours())}:${p(d.getMinutes())}`; };
  F.ci = (ci, unit, d) => (!ci ? "—" : `[${F.num(ci[0], d == null ? 2 : d)}, ${F.num(ci[1], d == null ? 2 : d)}]${unit === "%" ? "%p" : unit || ""}`);
  /** 주기 시작일 → 축 글자 · 툴팁 머리 */
  F.periodAxis = (s, cycle) => { const t = pd(s); return cycle === "monthly" ? `${String(t.y).slice(2)}.${String(t.m).padStart(2, "0")}` : `${t.m}.${String(t.d).padStart(2, "0")}`; };
  F.periodHead = (s, cycle) => (cycle === "monthly" ? F.month(s) : `${F.dateFull(s)} 시작 주`);

  /* ---------- 5. 판정 사전 ---------- */
  EA.VERDICT = {
    real: { label: "유의한 변화", icon: "real", desc: "데이터 성숙도 · 표본을 통과했고 차이가 통계적으로 유의합니다" },
    noise: { label: "노이즈", icon: "noise", desc: "차이가 변동 범위 안에 있습니다(유의하지 않음)" },
    hold: { label: "판단 보류", icon: "hold", desc: "데이터 성숙도나 표본 점검에서 멈춰 판정하지 않습니다" },
    none: { label: "판정 전", icon: "skip", desc: "변화 판정(pipeline/change.py · rules/judge.yaml)을 아직 세우지 않았습니다" },
  };
  /** 6주에 하나씩 세우는 판정 모듈 — 스냅샷 modules 가 false 인 단계의 자리 (U.notBuilt) */
  EA.MODULES = {
    change: { title: "변화 판정을 아직 세우지 않았습니다", files: "pipeline/change.py · rules/judge.yaml", day: "6주 화" },
    segments: { title: "기여도 분석을 아직 세우지 않았습니다", files: "pipeline/segments.py", day: "6주 수" },
    experiments: { title: "실험 판정을 아직 세우지 않았습니다", files: "pipeline/experiments.py · rules/judge.yaml experiments", day: "6주 목" },
    sample_size: { title: "필요 표본 크기 · 실험 기간을 아직 세우지 않았습니다", files: "pipeline/sample_size.py", day: "6주 금" },
    report: { title: "보고서를 아직 세우지 않았습니다", files: "pipeline/report.py · site/report.html", day: "8주" },
  };
  /** 실험 판정 코드 → 배지 모양 */
  EA.EXP = {
    차이있음: { tone: "real", icon: "real" }, 차이없음: { tone: "noise", icon: "noise" }, 보류: { tone: "hold", icon: "hold" },
    가드레일: { tone: "flag", icon: "flag" }, 신규성: { tone: "flag", icon: "flag" }, 무효: { tone: "flag", icon: "gate" },
  };
  EA.STATE = { pass: "pass", fail: "fail", flag: "flag", hold: "hold", skip: "skip", na: "skip", off: "noise" };

  /* ---------- 6. 데이터 로드 · 어댑터 ---------- */
  EA.getPeriod = () => {
    const q = new URLSearchParams(location.search).get("period");
    const p = q || store.get("ea.period") || "weekly";
    return EA.config.PERIODS[p] ? p : "weekly";
  };
  EA.setPeriod = (p) => { store.set("ea.period", p); const u = new URL(location.href); u.searchParams.set("period", p); location.href = u.toString(); };
  EA.param = (k) => new URLSearchParams(location.search).get(k);
  EA.link = (href, extra) => { const u = new URLSearchParams(location.search); Object.entries(extra || {}).forEach(([k, v]) => u.set(k, v)); const q = u.toString(); return href + (q ? "?" + q : ""); };

  async function fetchJSON(url, optional) {
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) { if (optional) return null; throw new Error(`${url} ${r.status}`); }
    return r.json();
  }
  EA.loadSnapshot = async (period) => {
    const file = EA.config.SNAPSHOT_FILES[period];
    let raw;
    try { raw = await fetchJSON(file); } catch (e) { return { empty: true, period, file, reason: String(e.message || e) }; }
    const [ver, rep] = await Promise.all([
      fetchJSON(EA.config.VERIFY_FILES[period], true).catch(() => null),
      fetchJSON(EA.config.REPORT_FILES[period], true).catch(() => null),
    ]);
    return EA.adapt(raw, { period, file, verify: ver, report: rep });
  };

  /** YAML 흐름 매핑 { reason: 가, 나 } 이 쉼표에서 갈라져 키가 된 것을 한 문장으로 되돌린다(화면 표시만) */
  const joinSplit = (o, field) => {
    if (!o || typeof o !== "object") return o;
    const extra = Object.keys(o).filter((k) => o[k] === null && !["value", "days", "name", "reason", "what", "why", "decided_by"].includes(k));
    if (!extra.length) return o;
    const c = Object.assign({}, o); c[field] = [o[field]].concat(extra).filter(Boolean).join(", "); extra.forEach((k) => delete c[k]); return c;
  };

  /** 점검 넷(데이터 성숙도 → 표본 → 통계적 유의성 → 믹스 효과)을 화면용 목록으로 */
  function checkList(k) {
    const c = (k.verdict && k.verdict.checks) || {}, u = k.unit, out = [];
    const o = c.observation;
    if (o) out.push({ id: "observation", label: "데이터 성숙도", status: o.ok ? "pass" : "hold", state: o.ok ? "성숙" : "미성숙",
      note: o.why || "" });
    const s = c.sample;
    if (s) out.push({ id: "sample", label: "표본", status: s.ok ? "pass" : "hold", state: s.ok ? (s.min_sample ? "충분" : "해당 없음") : "부족",
      note: s.why || "" });
    const ch = c.chance;
    if (ch) {
      if (ch.skipped) out.push({ id: "chance", label: "통계적 유의성", status: "skip", state: "계산 안 함", note: "앞 점검에서 멈춰 계산하지 않았습니다" });
      else if (ch.method === "two_proportion_z") out.push({ id: "chance", label: "통계적 유의성", status: ch.significant ? "pass" : "off", state: ch.significant ? "유의함" : "유의하지 않음",
        note: `두 비율 검정 — 차이 ${F.pp(ch.diff_pp)}, 95% 구간 ${F.ci(ch.ci_pp, "%")}, ${F.pEq(ch.p)} (기준 ${ch.alpha})` });
      else if (ch.method === "xmr") out.push({ id: "chance", label: "통계적 유의성", status: ch.enough_history ? (ch.outside ? "pass" : "off") : "hold",
        state: !ch.enough_history ? "이력 부족" : ch.outside ? `한계 ${ch.position}` : "한계 안",
        note: `관리도(XmR, ${ch.on === "change" ? "증감" : "수준"}) — 이번 ${ch.on === "change" ? F.diff(ch.target, u) : F.value(ch.target, u)}, 직전 ${ch.n_history}주기 중심 ${F.mean(ch.center, u)}, 관리 한계 [${F.mean(ch.lower, u)}, ${F.mean(ch.upper, u)}]` });
    }
    const cf = c.confounding;
    if (cf && cf.top) out.push({ id: "confounding", label: "믹스 효과", status: cf.flag ? "flag" : "pass", state: cf.flag ? "믹스 효과" : "레이트 효과 중심",
      note: `${cf.top.dim} 기준 — 믹스 효과 ${F.diff(cf.top.mix_pp, u)} · 레이트 효과 ${F.diff(cf.top.rate_pp, u)} (믹스 비중 ${F.share(cf.top.mix_share)}, 기준 ${F.share(cf.threshold)})` });
    return out;
  }

  /**
   * 실제 스냅샷(SCHEMA.md) → 화면용 모양. 필드를 이름만 바꿔 담고, 새 숫자를 만들지 않는다.
   */
  EA.adapt = (raw, info) => {
    const cyc = raw.cycle, W = cyc === "weekly";
    const n = (raw.history_periods || []).length;
    const meta = {
      cycle: cyc, title: raw.title, env_name: raw.title || "정기 업무 분석 환경",
      period_label: raw.period.label, period_short: String(raw.period.label).split(" ")[0],
      period_start: raw.period.start, period_end: raw.period.end,
      prev_label: raw.previous_period && raw.previous_period.label, prev_short: raw.previous_period && String(raw.previous_period.label).split(" ")[0],
      prev_start: raw.previous_period && raw.previous_period.start, prev_end: raw.previous_period && raw.previous_period.end,
      compare_label: W ? "지난 주" : "지난 달", this_label: W ? "이번 주" : "이번 달",
      baseline_label: `직전 ${n}${W ? "주" : "개월"} 평균`, window: n, unit_word: W ? "주" : "개월",
      snapshot_at: raw.generated_at, data_cutoff: raw.data_cutoff, run_seconds: raw.run_seconds, schema_version: raw.schema_version,
      judge_rule: "rules/judge.yaml", source: raw.source || {},
    };
    const metrics = (raw.kpis || []).map((k) => {
      const disp = k.display || {}, ver = k.verdict || {};
      const lin = k.lineage || {};
      return {
        id: k.id, name: k.name, unit: k.unit, d: F.dec(k.unit), kind: k.kind, type: k.type, purpose: k.purpose,
        current: k.current ? k.current.value : null, previous: k.previous ? k.previous.value : null, cur: k.current || {}, prev: k.previous || {},
        baseline: k.history_mean, history_n: k.history_n, change: k.change || {},
        verdict: ver.code || (k.verdict ? "hold" : "none"), verdictLabel: ver.label || (k.verdict ? undefined : EA.VERDICT.none.label), reason: ver.reason, flags: ver.flags || [], evidence: ver.evidence || [], checks: ver.checks || {},
        checkList: checkList(k),
        display: disp, show: disp.show !== false, gray: !!disp.gray, status: disp.status,
        threshold: disp.threshold || null, hiddenText: disp.gray ? disp.gray_text : disp.text,
        series: k.trend || [], history: k.history || [], segments: k.segments || [], lineage: lin, coverage_start: k.coverage_start,
        matured: !(ver.checks && ver.checks.observation && ver.checks.observation.ok === false),
        source: { definition: lin.definition_file, tables: lin.tables || [], snapshot_at: lin.snapshot_at || raw.generated_at },
        raw: k,
      };
    });
    const defs = Object.fromEntries(Object.entries(raw.definitions || {}).map(([id, d]) => [id, Object.assign({}, d, {
      min_sample: d.min_sample ? joinSplit(d.min_sample, "reason") : d.min_sample,
      maturity: d.maturity ? joinSplit(d.maturity, "reason") : d.maturity,
      rejected: (d.rejected || []).map((r) => joinSplit(r, "reason")),
    })]));
    const verify = info.verify && info.verify.snapshot_generated_at === raw.generated_at ? info.verify : null;
    const report = info.report && info.report.snapshot_generated_at === raw.generated_at ? info.report : null;
    const v = {
      raw, meta, metrics, defs, file: info.file, cycle: cyc,
      summary: raw.summary || {}, funnel: raw.funnel || null, experiments: raw.experiments || { items: [] }, registry: raw.registry || null,
      // 무엇을 돌렸나 — 옛 스냅샷(modules 없음)은 모두 돌린 것으로 본다
      modules: Object.assign({ change: true, segments: true, experiments: true, sample_size: true }, raw.modules || {}),
      quality: raw.quality || { tables: [], findings: [] }, annotations: raw.annotations || [], glossary: raw.glossary || [],
      limits: raw.limits || [], rules: raw.rules_snapshot || {},
      human_note: (report && report.human_note && report.human_note.text) ? report.human_note : (raw.human_note ? { text: raw.human_note, source: "rules/report.yaml" } : null),
      verify, verifyStale: !!info.verify && !verify, report,
    };
    v.metricById = Object.fromEntries(metrics.map((m) => [m.id, m]));
    return v;
  };

  /** 주석 날짜 → 그 날을 담은 추이 주기(주간은 7일, 월간은 같은 달). 같은 주기의 주석은 한 번호 묶음으로 */
  EA.annotationMarks = (v, series) => {
    const periods = series.map((p) => p.period), out = [];
    const DAY = 86400000;
    v.annotations.forEach((a, i) => {
      const hit = periods.find((p) => v.cycle === "monthly" ? String(a.date).slice(0, 7) === p.slice(0, 7)
        : (Date.parse(a.date) - Date.parse(p)) >= 0 && (Date.parse(a.date) - Date.parse(p)) < 7 * DAY);
      if (!hit) return;
      const g = out.find((x) => x.period === hit);
      if (g) g.nums.push(i + 1); else out.push({ period: hit, nums: [i + 1] });
    });
    return out;
  };

  /* ---------- 7. 테마 · 토큰 읽기 ---------- */
  EA.getTheme = () => document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  EA.setTheme = (t) => { document.documentElement.setAttribute("data-theme", t); store.set("ea.theme", t); EA.charts.refresh(); syncThemeBtn(); };
  (function applySavedTheme() {
    if (document.documentElement.classList.contains("is-print")) return; // 보고서는 늘 라이트
    const q = new URLSearchParams(location.search).get("theme");
    const t = q || store.get("ea.theme");
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
  })();

  EA.tokens = () => {
    const cs = getComputedStyle(document.documentElement);
    const g = (n) => cs.getPropertyValue(n).trim();
    return {
      ink: g("--ink"), ink2: g("--ink-2"), ink3: g("--ink-3"), surface: g("--surface"), surface2: g("--surface-2"),
      line: g("--line"), grid: g("--grid"), axis: g("--axis"), accent: g("--accent"),
      series: [1, 2, 3, 4, 5, 6].map((i) => g(`--series-${i}`)), muted: g("--series-muted"),
      band: g("--band"), bandOk: g("--band-ok"), warn: g("--warn"), crit: g("--crit"), ok: g("--ok"),
      warnWash: g("--zone-warn"), critWash: g("--zone-crit"), real: g("--v-real-bg"), font: g("--font"),
    };
  };

  /* ---------- 8. ECharts 공통 ---------- */
  const registry = [];
  const C = (EA.charts = {});
  C.base = (t) => ({
    animation: !EA.isPrint(), animationDuration: 450,
    textStyle: { fontFamily: t.font, color: t.ink2, fontSize: 12 },
    color: t.series,
    grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
    tooltip: C.tooltip(t),
  });
  C.tooltip = (t, extra) => Object.assign({
    trigger: "axis", confine: true, backgroundColor: t.surface, borderColor: t.line, borderWidth: 1, padding: [8, 10],
    textStyle: { color: t.ink, fontFamily: t.font, fontSize: 12 },
    extraCssText: "border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.12);",
    axisPointer: { type: "line", lineStyle: { color: t.axis, width: 1 } },
  }, extra || {});
  C.xCat = (t, data, extra) => Object.assign({
    type: "category", data, boundaryGap: false,
    axisLine: { lineStyle: { color: t.axis } }, axisTick: { show: false },
    axisLabel: { color: t.ink2, fontSize: 11, margin: 10, hideOverlap: true },
  }, extra || {});
  C.yVal = (t, extra) => Object.assign({
    type: "value", scale: true, splitNumber: 4,
    axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: t.ink2, fontSize: 11, formatter: (v) => F.num(v, Number.isInteger(v) ? 0 : 1) },
    splitLine: { lineStyle: { color: t.grid, width: 1 } },
  }, extra || {});
  /** 깔끔한 눈금 범위: 1 · 2 · 2.5 · 5 × 10^k 간격으로 4~5칸 */
  C.niceRange = (lo, hi, ticks = 4) => {
    if (!isFinite(lo) || !isFinite(hi)) return { min: undefined, max: undefined, step: undefined };
    if (hi === lo) { hi += Math.abs(hi) * 0.05 || 1; lo -= Math.abs(lo) * 0.05 || 1; }
    const raw = (hi - lo) / ticks, k = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((x) => x * k).find((x) => x >= raw);
    let min = Math.floor(lo / step) * step, max = Math.ceil(hi / step) * step;
    if (min === lo) min -= step; if (max === hi) max += step;
    const r = (x) => +x.toFixed(6);
    return { min: r(min), max: r(max), step: r(step) };
  };
  /** 축 눈금 글자: 큰 금액은 억 · 만으로 */
  C.axisFmt = (step, big) => (v) => (big ? F.compact(v) : F.num(v, step < 0.1 ? 2 : step < 1 ? 1 : 0));
  C.tipRow = (t, color, name, value) =>
    `<div style="display:flex;gap:10px;justify-content:space-between;align-items:center;min-width:160px"><span style="display:inline-flex;align-items:center;gap:6px;color:${t.ink2}"><i style="width:8px;height:8px;border-radius:50%;background:${color};display:inline-block"></i>${esc(name)}</span><b style="color:${t.ink};font-variant-numeric:tabular-nums">${value}</b></div>`;
  C.tipHead = (t, s) => `<div style="color:${t.ink};font-weight:600;margin-bottom:4px">${esc(s)}</div>`;

  C.mount = (el, build) => {
    const node = typeof el === "string" ? EA.$(el) : el;
    if (!node || !window.echarts) return null;
    const chart = echarts.init(node, null, { renderer: "svg" });
    const entry = { chart, build, node };
    chart.setOption(build(EA.tokens()));
    registry.push(entry);
    return chart;
  };
  const live = () => registry.filter((e) => !e.chart.isDisposed());
  C.refresh = () => live().forEach((e) => { e.chart.setOption(e.build(EA.tokens()), true); });
  C.resizeAll = () => live().forEach((e) => e.chart.resize());
  C.disposeIn = (root) => live().filter((e) => root.contains(e.node)).forEach((e) => e.chart.dispose());
  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(C.resizeAll, 120); });
  window.addEventListener("beforeprint", () => { live().forEach((e) => { e.chart.setOption({ animation: false }); e.chart.resize(); }); });

  /**
   * 추이 선 차트 — 지표 하나, 축 하나. 값이 null(표본 부족 · 원천 범위 밖)인 주기는 끊어 둔다.
   * opts: { cycle, marks:[{period, nums}], compact, baseline: true, unconfirmed: false }
   */
  C.trend = (el, m, opts = {}) => {
    const o = Object.assign({ baseline: true, compact: false, marks: [], cycle: "weekly", unconfirmed: false }, opts);
    const xs = m.series.map((p) => p.period), ys = m.series.map((p) => (isNum(p.value) ? p.value : null));
    const vals = ys.filter(isNum), d = m.d, big = m.unit === "원" && Math.max(...vals.map(Math.abs)) >= 1e7;
    const th = m.threshold;
    return C.mount(el, (t) => {
      const lo0 = Math.min(...vals, th ? Math.min(th.warn, th.danger) : Infinity, o.baseline && isNum(m.baseline) ? m.baseline : Infinity);
      const hi0 = Math.max(...vals, th ? Math.max(th.warn, th.danger) : -Infinity, o.baseline && isNum(m.baseline) ? m.baseline : -Infinity);
      const ax = C.niceRange(lo0, hi0);
      const areas = [], lines = [];
      if (th) {
        const lowBad = th.direction === "higher_is_better";
        // 주의 · 위험 구역(임계값 띠). 정상 구역은 칠하지 않는다
        if (lowBad) { areas.push([{ yAxis: th.danger, itemStyle: { color: t.warnWash } }, { yAxis: th.warn }]); areas.push([{ yAxis: ax.min, itemStyle: { color: t.critWash } }, { yAxis: th.danger }]); }
        else { areas.push([{ yAxis: th.warn, itemStyle: { color: t.warnWash } }, { yAxis: th.danger }]); areas.push([{ yAxis: th.danger, itemStyle: { color: t.critWash } }, { yAxis: ax.max }]); }
        lines.push({ yAxis: th.warn, lineStyle: { color: t.warn, type: [3, 3], width: 1 }, label: { show: !o.compact, position: "insideStartTop", color: t.warn, fontSize: 10.5, formatter: `주의 ${F.num(th.warn, 1)}` } });
        lines.push({ yAxis: th.danger, lineStyle: { color: t.crit, type: [3, 3], width: 1 }, label: { show: !o.compact, position: "insideStartTop", color: t.crit, fontSize: 10.5, formatter: `위험 ${F.num(th.danger, 1)}` } });
      }
      if (o.baseline && isNum(m.baseline)) lines.push({ yAxis: m.baseline, lineStyle: { color: t.ink3, type: [4, 3], width: 1 },
        label: { show: !o.compact, position: "insideEndBottom", color: t.ink2, fontSize: 10.5, formatter: `${o.baselineLabel || "평균"} ${big ? F.compact(m.baseline) + m.unit : F.mean(m.baseline, m.unit)}` } });
      (o.marks || []).forEach((a) => lines.push({ xAxis: a.period, lineStyle: { color: t.ink3, type: "solid", width: 1, opacity: 0.7 },
        label: { show: true, position: "end", formatter: a.nums.join("·"), color: t.surface, backgroundColor: t.ink, borderRadius: 9,
          padding: [2, 5], fontSize: 10, fontWeight: 700, distance: 2 } }));
      const lastI = ys.length - 1;
      return Object.assign(C.base(t), {
        grid: { left: 4, right: o.compact ? 8 : 22, top: o.compact ? 10 : 30, bottom: 4, containLabel: true },
        tooltip: C.tooltip(t, { formatter: (ps) => { const p = ps[0], s = m.series[p.dataIndex];
          const extra = isNum(s.denominator) ? C.tipRow(t, t.muted, "분자 / 분모", `${F.num(s.numerator)} / ${F.num(s.denominator)}`) : "";
          return C.tipHead(t, F.periodHead(p.axisValue, o.cycle)) + C.tipRow(t, t.series[0], m.name, isNum(p.value) ? F.value(p.value, m.unit) : (o.nullText || "값 없음")) + extra; } }),
        xAxis: C.xCat(t, xs, { axisLabel: { color: t.ink2, fontSize: 11, margin: 10, hideOverlap: true, formatter: (s) => F.periodAxis(s, o.cycle) } }),
        yAxis: C.yVal(t, { scale: false, min: ax.min, max: ax.max, interval: ax.step, axisLabel: { color: t.ink2, fontSize: 11, formatter: C.axisFmt(ax.step, big) } }),
        series: [{
          type: "line", name: m.name, data: ys, connectNulls: false, symbol: "circle", symbolSize: o.compact ? 4 : 6, showSymbol: !o.compact && xs.length <= 16,
          lineStyle: { width: 2, color: t.series[0] }, itemStyle: { color: t.series[0], borderColor: t.surface, borderWidth: 2 },
          markArea: areas.length ? { silent: true, data: areas } : undefined,
          markLine: lines.length ? { symbol: "none", silent: true, data: lines } : undefined,
          markPoint: isNum(ys[lastI]) ? { symbol: "circle", symbolSize: 10, itemStyle: { color: o.unconfirmed ? t.surface : t.ink, borderColor: o.unconfirmed ? t.warn : t.surface, borderWidth: 2 },
            label: { show: !o.compact, position: "left", distance: 8, color: t.ink, fontWeight: 650, fontSize: 12, backgroundColor: t.surface, padding: [1, 3], formatter: () => (big ? F.compact(ys[lastI]) + m.unit : F.value(ys[lastI], m.unit)) + (o.unconfirmed ? " (미성숙)" : "") },
            data: [{ coord: [lastI, ys[lastI]] }] } : undefined,
        }],
      });
    });
  };

  /**
   * 관리도(XmR) — 직전 주기 값(또는 증감) + 이번 주기, 중심선 · 관리 한계. 숫자는 스냅샷의 chance 그대로.
   */
  C.control = (el, m, opts = {}) => {
    const ch = m.checks.chance || {}, onChange = ch.on === "change";
    const pts = m.history.map((h) => ({ period: h.period, value: h.value })).concat([{ period: opts.currentPeriod, value: m.current }]);
    const ys = onChange ? pts.map((p, i) => (i === 0 || !isNum(p.value) || !isNum(pts[i - 1].value) ? null : p.value - pts[i - 1].value)) : pts.map((p) => p.value);
    const xs = pts.map((p) => p.period), big = m.unit === "원" && Math.max(...ys.filter(isNum).map(Math.abs)) >= 1e7;
    return C.mount(el, (t) => {
      const vals = ys.filter(isNum).concat([ch.lower, ch.upper, ch.center].filter(isNum));
      const ax = C.niceRange(Math.min(...vals), Math.max(...vals));
      const lastI = ys.length - 1;
      return Object.assign(C.base(t), {
        grid: { left: 4, right: 70, top: 18, bottom: 4, containLabel: true },
        tooltip: C.tooltip(t, { formatter: (ps) => C.tipHead(t, F.periodHead(ps[0].axisValue, opts.cycle)) + C.tipRow(t, t.series[0], onChange ? "증감" : m.name, onChange ? F.diff(ps[0].value, m.unit) : F.value(ps[0].value, m.unit)) }),
        xAxis: C.xCat(t, xs, { axisLabel: { color: t.ink2, fontSize: 10.5, margin: 8, hideOverlap: true, formatter: (s) => F.periodAxis(s, opts.cycle) } }),
        yAxis: C.yVal(t, { scale: false, min: ax.min, max: ax.max, interval: ax.step, axisLabel: { color: t.ink2, fontSize: 10.5, formatter: C.axisFmt(ax.step, big) } }),
        series: [{
          type: "line", data: ys, symbol: "circle", symbolSize: 6, lineStyle: { width: 1.6, color: t.series[0] }, itemStyle: { color: t.series[0], borderColor: t.surface, borderWidth: 1.5 },
          markArea: isNum(ch.lower) ? { silent: true, itemStyle: { color: t.bandOk }, data: [[{ yAxis: ch.lower }, { yAxis: ch.upper }]] } : undefined,
          markLine: { symbol: "none", silent: true, data: [
            { yAxis: ch.center, lineStyle: { color: t.ink3, type: [4, 3], width: 1 }, label: { position: "end", color: t.ink2, fontSize: 10.5, formatter: "중심" } },
            { yAxis: ch.upper, lineStyle: { color: t.ink2, type: "solid", width: 1 }, label: { position: "end", color: t.ink2, fontSize: 10.5, formatter: "상한" } },
            { yAxis: ch.lower, lineStyle: { color: t.ink2, type: "solid", width: 1 }, label: { position: "end", color: t.ink2, fontSize: 10.5, formatter: "하한" } },
          ].filter((x) => isNum(x.yAxis)) },
          markPoint: isNum(ys[lastI]) ? { symbol: "circle", symbolSize: 11, itemStyle: { color: ch.outside ? t.real : t.surface, borderColor: t.ink, borderWidth: 2 },
            label: { show: true, position: "top", distance: 6, color: t.ink, fontWeight: 600, fontSize: 11.5, formatter: () => onChange ? F.diff(ys[lastI], m.unit) : F.value(ys[lastI], m.unit) },
            data: [{ coord: [lastI, ys[lastI]] }] } : undefined,
        }],
      });
    });
  };

  /**
   * 누적 선 — «주기 시작 후 일수»로 겹친 주기별 누적. 숫자는 모두 스냅샷의 값이고 여기서는 그리기만 한다.
   * o: { days, series:[{name, data(null 가능), current}], hLines:[{y, label}], vLine:{x, label}, unit, endLabels }
   */
  C.cumulative = (el, o) => C.mount(el, (t) => {
    const xs = Array.from({ length: o.days + 1 }, (_, i) => i);
    const vals = o.series.flatMap((s) => s.data).filter(isNum).concat((o.hLines || []).map((h) => h.y));
    const ax = C.niceRange(0, Math.max(...vals), 5);
    const past = [t.series[1], t.series[2], t.series[3]];
    let pi = 0;
    const colors = o.series.map((s) => (s.current ? t.series[0] : past[pi++ % past.length]));
    return Object.assign(C.base(t), {
      grid: { left: 4, right: 52, top: 26, bottom: 22, containLabel: true },
      tooltip: C.tooltip(t, { formatter: (ps) => C.tipHead(t, `시작 후 ${ps[0].axisValue}일`) +
        ps.filter((p) => isNum(p.value)).map((p) => C.tipRow(t, p.color, p.seriesName, F.num(p.value) + (o.unit || ""))).join("") }),
      xAxis: C.xCat(t, xs, { name: "시작 후 일수", nameLocation: "middle", nameGap: 26, nameTextStyle: { color: t.ink2, fontSize: 11 },
        axisLabel: { color: t.ink2, fontSize: 11, margin: 8, interval: 6, formatter: (v) => v + "일" } }),
      yAxis: C.yVal(t, { scale: false, min: 0, max: ax.max, interval: ax.step, axisLabel: { color: t.ink2, fontSize: 11, formatter: C.axisFmt(ax.step) } }),
      series: o.series.map((s, i) => {
        const last = s.data.reduce((a, v, k) => (isNum(v) ? k : a), -1);
        const marks = [];
        if (i === 0) {
          (o.hLines || []).forEach((h) => marks.push({ yAxis: h.y, lineStyle: { color: t.ink2, type: [5, 4], width: 1.2 },
            label: { show: true, position: "insideStartTop", color: t.ink, fontSize: 11, fontWeight: 600, formatter: h.label } }));
          if (o.vLine) marks.push({ xAxis: o.vLine.x, lineStyle: { color: t.ink3, type: "solid", width: 1 },
            label: { show: true, position: "insideEndTop", color: t.ink2, fontSize: 11, formatter: o.vLine.label } });
        }
        return { type: "line", name: s.name, data: s.data, showSymbol: false, connectNulls: false, z: s.current ? 5 : 2,
          lineStyle: { width: s.current ? 3.2 : 1.8, color: colors[i] }, itemStyle: { color: colors[i] },
          markLine: marks.length ? { symbol: "none", silent: true, data: marks } : undefined,
          markPoint: s.current && last >= 0 ? { symbol: "circle", symbolSize: 11, itemStyle: { color: colors[i], borderColor: t.surface, borderWidth: 2 },
            label: { show: true, position: "top", color: t.ink, fontWeight: 650, fontSize: 12, formatter: () => F.num(s.data[last]) }, data: [{ coord: [last, s.data[last]] }] } : undefined,
          endLabel: !s.current && o.endLabels !== false ? { show: true, color: colors[i], fontSize: 11, fontWeight: 600, formatter: (p) => F.num(p.value) } : undefined };
      }),
    });
  });

  /**
   * 가로 막대 — 범주 비교(이번 vs 지난). opts: { categories, series:[{name, data, tone:"current"|"compare"}], unit, decimals }
   */
  C.bars = (el, opts) => {
    const o = Object.assign({ horizontal: true, unit: "", decimals: 0 }, opts);
    return C.mount(el, (t) => {
      const color = (tone, i) => (tone === "compare" ? t.muted : tone === "current" ? t.series[0] : t.series[i]);
      const cat = { type: "category", data: o.categories, inverse: o.horizontal, axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } },
        axisLabel: { color: t.ink, fontSize: 12, margin: 10 } };
      const val = C.yVal(t, { scale: false, axisLabel: { color: t.ink2, fontSize: 11, formatter: (v) => F.num(v) } });
      const n = o.series.length;
      return Object.assign(C.base(t), {
        grid: { left: 4, right: 44, top: 8, bottom: 4, containLabel: true },
        tooltip: C.tooltip(t, { axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,.08)" } },
          formatter: (ps) => C.tipHead(t, ps[0].axisValue) + ps.map((p) => C.tipRow(t, p.color, p.seriesName, F.value(p.value, o.unit, o.decimals))).join("") }),
        xAxis: o.horizontal ? val : cat, yAxis: o.horizontal ? cat : val,
        series: o.series.map((s, i) => ({
          type: "bar", name: s.name, data: s.data, barMaxWidth: n > 1 ? 12 : 18, barGap: "30%",
          itemStyle: { color: color(s.tone, i), borderRadius: o.horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] },
          label: { show: s.tone !== "compare", position: o.horizontal ? "right" : "top", color: t.ink, fontSize: 11.5, fontWeight: 600, formatter: (p) => F.num(p.value, o.decimals) },
        })),
      });
    });
  };

  /** 기여 막대(양 · 음 갈라짐) — rows: [{label, value}], 단위 지표 단위. 색은 방향만(좋고 나쁨 아님) */
  C.contrib = (el, rows, opts = {}) => C.mount(el, (t) => {
    const unit = opts.unit || "", d = unit === "%" ? 2 : 0;
    const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-9);
    return Object.assign(C.base(t), {
      grid: { left: 4, right: 56, top: 6, bottom: 4, containLabel: true },
      tooltip: C.tooltip(t, { axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,.08)" } },
        formatter: (ps) => C.tipHead(t, ps[0].axisValue) + C.tipRow(t, ps[0].color, "기여", F.diff(ps[0].value, unit)) }),
      xAxis: C.yVal(t, { scale: false, min: -max * 1.15, max: max * 1.15, axisLabel: { show: false }, splitLine: { show: false } }),
      yAxis: { type: "category", data: rows.map((r) => r.label), inverse: true, axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } }, axisLabel: { color: t.ink, fontSize: 11.5, margin: 8, width: 110, overflow: "truncate" } },
      series: [{ type: "bar", barMaxWidth: 14, data: rows.map((r) => ({ value: r.value, itemStyle: { color: r.value >= 0 ? t.series[0] : t.series[1], borderRadius: r.value >= 0 ? [0, 3, 3, 0] : [3, 0, 0, 3] } })),
        label: { show: true, position: "right", color: t.ink, fontSize: 11, fontWeight: 600, formatter: (p) => F.diff(p.value, unit, d) },
        markLine: { symbol: "none", silent: true, data: [{ xAxis: 0 }], lineStyle: { color: t.ink3, width: 1, type: "solid" }, label: { show: false } } }],
    });
  });

  /** 여러 선(같은 단위) — opts: { categories, series:[{name, data}], unit, decimals, xFmt } */
  C.lines = (el, o) => C.mount(el, (t) => {
    const vals = o.series.flatMap((s) => s.data).filter(isNum);
    const ax = C.niceRange(Math.min(...vals), Math.max(...vals));
    return Object.assign(C.base(t), {
      grid: { left: 4, right: 18, top: 18, bottom: 4, containLabel: true },
      tooltip: C.tooltip(t, { formatter: (ps) => C.tipHead(t, o.xFmt ? o.xFmt(ps[0].axisValue) : ps[0].axisValue) + ps.map((p) => C.tipRow(t, p.color, p.seriesName, F.value(p.value, o.unit, o.decimals))).join("") }),
      xAxis: C.xCat(t, o.categories, { axisLabel: { color: t.ink2, fontSize: 11, margin: 10, formatter: o.xFmt || ((s) => s) } }),
      yAxis: C.yVal(t, { scale: false, min: ax.min, max: ax.max, interval: ax.step, axisLabel: { color: t.ink2, fontSize: 11, formatter: C.axisFmt(ax.step) } }),
      series: o.series.map((s, i) => ({ type: "line", name: s.name, data: s.data, symbol: "circle", symbolSize: 6,
        lineStyle: { width: 2, color: s.tone === "compare" ? t.muted : t.series[i] }, itemStyle: { color: s.tone === "compare" ? t.muted : t.series[i], borderColor: t.surface, borderWidth: 1.5 },
        markLine: s.zero ? { symbol: "none", silent: true, data: [{ yAxis: 0 }], lineStyle: { color: t.ink3, type: [4, 3], width: 1 }, label: { show: false } } : undefined })),
    });
  });

  /** 세로 막대 하나(부호 있는 값) — 노벨티 효과 구간별 상대 효과 등. opts: { categories, data, unit, decimals } */
  C.columns = (el, o) => C.mount(el, (t) => Object.assign(C.base(t), {
    grid: { left: 4, right: 12, top: 22, bottom: 4, containLabel: true },
    tooltip: C.tooltip(t, { axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,.08)" } },
      formatter: (ps) => C.tipHead(t, ps[0].axisValue) + C.tipRow(t, ps[0].color, o.name || "값", F.signed(ps[0].value, o.decimals || 1) + (o.unit || "")) }),
    xAxis: { type: "category", data: o.categories, axisTick: { show: false }, axisLine: { lineStyle: { color: t.axis } }, axisLabel: { color: t.ink2, fontSize: 11 } },
    yAxis: C.yVal(t, { scale: false }),
    series: [{ type: "bar", barMaxWidth: 26, data: o.data.map((x, i) => ({ value: x, itemStyle: { color: o.tones && o.tones[i] === "compare" ? t.muted : t.series[0], borderRadius: x >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3] } })),
      label: { show: true, position: "top", color: t.ink, fontSize: 11, fontWeight: 600, formatter: (p) => F.signed(p.value, o.decimals || 1) + (o.unit || "") },
      markLine: { symbol: "none", silent: true, data: [{ yAxis: 0 }], lineStyle: { color: t.ink3, width: 1 }, label: { show: false } } }],
  }));

  /* ---------- 9. 부품(HTML 문자열을 돌려준다) ---------- */
  const U = (EA.ui = {});

  /** 지표 변화 판정 배지. verdict: "real"|"noise"|"hold" */
  U.verdictBadge = (verdict, opts = {}) => {
    const v = EA.VERDICT[verdict] || EA.VERDICT.hold;
    return `<span class="verdict verdict--${esc(verdict)}${opts.size === "lg" ? " verdict--lg" : ""}" title="${esc(v.desc)}">${EA.icon(v.icon)}${v.label}</span>`;
  };
  /** 실험 판정 배지. code: 스냅샷 verdict(차이있음 …) 또는 null(진행 중), label: verdict_label */
  U.expBadge = (code, label) => {
    const e = code ? (EA.EXP[code] || { tone: "hold", icon: "hold" }) : { tone: "run", icon: "run" };
    return `<span class="verdict verdict--${e.tone}">${EA.icon(e.icon)}${esc(label || code || "진행 중")}</span>`;
  };
  /** 판정 집계 띠 — counts: summary.verdict_counts(판정 이름 → 수) */
  U.verdictTally = (counts) => `<div class="tally" role="list">${["real", "noise", "hold"].map((k) =>
    `<span role="listitem">${U.verdictBadge(k)}<span class="tally__n" data-tally="${k}"> ${F.num((counts || {})[EA.VERDICT[k].label] || 0)}</span></span>`).join("")}</div>`;

  /** 스파크라인(SVG). null은 건너뛴다 */
  U.sparkline = (values, opts = {}) => {
    const w = opts.width || 112, h = opts.height || 40, pad = 4;
    const idx = values.map((v, i) => [i, v]).filter(([, v]) => isNum(v));
    if (idx.length < 2) return `<span class="kpi__spark kpi__spark--none">${esc(opts.emptyText || "추이 없음")}</span>`;
    const vs = idx.map(([, v]) => v);
    const lo = Math.min(...vs, isNum(opts.baseline) ? opts.baseline : Infinity), hi = Math.max(...vs, isNum(opts.baseline) ? opts.baseline : -Infinity);
    const sx = (i) => pad + (i * (w - pad * 2)) / (values.length - 1 || 1);
    const sy = (v) => h - pad - ((v - lo) / (hi - lo || 1)) * (h - pad * 2);
    const pts = idx.map(([i, v]) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`);
    const base = isNum(opts.baseline) ? `<line x1="${pad}" x2="${w - pad}" y1="${sy(opts.baseline).toFixed(1)}" y2="${sy(opts.baseline).toFixed(1)}" stroke="var(--ink-3)" stroke-width="1" stroke-dasharray="2 2"/>` : "";
    const [li, lv] = idx[idx.length - 1];
    return `<svg class="kpi__spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(opts.label || "추이")}">${base}
      <polyline points="${pts.join(" ")}" fill="none" stroke="var(--series-1)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${sx(li).toFixed(1)}" cy="${sy(lv).toFixed(1)}" r="3.5" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/></svg>`;
  };

  /** 변화 표시(▲▼ + 부호). 색은 글자색 — 좋고 나쁨을 색으로 말하지 않는다 */
  U.delta = (text, value) => {
    const arrow = value > 0 ? "▲" : value < 0 ? "▼" : "";
    return `<span class="delta">${arrow ? `<span class="delta__arrow" aria-hidden="true">${arrow}</span>` : ""}${esc(text)}</span>`;
  };
  /** 지난 주기 대비 변화 글자: 비율은 %p, 나머지는 단위 + 상대 % */
  U.changeText = (m) => {
    const c = m.change || {};
    if (!isNum(c.abs)) return "—";
    return m.unit === "%" ? F.pp(c.abs) : `${F.diff(c.abs, m.unit)}${isNum(c.rel_pct) ? ` (${F.pct(c.rel_pct)})` : ""}`;
  };
  /** 숫자 자리: 표본 부족 · 회색이면 글자, 아니면 값. data-kpi · data-f 는 tools/check_site.py 가 읽는다 */
  U.metricValue = (m, field, opts = {}) => {
    const v = m[field];
    const hidden = (field === "current" && !m.show) || !isNum(v);
    if (hidden) {
      const txt = field === "current" ? (m.hiddenText || "값 없음") : (isNum(v) ? "" : (m.prev && isNum(m.prev.denominator) ? "표본 부족" : "값 없음"));
      return `<span class="tag-insufficient" data-kpi="${esc(m.id)}" data-f="${field}" data-hidden="1">${EA.icon("warn")}${esc(txt)}</span>`;
    }
    const txt = field === "baseline" ? F.mean(v, m.unit) : F.value(v, m.unit);
    if (opts.big) return `<span data-kpi="${esc(m.id)}" data-f="${field}" data-text="${esc(txt)}">${F.num(v, field === "baseline" ? (m.unit === "%" ? 2 : 1) : m.d)}<span class="kpi__unit">${esc(m.unit)}</span></span>`;
    return `<span class="num" data-kpi="${esc(m.id)}" data-f="${field}">${esc(txt)}</span>`;
  };
  /** 표시 상태 알약(정상 · 주의 · 위험 · 미확인 · 표본 부족) */
  U.displayPill = (m) => {
    const s = m.gray ? "회색" : m.status || "미확인";
    // «미성숙»(미성숙 — 임계값으로 매기지 않음)은 판정 «판단 보류»와 같은 색, «미확인»(임계값 없음)은 회색
    const cls = { 정상: "pass", 주의: "warn", 위험: "fail", 회색: "off", "미성숙": "pending" }[s] || "hold";
    return `<span class="status-pill status-pill--${cls}" title="${esc(m.display.reason || "")}">${cls === "pending" ? EA.icon("hold") : ""}${esc(s)}</span>`;
  };

  /**
   * KPI 카드 — m: 화면용 지표, M: meta. 회색(품질 검사 차단) · 표본 부족을 지킨다.
   */
  U.kpiCard = (m, M, opts = {}) => {
    const off = m.gray, hidden = !m.show;
    const vals = m.series.slice(-(opts.spark || (M.cycle === "weekly" ? 13 : 12))).map((p) => p.value);
    return `<article class="card kpi${off ? " kpi--off" : ""}${hidden ? " kpi--hidden" : ""}" aria-label="${esc(m.name)}" data-kpi-card="${esc(m.id)}">
      <div class="kpi__top"><span class="kpi__name">${esc(m.name)}</span>${off ? U.statusPill("off", "원천 확인 필요") : U.verdictBadge(m.verdict)}</div>
      <div class="kpi__mid"><div class="kpi__value">${U.metricValue(m, "current", { big: true })}</div>${U.sparkline(vals, { baseline: m.baseline, label: `${m.name} 최근 추이`, emptyText: hidden ? "표본 부족" : "추이 없음" })}</div>
      <div class="kpi__rows">
        <div class="kpi__row"><span>${esc(M.compare_label)} ${U.metricValue(m, "previous")}</span>${hidden ? "" : U.delta(U.changeText(m), m.change.abs)}</div>
        <div class="kpi__row"><span>${esc(M.baseline_label)}</span><b>${hidden ? "—" : U.metricValue(m, "baseline")}</b></div>
        <div class="kpi__row"><span>표시 상태</span>${U.displayPill(m)}</div>
      </div>
      <div class="kpi__state">${off ? esc(m.display.gray_text || "원천 데이터 확인 필요") + " — " + esc((m.display.blocked_tables || []).join(", ")) : esc(m.reason || "")}</div>
    </article>`;
  };

  /** 차트 카드 틀 */
  U.chartCard = (o) => `<section class="card${o.cls ? " " + o.cls : ""}">
      <div class="card__head"><div><h3 class="card__title">${esc(o.title)}</h3>${o.subtitle ? `<p class="card__sub">${o.rawSub ? o.subtitle : esc(o.subtitle)}</p>` : ""}</div>${o.aside || ""}</div>
      ${o.legend ? U.legend(o.legend) : ""}
      <div class="card__body">${o.body || ""}<div id="${esc(o.id)}" class="chart${o.size ? " chart--" + o.size : ""}" role="img" aria-label="${esc(o.title)}"></div>${o.after || ""}</div>
      ${o.source ? U.sourceFooter(o.source) : ""}
    </section>`;

  /** 주석 목록 — 번호는 스냅샷 annotations 순서 */
  U.annotationList = (anns) => `<ol class="notes">${anns.map((a, i) =>
    `<li><span class="notes__n">${i + 1}</span><span><span class="notes__d">${esc(F.dateFull(a.date))}</span> ${esc(a.text)}</span></li>`).join("")}</ol>`;

  U.legend = (items) => `<div class="legend">${items.map((i) =>
    `<span class="legend__item"><i class="legend__key${i.kind === "box" ? " legend__key--box" : i.kind === "band" ? " legend__key--band" : i.kind === "dash" ? " legend__key--dash" : ""}" style="background:${i.color}"></i>${esc(i.label)}</span>`).join("")}</div>`;

  /** 출처 꼬리말. src: { definition, tables:[], snapshot_at, note } */
  U.sourceFooter = (src) => {
    const parts = [];
    if (src.definition) parts.push(`<span><b>정의서</b> <code>${esc(src.definition)}</code></span>`);
    if (src.tables && src.tables.length) parts.push(`<span><b>원천</b> ${src.tables.map((x) => `<code>${esc(x)}</code>`).join(", ")}</span>`);
    if (src.rule) parts.push(`<span><b>규칙</b> <code>${esc(src.rule)}</code></span>`);
    if (src.snapshot_at) parts.push(`<span><b>스냅샷</b> ${esc(F.datetime(src.snapshot_at))}</span>`);
    if (src.note) parts.push(`<span>${esc(src.note)}</span>`);
    if (src.html) parts.push(`<span>${src.html}</span>`);
    return `<footer class="card__foot">${parts.join("")}</footer>`;
  };

  /** 문장 출처 꼬리표 — src: "auto"(자동 계산) | "human"(사람이 정함) | "judge"(6주 판정) */
  U.SRC = {
    auto: { label: "자동 계산", title: "pipeline/forecast.py가 clean.duckdb에서 센 값입니다. tools/verify_exchange.py가 손 SQL로 다시 세어 대조했습니다" },
    human: { label: "사람이 정함", title: "rules/targets.yaml — 담당자가 정한 값(가정)입니다. 학교가 정한 값이 아니고 데이터에서 구한 값도 아닙니다" },
    judge: { label: "6주 판정", title: "pipeline/change.py · rules/judge.yaml의 변화 판정 결과입니다" },
  };
  U.sourceTag = (src) => { const s = U.SRC[src] || U.SRC.auto; return `<span class="src src--${esc(src)}" title="${esc(s.title)}">${esc(s.label)}</span>`; };
  /** 문장 한 줄 + 출처 꼬리표 */
  U.line = (text, src) => `<p class="line"><span class="line__t">${esc(text)}</span>${U.sourceTag(src)}</p>`;

  /** 점검 목록. checks: [{label, status, state, note}] */
  U.evidenceList = (checks) => `<ul class="evidence">${checks.map((c) => {
    const st = EA.STATE[c.status] || "hold";
    return `<li class="evidence__item evidence__item--${esc(st)}"><span class="evidence__icon">${EA.icon(st === "noise" ? "noise" : st)}</span>
      <span><span class="evidence__name">${esc(c.label)}</span><span class="evidence__state">${esc(c.state || "")}</span></span>
      <span class="evidence__note">${esc(c.note || "")}</span></li>`; }).join("")}</ul>`;
  /** 점검 점(테이블 안 압축형) */
  U.evidenceDots = (checks) => `<span class="evidence-dots">${checks.map((c) => {
    const st = EA.STATE[c.status] || "hold";
    return `<span class="is-${esc(st)}" title="${esc(c.label)}: ${esc(c.state || "")}" aria-label="${esc(c.label)} ${esc(c.state || "")}">${EA.icon(st === "noise" ? "noise" : st)}</span>`; }).join("")}</span>`;
  /** 근거 문장(스냅샷 evidence 그대로) */
  U.sentences = (list, cls) => `<ul class="sentences${cls ? " " + cls : ""}">${(list || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`;

  /** 신뢰구간 막대(SVG). diff, ci:[lo,hi], domain:[min,max] */
  U.ciBar = (diff, ci, domain, tone) => {
    if (!ci || !isNum(diff)) return `<span class="faint">—</span>`;
    const w = 220, h = 26, pad = 8;
    const [a, b] = domain; const sx = (v) => pad + ((Math.max(a, Math.min(b, v)) - a) / (b - a || 1)) * (w - pad * 2);
    return `<svg class="ci ci--${esc(tone)}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="차이 ${F.num(diff, 2)}, 95% 구간 ${F.num(ci[0], 2)} ~ ${F.num(ci[1], 2)}">
      <line class="ci-track" x1="${pad}" x2="${w - pad}" y1="13" y2="13"/>
      <line class="ci-zero" x1="${sx(0)}" x2="${sx(0)}" y1="3" y2="23" vector-effect="non-scaling-stroke"/>
      <line class="ci-range" x1="${sx(ci[0])}" x2="${sx(ci[1])}" y1="13" y2="13"/>
      <circle class="ci-dot" cx="${sx(diff)}" cy="13" r="5"/></svg>`;
  };
  /** 관리 한계 막대: 이번 값이 [하한, 상한] 어디에 있나 */
  U.limitBar = (x, lo, hi, tone) => {
    if (![x, lo, hi].every(isNum)) return `<span class="faint">—</span>`;
    const span = hi - lo || 1, a = Math.min(lo, x) - span * 0.25, b = Math.max(hi, x) + span * 0.25;
    const w = 220, h = 26, pad = 8, sx = (v) => pad + ((v - a) / (b - a)) * (w - pad * 2);
    return `<svg class="ci ci--${esc(tone)}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="관리 한계">
      <line class="ci-track" x1="${pad}" x2="${w - pad}" y1="13" y2="13"/>
      <rect class="ci-band" x="${sx(lo)}" y="7" width="${sx(hi) - sx(lo)}" height="12" rx="3"/>
      <circle class="ci-dot" cx="${sx(x)}" cy="13" r="5"/></svg>`;
  };

  /** 진행 막대. current/required */
  U.meter = (current, required, label) => {
    const p = required ? Math.min(100, (current / required) * 100) : 0;
    return `<div class="meter"><div class="meter__track"><div class="meter__fill${p >= 100 ? " meter__fill--done" : ""}" style="width:${p.toFixed(1)}%"></div></div><span>${label || F.num(p, 0) + "%"}</span></div>`;
  };

  /** 경고 띠. kind: "gate" | "sample" | "info" */
  U.alertBand = (kind, o) => {
    const icon = kind === "gate" ? "gate" : kind === "sample" ? "warn" : "info";
    return `<div class="alert alert--${esc(kind)}" role="${kind === "info" ? "note" : "alert"}">${EA.icon(icon)}
      <div><div class="alert__title">${esc(o.title)}</div>${o.body ? `<div class="alert__body">${o.body}</div>` : ""}</div>
      ${o.aside ? `<div class="alert__aside">${o.aside}</div>` : ""}</div>`;
  };

  /** 상태 알약. status: pass | warn | fail | hold | run | off */
  U.statusPill = (status, label, title) => {
    const icon = { pass: "pass", warn: "warn", fail: "gate", block: "gate", hold: "hold", run: "run", off: "gate" }[status] || "info";
    const cls = status === "block" ? "fail" : status;
    return `<span class="status-pill status-pill--${esc(cls)}"${title ? ` title="${esc(title)}"` : ""}>${EA.icon(icon)}${esc(label)}</span>`;
  };
  U.gatePill = (s) => U.statusPill(s === "pass" ? "pass" : s === "warn" ? "warn" : "fail", s === "pass" ? "통과" : s === "warn" ? "경고" : "차단");

  /** 판정 단계 칸(실험 판정 절차) — state: pass | fail | flag | skip | na */
  U.gateCell = (state, label, note) => `<div class="gcell gcell--${esc(state)}" title="${esc(note || "")}"><span class="gcell__icon">${EA.icon({ pass: "pass", fail: "fail", flag: "flag", skip: "skip", na: "skip", off: "noise" }[state] || "skip")}</span><span class="gcell__txt"><b>${esc(label)}</b>${note ? `<small>${esc(note)}</small>` : ""}</span></div>`;

  /** 계보 경로. steps: [{layer, name, sub}] */
  U.lineagePath = (steps) => `<ol class="lineage" aria-label="계보">${steps.map((s) =>
    `<li class="lineage__step"><span class="lineage__node"><span class="lineage__layer">${esc(s.layer)}</span><span class="lineage__name">${s.html || esc(s.name)}</span>${s.sub ? `<span class="lineage__sub">${esc(s.sub)}</span>` : ""}</span>${EA.icon("arrow", "lineage__arrow")}</li>`).join("")}</ol>`;

  /** 아직 세우지 않은 단계의 자리 — key: EA.MODULES 의 이름 */
  U.notBuilt = (key, o = {}) => { const m = EA.MODULES[key] || {};
    return U.emptyState({ icon: "empty", title: o.title || m.title || "아직 세우지 않았습니다",
      body: o.body || `${esc(m.day || "")}에 <code>${esc(m.files || "")}</code>을(를) 세우면 파이프라인이 스냅샷에 이 절을 채우고, 이 자리가 그 값을 읽습니다.` }); };
  /** 아직 세우지 않은 페이지 하나 전체 — 시작 상태의 change.html · segments.html · experiments.html · report.html */
  EA.bootNotBuilt = (page, key) => EA.boot(page, () => { EA.html("#ea-page", `<section class="card">${U.notBuilt(key)}</section>`); });
  U.emptyState = (o) => `<div class="empty"><div class="empty__icon">${EA.icon(o.icon || "empty")}</div><div class="empty__title">${esc(o.title)}</div>${o.body ? `<div class="empty__body">${o.body}</div>` : ""}</div>`;
  U.summary = (sentences) => `<ol class="summary">${sentences.map((s) => `<li><span>${esc(s)}</span></li>`).join("")}</ol>`;
  /** 전망 묶음의 흐름 띠 — 스냅샷 review.flow(네 칸)를 그대로 그린다. current: 이 페이지의 id(review · pace · schedule · plan). review 절이 없으면 빈 문자열 */
  U.flowStrip = (flow, current) => !flow || !flow.length ? "" : `<ol class="flow" aria-label="전망 묶음의 흐름">${flow.map((f, i) => `
    <li style="display:contents"><a class="flow__step" href="${esc(EA.link(f.href))}"${f.id === current ? ' aria-current="page"' : ""}>
      <span class="flow__n">${i + 1}단계</span><span class="flow__name">${esc(f.label)}</span><span class="flow__q">${esc(f.question)}</span>
      <span class="flow__line" data-sct="review.flow.${i}.line">${esc(f.line)}</span></a></li>`).join("")}</ol>`;
  U.sectionHead = (title, desc, aside) => `<div class="section__head"><div><h2>${esc(title)}</h2>${desc ? `<p class="section__desc">${esc(desc)}</p>` : ""}</div>${aside || ""}</div>`;
  U.kv = (pairs) => `<dl class="kv">${pairs.map(([k, v, small, attrs]) => `<div><dt>${esc(k)}</dt><dd${attrs ? " " + attrs : ""}>${v}${small ? `<small>${esc(small)}</small>` : ""}</dd></div>`).join("")}</dl>`;
  U.chips = (items, current, attr) => `<div class="chips" role="group">${items.map((i) => `<button type="button" class="chip" data-${attr}="${esc(i.id)}" aria-pressed="${i.id === current}">${esc(i.label)}</button>`).join("")}</div>`;
  U.code = (s) => `<code>${esc(s)}</code>`;

  /**
   * 데이터 테이블(정렬). opts: { columns:[{key, label, type, align, format(v,row), sortValue(row), sortable, strong}], rows, sortKey, sortDir, rowClass, caption, dense }
   */
  U.dataTable = (el, opts) => {
    const node = typeof el === "string" ? EA.$(el) : el;
    if (!node) return;
    const st = { key: opts.sortKey || null, dir: opts.sortDir || "desc" };
    const cols = opts.columns;
    const val = (c, r) => (c.sortValue ? c.sortValue(r) : r[c.key]);
    function draw() {
      let rows = opts.rows.slice();
      if (st.key) { const c = cols.find((x) => x.key === st.key);
        rows.sort((a, b) => { const x = val(c, a), y = val(c, b); const k = typeof x === "number" && typeof y === "number" ? x - y : String(x == null ? "" : x).localeCompare(String(y == null ? "" : y), "ko");
          return st.dir === "asc" ? k : -k; }); }
      const th = cols.map((c) => {
        const cls = c.type === "num" ? "is-num" : c.align === "center" ? "is-center" : "";
        const sortable = c.sortable !== false && opts.sortable !== false;
        const sort = sortable ? ` aria-sort="${st.key === c.key ? (st.dir === "asc" ? "ascending" : "descending") : "none"}"` : "";
        const inner = !sortable ? esc(c.label) : `<button class="sort" data-k="${esc(c.key)}">${esc(c.label)}<svg class="sort__icon" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 3.5l3 3 3-3"/></svg></button>`;
        return `<th scope="col" class="${cls}"${sort}>${inner}</th>`; }).join("");
      const tb = rows.map((r) => `<tr class="${opts.rowClass ? opts.rowClass(r) : ""}">${cols.map((c) => {
        const cls = [c.type === "num" ? "is-num" : "", c.align === "center" ? "is-center" : "", c.strong ? "is-strong" : "", c.wrap ? "is-wrap" : ""].join(" ").trim();
        const v = c.format ? c.format(r[c.key], r) : esc(r[c.key]);
        return `<td class="${cls}">${v}</td>`; }).join("")}</tr>`).join("");
      node.innerHTML = `<div class="table-wrap"><table class="dtable${opts.dense ? " dtable--dense" : ""}">${opts.caption ? `<caption class="sr-only">${esc(opts.caption)}</caption>` : ""}<thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table></div>`;
      node.querySelectorAll(".sort").forEach((b) => b.addEventListener("click", () => {
        const k = b.dataset.k; st.dir = st.key === k && st.dir === "desc" ? "asc" : "desc"; st.key = k; draw(); }));
    }
    draw();
  };

  /* ---------- 10. 앱 틀: 사이드바 + 상단 바 ---------- */
  function syncThemeBtn() {
    const b = EA.$("#ea-theme"); if (!b) return;
    const dark = EA.getTheme() === "dark";
    b.innerHTML = EA.icon(dark ? "sun" : "moon");
    b.setAttribute("aria-label", dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
    b.title = b.getAttribute("aria-label");
  }
  EA.shell = (page, view) => {
    const meta = (view && view.meta) || {};
    const nav = EA.$("#ea-nav");
    const holdN = view && view.metrics ? view.metrics.filter((m) => m.verdict === "hold").length : 0;
    const warnN = view && view.quality ? (view.quality.blocked_tables || []).length + (view.quality.warned_tables || []).length : 0;
    const count = (id) => (id === "change" && holdN ? `<span class="nav__count" title="판단 보류 ${holdN}개">${holdN}</span>` : id === "quality" && warnN ? `<span class="nav__count" title="경고 · 차단 테이블 ${warnN}개">${warnN}</span>` : "");
    if (nav) nav.innerHTML = `
      <div class="nav__brand"><span class="nav__mark">${EA.icon("logo")}</span><span><span class="nav__env">${esc(meta.env_name || "정기 업무 분석 환경")}</span><br><span class="nav__envsub">정기 업무 분석 환경</span></span></div>
      <div class="nav__groups">${EA.PAGES.map((g) => `<div class="nav__group"><div class="nav__label">${esc(g.group)}</div>${g.items.map((it) =>
        `<a class="nav__link" href="${it.href}${location.search}"${it.id === page.id ? ' aria-current="page"' : ""}>${EA.icon(it.icon)}${esc(it.label)}${count(it.id)}</a>`).join("")}</div>`).join("")}</div>
      <div class="nav__foot">${view && !view.empty ? `판정 규칙 <b>${esc(meta.judge_rule)}</b><br>스냅샷 형식 <b>${esc(meta.schema_version || "")}</b> · 계산 ${esc(F.num(meta.run_seconds, 1))}초` : ""}</div>`;
    const tb = EA.$("#ea-topbar");
    const period = EA.getPeriod();
    if (tb) tb.innerHTML = `
      <div class="topbar__title"><span class="topbar__crumb">${esc(page.group || "")}</span><h1>${esc(page.title)}</h1></div>
      <dl class="topbar__meta">
        <div class="meta-item"><dt>${esc(EA.config.PERIODS[period])} 기간</dt><dd>${meta.period_start ? `${esc(meta.period_short)} · ${esc(F.range(meta.period_start, meta.period_end))}` : "—"}</dd></div>
        <div class="meta-item"><dt>데이터 마감</dt><dd>${meta.data_cutoff ? esc(F.dateFull(meta.data_cutoff)) : "—"}</dd></div>
        <div class="meta-item"><dt>스냅샷</dt><dd>${meta.snapshot_at ? esc(F.datetime(meta.snapshot_at)) : "—"}</dd></div>
      </dl>
      <div class="topbar__controls">
        <div class="seg" role="group" aria-label="주기">${Object.entries(EA.config.PERIODS).map(([k, l]) => `<button type="button" data-period="${k}" aria-pressed="${k === period}">${l}</button>`).join("")}</div>
        <button type="button" class="iconbtn" id="ea-theme"></button>
      </div>`;
    syncThemeBtn();
    document.querySelectorAll("[data-period]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.period !== period) EA.setPeriod(b.dataset.period); }));
    const tbtn = EA.$("#ea-theme"); if (tbtn) tbtn.addEventListener("click", () => EA.setTheme(EA.getTheme() === "dark" ? "light" : "dark"));
    document.title = `${page.title} — ${meta.env_name || "정기 업무 분석 환경"}`;
  };

  /** 페이지 시작점. page: {id, title, group}, render(view, ctx) */
  EA.boot = async (page, render) => {
    const period = EA.getPeriod();
    const view = await EA.loadSnapshot(period);
    if (page.shell !== false) EA.shell(page, view);
    const main = EA.$("#ea-page");
    if (view.empty) {
      main.innerHTML = `<section class="card">${U.emptyState({ title: `${EA.config.PERIODS[period]} 스냅샷이 아직 없습니다`,
        body: `<code>${esc(view.file)}</code>을 찾지 못했습니다. <code>python pipeline/run.py --cycle ${period}</code> → <code>python tools/verify.py</code> → <code>python tools/publish_site.py</code> 순서로 돌리면 이 파일이 생깁니다.` })}</section>`;
      window.__ready = true; return;
    }
    try { await render(view, { period, page }); }
    catch (e) { console.error(e); main.insertAdjacentHTML("afterbegin", U.alertBand("gate", { title: "화면을 그리지 못했습니다", body: esc(e.message) })); }
    requestAnimationFrame(() => { C.resizeAll(); setTimeout(() => { window.__ready = true; }, 60); });
  };
})();
