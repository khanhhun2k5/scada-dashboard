(function () {
  "use strict";
  const { fmt, sum, lower, LEVELS, BINS } = window.Metrics, C = window.Charts, { esc } = C;
  const M = window.Metrics.create(window.DATA), CAUSES = M.causes;
  const $ = (id) => document.getElementById(id);
  const icon = (name, tone = "2370cd") => `<img src="web/icons/${name}-${tone}.svg" alt="">`;

  const PAGES = [
    { id: "trang-chu", nav: "Trang chủ", icon: "house-chimney", title: () => "Máy nào đang quá nóng?", render: homePage },
    { id: "xu-huong", nav: "Dự báo", icon: "chart-line-up", title: () => "Sắp tới sẽ ra sao?", render: trendPage },
    { id: "dong-co", nav: "Từng máy", icon: "engine", title: (m) => (m ? `${m.code}: ${m.name}` : "Từng máy"), render: motorPage },
  ];
  const noFilters = () => ({ year: null, months: new Set(), areas: new Set(), levels: new Set(), motor: "" });
  const state = { page: PAGES[0], filters: noFilters(), focus: null, week: null, unknown: null, tables: new Set(), sorts: {} };
  let charts = [];

  function view() {
    const listed = M.filterMotors(state.filters), focus = listed.find((m) => m.code === state.focus) || null;
    const scope = focus ? [focus] : listed;
    return { listed, focus, scope, m: focus || [...listed].sort(M.byRisk)[0] || null, days: M.filterDays(state.filters), inDates: M.inDates(state.filters) };
  }

  function card(cls, title, { sub = "", legend = "", body, draw, table, after = "", back = "", at = 0 }) {
    const id = "p" + charts.length, key = `${state.page.id}-${cls}`, asTable = table && state.tables.has(key);
    charts.push(asTable || !draw ? null : { id, draw, at });
    const content = asTable ? dataTable(table()) : body || "";
    return `<section class="card ${cls}"><header><div><h2>${esc(title)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div><div class="tools">${back}${table ? `<button class="tableview" type="button" data-table="${key}" aria-pressed="${!!asTable}">${asTable ? "Biểu đồ" : "Bảng số"}</button>` : ""}</div></header>${asTable ? "" : legend}<div class="plot ${asTable || body ? "scroll" : ""}" id="${id}">${content}</div>${after}</section>`;
  }
  const dataTable = ([head, ...rows]) => `<table class="data"><thead><tr>${head.map((h, i) => `<th class="${i ? "num" : ""}" scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? "num" : ""}">${esc(c ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const nothing = (s) => `<p class="empty">${esc(s)}</p>`;
  function drawCharts() {
    for (const c of charts) {
      if (!c) continue;
      const host = $(c.id), w = host.clientWidth, h = host.clientHeight;
      if (w > 60 && h > 60) host.innerHTML = c.draw(w, h);
      if (c.at) host.scrollLeft = c.at * host.scrollWidth - w / 2;
    }
  }
  const sortKey = (table) => `${state.page.id}-${table.closest(".card").className}`;
  function sortTables() {
    for (const table of $("main").querySelectorAll("table.data")) {
      const body = table.tBodies[0], rows = [...body.rows], chosen = state.sorts[sortKey(table)];
      [...table.tHead.rows[0].cells].forEach((th, i) => {
        const dir = chosen && chosen.col === i ? chosen.dir : 0;
        th.innerHTML = `<button type="button" data-sort="${i}" title="Sắp xếp theo cột này">${th.innerHTML}<i aria-hidden="true">${dir ? (dir > 0 ? "▲" : "▼") : "↕"}</i></button>`;
        if (dir) th.setAttribute("aria-sort", dir > 0 ? "ascending" : "descending");
      });
      if (chosen) body.append(...rows.sort((a, b) => window.Metrics.compareCells(a.cells[chosen.col].textContent, b.cells[chosen.col].textContent, chosen.dir)));
    }
  }
  function toggleSort(button) {
    const key = sortKey(button.closest("table")), col = +button.dataset.sort, old = state.sorts[key];
    const dir = !old || old.col !== col ? 1 : old.dir > 0 ? -1 : 0;
    if (dir) state.sorts[key] = { col, dir }; else delete state.sorts[key];
    const card = `.${[...button.closest(".card").classList].join(".")}`;
    render(); $("main").querySelector(`${card} [data-sort="${col}"]`).focus({ preventScroll: true });
  }
  const cards = (list) => `<div class="cards">${list.map((k) => `<section class="kpi">${icon(k.icon)}<h2>${esc(k.title)}</h2><b style="color:${k.color}">${esc(k.value)}</b>${k.change ? `<div><b style="color:${k.change.color}">${esc(k.change.text)}</b><span>${esc(k.note)}</span></div>` : ""}</section>`).join("")}</div>`;
  function headline(v, words, range) {
    const chip = v.focus ? `<button class="pill" type="button" data-unfocus title="Bỏ chọn">Đang chọn ${v.focus.code} ✕</button>` : "";
    const go = state.page.id !== "dong-co" && v.m ? `<a class="pill" href="#dong-co/${v.m.code}">Xem chi tiết ${v.m.code}</a>` : state.page.id === "dong-co" ? `<button class="pill" type="button" data-back>Quay lại</button>` : "";
    return `<div class="headline">${icon("bulb")}<strong>${esc((state.unknown ? `Không có máy "${state.unknown}"; đang hiện ${v.m ? v.m.code : "mọi máy"}. ` : "") + words)}</strong><span>${esc(range)}</span>${chip}${go}</div>`;
  }
  function rangeText(dates) {
    const f = state.filters, months = [...f.months].sort((a, b) => a - b).map((x) => "T" + x).join(", ");
    const when = dates && (f.year || months) ? `Biểu đồ: ${[months, f.year || "2025 và 2026"].filter(Boolean).join(" năm ")}` : "";
    return [when, [...f.areas].join(", "), [...f.levels].sort().map((k) => LEVELS[k]).join(", "), f.motor].filter(Boolean).join(" | ");
  }
  const levelLegend = () => C.legend([1, 2, 3, 4].map((k) => [C.key(k), LEVELS[k]]));

  function homePage(v) {
    const open = v.listed.filter((m) => M.level(m) <= 3).sort(M.byRisk);
    const row = (m) => {
      const cause = M.cause7(m), [reach, why] = M.reachWords(m), late = M.dueIn(m) < 0, waited = M.unattended(m);
      const cells = [C.levelIcon(M.level(m), LEVELS[M.level(m)]), `<button class="rowlink" type="button">${m.code}: ${esc(m.name)}</button>`, cause == null ? "–" : esc(CAUSES[cause]),
        esc(reach) + (why ? `<small>${esc(why)}</small>` : ""), ["Chưa giao", "Đã báo", "Đã nhận", "Đang sửa"][M.step(m)] + (waited ? `<small>chờ ${waited} ngày</small>` : "")];
      return `<tr data-motor="${m.code}" class="${v.focus === m ? "on" : ""}">${cells.map((c) => `<td>${c}</td>`).join("")}<td class="${late ? "late" : ""}">${M.dueText(m)}</td></tr>`;
    };
    const attention = open.length ? `<table><thead><tr>${["Mức", "Máy", "Vì sao", "Tới giới hạn sau", "Việc sửa", "Hạn sửa"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${open.map(row).join("")}</tbody></table>` : nothing("Không có máy nào cần chú ý");
    const facts = (list) => `<dl class="facts">${list.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}</dl>`;
    return headline(v, M.homeHeadline(v.listed), rangeText(false)) + cards(M.homeCards(v.listed, v.m)) + `<div class="grid home">`
      + card("map", "Máy nằm ở đâu", { legend: levelLegend(), at: v.m ? v.m.x / 480 : 0, after: `<p class="swipe">Vuốt ngang để xem cả nhà máy</p>`, draw: () => C.siteMap({ M, motors: v.listed, m: v.m, plan: window.DATA.plan }),
        table: () => [["Máy", "Mức", "Vị trí", "Ô", "Từ xưởng (m)"], ...[...v.listed].sort(M.byRisk).map((m) => [`${m.code}: ${m.name}`, LEVELS[M.level(m)], m.building, m.grid, m.walk])] })
      + card("attention", "Máy cần chú ý", { body: attention, after: M.overloadNote(v.listed) && `<p class="warn">${esc(M.overloadNote(v.listed))}</p>` })
      + `<section class="card route"><h2>${v.m ? `Đi tới ${v.m.code}` : "Chưa chọn máy"}</h2>${v.m ? facts(M.location(v.m)) : ""}</section></div>`;
  }

  function trendPage(v) {
    const m = v.m, end = v.days[v.days.length - 1], recent = v.days.filter((d) => d > end - 95);
    const f = state.filters, now = end === M.last;
    const start = (day) => M.last - 7 * Math.floor((M.last - day) / 7) - 6, from = start(end) - 77;
    const daily = state.week != null && v.days.some((d) => start(d) === state.week);
    const slots = [...new Set(v.days.filter((d) => d >= from).map((d) => (daily ? d : start(d))))].filter((d) => !daily || start(d) === state.week);
    const weeks = slots.map((s) => {
      const hours = M.causeHours(v.scope, (d) => v.inDates(d) && (daily ? d === s : start(d) === s), "hotCauses");
      const parts = [1, 2, 4, 3, 0].filter((k) => hours.get(k)).map((k) => ({ cause: k, value: hours.get(k), color: C.CAUSE_COLOR[k] }));
      return { label: M.dm(s), parts, total: sum(parts, (p) => p.value), attrs: `data-range="${daily ? `${s},${s}` : `${s},${s + 6}`}"` + (daily ? "" : ` data-week="${s}" tabindex="0" role="button" aria-label="Tuần từ ${M.dm(s)}, xem từng ngày"`) };
    });
    const short = daily ? [] : slots.map((s) => [s, v.days.filter((d) => start(d) === s).length]).filter((p) => p[1] < 7);
    const partial = short.length === 1 ? `; tuần ${M.dm(short[0][0])} chỉ có ${short[0][1]} ngày` : short.length ? `; ${short.length} tuần không đủ 7 ngày` : "";
    const causes = [1, 2, 3, 4, 0].filter((k) => weeks.some((w) => w.parts.some((p) => p.cause === k)));
    const byMonth = {}, byBin = BINS.map(() => 0);
    for (const x of v.scope) for (const [d, bin, minutes] of x.hot) if (v.inDates(d)) { const k = `${M.yearOf[d]}-${M.monthOf[d]}`; byMonth[k] = (byMonth[k] || 0) + minutes / 60; byBin[bin] += minutes / 60; }
    const years = [2025, 2026].filter((y) => !f.year || f.year === y), months = [...Array(12).keys()].map((i) => i + 1).filter((k) => !f.months.size || f.months.has(k));
    const total = sum(byBin), none = "Không có giờ quá nóng", color = { 2025: "#8A94A0", 2026: "#2370CD" };
    return headline(v, M.trendHeadline(m), rangeText(true)) + cards(M.trendCards(v.scope, m)) + `<div class="grid trend">`
      + card("ga", `Nhiệt độ ${m ? m.code : ""}${now ? " và 14 ngày tới" : ""}`, m && recent.length ? {
        legend: C.legend([["#B9D0EA", "Đo mỗi ngày"], ["#2370CD", "Xu hướng"], ["#0D2F52", "Dự báo"]].slice(0, now ? 3 : 2).map(([c, t]) => [C.dot(c), t])),
        draw: (w, h) => C.temperature(w, h, { label: "Nhiệt độ đỉnh theo ngày và dự báo", M, m, days: recent, trend: true }), table: () => temperatureTable(m, recent),
      } : { body: nothing("Không có số liệu") })
      + card("gb", "Số giờ quá nóng mỗi tuần và lý do", causes.length ? {
        sub: daily ? `Tuần từ ${M.dm(state.week)}` : `Bấm một cột để xem từng ngày${partial}`,
        back: daily ? `<button class="tableview" type="button" data-week="">← Về các tuần</button>` : "", legend: C.legend(causes.map((k) => [C.dot(C.CAUSE_COLOR[k]), CAUSES[k]])),
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng mỗi tuần", bars: weeks, stacked: true, values: true }),
        table: () => [[daily ? "Ngày" : "Tuần từ", ...causes.map((k) => CAUSES[k]), "Tổng (giờ)"], ...weeks.map((b) => [b.label, ...causes.map((k) => fmt((b.parts.find((p) => p.cause === k) || { value: 0 }).value, 1)), fmt(b.total, 1)])],
      } : { body: nothing("Không có giờ quá nóng trong 12 tuần qua") })
      + card("gc", "Tháng nào hay quá nóng (giờ)", total ? {
        legend: C.legend(years.map((y) => [C.dot(color[y]), String(y)])),
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng theo tháng", bars: months.map((k) => ({ label: "T" + k, attrs: `data-month="${k}"`, parts: years.map((y) => ({ value: byMonth[`${y}-${k}`] || 0, color: color[y] })) })) }),
        table: () => [["Tháng", ...years.map((y) => `${y} (giờ)`)], ...months.map((k) => ["T" + k, ...years.map((y) => (y === 2026 && k === 12 ? "chưa có" : fmt(byMonth[`${y}-${k}`] || 0, 1)))])],
      } : { body: nothing(none) })
      + card("gd", "Lúc nào trong ngày hay quá nóng (giờ)", total ? {
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng theo giờ trong ngày", values: true, bars: BINS.map((b, i) => ({ label: b, attrs: `data-tip="${esc(`${b} giờ\n${fmt(byBin[i])} giờ quá nóng, ${fmt((100 * byBin[i]) / total)}%`)}"`, parts: [{ value: byBin[i], color: "#7FA8D6" }] })) }),
        table: () => [["Giờ trong ngày", "Số giờ quá nóng"], ...BINS.map((b, i) => [b, fmt(byBin[i], 1)])],
      } : { body: nothing(none) }) + "</div>";
  }
  function temperatureTable(m, days) {
    const ahead = days[days.length - 1] === M.last ? m.forecast.slice(1) : [];
    return [["Ngày", "Nóng nhất (°C)", "Dự báo (°C)", "Có thể từ–đến"], ...ahead.slice().reverse().map((f) => [M.dmy(M.last + f[0]), "", fmt(f[1]), `${fmt(f[2])}–${fmt(f[3])}`]), ...days.slice().reverse().map((d) => [M.dmy(d), fmt(m.peak[d], 1), "", ""])];
  }

  function motorPage(v) {
    const m = v.m, days = v.days;
    const top = headline(v, M.motorHeadline(m), rangeText(true)) + cards(M.motorCards(m));
    if (!m) return top;
    const repairs = m.events.filter((e) => e[1] === "Sửa chữa" && v.inDates(e[0])).map((e) => e[0]), events = m.events.filter((e) => v.inDates(e[0]));
    const heat = (e) => (e[1] === "Báo sớm" || e[4] == null ? null : e[4]), shade = (t, day) => { const [, , critical, limit] = M.limitsAt(m, day); return t == null ? "" : t >= limit ? "#F0A8A2" : t >= critical ? "#F9D5D1" : "#FDF0EE"; };
    
    const log = `<table class="data"><thead><tr><th scope="col">Ngày</th><th scope="col">Việc xảy ra</th><th scope="col">Chi tiết</th><th class="num" scope="col">Số giờ</th><th class="num" scope="col">°C</th></tr></thead><tbody>${events.map((e) => `<tr><td>${M.dmy(e[0])}</td><td>${esc(M.plain(e[1]))}</td><td class="wrap">${esc(M.plain(e[2]))}</td><td class="num">${fmt(e[3], 1)}</td><td class="num" style="background:${shade(heat(e), e[0])}">${fmt(heat(e), 1)}</td></tr>`).join("")}</tbody></table>`;
    return top + `<div class="grid motor"><section class="card ga"><h2>Thông tin máy</h2><dl class="facts">${M.profile(m).map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}</dl></section>`
      + card("gb", "Nhiệt độ qua các lần sửa", days.length ? {
        legend: C.legend([[C.dot("#2370CD"), "Đo mỗi ngày"], ['<svg viewBox="-8 -9 16 16"><path d="M0-8L7.5 5H-7.5Z" fill="#0D2F52"/></svg>', "Sửa chữa"], [C.dot("#0D2F52"), "Dự báo"]]),
        draw: (w, h) => C.temperature(w, h, { label: "Nhiệt độ qua các lần sửa", M, m, days, repairs }), table: () => temperatureTable(m, days),
      } : { body: nothing("Không có số liệu") })
      + card("gc", "Dấu hiệu bất thường", m.signs.length ? {
        sub: "Tính theo mức cho phép (vạch vàng)", draw: (w, h) => C.signs(w, h, { label: "Bốn dấu hiệu so với mức cho phép", rows: m.signs.map((s) => [M.plain(s[0]), ...s.slice(1)]) }),
        table: () => [["Dấu hiệu", "Đo được", "Cho phép", "%"], ...m.signs.map((s) => [M.plain(s[0]), C.signValue(s[1], s[2]), C.signValue(s[3], s[2]), fmt(s[4] * 100)])],
      } : { body: nothing("Máy không chạy trong 7 ngày qua") })
      + card("gf", "Nhật ký", { body: events.length ? log : nothing("Chưa có gì") }) + "</div>";
  }

  function motorTip(code) {
    const m = M.byCode.get(code), [reach, why] = M.reachWords(m), days = []; for (let d = M.last - 94; d <= M.last; d++) days.push(d);
    return `<b>${esc(`${m.code}: ${m.name}`)}</b>${LEVELS[M.level(m)]}: ${esc(lower(M.decision(m)))}<br>Tới giới hạn sau: ${esc(lower(reach) + (why ? ` (${why})` : ""))}${C.temperature(270, 90, { label: "Nhiệt độ 95 ngày cuối và dự báo", M, m, days, trend: true, compact: true })}`;
  }
  function rangeTip(title, inRange) {
    const list = view().scope, days = view().days.filter(inRange), ok = new Set(days);
    const hours = (m) => sum(m.hot, (h) => (ok.has(h[0]) ? h[2] : 0)) / 60, top = M.topCause(list, (d) => ok.has(d), "hotCauses");
    const hot = list.map((m) => [m.code, hours(m)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]), total = sum(hot, (x) => x[1]);
    const most = hot.length > 1 ? `<br>Nhiều nhất: ${hot.slice(0, 3).map(([code, h]) => `${code} ${fmt(h)} giờ`).join(", ")}` : "";
    return `<b>${esc(title)}</b>${fmt(total)} giờ quá nóng, ${hot.length === 1 ? hot[0][0] : `${hot.length} máy`}${most}<br>${top ? `Lý do chính: ${lower(CAUSES[top.cause])} (${fmt(top.share * 100)}%)` : "Không có máy quá nóng"}`;
  }
  function tipFor(el) {
    const d = el.dataset;
    if (d.range) { const [from, to] = d.range.split(",").map(Number), seen = view().days.filter((x) => x >= from && x <= to), a = seen[0], b = seen[seen.length - 1]; return rangeTip(a === b ? M.dmy(a) : `Từ ${M.dm(a)} đến ${M.dmy(b)}`, (x) => x >= a && x <= b); }
    if (d.month) return ["2025", "2026"].filter((y) => (!state.filters.year || state.filters.year === +y) && !(y === "2026" && d.month === "12")).map((y) => rangeTip(`Tháng ${d.month}/${y}`, (x) => M.monthOf[x] === +d.month && M.yearOf[x] === +y)).join("<br>");
    if (d.motor) return motorTip(d.motor);
    const [first, ...rest] = d.tip.split("\n");
    return `<b>${esc(first)}</b>${rest.map(esc).join("<br>")}`;
  }
  let tipOn = null;
  function showTip(e) {
    const el = e.target.closest && e.target.closest("[data-tip],[data-range],[data-month],[data-motor]"), tip = $("tip");
    if (!el) { tip.hidden = true; tipOn = null; return; }
    if (el !== tipOn) { tip.innerHTML = tipFor(el); tip.hidden = false; tipOn = el; }
    const box = el.getBoundingClientRect(), x = e.clientX || box.right, y = e.clientY || box.top;
    tip.style.left = Math.max(4, x + 14 + tip.offsetWidth > innerWidth ? x - tip.offsetWidth - 14 : x + 14) + "px";
    tip.style.top = Math.max(4, Math.min(y + 14, innerHeight - tip.offsetHeight - 6)) + "px";
  }
  const hideTip = () => { $("tip").hidden = true; tipOn = null; };

  function drawFilters() {
    const check = (name, value, label) => `<label><input type="checkbox" name="${name}" value="${esc(value)}">${esc(label)}</label>`;
    $("filters").innerHTML = `<header><h2>Bộ lọc</h2><button type="button" data-close title="Thu gọn"><img src="web/icons/angle-double-left-0d2f52.svg" alt="Thu gọn bộ lọc"></button></header>
      <label class="field"><span>Năm</span><select name="year"><option value="">Tất cả</option><option>2025</option><option>2026</option></select></label>
      <fieldset><legend>Tháng</legend><div class="checks months">${[...Array(12).keys()].map((i) => check("months", i + 1, "T" + (i + 1))).join("")}</div>
        <p class="hint">Năm và tháng chỉ đổi các biểu đồ.</p></fieldset>
      <fieldset><legend>Khu vực</legend><div class="checks">${[...new Set(M.motors.map((m) => m.area))].sort((a, b) => a.localeCompare(b, "vi")).map((a) => check("areas", a, a)).join("")}</div></fieldset>
      <fieldset><legend>Mức</legend><div class="checks">${[1, 2, 3, 4].map((k) => check("levels", k, LEVELS[k])).join("")}</div></fieldset>
      <label class="field"><span>Máy</span><select name="motor"></select></label>
      <button class="primary" type="button" data-clear>Xóa mọi bộ lọc</button>`;
  }
  function syncMotors() {
    const f = state.filters, fits = M.filterMotors({ ...f, motor: "" }), has = (code) => fits.some((m) => m.code === code);
    if (!has(f.motor)) f.motor = "";
    if (f.motor || !has(state.focus)) state.focus = null;
    const select = $("filters").querySelector("[name=motor]");
    select.innerHTML = `<option value="">Tất cả (${fits.length})</option>` + fits.map((m) => `<option value="${m.code}">${m.code}: ${esc(m.name)}</option>`).join("");
    select.value = f.motor;
  }
  function resetFilters() { $("filters").reset(); state.filters = noFilters(); syncMotors(); }
  function readFilters() {
    const form = new FormData($("filters")), all = (k, f = (x) => x) => new Set(form.getAll(k).map(f));
    state.filters = { year: +form.get("year") || null, months: all("months", Number), areas: all("areas"), levels: all("levels", Number), motor: form.get("motor") };
    syncMotors();
  }
  function openFilters(open) {
    $("filters").hidden = !open; document.body.classList.toggle("filtering", open); hideTip(); drawCharts(); $("open").setAttribute("aria-expanded", open);
    (open ? $("filters").querySelector("select") : $("open")).focus();
  }
  function clearAll() { state.focus = state.week = null; resetFilters(); render(); }

  function render() {
    const v = view(); charts = []; hideTip();
    const title = state.page.title(v.m), held = document.activeElement && $("main").contains(document.activeElement) && document.activeElement.closest("[data-motor],[data-table],[data-week]");
    const again = held && (held.dataset.motor ? `[data-motor="${held.dataset.motor}"][tabindex], [data-motor="${held.dataset.motor}"] button` : held.dataset.table ? `[data-table="${held.dataset.table}"]` : "[data-week]");
    const f = state.filters, used = [f.year, f.months.size, f.areas.size, f.levels.size, f.motor].filter(Boolean).length;
    $("used").textContent = used; $("used").hidden = !used; $("open").title = used ? `Mở bộ lọc, đang dùng ${used}` : "Mở bộ lọc";
    $("title").textContent = title; document.title = title + " | Nhiệt độ động cơ";
    $("nav").innerHTML = PAGES.map((p) => `<a href="#${p.id}" ${p === state.page ? 'aria-current="page"' : ""}>${icon(p.icon, "4fc3f7")}${p.nav}</a>`).join("");
    $("main").innerHTML = v.days.length ? state.page.render(v) : headline(v, "Không có ngày nào khớp bộ lọc", rangeText(true));
    drawCharts(); sortTables();
    if (again) { const el = $("main").querySelector(again); if (el) el.focus({ preventScroll: true }); }
  }
  function route() {
    const [id, code] = location.hash.slice(1).split("/");
    if (id === "main") return;
    state.page = PAGES.find((p) => p.id === id) || PAGES[0];
    state.unknown = code && !M.byCode.has(code) ? code.slice(0, 12) : null;
    if (M.byCode.has(code)) {
      if (!M.filterMotors(state.filters).some((m) => m.code === code)) resetFilters();
      state.focus = code;
    }
    render(); scrollTo(0, 0);
  }
  function act(e) {
    const hit = (s) => e.target.closest(s), t = hit("[data-table]"), week = hit("[data-week]"), motor = hit("[data-motor]");
    if (hit("[data-sort]")) return toggleSort(hit("[data-sort]"));
    if (!(t || week || motor || hit("[data-unfocus],[data-back]"))) return showTip(e);
    if (t) { state.tables[state.tables.has(t.dataset.table) ? "delete" : "add"](t.dataset.table); render(); }
    else if (hit("[data-unfocus]")) { state.focus = null; if (location.hash.includes("/")) history.replaceState(history.state, "", "#" + state.page.id); render(); }
    else if (hit("[data-back]")) { if (history.state.depth) history.back(); else location.hash = "trang-chu"; }
    else if (week) { state.week = week.dataset.week === "" ? null : +week.dataset.week; render(); }
    else if (motor) { state.focus = state.focus === motor.dataset.motor ? null : motor.dataset.motor; render(); }
  }

  let depth = 0;
  function mark() {
    if (history.state && history.state.depth != null) depth = history.state.depth;
    else history.replaceState({ depth }, "");
  }

  drawFilters(); syncMotors(); mark();
  $("source").textContent = `Dữ liệu mô phỏng ${M.motors.length} máy, đến ${M.dmy(M.last)}` + (window.DATA.reporting < M.motors.length ? `; ${M.motors.length - window.DATA.reporting} máy mất số đo` : "");
  $("open").addEventListener("click", () => openFilters($("filters").hidden));
  $("clear").addEventListener("click", clearAll);
  $("filters").addEventListener("change", () => { readFilters(); render(); });
  $("filters").addEventListener("submit", (e) => e.preventDefault());
  $("filters").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) openFilters(false); if (e.target.closest("[data-clear]")) clearAll(); });
  $("main").addEventListener("click", act);
  $("main").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("g[tabindex]")) { e.preventDefault(); act(e); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { hideTip(); if (!$("filters").hidden) openFilters(false); } });
  $("main").addEventListener("pointermove", showTip); $("main").addEventListener("pointerleave", hideTip);
  $("main").addEventListener("focusin", showTip); $("main").addEventListener("focusout", hideTip);
  addEventListener("scroll", hideTip, { passive: true });
  addEventListener("hashchange", () => { if (!history.state) depth++; mark(); route(); });
  let wait; addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(drawCharts, 120); });
  route();
})();
