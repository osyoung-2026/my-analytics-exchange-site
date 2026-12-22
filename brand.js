/* 기관 이름 · 보고서 이름 · 로고를 화면에 넣고, 보는 사람 · 만드는 사람 단추와 업무 이름 사전을 적용한다. 값은 assets/brand-data.js(= rules/brand.yaml)에서만 온다.
   공통 스크립트(assets/common.js)는 고치지 않고, 틀을 그린 뒤 덧입힌다. common.js 바로 다음에 불러온다. */
(function () {
  "use strict";
  const B = window.EA_BRAND, EA = window.EA;
  if (!B || !EA) return;
  const esc = EA.esc;
  const reportName = (period) => B.report_name[period] || B.report_name.weekly;
  const line = (period) => `${B.company} ${B.team} · ${reportName(period)} · 받는 사람 ${B.recipient}`;
  const mark = () => (B.logo
    ? `<img class="brand-logo" src="${esc(B.logo)}" alt="${esc(B.company)}">`
    : `<span class="brand-name">${esc(B.company)}</span>`);

  const F = EA.fmt, U = EA.ui;

  // ── 보는 사람 · 만드는 사람 (rules/brand.yaml audience · names) ─────────────
  // 화면 글자만 바꾼다. 스냅샷 · 파일은 그대로다
  const AU = B.audience, NM = B.names, KEY = "ea.audience";
  let audience = AU.default;
  try { const s = localStorage.getItem(KEY); if (s === "viewer" || s === "maker") audience = s; } catch (e) { /* 저장소가 막히면 기본값 */ }
  const viewer = audience === "viewer";
  document.documentElement.setAttribute("data-audience", audience);
  EA.isMaker = () => !viewer;

  const words = NM.tables, files = NM.files, fields = NM.fields;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // 파일 이름(앞의 폴더까지). 규칙 파일 뒤에 붙는 절 이름(«targets.yaml forecast · targets»)은 함께 뗀다
  const KEYNAME = String.raw`[a-z_]+(?:\[\])?(?:\.[a-z_]+(?:\[\])?)*(?![\w./\[])`;
  const FILE = new RegExp(String.raw`(?:\.?[\w-]+/)*[\w\-가-힣]*[\w-]\.(yaml|yml|py|json|jsonl|duckdb|csv|js|md|sql|cmd|html|parquet)(?![A-Za-z0-9_])`
    + `(?:(?<=ya?ml) ${KEYNAME}(?: · ${KEYNAME})*)?`, "g");
  const DIR = /(?:[\w-]+\/)*metrics\/(?!\w)/g;
  const PATH = /(?<![\w./-])[a-z][a-z_]*(?:\[[^\]]*\])?(?:\.[a-zA-Z0-9_]+(?:\[[^\]]*\])?)+/g;
  const bare = Object.assign({}, fields, words);   // 점 없이 혼자 나오는 이름
  const wordList = Object.keys(bare).filter((k) => !k.includes(".")).sort((a, b) => b.length - a.length).join("|");
  const WORD = new RegExp(String.raw`(?<![A-Za-z0-9_./-])(${wordList})(?![A-Za-z0-9_-]|\.[A-Za-z])`, "g");

  // 같은 뜻의 다른 말을 하나로 (brand.yaml names.terms). 긴 말부터 — 낱말 앞에 한글 · 영문이 붙어 있으면 건드리지 않는다
  const TERM = new RegExp(`(?<![가-힣A-Za-z])(${Object.keys(NM.terms).sort((a, b) => b.length - a.length).join("|")})(?![A-Za-z])`, "g");

  const fileName = (path, ext) => {
    const base = path.split(" ")[0].split("/").pop();
    if (has(files, base)) return files[base];
    if (/^\d{4}-\d\d-\d\d_\d+_\w+\.json$/.test(base)) return files.approved;
    return NM.unknown[ext === "yml" ? "yaml" : ext] || NM.unknown.json;
  };
  // 점으로 이은 자리 이름 — 앞에서부터 가장 길게 맞는 것. 사전에 없으면 그대로 둔다
  const pathName = (s) => {
    const parts = s.replace(/\[[^\]]*\]/g, "").split(".");
    const any = parts.length === 3 && `${parts[0]}.*.${parts[2]}`;
    if (any && has(fields, any)) return `${parts[1]} ${fields[any]}`;
    if (parts.length === 2 && has(fields, `${parts[0]}.*`)) return `${parts[1]} ${fields[`${parts[0]}.*`]}`;
    for (let n = parts.length; n > 0; n--) {
      const k = parts.slice(0, n).join(".");
      if (has(fields, k)) return fields[k];
      if (has(words, k)) return words[k];
    }
    return s;
  };
  // 바꾼 이름 뒤의 조사를 받침에 맞춘다 («in_nominations 로» → «초청 추천 기록으로»)
  const JOSA = { "은": ["은", "는"], "는": ["은", "는"], "이": ["이", "가"], "가": ["이", "가"], "을": ["을", "를"], "를": ["을", "를"], "과": ["과", "와"], "와": ["과", "와"], "으로": ["으로", "로"], "로": ["으로", "로"], "의": ["의", "의"], "에": ["에", "에"], "에서": ["에서", "에서"] };
  const MARK = "\u0001";
  const AFTER = new RegExp(`(.)${MARK}(?: ?(에서|으로|은|는|이|가|을|를|과|와|로|의|에)(?=[\\s,.)·]|$))?`, "g");
  const josa = (s) => s.replace(AFTER, (_, last, j) => {
    if (!j) return last;
    const c = last.charCodeAt(0) - 0xac00, tail = c >= 0 && c < 11172 ? c % 28 : 0;
    const batchim = j.endsWith("로") ? tail && tail !== 8 : tail;
    return last + JOSA[j][batchim ? 0 : 1];
  });
  const plain = (text) => josa(String(text)
    .replace(DIR, () => files["metrics/"] + MARK)
    .replace(FILE, (m, ext) => fileName(m, ext) + MARK)
    .replace(PATH, (m) => { const n = pathName(m); return n === m ? m : n + MARK; })
    .replace(WORD, (m) => bare[m] + MARK)).split(MARK).join("")
    .replace(TERM, (m) => NM.terms[m])
    // 날짜 표기: 2026-12-07 → 2026. 12. 7. · 12-10 ~ 12-14 → 12. 10. ~ 12. 14. · 2026-W50 → 2026년 50주차
    .replace(/(?<![\w-])(\d{4})-(\d\d)-(\d\d)(?![\w-])/g, (_, y, m, d) => `${y}. ${+m}. ${+d}.`)
    .replace(/(?<![\w-])(\d\d)-(\d\d) ~ (\d\d)-(\d\d)(?![\w-])/g, (_, a, b, c, d) => `${+a}. ${+b}. ~ ${+c}. ${+d}.`)
    .replace(/(?<![\w-])(\d{4})-W(\d\d)/g, "$1년 $2주차");
  F.plain = (s) => (viewer ? plain(s) : String(s));

  if (viewer) {
    const ATTRS = ["title", "aria-label", "alt"];
    // data-verbatim 안의 글(담당자가 쓴 코멘트 등)은 한 글자도 바꾸지 않는다
    const fixText = (n) => { const p = n.parentNode; if (p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return; if (p && p.closest && p.closest("[data-verbatim]")) return; const v = plain(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; };
    const fixAttrs = (el) => ATTRS.forEach((a) => { const o = el.getAttribute(a); if (o) { const v = plain(o); if (v !== o) el.setAttribute(a, v); } });
    const walk = (node) => {
      if (node.nodeType === 3) return fixText(node);
      if (node.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(node.nodeName)) return;
      fixAttrs(node);
      node.childNodes.forEach(walk);
    };
    new MutationObserver((list) => list.forEach((m) => {
      if (m.type === "characterData") fixText(m.target);
      else if (m.type === "attributes") fixAttrs(m.target);
      else m.addedNodes.forEach(walk);
    })).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    // 아직 없는 화면: 세울 파일 이름 대신 한 문장
    U.notBuilt = () => U.emptyState({ icon: "empty", title: "아직 준비하지 않은 화면입니다", body: "준비되면 이 자리에 보입니다." });
  }

  // 단추 — 고른 것은 다음에 열 때도 그대로. 다시 그리려고 새로 읽는다
  const switcher = () => `<div class="seg ea-audience" role="group" aria-label="보는 방식">${[["viewer", "보는 사람"], ["maker", "만드는 사람"]].map(([k, l]) => `<button type="button" data-audience-pick="${k}" aria-pressed="${k === audience}">${l}</button>`).join("")}</div>`;
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-audience-pick]");
    if (!b || b.dataset.audiencePick === audience) return;
    try { localStorage.setItem(KEY, b.dataset.audiencePick); } catch (e) { return; }
    location.reload();
  });
  // ── 왼쪽 메뉴 묶음: 이번 주 보고 / 전망 / 변화 판정 / 점검 (공통 스크립트의 EA.PAGES 를 덮어쓴다 — 쪽 id 는 그대로)
  EA.PAGES = [
    { group: "이번 주 보고", items: [
      { id: "index", href: "index.html", label: "개요", icon: "grid" },
      { id: "report", href: "report.html", label: "보고서", icon: "doc" },
      { id: "mail", href: "mail.html", label: "메일", icon: "mail" },
      { id: "flow", href: "flow.html", label: "흐름 지도", icon: "map" } ] },
    { group: "전망", items: [
      { id: "review", href: "review.html", label: "주간 리뷰", icon: "doc" },
      { id: "pace", href: "pace.html", label: "목표 페이스", icon: "target" },
      { id: "schedule", href: "schedule.html", label: "일정과 영향", icon: "run" },
      { id: "plan", href: "plan.html", label: "이슈와 대응안", icon: "flask" } ] },
    { group: "변화 판정", items: [
      { id: "change", href: "change.html", label: "변화 판정", icon: "scale" },
      { id: "segments", href: "segments.html", label: "기여도 분석", icon: "split" },
      { id: "experiments", href: "experiments.html", label: "실험 현황", icon: "flask" } ] },
    { group: "점검", items: [
      { id: "quality", href: "quality.html", label: "데이터 품질", icon: "shield" },
      { id: "trends", href: "trends.html", label: "추이", icon: "trend" },
      { id: "definitions", href: "definitions.html", label: "지표 정의 · 계보", icon: "book" } ] },
  ];
  const groupOf = (id) => (EA.PAGES.find((g) => g.items.some((i) => i.id === id)) || {}).group;
  const EXTRA_ICONS = {   // 메뉴에만 쓰는 그림 두 개(공통 그림 모음에 없음)
    mail: '<rect x="1.8" y="3.2" width="12.4" height="9.6" rx="1.4"/><path d="M2.4 4.4L8 9l5.6-4.6"/>',
    map: '<path d="M1.8 3.6l4 -1.4 4.4 1.6 4 -1.4v9.6l-4 1.4-4.4-1.6-4 1.4z"/><path d="M5.8 2.2v9.6M10.2 3.8v9.6"/>',
  };
  const baseIcon = EA.icon;
  EA.icon = (name, cls) => (EXTRA_ICONS[name]
    ? `<svg class="${cls || ""}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${EXTRA_ICONS[name]}</svg>`
    : baseIcon(name, cls));

  // ── 이번 주 결론 · 숫자 넷 — 보고서 1쪽(report.html)과 첫 화면 카드가 같은 문장 · 같은 숫자를 쓰도록 한 곳에서 만든다. 값은 스냅샷에서만 읽는다
  const pathAt = (S, p) => p.split(".").reduce((o, k) => (o == null ? o : o[k]), S);
  EA.weekly = {
    ok: (S) => !!(S && S.cycle === "weekly" && S.review && S.review.ok && S.forecast && S.forecast.items && S.forecast.items.some((x) => x.ok)),
    plain: (S) => (p, d) => esc(F.num(pathAt(S, p), d || 0)),
    signed: (S) => (p, d) => esc(F.signed(pathAt(S, p), d || 0)),
    text: (S) => (p) => esc(pathAt(S, p)),
    // h: {num(path, 자리수) → 글자 · sgn · txt(path)} — 보고서는 숫자마다 스냅샷 경로를 단 칸으로, 화면 카드는 글자만 받는다
    conclusion(S, num) {
      const R = S.review, u = R.unit, FC = S.forecast.items.find((x) => x.ok), T = R.target.value;
      const incl = FC.range && FC.range.includes_target;
      const where = incl ? "범위가 목표에 걸쳐 있어 닿는지 가르기 어렵다" : (FC.range && FC.range.low > T ? "범위 전체가 목표 이상이다" : "범위 전체가 목표 아래다");
      const rng = `${num("review.final.low", 1)}~${num("review.final.high", 1)}`;
      return `지금 비자 서류 ${num("review.remaining.submitted")}${u}이 제출됐고, 목표 ${num("review.target.value")}${u}(${esc(R.target.kind)})까지 ${num("review.remaining.to_target")}${u} 남았다. 평소대로 가면 마감 뒤 최종 ${num("review.final.value", 1)}${u}(범위 ${rng}${u})으로, ${where}. 정할 것: 미제출 ${num("review.final.unsubmitted")}${u}에게 추가 연락을 할지.`;
    },
    stats(S, h) {
      const R = S.review, u = R.unit, rng = `${h.num("review.final.low", 1)}~${h.num("review.final.high", 1)}`;
      const ki = S.kpis.findIndex((k) => k.id === "in_visa_docs_on_time_rate"), K = S.kpis[ki], has = K && K.current && K.current.value != null;
      const out = [
        { k: "비자 서류 제출 인원", v: `${h.num("review.remaining.submitted")}<small>${u}</small>`, sub: `목표 ${h.num("review.target.value")}${u}(${esc(R.target.kind)}) · ${h.num("review.remaining.to_target")}${u} 남음` },
        { k: "마감 뒤 전망(늦은 제출 예상 포함)", v: `${h.num("review.final.value", 1)}<small>${u}</small>`, sub: `범위 ${rng}${u} · 목표와 ${h.sgn("forecast.items.0.baseline.vs_target", 1)}${u}` },
        { k: "미제출 인원", v: `${h.num("review.final.unsubmitted")}<small>${u}</small>`, sub: `발급 ${h.num("review.now.issue")}${u} 가운데 기준일까지 비자 서류를 내지 않은 학생` },
      ];
      if (K) out.push({ k: K.name.replace(/^\[[^\]]*\]\s*/, ""), v: has ? `${h.num(`kpis.${ki}.current.value`, 2)}<small>%</small>` : "—",
        sub: has ? `${h.num(`kpis.${ki}.current.numerator`)}/${h.num(`kpis.${ki}.current.denominator`)}건 · ${h.txt(`kpis.${ki}.verdict.label`)}` : esc(K.verdict.label) });
      return out;
    },
  };
  // 판정이 모두(또는 일부) «판단 보류»인 이유 한 줄 — 스냅샷 지표마다 적힌 이유(checks.sample.why)를 그대로 묶어 센다
  EA.holdLine = (ms) => {
    const hold = (ms || []).filter((m) => m.verdict === "hold" && m.checks && m.checks.sample && m.checks.sample.why);
    if (!hold.length) return "";
    const groups = new Map();
    hold.forEach((m) => { const w = m.checks.sample.why, i = w.indexOf(" — "), head = i < 0 ? w : w.slice(0, i), why = i < 0 ? "" : w.slice(i + 3); const g = groups.get(head) || { why, n: 0 }; g.n += 1; groups.set(head, g); });
    const lead = hold.length === ms.length ? `${ms.length}개 모두 «판단 보류»입니다` : `판단 보류 ${hold.length}개`;
    const parts = [...groups.entries()].map(([head, g]) => `${esc(head)} ${g.n}개${g.why ? `(${esc(g.why)})` : ""}`).join(" · ");
    return `<p class="hold-line" data-verbatim>${lead} — ${parts}</p>`;
  };

  const boot = EA.boot;
  EA.boot = (page, render) => boot(Object.assign({}, page, { group: groupOf(page.id) || page.group }), viewer && AU.maker_pages.includes(page.id)
    ? () => EA.html("#ea-page", `<section class="card">${U.emptyState({ icon: "info", title: "만드는 사람 화면입니다", body: `위의 «만드는 사람» 단추를 누르면 볼 수 있습니다. <a href="${EA.link("review.html")}">주간 리뷰로</a>` })}</section>`)
    : render);

  const drawShell = EA.shell;
  EA.shell = (page, view) => {
    drawShell(page, view);
    const period = EA.getPeriod();
    if (viewer) {
      AU.maker_pages.forEach((id) => { const a = EA.$(`#ea-nav a[href^="${id}.html"]`); if (a) a.remove(); });
      document.querySelectorAll("#ea-nav .nav__group").forEach((g) => { if (!g.querySelector("a")) g.remove(); });
    }
    const controls = EA.$("#ea-topbar .topbar__controls");
    if (controls) controls.insertAdjacentHTML("afterbegin", switcher());
    // 업무 흐름 지도 — docs/전체_흐름.html 을 site/flow.html 로 복사한 한 장짜리(docs 쪽 이름은 그대로). 같은 자리에 둔다.
    // 이번 주 보고서 PDF — tools/make_report_pdf.py 가 만들어 site/ 에 복사한다. 모든 페이지 머리말에 같은 링크를 둔다
    if (controls) controls.insertAdjacentHTML("beforeend", `<a class="brand-pdf" href="report_weekly.pdf" target="_blank" rel="noopener" title="${esc(B.company)} ${esc(reportName("weekly"))} — A4 3쪽">이번 주 보고서 PDF</a><a class="brand-flow" href="flow.html" title="원본 데이터에서 메일까지 한 장 — 단계마다 들어오는 것 · 나가는 것 · 사람이 정한 것 · 멈추는 조건">업무 흐름 지도</a>`);
    const brand = EA.$("#ea-nav .nav__brand");
    if (brand) brand.innerHTML = `${mark()}<span class="nav__env">${esc(reportName(period))}</span><span class="nav__envsub">${esc(B.team)}</span>`;
    const title = EA.$("#ea-topbar .topbar__title");
    if (title) title.insertAdjacentHTML("afterbegin", `<span class="brand-line">${esc(line(period))}</span>`);   // 인쇄에는 사이드바가 없어 여기 이름이 남는다
    document.title = `${page.title} — ${B.company} ${reportName(period)}`;
    // 화면 아래 꼬리말 — 기관 · 예시라는 것 · 데이터 기준일(스냅샷 meta.data_cutoff). 인쇄(보고서 PDF)에는 넣지 않는다
    const main = EA.$(".main");
    if (main && !EA.$(".brand-foot")) {
      const cut = view && view.meta && view.meta.data_cutoff;
      main.insertAdjacentHTML("beforeend", `<footer class="brand-foot" data-verbatim>${esc(B.company)} ${esc(B.team)} · 합성 데이터로 만든 예시 · 데이터 기준일 ${cut ? esc(F.dateFull(cut)) : "—"}</footer>`);
    }
  };
})();
