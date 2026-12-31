(function () {
  "use strict";
  const { fmt, sum, lower, LEVELS, BINS } = window.Metrics, C = window.Charts, { esc } = C;
  const M = window.Metrics.create(window.DATA), CAUSES = M.causes;
  const $ = (id) => document.getElementById(id);
  const icon = (name, tone = "2370cd") => `<img src="web/icons/${name}-${tone}.svg" alt="">`;

  const PAGES = [
    { id: "trang-chu", nav: "Trang chủ", icon: "house-chimney", title: () => "Cảnh báo nhiệt độ động cơ", render: homePage },
    { id: "xu-huong", nav: "Dự báo", icon: "chart-line-up", title: () => "Xu hướng và dự báo nhiệt độ động cơ", render: trendPage },
    { id: "dong-co", nav: "Từng máy", icon: "engine", title: (m) => (m ? `Chi tiết động cơ ${m.code}, ${m.name}` : "Chi tiết động cơ"), render: motorPage },
  ];
  const noFilters = () => ({ year: null, months: new Set(), areas: new Set(), levels: new Set(), motor: "" });
  const state = { page: PAGES[0], filters: noFilters(), focus: null, pick: null, drill: { on: false, level: 0, week: null }, sel: null, focusSrc: "", unknown: null, tables: new Set(), sorts: {} };
  let charts = [];

  function view() {
    const listed = M.filterMotors(state.filters), focus = listed.find((m) => m.code === state.focus) || null;
    const scope = focus ? [focus] : listed, sel = state.sel, base = focus || !sel ? scope : listed.filter((m) => (!sel.area || m.area === sel.area) && (!sel.level || M.level(m) === sel.level));
    return { listed, focus, scope, sel, base, m: focus || [...base].sort(M.byRisk)[0] || null, days: M.filterDays(state.filters), inDates: M.inDates(state.filters) };
  }

  function card(cls, title, { sub = "", legend = "", body, draw, table, after = "", back = "", at = 0 }) {
    const id = "p" + charts.length, key = `${state.page.id}-${cls}`, asTable = table && state.tables.has(key);
    charts.push(asTable || !draw ? null : { id, draw, at });
    const content = asTable ? dataTable(table()) : body || "";
    return `<section class="card ${cls}"><header><div><h2>${esc(title)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div><div class="tools">${back}${table ? `<button class="tableview" type="button" data-table="${key}" aria-pressed="${!!asTable}">${asTable ? "Biểu đồ" : "Bảng số"}</button>` : ""}</div></header>${asTable ? "" : legend}<div class="plot ${asTable || body ? "scroll" : ""}" id="${id}">${content}</div>${after}</section>`;
  }
  const dataTable = ([head, ...rows]) => `<table class="data"><thead><tr>${head.map((h, i) => `<th class="${i ? "num" : ""}" scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr ${r.attrs || ""}>${r.map((c, i) => `<td class="${i ? "num" : ""}">${esc(c ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const line = (cells, attrs, dim) => Object.assign(cells, { attrs: attrs + (dim ? ' class="dim"' : "") });
  const pick = (s) => `data-pick="${esc(JSON.stringify(s))}"`;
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
    const chip = (v.focus ? `<button class="pill" type="button" data-unfocus title="Bỏ chọn">Đang chọn ${v.focus.code} ✕</button>` : "")
      + (v.sel ? `<button class="pill" type="button" data-unselect title="Bỏ chọn">Đang chọn: ${esc(selectionName(v.sel))} ✕</button>` : "");
    const one = v.focus || (state.filters.motor ? v.m : null), home = state.page.id === "trang-chu";
    const go = state.page.id === "dong-co" ? "" : one ? `<a class="pill strong" href="#dong-co/${one.code}">Xem chi tiết ${one.code}</a>` : `<button class="pill" type="button" disabled>${home ? "Chọn" : "Lọc"} một máy để xem chi tiết</button>`;
    return `<div class="headline">${icon("bulb")}<strong>${esc((state.unknown ? `Không có máy "${state.unknown}"; đang hiện ${v.m ? v.m.code : "mọi máy"}. ` : "") + words)}</strong><span>${esc(range)}</span>${chip}${go}</div>`;
  }
  function rangeText(dates) {
    const f = state.filters, months = [...f.months].sort((a, b) => a - b).map((x) => "T" + x).join(", ");
    const when = dates && (f.year || months) ? `Biểu đồ: ${[months, f.year || "2025 và 2026"].filter(Boolean).join(" năm ")}` : "";
    return [when, [...f.areas].join(", "), [...f.levels].sort().map((k) => LEVELS[k]).join(", "), f.motor].filter(Boolean).join(" | ");
  }
  function homePage(v) {
    const { base, focus, sel } = v, active = !!(focus || sel), fromTable = focus && state.focusSrc === "attention";
    const open = (fromTable ? v.listed : base).filter((m) => M.level(m) <= 3 || m === focus).sort(M.byRisk);
    const row = (m) => {
      const cause = M.cause7(m), [reach, why] = M.reachWords(m), late = M.dueIn(m) < 0, waited = M.unattended(m);
      const cells = [C.levelIcon(M.level(m), LEVELS[M.level(m)]), `<button class="rowlink" type="button">${m.code}: ${esc(m.name)}</button>`, cause == null ? "–" : esc(CAUSES[cause]),
        esc(reach) + (why ? `<small>${esc(why)}</small>` : ""), (M.level(m) === 4 ? "–" : ["Chưa giao", "Đã báo", "Đã nhận", "Đang sửa"][M.step(m)]) + (waited ? `<small>chờ ${waited} ngày</small>` : "")];
      return `<tr data-motor="${m.code}" class="${focus === m ? "on" : focus ? "dim" : ""}">${cells.map((c) => `<td>${c}</td>`).join("")}<td class="${late ? "late" : ""}">${M.dueText(m)}</td></tr>`;
    };
    const attention = open.length ? `<table><thead><tr>${["Mức", "Máy", "Lý do", "Thời gian tới giới hạn", "Việc sửa", "Hạn sửa"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${open.map(row).join("")}</tbody></table>` : nothing("Không có máy nào cần chú ý");
    const facts = (list) => `<dl class="facts">${list.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}</dl>`;
    const hours = (list) => M.hotHours(list, M.last - 29, M.last), zones = [...new Set(v.listed.map((m) => m.area))].map((area) => {
      const all = v.listed.filter((m) => m.area === area), value = hours(all), on = hours(all.filter((m) => base.includes(m)));
      return { name: area, value, on, color: "#7FA8D6", attrs: pick({ area }), tip: [["Khu vực", area], ["Số máy", fmt(all.length)], ["Số giờ quá nóng", fmt(value, 1)], ["Phần đang chọn", active ? fmt(on, 1) : null]] };
    }).sort((a, b) => b.value - a.value);
    const words = focus ? M.focusHeadline(focus) : M.homeHeadline(base, sel ? "phần đang chọn" : "bộ lọc"), note = M.overloadNote(base);
    return headline(v, words, rangeText(false)) + cards(M.homeCards(base, v.m)) + `<div class="grid home">`
      + card("map", "Vị trí các máy", { legend: C.legend([1, 2, 3, 4].map((k) => [C.key(k), LEVELS[k], pick({ level: k }), sel && sel.level && sel.level !== k])), at: v.m ? v.m.x / 480 : 0, after: `<p class="swipe">Vuốt ngang để xem cả nhà máy</p>`,
        draw: (w, h) => C.siteMap({ k: matchMedia("(max-width: 720px)").matches ? 1 : Math.min(1.75, Math.max(.9, (h / w) * (480 / 280))), M, motors: v.listed, m: v.m, plan: window.DATA.plan, faded: (o) => active && !base.includes(o) }),
        table: () => [["Máy", "Mức", "Vị trí", "Ô", "Từ xưởng (m)"], ...[...v.listed].sort(M.byRisk).map((m) => line([`${m.code}: ${m.name}`, LEVELS[M.level(m)], m.building, m.grid, m.walk], `data-motor="${m.code}" tabindex="0"`, active && !base.includes(m)))] })
      + card("attention", "Danh sách máy cần chú ý", { sub: open.length ? "Bấm một máy để lọc cả trang, bấm chuột phải để xem chi tiết" : "", body: attention, after: note && `<p class="warn">${esc(note)}</p>` })
      + `<section class="card route"><header><h2>${v.m ? `Đường đi tới ${v.m.code}` : "Đường đi tới máy"}</h2></header>${v.m ? facts(M.location(v.m)) : nothing("Chưa có máy nào")}</section>`
      + card("zone", "Số giờ quá nóng theo khu vực", zones.some((z) => z.value) ? {
        sub: "30 ngày qua", draw: (w, h) => C.rows(w, h, { label: "Số giờ quá nóng theo khu vực, 30 ngày qua", rows: zones, active }),
        table: () => [["Khu vực", "Số giờ quá nóng"], ...zones.map((z) => line([z.name, fmt(z.value, 1)], z.attrs + ' tabindex="0"', active && !z.on))],
      } : { sub: "30 ngày qua", body: nothing("Không có giờ quá nóng") }) + "</div>";
  }

  const hit = (s, d, cause, bin) => (s.from == null || (d >= s.from && d <= s.to)) && (s.year == null || M.yearOf[d] === s.year) && (s.month == null || M.monthOf[d] === s.month) && (s.cause == null || cause === s.cause) && (s.bin == null || bin === s.bin);
  function selectionName(s) {
    const when = s.from == null ? "" : s.from === s.to ? `Ngày ${M.dmy(s.from)}` : `Tuần từ ${M.dmy(s.from)}`;
    return [s.area, LEVELS[s.level] && `Mức ${lower(LEVELS[s.level])}`, when, s.month && `Tháng ${s.month}${s.year ? "/" + s.year : ""}`, s.bin != null && `Khung ${BINS[s.bin]} giờ`, s.cause != null && CAUSES[s.cause]].filter(Boolean).join(", ");
  }
  function summary(motors, inDates, sel) {
    const by = {}, causes = {}, s = { hours: 0, total: 0, motors: 0, days: new Set(), causes: new Set() };
    for (const m of motors) for (const [d, k, minutes, bin] of m.hotCauses) if (inDates(d)) {
      const h = minutes / 60; s.total += h;
      if (hit(sel, d, k, bin)) { s.hours += h; by[m.code] = (by[m.code] || 0) + h; causes[k] = (causes[k] || 0) + h; s.days.add(d); s.causes.add(k); }
    }
    const first = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0], top = first(by), cause = first(causes);
    s.motors = Object.keys(by).length; s.top = top && top[0];
    s.words = `${selectionName(sel)}: ` + (top ? `${fmt(s.hours)} giờ quá nóng` + (s.motors > 1 ? ` ở ${s.motors} máy, nhiều nhất là ${top[0]} (${fmt(top[1])} giờ)` : motors.length > 1 ? `, chỉ ở ${top[0]}` : "")
      + (sel.cause == null ? `, chủ yếu do ${lower(CAUSES[cause[0]])}` : "") : "không có giờ quá nóng");
    return s;
  }

  function trendPage(v) {
    const { sel } = v, f = state.filters, picked = sel && summary(v.scope, v.inDates, sel);
    const m = (sel && !v.focus && M.byCode.get(sel.code || picked.top)) || v.m; v = { ...v, m };
    const start = (day) => M.last - 7 * Math.floor((M.last - day) / 7) - 6, final = v.days[v.days.length - 1];
    const dated = sel && (sel.from != null || sel.month) ? v.days.filter((d) => hit({ ...sel, cause: null, bin: null }, d)) : [], lastPicked = dated[dated.length - 1];
    const close = !dated.length || lastPicked > final - 95, recent = v.days.filter((d) => (close ? d > final - 95 : d >= lastPicked - 60 && d <= lastPicked + 34)), now = recent[recent.length - 1] === M.last;
    const end = dated.length && lastPicked < start(final) - 77 ? lastPicked : final, from = start(end) - 77;
    const { on, week } = state.drill, daily = state.drill.level === 1 && (week == null || v.days.some((d) => start(d) === week));
    const slots = [...new Set(v.days.filter((d) => (daily && week != null ? start(d) === week : d >= from && d <= end)).map((d) => (daily ? d : start(d))))];
    const slotOf = (d) => (daily ? d : start(d));
    const cube = { slot: {}, month: {}, bin: {} }, add = (group, key, code, h, isOn) => { const c = cube[group][key] ||= { value: 0, on: 0, by: {} }; c.value += h; if (isOn) c.on += h; c.by[code] = (c.by[code] || 0) + h; };
    for (const x of v.scope) for (const [d, k, minutes, bin] of x.hotCauses) if (v.inDates(d)) {
      const h = minutes / 60, isOn = !sel || hit(sel, d, k, bin);
      add("slot", `${slotOf(d)}-${k}`, x.code, h, isOn); add("month", `${M.yearOf[d]}-${M.monthOf[d]}`, x.code, h, isOn); add("bin", bin, x.code, h, isOn);
    }
    const none0 = { value: 0, on: 0, by: {} }, get = (group, key) => cube[group][key] || none0;
    const hottest = (c) => { const [code, hours] = Object.entries(c.by).sort((a, b) => b[1] - a[1])[0]; return `${code} (${fmt(hours, 1)} giờ)`; };
    const chosen = (c) => ["Phần đang chọn", sel ? fmt(c.on, 1) : null];
    const weeks = slots.map((s) => {
      const list = [1, 2, 4, 3, 0].map((k) => [k, get("slot", `${s}-${k}`)]).filter((x) => x[1].value), total = sum(list, (x) => x[1].value), range = { from: s, to: daily ? s : s + 6 };
      const parts = list.map(([k, c]) => ({ cause: k, value: c.value, on: c.on, color: C.CAUSE_COLOR[k], attrs: pick({ ...range, cause: k }),
        tip: [["Tuần từ", M.dmy(start(s))], ["Ngày", daily ? M.dmy(s) : null], ["Lý do", CAUSES[k], C.CAUSE_COLOR[k]], ["Số giờ quá nóng", fmt(c.value, 1)], [daily ? "Cả ngày" : "Cả tuần", fmt(total, 1)], chosen(c), ["Nóng nhiều nhất", hottest(c)]] }));
      return { label: M.dm(s), parts, total, attrs: `data-slot="${s}" ${pick(range)} tabindex="0" role="button" aria-label="${daily ? "Ngày" : "Tuần từ"} ${M.dm(s)}, ${fmt(total, 1)} giờ quá nóng"` };
    });
    const short = daily ? [] : slots.map((s) => [s, v.days.filter((d) => start(d) === s).length]).filter((p) => p[1] < 7);
    const partial = short.length === 1 ? `; tuần ${M.dm(short[0][0])} chỉ có ${short[0][1]} ngày` : short.length ? `; ${short.length} tuần không đủ 7 ngày` : "";
    const causes = [1, 2, 3, 4, 0].filter((k) => weeks.some((w) => w.parts.some((p) => p.cause === k)));
    const years = [2025, 2026].filter((y) => !f.year || f.year === y), months = [...Array(12).keys()].map((i) => i + 1).filter((k) => !f.months.size || f.months.has(k));
    const main = (y, k) => { const top = M.topCause(v.scope, (d) => v.inDates(d) && M.yearOf[d] === y && M.monthOf[d] === k, "hotCauses"); return top && CAUSES[top.cause]; };
    const total = sum(BINS.map((_, i) => get("bin", i).value)), none = "Không có giờ quá nóng", color = { 2025: "#8A94A0", 2026: "#2370CD" }, active = !!sel, off = (c) => active && !c;
    return headline(v, sel ? picked.words : M.trendHeadline(m), rangeText(true)) + cards(M.trendCards(v.scope, m, picked)) + `<div class="grid trend">`
      + card("ga", `Nhiệt độ ${m ? m.code : ""}${now ? " và dự báo 14 ngày" : ""}`, m && recent.length ? {
        legend: C.legend([["#B9D0EA", "Đo mỗi ngày"], ["#2370CD", "Xu hướng"], ["#0D2F52", "Dự báo"]].slice(0, now ? 3 : 2).map(([c, t]) => [C.dot(c), t])),
        draw: (w, h) => C.temperature(w, h, { label: "Nhiệt độ theo ngày và dự báo", M, m, days: recent, trend: true, marks: dated.length ? dated : sel ? recent.filter((d) => m.hotCauses.some((r) => r[0] === d && hit(sel, d, r[1], r[3]))) : [], pick: (d) => pick({ from: d, to: d, code: m.code }) }), table: () => temperatureTable(m, recent),
      } : { body: nothing("Không có số liệu") })
      + card("gb", "Số giờ quá nóng theo thời gian và lý do", causes.length ? {
        sub: daily ? "Bấm ↑ để về các tuần" : (on ? "Bấm một cột để xem từng ngày" : "Bấm ↓ rồi bấm một cột để xem từng ngày") + partial,
        back: `<span class="drill">${[["up", "↑", "Drill up", !daily], ["mode", "↓", on ? "Tắt drill down" : "Bật drill down", false], ["next", "⇊", "Đi tới cấp tiếp theo", daily]].map(([act, mark, name, no]) => `<button type="button" data-drill="${act}" title="${name}" aria-label="${name}" ${act === "mode" ? `aria-pressed="${on}"` : ""} ${no ? "disabled" : ""}>${mark}</button>`).join("")}</span>`,
        legend: C.legend(causes.map((k) => [C.dot(C.CAUSE_COLOR[k]), CAUSES[k], pick({ cause: k }), sel && sel.cause != null && sel.cause !== k])),
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng theo thời gian và lý do", bars: weeks, stacked: true, values: true, active }),
        table: () => [[daily ? "Ngày" : "Tuần từ", ...causes.map((k) => CAUSES[k]), "Tổng (giờ)"], ...weeks.map((b, i) => line([b.label, ...causes.map((k) => fmt((b.parts.find((p) => p.cause === k) || { value: 0 }).value, 1)), fmt(b.total, 1)], pick({ from: slots[i], to: daily ? slots[i] : slots[i] + 6 }) + ' tabindex="0"', off(sum(b.parts, (p) => p.on))))],
      } : { body: nothing("Không có giờ quá nóng trong 12 tuần này") })
      + card("gc", "Số giờ quá nóng theo tháng", total ? {
        sub: "Bấm một cột để lọc cả trang", legend: C.legend(years.map((y) => [C.dot(color[y]), String(y)])),
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng theo tháng", active, bars: months.map((k) => ({ label: "T" + k, attrs: `${pick({ month: k })} tabindex="0" role="button" aria-label="Tháng ${k}"`, parts: years.map((y) => { const c = get("month", `${y}-${k}`); return { value: c.value, on: c.on, color: color[y], attrs: pick({ year: y, month: k }), tip: c.value ? [["Tháng", "T" + k], ["Năm", String(y), color[y]], ["Số giờ quá nóng", fmt(c.value, 1)], chosen(c), ["Lý do chính", main(y, k)]] : null }; }) })) }),
        table: () => [["Tháng", ...years.map((y) => `${y} (giờ)`)], ...months.map((k) => line(["T" + k, ...years.map((y) => (y === 2026 && k === 12 ? "chưa có" : fmt(get("month", `${y}-${k}`).value, 1)))], pick({ month: k }) + ' tabindex="0"', off(sum(years, (y) => get("month", `${y}-${k}`).on))))],
      } : { body: nothing(none) })
      + card("gd", "Số giờ quá nóng theo khung giờ", total ? {
        draw: (w, h) => C.columns(w, h, { label: "Số giờ quá nóng theo khung giờ", values: true, active, bars: BINS.map((b, i) => { const c = get("bin", i); return { label: b, attrs: `${pick({ bin: i })} tabindex="0" role="button" aria-label="Khung ${b} giờ"`, parts: [{ value: c.value, on: c.on, color: "#7FA8D6", tip: [["Khung giờ", b], ["Số giờ quá nóng", fmt(c.value, 1)], ["Tỷ lệ", fmt((100 * c.value) / total) + "%"], chosen(c)] }] }; }) }),
        table: () => [["Khung giờ", "Số giờ quá nóng"], ...BINS.map((b, i) => line([b, fmt(get("bin", i).value, 1)], pick({ bin: i }) + ' tabindex="0"', off(get("bin", i).on)))],
      } : { body: nothing(none) }) + "</div>";
  }
  function temperatureTable(m, days) {
    const ahead = days[days.length - 1] === M.last ? m.forecast.slice(1) : [];
    return [["Ngày", "Nóng nhất (°C)", "Dự báo (°C)", "Khoảng dự báo"], ...ahead.slice().reverse().map((f) => [M.dmy(M.last + f[0]), "", fmt(f[1]), `${fmt(f[2])}–${fmt(f[3])}`]), ...days.slice().reverse().map((d) => [M.dmy(d), fmt(m.peak[d], 1), "", ""])];
  }

  function motorPage(v) {
    const { m, sel } = v, picked = m && sel && summary([m], v.inDates, sel);
    const top = headline(v, picked ? picked.words : M.motorHeadline(m), rangeText(true)) + cards(M.motorCards(m, picked));
    if (!m) return top;
    const day = sel && sel.from != null ? sel.from : null, days = day == null ? v.days : v.days.filter((d) => Math.abs(d - day) <= 45);
    const events = m.events.filter((e) => v.inDates(e[0])), repairs = events.filter((e) => e[1] === "Sửa chữa").map((e) => e[0]);
    const match = (e) => !sel || (day != null ? e[0] === day : M.eventCause(e) === sel.cause), whole = sel && sel.src === "log", shown = whole ? events : events.filter(match);
    const heat = (e) => (e[1] === "Báo sớm" || e[4] == null ? null : e[4]), shade = (t, d) => { const [, , critical, limit] = M.limitsAt(m, d); return t == null ? "" : t >= limit ? "#F0A8A2" : t >= critical ? "#F9D5D1" : "#FDF0EE"; };
    const log = `<table class="data"><thead><tr><th scope="col">Ngày</th><th scope="col">Sự việc</th><th scope="col">Chi tiết</th><th class="num" scope="col">Số giờ</th><th class="num" scope="col">°C</th></tr></thead><tbody>${shown.map((e) => `<tr ${pick({ from: e[0], to: e[0], src: "log" })} tabindex="0" class="${whole ? (match(e) ? "on" : "dim") : ""}"><td>${M.dmy(e[0])}</td><td>${esc(M.plain(e[1]))}</td><td class="wrap">${esc(M.plain(e[2]))}</td><td class="num">${fmt(e[3], 1)}</td><td class="num" style="background:${shade(heat(e), e[0])}">${fmt(heat(e), 1)}</td></tr>`).join("")}</tbody></table>`;
    const faded = (cause) => !!sel && (day == null ? cause !== sel.cause : picked.causes.size > 0 && !picked.causes.has(cause));
    return top + `<div class="grid motor"><section class="card ga"><h2>Thông tin máy</h2><dl class="facts">${M.profile(m).map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}</dl></section>`
      + card("gb", "Nhiệt độ qua các lần sửa", days.length ? {
        legend: C.legend([[C.dot("#2370CD"), "Đo mỗi ngày"], ['<svg viewBox="-8 -9 16 16"><path d="M0-8L7.5 5H-7.5Z" fill="#0D2F52"/></svg>', "Sửa chữa"], [C.dot("#0D2F52"), "Dự báo"]]),
        draw: (w, h) => C.temperature(w, h, { label: "Nhiệt độ qua các lần sửa", M, m, days, repairs: repairs.filter((d) => days.includes(d)), marks: day != null ? [day] : picked ? [...picked.days].sort((a, b) => a - b) : [], pick: (d) => pick({ from: d, to: d }) }), table: () => temperatureTable(m, days),
      } : { body: nothing("Không có số liệu") })
      + card("gc", "Dấu hiệu bất thường", m.signs.length ? {
        sub: "Vạch vàng: mức cho phép; bấm để lọc", draw: (w, h) => C.signs(w, h, { label: "Bốn dấu hiệu so với mức cho phép", rows: m.signs.map((s) => [M.plain(s[0]), ...s.slice(1), `${pick({ cause: M.SIGN_CAUSE[s[0]] })} tabindex="0" role="button" aria-label="${esc(M.plain(s[0]))}"`, faded(M.SIGN_CAUSE[s[0]])]) }),
        table: () => [["Dấu hiệu", "Đo được", "Cho phép", "%"], ...m.signs.map((s) => line([M.plain(s[0]), C.signValue(s[1], s[2]), C.signValue(s[3], s[2]), fmt(s[4] * 100)], pick({ cause: M.SIGN_CAUSE[s[0]] }) + ' tabindex="0"', faded(M.SIGN_CAUSE[s[0]])))],
      } : { body: nothing("Máy không chạy trong 7 ngày qua") })
      + card("gf", "Nhật ký sự cố và sửa chữa", { body: shown.length ? log : nothing(sel ? "Không có sự việc nào khớp phần đang chọn" : "Chưa có sự việc nào") }) + "</div>";
  }

  function motorTip(code) {
    const m = M.byCode.get(code), [reach, why] = M.reachWords(m), cause = M.cause7(m), days = []; for (let d = M.last - 94; d <= M.last; d++) days.push(d);
    return `<b>${esc(`${m.code}: ${m.name}`)}</b>` + pairs([["Mức", LEVELS[M.level(m)], C.LEVEL_COLOR[M.level(m)]], ["Lý do", cause == null ? "–" : CAUSES[cause]], ["Cần làm", M.decision(m)], ["Tới giới hạn", reach + (why ? `, ${why}` : "")]])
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
    else { d.level = kind === "up" ? 0 : 1; d.week = kind === "down" ? week : null; state.sel = null; }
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
  function clearAll() { state.focus = state.pick = state.sel = null; state.drill = { on: false, level: 0, week: null }; resetFilters(); render(); }

  function render() {
    const v = view(); charts = []; hideTip(); closeMenu();
    const title = state.page.title(v.m), held = document.activeElement && $("main").contains(document.activeElement) && document.activeElement.closest("[data-motor],[data-table],[data-pick],[data-drill]");
    const again = held && document.activeElement.matches(":focus-visible") && (held.dataset.motor ? `[data-motor="${held.dataset.motor}"][tabindex], [data-motor="${held.dataset.motor}"] button` : held.dataset.table ? `[data-table="${held.dataset.table}"]` : held.dataset.drill ? `[data-drill="${held.dataset.drill}"]:not(:disabled), [data-drill="mode"]` : `[data-pick="${CSS.escape(held.dataset.pick)}"]`);
    const places = state.drawn === state.page ? [...$("main").querySelectorAll(".plot.scroll")].map((p) => [`#${p.id}.scroll`, p.scrollTop]) : []; state.drawn = state.page;
    const f = state.filters, used = [f.year, f.months.size, f.areas.size, f.levels.size, f.motor].filter(Boolean).length;
    $("used").textContent = used; $("used").hidden = !used; $("open").title = used ? `Mở bộ lọc, đang dùng ${used}` : "Mở bộ lọc";
    $("title").textContent = title; $("back").hidden = state.page === PAGES[0]; document.title = title + " | Nhiệt độ động cơ";
    $("nav").innerHTML = PAGES.map((p) => `<a href="#${p.id}" ${p === state.page ? 'aria-current="page"' : ""}>${icon(p.icon, "4fc3f7")}${p.nav}</a>`).join("");
    $("main").innerHTML = v.days.length ? state.page.render(v) : headline(v, "Không có ngày nào khớp bộ lọc", rangeText(true));
    drawCharts(); sortTables();
    for (const [where, y] of places) { const p = $("main").querySelector(where); if (p) p.scrollTop = y; }
    if (again) { const el = $("main").querySelector(again); if (el) el.focus({ preventScroll: true }); }
  }
  function route() {
    const [id, code] = location.hash.slice(1).split("/");
    if (id === "main") return;
    state.sel = null;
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
    const hit = (s) => e.target.closest(s), t = hit("[data-table]"), chosen = hit("[data-pick]"), motor = hit("[data-motor]");
    if (hit("[data-sort]")) return toggleSort(hit("[data-sort]"));
    if (hit("[data-drill]")) return drill(hit("[data-drill]").dataset.drill);
    if (hit("[data-unselect]")) { state.sel = null; return render(); }
    if (!(t || chosen || motor || hit("[data-unfocus]"))) {
      if (!hit(".plot") || hit("table") || !(state.sel || (state.page === PAGES[0] && state.focus))) return showTip(e);
      state.sel = null; if (state.page === PAGES[0]) state.focus = null;
      return render();
    }
    if (t) { state.tables[state.tables.has(t.dataset.table) ? "delete" : "add"](t.dataset.table); render(); }
    else if (hit("[data-unfocus]")) { state.focus = null; if (location.hash.includes("/")) history.replaceState(history.state, "", "#" + state.page.id); render(); }
    else if (chosen) {
      const slot = hit("[data-slot]"), next = JSON.parse(chosen.dataset.pick);
      if (slot && state.drill.on && $("main").querySelector("[data-drill=next]:not(:disabled)")) return drill("down", +slot.dataset.slot);
      state.sel = JSON.stringify(state.sel) === JSON.stringify(next) ? null : next;
      if (state.page === PAGES[0]) state.focus = null;
      render();
      if (e.clientX) showTip({ target: document.elementFromPoint(e.clientX, e.clientY), clientX: e.clientX, clientY: e.clientY });
    }
    else if (motor) { state.sel = null; state.focusSrc = motor.closest(".attention") ? "attention" : "map"; state.focus = state.focus === motor.dataset.motor ? null : motor.dataset.motor; render(); }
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
  $("back").addEventListener("click", () => { if (history.state.depth) history.back(); else location.hash = "trang-chu"; });
  $("filters").addEventListener("change", () => { readFilters(); render(); });
  $("filters").addEventListener("submit", (e) => e.preventDefault());
  $("filters").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) openFilters(false); if (e.target.closest("[data-clear]")) clearAll(); });
  $("main").addEventListener("click", act);
  $("main").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("g[tabindex], tr[tabindex]")) { e.preventDefault(); act(e); } });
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
