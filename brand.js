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
  const boot = EA.boot;
  EA.boot = (page, render) => boot(page, viewer && AU.maker_pages.includes(page.id)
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
    // 업무 흐름 지도 — docs/전체_흐름.html 을 site/ 에 복사한 한 장짜리. 같은 자리에 둔다.
    // 이번 주 보고서 PDF — tools/make_report_pdf.py 가 만들어 site/ 에 복사한다. 모든 페이지 머리말에 같은 링크를 둔다
    if (controls) controls.insertAdjacentHTML("beforeend", `<a class="brand-pdf" href="report_weekly.pdf" target="_blank" rel="noopener" title="${esc(B.company)} ${esc(reportName("weekly"))} — A4 3쪽">이번 주 보고서 PDF</a><a class="brand-flow" href="전체_흐름.html" title="원본 데이터에서 메일까지 한 장 — 단계마다 들어오는 것 · 나가는 것 · 사람이 정한 것 · 멈추는 조건">업무 흐름 지도</a>`);
    const brand = EA.$("#ea-nav .nav__brand");
    if (brand) brand.innerHTML = `${mark()}<span class="nav__env">${esc(reportName(period))}</span><span class="nav__envsub">${esc(B.team)}</span>`;
    const title = EA.$("#ea-topbar .topbar__title");
    if (title) title.insertAdjacentHTML("afterbegin", `<span class="brand-line">${esc(line(period))}</span>`);   // 인쇄에는 사이드바가 없어 여기 이름이 남는다
    document.title = `${page.title} — ${B.company} ${reportName(period)}`;
  };
})();
