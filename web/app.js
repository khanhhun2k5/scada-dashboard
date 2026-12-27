/* Trạng thái, điều hướng và ba trang của dashboard. */
(function () {
  "use strict";
  const { fmt, sum, lower, LEVELS, BINS } = window.Metrics, C = window.Charts, { esc } = C;
  const M = window.Metrics.create(window.DATA), CAUSES = window.DATA.causes.map((c) => c[0]);
  const $ = (id) => document.getElementById(id);
  const icon = (name, tone = "2370cd") => `<img src="web/icons/${name}-${tone}.svg" alt="">`;

  const PAGES = [
    { id: "trang-chu", nav: "Trang chủ", icon: "house-chimney", title: () => "Điều hành cảnh báo nhiệt độ", render: homePage },
    { id: "xu-huong", nav: "Xu hướng, dự báo", icon: "chart-line-up", title: () => "Xu hướng, mùa vụ và dự báo", render: trendPage },
    { id: "dong-co", nav: "Động cơ", icon: "engine", title: (m) => "Chi tiết động cơ" + (m ? ` ${m.code}: ${m.name}` : ""), render: motorPage },
  ];
  const noFilters = () => ({ year: null, months: new Set(), areas: new Set(), levels: new Set(), motor: "" });
  // focus: máy vừa được bấm trên bản đồ, bảng hoặc biểu đồ. week: kỳ 7 ngày đang mở xuống từng ngày.
  const state = { page: PAGES[0], filters: noFilters(), focus: null, week: null, tables: new Set() };
  let charts = [];

  /** Phạm vi hiện tại. `listed`: máy qua bộ lọc; `scope`: thêm lựa chọn bằng cách bấm; `m`: máy đang xem. */
  function view() {
    const listed = M.filterMotors(state.filters), focus = listed.find((m) => m.code === state.focus) || null;
    const scope = focus ? [focus] : listed;
    return { listed, focus, scope, m: focus || [...listed].sort(M.byRisk)[0] || null, days: M.filterDays(state.filters), inDates: M.inDates(state.filters) };
  }

  /* ---- Khung thẻ và biểu đồ ---- */
  function card(cls, title, { sub = "", legend = "", body, draw, table, after = "" }) {
    const id = "p" + charts.length, asTable = table && state.tables.has(title);
    charts.push(asTable || !draw ? null : { id, draw });
    const content = asTable ? dataTable(table()) : body || "";
    return `<section class="card ${cls}"><header><div><h2>${esc(title)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div>${table ? `<button class="tableview" type="button" data-table="${esc(title)}" aria-pressed="${!!asTable}">${asTable ? "Biểu đồ" : "Bảng số"}</button>` : ""}</header>${asTable ? "" : legend}<div class="plot ${asTable || body ? "scroll" : ""}" id="${id}">${content}</div>${after}</section>`;
  }
  const dataTable = ([head, ...rows]) => `<table class="data"><thead><tr>${head.map((h, i) => `<th class="${i ? "num" : ""}" scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? "num" : ""}">${esc(c ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const nothing = (s) => `<p class="empty">${esc(s)}</p>`;
  function drawCharts() {
    for (const c of charts) {
      if (!c) continue;
      const host = $(c.id), w = host.clientWidth, h = host.clientHeight;
      if (w > 60 && h > 60) host.innerHTML = c.draw(w, h);
    }
  }
  const cards = (list) => `<div class="cards">${list.map((k) => `<section class="kpi">${icon(k.icon)}<h2>${esc(k.title)}</h2><b style="color:${k.color}">${esc(k.value)}</b>${k.change ? `<div><b style="color:${k.change.color}">${esc(k.change.text)}</b><span>${esc(k.note)}</span></div>` : ""}</section>`).join("")}</div>`;
  function headline(v, words, range) {
    const chip = v.focus ? `<button class="pill" type="button" data-unfocus>Bỏ chọn ${v.focus.code} ✕</button>` : "";
    const go = state.page.id !== "dong-co" && v.m ? `<a class="pill" href="#dong-co/${v.m.code}">Xem chi tiết ${v.m.code}</a>` : state.page.id === "dong-co" ? `<button class="pill" type="button" data-back>Quay lại</button>` : "";
    return `<div class="headline">${icon("bulb")}<strong>${esc(words)}</strong><span>${esc(range)}</span>${chip}${go}</div>`;
  }
  function rangeText(dates) {
    const f = state.filters, months = [...f.months].sort((a, b) => a - b).map((x) => "T" + x).join(", ");
    const when = dates ? `Đang xem: ${months || "Mọi tháng"}${f.year ? ` năm ${f.year}` : ", 2025 và 2026"}` : `Tình trạng ngày ${M.dmy(M.last)}`;
    return [when, [...f.areas].join(", ") || "Mọi khu vực", [...f.levels].sort().map((k) => LEVELS[k]).join(", "), f.motor].filter(Boolean).join(" | ");
  }
  const levelLegend = () => C.legend([1, 2, 3, 4].map((k) => [C.key(k), LEVELS[k]]));

  /* ---- Trang 1 ---- */
  function homePage(v) {
    const open = v.listed.filter((m) => M.level(m) <= 3).sort(M.byRisk);
    const rows = open.map((m) => `<tr data-motor="${m.code}" class="${v.focus === m ? "on" : ""}"><td>${C.levelIcon(M.level(m), LEVELS[M.level(m)])}</td><td><button class="rowlink" type="button">${m.code}: ${esc(m.name)}</button></td><td>${C.causeIcon(M.cause7(m), CAUSES[M.cause7(m)])}</td><td>${C.reach(m, M.suddenHeat(m))}</td><td>${C.steps(M.step(m), M.dueIn(m) < 0)}</td><td class="${M.dueIn(m) < 0 ? "late" : ""}">${M.dueText(m)}</td></tr>`).join("");
    const attention = open.length ? `<table><thead><tr>${["Mức", "Động cơ", "Lỗi", "Chạm (ngày)", "Lệnh sửa", "Hạn sửa"].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>` : nothing("Không có máy cần chú ý trong phạm vi đang xem");
    const signs = C.legend([4, 1, 2, 3].map((k) => [C.causeIcon(k, ""), CAUSES[k]]).concat([['<svg viewBox="0 0 26 12" style="width:26px"><rect y="2" width="26" height="8" rx="4" fill="#EDA6A0"/><circle cx="10" cy="6" r="5" fill="#B3261E"/></svg>', "Khoảng có thể, ngày dễ nhất"], ['<svg viewBox="0 0 28 12" style="width:28px"><path d="M4 6H24" stroke="#2370CD"/><circle cx="4" cy="6" r="3.5" fill="#2370CD"/><circle cx="14" cy="6" r="3.5" fill="#2370CD"/><circle cx="24" cy="6" r="3.5" fill="#fff" stroke="#B8C1CB"/></svg>', "Báo, nhận, sửa"]]));
    const facts = (list) => `<dl class="facts">${list.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}</dl>`;
    return headline(v, M.homeHeadline(v.scope), rangeText(false)) + cards(M.homeCards(v.scope, v.m)) + `<div class="grid home">`
      + card("map", "Bản đồ vị trí động cơ", { legend: levelLegend(), draw: () => C.siteMap({ M, motors: v.listed, m: v.m, plan: window.DATA.plan }),
        table: () => [["Động cơ", "Mức", "Công trình", "Ô", "Từ xưởng (m)"], ...[...v.listed].sort(M.byRisk).map((m) => [`${m.code}: ${m.name}`, LEVELS[M.level(m)], m.building, m.grid, m.walk])] })
      + card("attention", "Máy cần chú ý", { body: attention, after: `<p class="warn">${esc(M.overloadNote(v.scope))}</p>${signs}` })
      + `<section class="card route"><h2>${v.m ? `Tới ${v.m.code}: ${esc(v.m.name)}` : "Chưa chọn máy"}</h2><div>${v.m ? facts(M.location(v.m)) + `<div class="plot">${C.closeUp({ M, all: M.motors, m: v.m, plan: window.DATA.planDetail })}</div>` : ""}</div></section></div>`;
  }

  /* ---- Trang 2 ---- */
  function trendPage(v) {
    const m = v.m, end = v.days[v.days.length - 1], recent = v.days.filter((d) => d > end - 95);
    const f = state.filters, from = end - 83;
    const start = (day) => M.last - 7 * Math.floor((M.last - day) / 7) - 6;
    const daily = state.week != null && v.days.some((d) => start(d) === state.week);
    const slots = [...new Set(v.days.filter((d) => d >= from).map((d) => (daily ? d : start(d))))].filter((d) => !daily || start(d) === state.week);
    const weeks = slots.map((s) => {
      const hours = M.causeHours(v.scope, (d) => v.inDates(d) && d >= from && (daily ? d === s : start(d) === s));
      const parts = [1, 2, 4, 3, 0].filter((k) => hours.get(k)).map((k) => ({ cause: k, value: hours.get(k), color: C.CAUSE_COLOR[k] }));
      return { label: M.dm(s), parts, total: sum(parts, (p) => p.value), attrs: `data-range="${daily ? `${s},${s}` : `${s},${s + 6}`}"` + (daily ? "" : ` data-week="${s}" tabindex="0" role="button" aria-label="Kỳ từ ${M.dm(s)}, xem từng ngày"`) };
    });
    const causes = [1, 2, 3, 4, 0].filter((k) => weeks.some((w) => w.parts.some((p) => p.cause === k)));
    const byMonth = {}, byBin = BINS.map(() => 0);
    for (const x of v.scope) for (const [d, bin, minutes] of x.hot) if (v.inDates(d)) { const k = `${M.yearOf[d]}-${M.monthOf[d]}`; byMonth[k] = (byMonth[k] || 0) + minutes / 60; byBin[bin] += minutes / 60; }
    const years = [2025, 2026].filter((y) => !f.year || f.year === y), months = [...Array(12).keys()].map((i) => i + 1).filter((k) => !f.months.size || f.months.has(k));
    const total = sum(byBin), none = "Không có giờ quá nhiệt trong phạm vi đang xem", color = { 2025: "#B8C4CF", 2026: "#2370CD" };
    const riskSub = v.scope.length && v.listed.length ? "Bấm một điểm để đổi máy" : "";
    return headline(v, M.trendHeadline(m), rangeText(true)) + cards(M.trendCards(v.scope, m)) + `<div class="grid trend">`
      + card("ga", `Nhiệt độ đỉnh và dự báo 14 ngày${m ? `, ${m.code}: ${m.name}` : ""}`, m && recent.length ? {
        legend: C.legend([["#B9D0EA", "Thực tế"], ["#2370CD", "Xu hướng"], ["#0D2F52", "Dự báo, khoảng 80%"], ["#B3261E", "Ngày dễ chạm nhất"]].map(([c, t]) => [C.dot(c), t])),
        draw: (w, h) => C.temperature(w, h, { label: "Nhiệt độ đỉnh theo ngày và dự báo", M, m, days: recent, trend: true }), table: () => temperatureTable(m, recent),
      } : { body: nothing("Không có số liệu trong phạm vi đang xem") })
      + card("gb", "Giờ quá nhiệt theo tuần và nguyên nhân", causes.length ? {
        sub: daily ? `Từng ngày của kỳ ${M.dm(state.week)}; bấm một cột để quay lại` : "12 kỳ 7 ngày cuối; bấm một cột để xem từng ngày", legend: C.legend(causes.map((k) => [C.dot(C.CAUSE_COLOR[k]), CAUSES[k]])),
        draw: (w, h) => C.columns(w, h, { label: "Giờ quá nhiệt theo kỳ 7 ngày", bars: daily ? weeks.map((b) => ({ ...b, attrs: b.attrs + ' data-week=""' })) : weeks, stacked: true, values: true }),
        table: () => [[daily ? "Ngày" : "Kỳ từ", ...causes.map((k) => CAUSES[k]), "Tổng (giờ)"], ...weeks.map((b) => [b.label, ...causes.map((k) => fmt((b.parts.find((p) => p.cause === k) || { value: 0 }).value, 1)), fmt(b.total, 1)])],
      } : { body: nothing("Không có giờ quá nhiệt trong 12 kỳ 7 ngày cuối") })
      + card("gc", "Mùa vụ theo tháng, so cùng kỳ", total ? {
        sub: "Giờ quá nhiệt; năm 2026 mới có đến tháng 11", legend: C.legend(years.map((y) => [C.dot(color[y]), String(y)])),
        draw: (w, h) => C.columns(w, h, { label: "Giờ quá nhiệt theo tháng", bars: months.map((k) => ({ label: "T" + k, attrs: `data-month="${k}"`, parts: years.map((y) => ({ value: byMonth[`${y}-${k}`] || 0, color: color[y] })) })) }),
        table: () => [["Tháng", ...years.map((y) => `${y} (giờ)`)], ...months.map((k) => ["T" + k, ...years.map((y) => (y === 2026 && k === 12 ? "chưa có" : fmt(byMonth[`${y}-${k}`] || 0, 1)))])],
      } : { body: nothing(none) })
      + card("gd", "Khung giờ quá nhiệt", total ? {
        sub: "Tổng giờ quá nhiệt trong phạm vi đang xem",
        draw: (w, h) => C.columns(w, h, { label: "Giờ quá nhiệt theo khung giờ", values: true, bars: BINS.map((b, i) => ({ label: b, attrs: `data-tip="${esc(`${b} giờ\n${fmt(byBin[i])} giờ quá nhiệt, ${fmt((100 * byBin[i]) / total)}%`)}"`, parts: [{ value: byBin[i], color: "#7FA8D6" }] })) }),
        table: () => [["Khung giờ", "Giờ quá nhiệt"], ...BINS.map((b, i) => [b, fmt(byBin[i], 1)])],
      } : { body: nothing(none) })
      + card("ge", `Vị trí rủi ro của ${v.listed.length} động cơ`, v.listed.length ? {
        sub: riskSub, legend: levelLegend(), draw: (w, h) => C.risk(w, h, { label: "Khoảng cách tới giới hạn và chỉ số nhiệt trở", M, motors: v.listed, focus: v.focus && v.focus.code }),
        table: () => [["Động cơ", "Mức", "Cách giới hạn (°C)", "Nhiệt trở"], ...[...v.listed].sort(M.byRisk).map((x) => [x.code, LEVELS[M.level(x)], fmt(M.margin(x), 1), fmt(x.weeks[0][2], 2)])],
      } : { body: nothing("Không có động cơ khớp bộ lọc") }) + "</div>";
  }
  function temperatureTable(m, days) {
    const ahead = days[days.length - 1] === M.last ? m.forecast.slice(1) : [];
    return [["Ngày", "Đỉnh (°C)", "Dự báo (°C)", "Khoảng 80%"], ...ahead.slice().reverse().map((f) => [M.dmy(M.last + f[0]), "", fmt(f[1]), `${fmt(f[2])}–${fmt(f[3])}`]), ...days.slice().reverse().map((d) => [M.dmy(d), fmt(m.peak[d], 1), "", ""])];
  }

  /* ---- Trang 3 ---- */
  function motorPage(v) {
    const m = v.m, days = v.days;
    const top = headline(v, M.motorHeadline(m), rangeText(true)) + cards(M.motorCards(m));
    if (!m) return top;
    const end = days[days.length - 1], recent = days.filter((d) => d > end - 90 && m.cooling[d] != null);
    const repairs = m.events.filter((e) => e[1] === "Sửa chữa" && v.inDates(e[0])).map((e) => e[0]), events = m.events.filter((e) => v.inDates(e[0]));
    const heat = (e) => (e[1] === "Báo sớm" || e[4] == null ? null : e[4]), shade = (t) => (t == null ? "" : t >= m.limit ? "#F0A8A2" : t >= m.critical ? "#F9D5D1" : "#FDF0EE");
    const detail = (e) => (e[1] === "Báo sớm" && e[2] === "Không chạm giới hạn" ? `Dự tính ${fmt(e[4])} °C, chưa tới` : e[2]);
    const log = `<table class="data"><thead><tr><th scope="col">Bắt đầu</th><th scope="col">Sự kiện</th><th scope="col">Chi tiết</th><th class="num" scope="col">Giờ</th><th class="num" scope="col">°C</th></tr></thead><tbody>${events.map((e) => `<tr><td>${M.dmy(e[0])}</td><td>${esc(e[1])}</td><td class="wrap">${esc(detail(e))}</td><td class="num">${fmt(e[3], 1)}</td><td class="num" style="background:${shade(heat(e))}">${fmt(heat(e), 1)}</td></tr>`).join("")}</tbody></table>`;
    return top + `<div class="grid motor"><section class="card ga"><h2>Hồ sơ động cơ</h2><dl class="facts">${M.profile(m).map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}</dl></section>`
      + card("gb", "Lịch sử nhiệt độ đỉnh, sửa chữa và dự báo", days.length ? {
        sub: "°C, theo ngày", legend: C.legend([[C.dot("#2370CD"), "Thực tế"], ['<svg viewBox="-8 -9 16 16"><path d="M0-8L7.5 5H-7.5Z" fill="#0D2F52"/></svg>', "Sửa chữa"], [C.dot("#0D2F52"), "Dự báo, khoảng 80%"]]),
        draw: (w, h) => C.temperature(w, h, { label: "Lịch sử nhiệt độ đỉnh", M, m, days, repairs }), table: () => temperatureTable(m, days),
      } : { body: nothing("Không có số liệu trong phạm vi đang xem") })
      + card("gc", "Dấu hiệu chẩn đoán", m.signs.length ? {
        sub: "% so với ngưỡng chẩn đoán (vạch vàng), 7 ngày cuối", draw: (w, h) => C.signs(w, h, { label: "Bốn dấu hiệu so với ngưỡng", rows: m.signs }),
        table: () => [["Dấu hiệu", "Giá trị", "Ngưỡng", "%"], ...m.signs.map((s) => [s[0], `${fmt(s[1], 2)} ${s[2]}`, `${fmt(s[3], 2)} ${s[2]}`, fmt(s[4] * 100)])],
      } : { body: nothing("Máy không chạy trong 7 ngày cuối") })
      + card("gd", "Độ nóng hơn môi trường theo tải", m.loads.length ? {
        sub: "Mỗi điểm là 4 giờ; đối chứng: 60 đến 31 ngày trước", legend: C.legend([[C.dot("#2370CD"), "Bảy ngày cuối"], [C.dot("#A9B5C1"), "Đối chứng"]]),
        draw: (w, h) => C.load(w, h, { label: "Độ nóng hơn môi trường theo tải", points: m.loads }), table: () => [["Giai đoạn", "Tải (%)", "Nóng hơn (°C)"], ...m.loads.map((p) => [p[0] ? "Bảy ngày cuối" : "Đối chứng", fmt(p[1], 1), fmt(p[2], 1)]).reverse()],
      } : { body: nothing("Máy không chạy liên tục đủ 4 giờ") })
      + card("ge", "Chỉ số nhiệt trở", recent.length ? {
        sub: "Mức nóng ở cùng tải, 90 ngày cuối", draw: (w, h) => C.cooling(w, h, { label: "Chỉ số nhiệt trở theo ngày", M, m, days: recent }), table: () => [["Ngày", "Chỉ số"], ...recent.slice().reverse().map((d) => [M.dmy(d), fmt(m.cooling[d], 2)])],
      } : { body: nothing("Không có số liệu trong phạm vi đang xem") })
      + card("gf", "Nhật ký quá nhiệt và bảo trì", { sub: "Mới nhất ở trên", body: events.length ? log : nothing("Không có sự kiện trong phạm vi đang xem") }) + "</div>";
  }

  /* ---- Chú thích khi rê chuột ---- */
  function motorTip(code) {
    const m = M.byCode.get(code), days = []; for (let d = M.last - 94; d <= M.last; d++) days.push(d);
    return `<b>${esc(`${m.code}: ${m.name}`)}</b>Mức: ${LEVELS[M.level(m)]} | Giới hạn: ${esc(M.reachText(m))}<br>Quá nhiệt 7 ngày cuối: ${fmt(M.hotHours([m], M.last - 6, M.last))} giờ<br>${esc(M.decision(m))}${C.temperature(270, 90, { label: "Nhiệt độ 95 ngày cuối và dự báo", M, m, days, trend: true, compact: true })}`;
  }
  function rangeTip(title, inRange) {
    const list = view().scope, days = view().days.filter(inRange), ok = new Set(days);
    const hours = (m) => sum(m.hot, (h) => (ok.has(h[0]) ? h[2] : 0)) / 60, total = sum(list, hours), top = M.topCause(list, (d) => ok.has(d));
    let warm = 0, count = 0; for (const m of list) for (const d of days) if (m.ambient[d] != null) { warm += m.ambient[d]; count++; }
    return `<b>${esc(title)}</b>${fmt(total)} giờ quá nhiệt, ${list.filter((m) => hours(m) > 0).length} động cơ<br>${top ? `Nguyên nhân chính: ${lower(CAUSES[top.cause])} (${fmt(top.share * 100)}%)` : "Không có đợt mới bắt đầu"}<br>Môi trường: ${count ? fmt(warm / count) : "–"} °C | Cảnh báo cũ: ${fmt(sum(list, (m) => sum(m.legacy, (l) => (ok.has(l[0]) ? l[1] : 0))))}`;
  }
  function tipFor(el) {
    const d = el.dataset;
    if (d.range) { const [a, b] = d.range.split(",").map(Number); return rangeTip(a === b ? M.dmy(a) : `Từ ${M.dm(a)} đến ${M.dmy(b)}`, (x) => x >= a && x <= b); }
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

  /* ---- Bộ lọc ---- */
  function drawFilters() {
    const check = (name, value, label) => `<label><input type="checkbox" name="${name}" value="${esc(value)}">${esc(label)}</label>`;
    $("filters").innerHTML = `<header><h2>Bộ lọc</h2><button type="button" data-close title="Thu gọn"><img src="web/icons/angle-double-left-0d2f52.svg" alt="Thu gọn bộ lọc"></button></header>
      <label class="field"><span>Năm</span><select name="year"><option value="">Tất cả</option><option>2025</option><option>2026</option></select></label>
      <fieldset><legend>Tháng</legend><div class="checks months">${[...Array(12).keys()].map((i) => check("months", i + 1, "T" + (i + 1))).join("")}</div></fieldset>
      <fieldset><legend>Khu vực</legend><div class="checks">${[...new Set(M.motors.map((m) => m.area))].sort((a, b) => a.localeCompare(b, "vi")).map((a) => check("areas", a, a)).join("")}</div></fieldset>
      <fieldset><legend>Mức cảnh báo</legend><div class="checks">${[1, 2, 3, 4].map((k) => check("levels", k, LEVELS[k])).join("")}</div></fieldset>
      <label class="field"><span>Động cơ</span><select name="motor"><option value="">Tất cả</option>${M.motors.map((m) => `<option value="${m.code}">${m.code}: ${esc(m.name)}</option>`).join("")}</select></label>
      <button class="primary" type="button" data-clear>Xóa mọi bộ lọc</button>`;
  }
  function readFilters() {
    const form = new FormData($("filters")), all = (k, f = (x) => x) => new Set(form.getAll(k).map(f));
    state.filters = { year: +form.get("year") || null, months: all("months", Number), areas: all("areas"), levels: all("levels", Number), motor: form.get("motor") };
    if (state.filters.motor) state.focus = null;
  }
  function openFilters(open) {
    $("filters").hidden = !open; $("open").setAttribute("aria-expanded", open);
    (open ? $("filters").querySelector("select") : $("open")).focus();
  }
  function clearAll() { $("filters").reset(); state.filters = noFilters(); state.focus = state.week = null; render(); }

  /* ---- Vẽ trang và sự kiện ---- */
  function render() {
    const v = view(); charts = []; hideTip();
    const title = state.page.title(v.m), held = document.activeElement && document.activeElement.closest("[data-motor],[data-table]");
    const again = held && (held.dataset.motor ? `[data-motor="${held.dataset.motor}"]` : null);
    $("title").textContent = title; document.title = title + " | Cảnh báo nhiệt độ động cơ";
    $("nav").innerHTML = PAGES.map((p) => `<a href="#${p.id}" ${p === state.page ? 'aria-current="page"' : ""}>${icon(p.icon, "4fc3f7")}${p.nav}</a>`).join("");
    $("main").innerHTML = v.days.length ? state.page.render(v) : headline(v, "Không có ngày nào khớp bộ lọc; bấm Xóa bộ lọc", rangeText(true));
    $("pageno").textContent = `Trang ${PAGES.indexOf(state.page) + 1}/3`;
    drawCharts();
    if (again) { const el = $("main").querySelector(`${again}[tabindex], ${again} button`); if (el) el.focus({ preventScroll: true }); }
  }
  function route() {
    const [id, code] = location.hash.slice(1).split("/");
    if (id === "main") return;
    state.page = PAGES.find((p) => p.id === id) || PAGES[0];
    if (M.byCode.has(code)) {
      state.focus = code;
      if (!view().focus) { $("filters").reset(); state.filters = noFilters(); }
    }
    render(); scrollTo(0, 0);
  }
  function act(e) {
    const hit = (s) => e.target.closest(s), t = hit("[data-table]"), week = hit("[data-week]"), motor = hit("[data-motor]");
    if (t) { state.tables[state.tables.has(t.dataset.table) ? "delete" : "add"](t.dataset.table); render(); }
    else if (hit("[data-unfocus]")) { state.focus = null; if (location.hash.includes("/")) history.replaceState(null, "", "#" + state.page.id); render(); }
    else if (hit("[data-back]")) { if (history.length > 1) history.back(); else location.hash = "trang-chu"; }
    else if (week) { state.week = week.dataset.week === "" ? null : +week.dataset.week; render(); }
    else if (motor) { state.focus = state.focus === motor.dataset.motor ? null : motor.dataset.motor; render(); }
  }

  drawFilters();
  $("source").textContent = `Dữ liệu đến ${M.dmy(M.last)} | ${window.DATA.reporting}/${M.motors.length} máy có số đo | Dữ liệu mô phỏng | Nhiệt độ: °C`;
  $("credit").textContent = `Nguồn: dữ liệu mô phỏng ${M.motors.length} động cơ, ${M.dmy(0)} đến ${M.dmy(M.last)} | Mặt bằng, tọa độ và GPS là giả định | Biểu tượng: UIcons by Flaticon`;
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
  addEventListener("hashchange", route);
  let wait; addEventListener("resize", () => { clearTimeout(wait); wait = setTimeout(drawCharts, 120); });
  route();
})();
