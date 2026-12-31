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
  const state = { page: PAGES[0], filters: noFilters(), focus: null, pick: null, drill: { on: false, level: 0, week: null }, mark: null, unknown: null, tables: new Set(), sorts: {} };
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
    const one = v.focus || (state.filters.motor ? v.m : null), home = state.page.id === "trang-chu";
    const go = (state.page.id === "dong-co" ? "" : one ? `<a class="pill strong" href="#dong-co/${one.code}">Xem chi tiết ${one.code}</a>` : `<button class="pill" type="button" disabled>${home ? "Chọn" : "Lọc"} một máy để xem chi tiết</button>`)
      + (home ? "" : `<button class="pill" type="button" data-back>Quay lại</button>`);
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
      + card("attention", "Máy cần chú ý", { sub: open.length ? "Bấm chuột phải vào một máy để xem chi tiết" : "", body: attention, after: M.overloadNote(v.listed) && `<p class="warn">${esc(M.overloadNote(v.listed))}</p>` })
      + `<section class="card route"><h2>${v.m ? `Đi tới ${v.m.code}` : "Chưa chọn máy"}</h2>${v.m ? facts(M.location(v.m)) : ""}</section></div>`;
  }

  function trendPage(v) {
    const m = v.m, end = v.days[v.days.length - 1], recent = v.days.filter((d) => d > end - 95);
    const f = state.filters, now = end === M.last;
    const start = (day) => M.last - 7 * Math.floor((M.last - day) / 7) - 6, from = start(end) - 77;
    const { on, week } = state.drill, daily = state.drill.level === 1 && (week == null || v.days.some((d) => start(d) === week));
    const slots = [...new Set(v.days.filter((d) => (daily && week != null ? start(d) === week : d >= from)).map((d) => (daily ? d : start(d))))];
    const slotOf = (d) => (daily ? d : start(d)), marked = slots.includes(state.mark), share = {};
    for (const x of v.scope) for (const [d, k, minutes] of x.hotCauses) if (v.inDates(d)) { const of = share[`${slotOf(d)}-${k}`] ||= {}; of[x.code] = (of[x.code] || 0) + minutes / 60; }
    const hottest = (s, k) => { const [code, hours] = Object.entries(share[`${s}-${k}`]).sort((a, b) => b[1] - a[1])[0]; return `${code} (${fmt(hours, 1)} giờ)`; };
    const weeks = slots.map((s) => {
      const hours = M.causeHours(v.scope, (d) => v.inDates(d) && slotOf(d) === s, "hotCauses"), total = sum([...hours.values()]);
      const parts = [1, 2, 4, 3, 0].filter((k) => hours.get(k)).map((k) => ({ cause: k, value: hours.get(k), color: C.CAUSE_COLOR[k],
        tip: [["Tuần từ", M.dmy(start(s))], ["Ngày", daily ? M.dmy(s) : null], ["Lý do", CAUSES[k], C.CAUSE_COLOR[k]], ["Số giờ quá nóng", fmt(hours.get(k), 1)], [daily ? "Cả ngày" : "Cả tuần", fmt(total, 1)], ["Nóng nhiều nhất", hottest(s, k)]] }));
      return { label: M.dm(s), parts, total, dim: marked && state.mark !== s, attrs: `data-slot="${s}" tabindex="0" role="button" aria-label="${daily ? "Ngày" : "Tuần từ"} ${M.dm(s)}, ${fmt(total, 1)} giờ quá nóng"` };
    });
    const short = daily ? [] : slots.map((s) => [s, v.days.filter((d) => start(d) === s).length]).filter((p) => p[1] < 7);
    const partial = short.length === 1 ? `; tuần ${M.dm(short[0][0])} chỉ có ${short[0][1]} ngày` : short.length ? `; ${short.length} tuần không đủ 7 ngày` : "";
    const causes = [1, 2, 3, 4, 0].filter((k) => weeks.some((w) => w.parts.some((p) => p.cause === k)));
    const byMonth = {}, byBin = BINS.map(() => 0);
    for (const x of v.scope) for (const [d, bin, minutes] of x.hot) if (v.inDates(d)) { const k = `${M.yearOf[d]}-${M.monthOf[d]}`; byMonth[k] = (byMonth[k] || 0) + minutes / 60; byBin[bin] += minutes / 60; }
    const years = [2025, 2026].filter((y) => !f.year || f.year === y), months = [...Array(12).keys()].map((i) => i + 1).filter((k) => !f.months.size || f.months.has(k));
    const main = (y, k) => { const top = M.topCause(v.scope, (d) => v.inDates(d) && M.yearOf[d] === y && M.monthOf[d] === k, "hotCauses"); return top && CAUSES[top.cause]; };
    const total = sum(byBin), none = "Không có giờ quá nóng", color = { 2025: "#8A94A0", 2026: "#2370CD" };
    return headline(v, M.trendHeadline(m), rangeText(true)) + cards(M.trendCards(v.scope, m)) + `<div class="grid trend">`
      + card("ga", `Nhiệt độ ${m ? m.code : ""}${now ? " và 14 ngày tới" : ""}`, m && recent.length ? {
        legend: C.legend([["#B9D0EA", "Đo mỗi ngày"], ["#2370CD", "Xu hướng"], ["#0D2F52", "Dự báo"]].slice(0, now ? 3 : 2).map(([c, t]) => [C.dot(c), t])),
        draw: (w, h) => C.temperature(w, h, { label: "Nhiệt độ đỉnh theo ngày và dự báo", M, m, days: recent, trend: true }), table: () => temperatureTable(m, recent),
      } : { body: nothing("Không có số liệu") })
      + card("gb", "Số giờ quá nóng và lý do", causes.length ? {
        sub: daily ? "Bấm ↑ để về các tuần" : (on ? "Bấm một cột để xem từng ngày" : "Bấm ↓ rồi bấm một cột để xem từng ngày") + partial,
        back: `<span class="drill">${[["up", "↑", "Drill up", !daily], ["mode", "↓", on ? "Tắt drill down" : "Bật drill down", false], ["next", "⇊", "Đi tới cấp tiếp theo", daily]].map(([act, mark, name, off]) => `<button type="button" data-drill="${act}" title="${name}" aria-label="${name}" ${act === "mode" ? `aria-pressed="${on}"` : ""} ${off ? "disabled" : ""}>${mark}</button>`).join("")}</span>`, legend: C.legend(causes.map((k) => [C.dot(C.CAUSE_COLOR[k]), CAUSES[k]])),
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng và lý do", bars: weeks, stacked: true, values: true }),
        table: () => [[daily ? "Ngày" : "Tuần từ", ...causes.map((k) => CAUSES[k]), "Tổng (giờ)"], ...weeks.map((b) => [b.label, ...causes.map((k) => fmt((b.parts.find((p) => p.cause === k) || { value: 0 }).value, 1)), fmt(b.total, 1)])],
      } : { body: nothing("Không có giờ quá nóng trong 12 tuần qua") })
      + card("gc", "Tháng nào hay quá nóng (giờ)", total ? {
        legend: C.legend(years.map((y) => [C.dot(color[y]), String(y)])),
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng theo tháng", bars: months.map((k) => ({ label: "T" + k, parts: years.map((y) => { const value = byMonth[`${y}-${k}`] || 0; return { value, color: color[y], tip: value ? [["Tháng", "T" + k], ["Năm", String(y), color[y]], ["Số giờ quá nóng", fmt(value, 1)], ["Lý do chính", main(y, k)]] : null }; }) })) }),
        table: () => [["Tháng", ...years.map((y) => `${y} (giờ)`)], ...months.map((k) => ["T" + k, ...years.map((y) => (y === 2026 && k === 12 ? "chưa có" : fmt(byMonth[`${y}-${k}`] || 0, 1)))])],
      } : { body: nothing(none) })
      + card("gd", "Lúc nào trong ngày hay quá nóng (giờ)", total ? {
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng theo giờ trong ngày", values: true, bars: BINS.map((b, i) => ({ label: b, parts: [{ value: byBin[i], color: "#7FA8D6", tip: [["Giờ trong ngày", b], ["Số giờ quá nóng", fmt(byBin[i], 1)], ["Tỷ lệ", fmt((100 * byBin[i]) / total) + "%"]] }] })) }),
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
    const m = M.byCode.get(code), [reach, why] = M.reachWords(m), cause = M.cause7(m), days = []; for (let d = M.last - 94; d <= M.last; d++) days.push(d);
    return `<b>${esc(`${m.code}: ${m.name}`)}</b>` + pairs([["Mức", LEVELS[M.level(m)], C.LEVEL_COLOR[M.level(m)]], ["Vì sao", cause == null ? "–" : CAUSES[cause]], ["Cần làm", M.decision(m)], ["Tới giới hạn sau", reach + (why ? `, ${why}` : "")]])
      + `<p>Nhiệt độ 95 ngày qua và 14 ngày tới</p>` + C.temperature(302, 90, { label: "Nhiệt độ 95 ngày qua và 14 ngày tới", M, m, days, trend: true, compact: true });
  }
  let tipOn = null;
  const pairs = (rows) => `<dl>${rows.map(([k, x, color]) => `<dt>${color ? C.dot(color) : ""}${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}</dl>`;
  function showTip(e) {
    const t = e.target, tip = $("tip");
    const el = t.closest && (t.closest("[data-tip],[data-motor]") || (e.type === "focusin" && t.matches(".bar") && t.querySelector("[data-tip]")));
    if (!el || !$("menu").hidden) { tip.hidden = true; tipOn = null; return; }
    if (el !== tipOn) { tip.innerHTML = el.dataset.motor ? motorTip(el.dataset.motor) : pairs(JSON.parse(el.dataset.tip)); tip.className = el.dataset.motor ? "page" : ""; tip.hidden = false; tipOn = el; }
    const box = el.getBoundingClientRect(), x = e.clientX || box.right, y = e.clientY || box.top;
    tip.style.left = Math.max(4, x + 14 + tip.offsetWidth > innerWidth ? x - tip.offsetWidth - 14 : x + 14) + "px";
    tip.style.top = Math.max(4, Math.min(y + 14, innerHeight - tip.offsetHeight - 6)) + "px";
  }
  const hideTip = () => { $("tip").hidden = true; tipOn = null; };

  function closeMenu() { $("menu").hidden = true; }
  function openMenu(e) {
    const motor = e.target.closest("[data-motor]"), slot = e.target.closest("[data-slot]");
    if (!motor && !slot) return closeMenu();
    e.preventDefault(); hideTip();
    const item = (attrs, name) => `<button type="button" role="menuitem" ${attrs}>${name}</button>`, daily = !$("main").querySelector("[data-drill=next]:not(:disabled)");
    $("menu").innerHTML = motor ? `<div class="sub">${item('aria-haspopup="true"', "Drill through<i>›</i>")}<div role="menu">${PAGES.slice(1).map((p) => item(`data-go="${p.id}/${motor.dataset.motor}"`, p.nav)).join("")}</div></div>`
      : daily ? item('data-drill="up"', "Drill up") : item(`data-drill="down" data-to="${slot.dataset.slot}"`, "Drill down") + item('data-drill="next"', "Đi tới cấp tiếp theo");
    const menu = $("menu"), box = (motor || slot).getBoundingClientRect(), x = e.clientX || box.left + box.width / 2, y = e.clientY || box.top + box.height / 2, sub = motor ? 130 : 0;
    menu.hidden = false;
    menu.style.left = Math.max(4, Math.min(x, innerWidth - menu.offsetWidth - sub - 6)) + "px";
    menu.style.top = Math.max(4, Math.min(y, innerHeight - 90)) + "px";
    menu.querySelector("button").focus({ preventScroll: true });
  }
  function drill(kind, week = null) {
    const d = state.drill;
    if (kind === "mode") d.on = !d.on;
    else { d.level = kind === "up" ? 0 : 1; d.week = kind === "down" ? week : null; state.mark = null; }
    render();
  }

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
  function clearAll() { state.focus = state.pick = state.mark = null; state.drill = { on: false, level: 0, week: null }; resetFilters(); render(); }

  function render() {
    const v = view(); charts = []; hideTip(); closeMenu();
    const title = state.page.title(v.m), held = document.activeElement && $("main").contains(document.activeElement) && document.activeElement.closest("[data-motor],[data-table],[data-slot],[data-drill]");
    const again = held && document.activeElement.matches(":focus-visible") && (held.dataset.motor ? `[data-motor="${held.dataset.motor}"][tabindex], [data-motor="${held.dataset.motor}"] button` : held.dataset.table ? `[data-table="${held.dataset.table}"]` : held.dataset.drill ? `[data-drill="${held.dataset.drill}"]:not(:disabled), [data-drill="mode"]` : `[data-slot="${held.dataset.slot}"]`);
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
    if (state.page === PAGES[0]) state.pick = state.focus;
    state.page = PAGES.find((p) => p.id === id) || PAGES[0];
    state.focus = state.page === PAGES[0] ? state.pick : null;
    state.unknown = code && !M.byCode.has(code) ? code.slice(0, 12) : null;
    if (M.byCode.has(code)) {
      if (!M.filterMotors(state.filters).some((m) => m.code === code)) resetFilters();
      state.focus = code;
    }
    render(); scrollTo(0, 0);
  }
  function act(e) {
    const hit = (s) => e.target.closest(s), t = hit("[data-table]"), slot = hit("[data-slot]"), motor = hit("[data-motor]");
    if (hit("[data-sort]")) return toggleSort(hit("[data-sort]"));
    if (hit("[data-drill]")) return drill(hit("[data-drill]").dataset.drill);
    if (!(t || slot || motor || hit("[data-unfocus],[data-back]"))) return showTip(e);
    if (t) { state.tables[state.tables.has(t.dataset.table) ? "delete" : "add"](t.dataset.table); render(); }
    else if (hit("[data-unfocus]")) { state.focus = null; if (location.hash.includes("/")) history.replaceState(history.state, "", "#" + state.page.id); render(); }
    else if (hit("[data-back]")) { if (history.state.depth) history.back(); else location.hash = "trang-chu"; }
    else if (slot) {
      const s = +slot.dataset.slot;
      if (state.drill.on && $("main").querySelector("[data-drill=next]:not(:disabled)")) return drill("down", s);
      state.mark = state.mark === s ? null : s; render();
      if (e.clientX) showTip({ target: document.elementFromPoint(e.clientX, e.clientY), clientX: e.clientX, clientY: e.clientY });
    }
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
  $("main").addEventListener("contextmenu", openMenu);
  $("menu").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.go) { closeMenu(); location.hash = b.dataset.go; }
    else if (b.dataset.drill) drill(b.dataset.drill, +b.dataset.to);
  });
  $("menu").addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return;
    const list = [...$("menu").querySelectorAll("button")]; e.preventDefault(); list[(list.indexOf(document.activeElement) + step + list.length) % list.length].focus();
  });
  document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#menu")) closeMenu(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeMenu(); hideTip(); if (!$("filters").hidden) openFilters(false); } });
  $("main").addEventListener("pointermove", showTip); $("main").addEventListener("pointerleave", hideTip);
  $("main").addEventListener("focusin", showTip); $("main").addEventListener("focusout", hideTip);
  addEventListener("scroll", () => { hideTip(); closeMenu(); }, { passive: true });
  addEventListener("hashchange", () => { if (!history.state) depth++; mark(); route(); });
  let wait; addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(drawCharts, 120); });
  route();
})();
