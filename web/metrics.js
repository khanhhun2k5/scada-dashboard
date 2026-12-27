/* Độ đo của dashboard, chuyển từ DAX của dashboard/dashboard.pbix. Không đụng tới giao diện.
   Khác bản Power BI một điểm: khu vực của máy là khu vực hiện tại, kể cả với số liệu trước khi điều chuyển (DC-33). */
(function (root) {
  "use strict";
  const LEVELS = ["", "Khẩn cấp", "Cao", "Theo dõi", "Bình thường"];
  const RED = "#B3261E", GREEN = "#1B7F5C", GRAY = "#5B6673", NAVY = "#0D2F52", AMBER_TEXT = "#8A5A00";
  const BINS = ["00-04", "04-08", "08-12", "12-16", "16-20", "20-24"];
  const DAY_MS = 86400000;

  const sum = (list, f = (x) => x) => list.reduce((t, x) => t + (f(x) || 0), 0);
  const round = (x, digits = 0) => { const k = 10 ** digits; return Math.sign(x) * Math.round(Math.abs(x) * k + 1e-9) / k; };
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  /** Số kiểu Việt Nam: 4.549 và 1,2. */
  function fmt(x, digits = 0) {
    if (x == null) return "";
    const [whole, part] = Math.abs(round(x, digits)).toFixed(digits).split(".");
    return (round(x, digits) < 0 ? "-" : "") + whole.replace(/\B(?=(\d{3})+$)/g, ".") + (part ? "," + part : "");
  }

  /** So hai ô chữ của bảng: mức cảnh báo, ngày, số kiểu Việt Nam, rồi mới tới chữ cái. Ô trống luôn được xếp cuối, kể cả khi đảo chiều. */
  function compareCells(a, b, dir = 1) {
    const blank = (s) => s === "" || s === "–" || s === "chưa có";
    if (blank(a) || blank(b)) return blank(a) - blank(b);
    const value = (s) => {
      const date = s.match(/^(\d\d)\/(\d\d)(?:\/(\d{4}))?$/), number = s.match(/^-?[\d.]+(,\d+)?(?=$|[ –%])/);
      return LEVELS.indexOf(s) > 0 ? LEVELS.indexOf(s) : date ? +((date[3] || "") + date[2] + date[1]) : number ? +number[0].replace(/\./g, "").replace(",", ".") : null;
    };
    const x = value(a), y = value(b);
    return dir * (x != null && y != null ? x - y : a.localeCompare(b, "vi", { numeric: true }));
  }

  function create(data) {
    const start = Date.parse(data.first + "T00:00:00Z"), last = data.days - 1;
    const motors = data.motors, byCode = new Map(motors.map((m) => [m.code, m]));
    const date = (day) => new Date(start + day * DAY_MS);
    const two = (n) => String(n).padStart(2, "0");
    const dm = (day) => `${two(date(day).getUTCDate())}/${two(date(day).getUTCMonth() + 1)}`;
    const dmy = (day) => `${dm(day)}/${date(day).getUTCFullYear()}`;
    const yearOf = [], monthOf = [];
    for (let d = 0; d <= last; d++) { yearOf.push(date(d).getUTCFullYear()); monthOf.push(date(d).getUTCMonth() + 1); }

    const hotHours = (list, from, to) => sum(list, (m) => sum(m.hot, (h) => (h[0] >= from && h[0] <= to ? h[2] : 0))) / 60;
    const level = (m) => m.status[0].level;
    const margin = (m) => m.weeks[0][1];
    const byRisk = (a, b) => level(a) - level(b) || margin(a) - margin(b) || (a.code < b.code ? -1 : 1);

    /** Giờ theo nguyên nhân: Map mã nguyên nhân -> giờ. "episodes" tính cả đợt vào ngày bắt đầu, như DAX; "hotCauses" tính vào ngày thật sự nóng. */
    function causeHours(list, inRange, series = "episodes") {
      const hours = new Map();
      for (const m of list) for (const [day, cause, minutes] of m[series]) if (inRange(day)) hours.set(cause, (hours.get(cause) || 0) + minutes / 60);
      return hours;
    }
    function topCause(list, inRange, series) {
      const entries = [...causeHours(list, inRange, series)].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
      return entries.length ? { cause: entries[0][0], share: entries[0][1] / sum(entries, (e) => e[1]) } : null;
    }
    const lastWeek = (day) => day > last - 7;
    const cause7 = (m) => { const top = topCause([m], lastWeek); return top && top.cause; };
    const overloads90 = (m) => m.episodes.filter((e) => e[0] > last - 90 && e[1] === 1 && e[3]).length;
    const suddenHeat = (m) => overloads90(m) > 0 || cause7(m) === 1;

    const openRepairs = (m) => m.repairs.filter((r) => r[0] < 4);
    const step = (m) => Math.max(0, ...openRepairs(m).map((r) => r[0]));
    function dueDay(m) {
      const days = openRepairs(m).map((r) => r[1]);
      if (m.status[0].due != null) days.push(last + m.status[0].due);
      return days.length ? Math.min(...days) : null;
    }
    const dueIn = (m) => (dueDay(m) == null ? null : dueDay(m) - last);
    function dueText(m) {
      const d = dueIn(m);
      return d == null ? "–" : d < 0 ? `Trễ ${-d} ngày` : d === 0 ? "Hôm nay" : `Còn ${d} ngày`;
    }
    function action(list) {
      const top = topCause(list, lastWeek);
      return hotHours(list, last - 6, last) >= 12 && top ? data.causes[top.cause][1] : "Theo dõi; giảm tải nếu tái diễn";
    }
    function decision(m) {
      return level(m) === 1 ? "Dừng máy: " + lower(action([m])) : level(m) === 2 ? "Lên lịch: " + lower(action([m]))
        : level(m) === 3 ? "Giảm tải nếu tái diễn" : "Vận hành bình thường";
    }
    function reachRange(m) {
      const { earliest, latest } = m.status[0];
      return earliest == null ? null : `${earliest} đến ${latest == null ? "hơn 14" : latest}`;
    }
    const shortRange = (s) => s.replace(" đến ", "–").replace("hơn 14", "14+");
    /** Ô "Chạm giới hạn" trong bảng: [ý chính, giải thích]. */
    function reachWords(m) {
      const { days, surging, cooled } = m.status[0], range = reachRange(m);
      if (surging) return ["Đang tăng nhanh", "do quá tải"];
      if (days === 0) return ["Đã chạm", ""];
      if (range) return [`${shortRange(range)} ngày`, days == null ? "chưa rõ ngày" : `dễ nhất: ${days}`];
      if (cooled) return ["Đã nguội", ""];
      return suddenHeat(m) ? ["Khi quá tải", m.status[0].rising ? "" : "không nóng dần"] : ["Trên 14 ngày", ""];
    }
    function reachText(m) {
      return m.status[0].days === 0 ? "Đã chạm hôm nay" : reachRange(m) ? reachRange(m) + " ngày" : suddenHeat(m) ? "Khi quá tải" : "Trên 14 ngày";
    }
    /** Ngưỡng đang áp dụng vào một ngày: [từ ngày, cảnh báo, nguy hiểm, giới hạn]. */
    const limitsAt = (m, day) => [...m.limits].reverse().find((l) => l[0] <= day) || m.limits[0];
    /** Số ngày máy ở mức Cao hoặc Khẩn cấp mà chưa có lệnh sửa; 0 nếu đã có lệnh. */
    const unattended = (m) => (level(m) <= 2 && step(m) === 0 ? m.serious : 0);
    /** Số ngày tới lần đầu đường dự báo chạm giới hạn. */
    function reachDay(m) { const p = m.forecast.find((f) => f[0] > 0 && f[1] >= m.limit); return p ? p[0] : null; }

    /** Mức tăng giảm trên thẻ; màu đỏ chỉ dành cho con số nguy hiểm nên mức xấu đi có màu xanh đậm. `badUp`: tăng là xấu. `relative`: tính theo phần trăm. `noise`: thay đổi nhỏ hơn coi như không đổi. */
    function change(now, before, { digits = 0, unit = "", badUp = true, relative = false, noise = 0 } = {}) {
      if (now == null || before == null) return { text: "Chưa có", color: GRAY };
      let d = relative ? (before === 0 ? Math.sign(now) : round((now - before) / before, 2)) : round(round(now, digits) - round(before, digits), digits);
      if (Math.abs(d) < noise) d = 0;
      if (d === 0) return { text: "Không đổi", color: GRAY };
      const size = relative ? (before === 0 ? "từ 0" : fmt(Math.abs(d) * 100) + "%") : fmt(Math.abs(d), digits) + unit;
      return { text: (d > 0 ? "▲ " : "▼ ") + size, color: d > 0 === badUp ? NAVY : GREEN };
    }

    const filterMotors = (f) => motors.filter((m) => (!f.areas.size || f.areas.has(m.area)) && (!f.levels.size || f.levels.has(level(m))) && (!f.motor || m.code === f.motor));
    const inDates = (f) => (day) => (!f.year || yearOf[day] === f.year) && (!f.months.size || f.months.has(monthOf[day]));
    const filterDays = (f) => { const ok = inDates(f), days = []; for (let d = 0; d <= last; d++) if (ok(d)) days.push(d); return days; };

    const codes = (list, most) => (list.length <= most ? list.map((m) => m.code).join(", ") : null);
    const EMPTY = "Không có động cơ khớp bộ lọc; bấm Xóa bộ lọc";

    /** Kết luận cho các máy qua bộ lọc; máy khẩn cấp bị bộ lọc che vẫn được nêu tên. */
    function homeHeadline(list) {
      const hidden = motors.filter((m) => level(m) === 1 && !list.includes(m));
      return conclusion(list) + (hidden.length ? `; ngoài bộ lọc còn ${codes(hidden, 3) || hidden.length + " máy"} khẩn cấp` : "");
    }
    function conclusion(list) {
      if (!list.length) return EMPTY;
      const urgent = list.filter((m) => level(m) === 1), high = list.filter((m) => level(m) === 2);
      const waiting = [...urgent, ...high].filter((m) => step(m) === 0);
      const order = waiting.length ? `; mở lệnh sửa cho ${codes(waiting, 1) || waiting.length + " máy"}` : "";
      if (urgent.length) {
        const late = urgent.filter((m) => dueIn(m) < 0).sort((a, b) => dueIn(a) - dueIn(b))[0];
        const who = late ? late.code : codes(urgent, 3) || urgent.length + " động cơ";
        const what = lower(action(late ? [late] : urgent));
        return (what.startsWith("giảm tải") ? `Xử lý ${who} ngay: ${what}` : `Dừng ${who} để ${what}`) + (late ? `, đã trễ ${-dueIn(late)} ngày` : "") + order;
      }
      return high.length ? `Lên lịch xử lý ${high.length} động cơ${order}` : list.length < motors.length ? "Không có động cơ khẩn cấp trong bộ lọc" : "Không có động cơ khẩn cấp; tiếp tục theo dõi";
    }
    function trendHeadline(m) {
      if (!m) return EMPTY;
      const d = reachDay(m), e = m.status[0].earliest;
      if (d == null && e == null) return m.code + (suddenHeat(m) ? " nóng đột ngột vì quá tải; dự báo theo ngày không báo trước được" : " chưa chạm giới hạn trong 14 ngày tới");
      return `${m.code} có thể chạm giới hạn từ ${dm(last + (e ?? d))}` + (d == null ? "" : `, khả năng cao nhất ${dm(last + d)}`);
    }
    function motorHeadline(m) {
      if (!m) return EMPTY;
      const n = overloads90(m), due = dueDay(m), d = dueIn(m);
      if (level(m) === 4 && n) return `Mức bình thường, nhưng 90 ngày qua chạm giới hạn ${n} lần vì quá tải`;
      return `Mức ${lower(LEVELS[level(m)])}. ${decision(m)}` + (due == null ? "" : `, hạn ${dm(due)}${d < 0 ? ` (trễ ${-d} ngày)` : ""}`)
        + (n ? `. 90 ngày qua chạm giới hạn ${n} lần vì quá tải` : "");
    }

    const WEEK = "so với 7 ngày trước";
    const marginCard = (m, title) => ({
      icon: "shield-exclamation", title, value: m ? fmt(margin(m), 1) : "–", color: m && margin(m) <= 10 ? RED : NAVY,
      change: m ? change(margin(m), m.weeks[1][1], { digits: 1, unit: " °C", badUp: false }) : null, note: WEEK,
    });
    function urgentChange(list) {
      const now = list.filter((m) => level(m) === 1), before = list.filter((m) => m.status[1].level === 1);
      const added = now.filter((m) => !before.includes(m)), gone = before.filter((m) => !now.includes(m));
      const name = (l) => codes(l, 1) || l.length + " máy";
      if (added.length) return { text: "+ " + name(added), color: NAVY, note: gone.length ? `− ${name(gone)}, 7 ngày qua` : WEEK };
      return gone.length ? { text: "− " + name(gone), color: GREEN, note: WEEK } : { text: "Không đổi", color: GRAY, note: WEEK };
    }
    function homeCards(list, m) {
      const urgent = list.filter((x) => level(x) === 1).length, serious = list.filter((x) => level(x) <= 2);
      const waiting = serious.filter((x) => step(x) < 3), late = serious.filter((x) => dueIn(x) < 0).length, none = serious.filter((x) => step(x) === 0);
      const up = urgentChange(list), now = hotHours(list, last - 6, last);
      return [
        { icon: "triangle-warning", title: "Động cơ khẩn cấp", value: fmt(urgent), color: urgent ? RED : NAVY, change: up, note: up.note },
        { icon: "temperature-high", title: "Giờ quá nhiệt, 7 ngày cuối", value: fmt(now), color: NAVY, change: change(now, hotHours(list, last - 13, last - 7), { relative: true }), note: WEEK },
        marginCard(m, `${m ? m.code : "Máy"} cách giới hạn (°C)`),
        { icon: "list-check", title: "Máy chờ sửa", value: fmt(waiting.length), color: NAVY,
          change: { text: late ? `${late} trễ hạn` : waiting.length ? "Chưa trễ" : "Không có việc", color: late ? NAVY : GRAY },
          note: none.length ? (codes(none, 1) ? `${codes(none, 1)} chưa có lệnh` : `${none.length} chưa có lệnh sửa`) : waiting.length ? "đều đã có lệnh sửa" : "không có máy chờ" },
      ];
    }
    function trendCards(list, m) {
      const rising = list.filter((x) => x.status[0].rising).length, before = list.filter((x) => x.status[1].rising).length;
      const now = hotHours(list, last - 29, last);
      const yearAgo = Math.round((Date.UTC(yearOf[last] - 1, monthOf[last] - 1, date(last).getUTCDate()) - start) / DAY_MS);
      const then = hotHours(list, yearAgo - 29, yearAgo);
      const peak = m && Math.max(...m.forecast.map((f) => f[1])), d = m && reachDay(m), range = m && reachRange(m), sudden = m && suddenHeat(m);
      return [
        { icon: "heat", title: "Động cơ nóng dần", value: fmt(rising), color: NAVY, change: change(rising, before, { unit: " máy" }), note: WEEK },
        { icon: "chart-line-up", title: `Đỉnh dự báo 14 ngày${m ? ", " + m.code : ""} (°C)`, value: m ? fmt(peak) : "–", color: NAVY,
          change: m ? change(peak, m.forecast[0][1], { unit: " °C", noise: 4 }) : null, note: "so với ngày cuối" },
        { icon: "fire-flame-simple", title: "Giờ quá nhiệt, 30 ngày cuối", value: fmt(now), color: NAVY, change: change(now, then, { unit: " giờ" }), note: `cùng kỳ ${yearOf[last] - 1}: ${fmt(then)} giờ` },
        { icon: "calendar-days", title: `${m ? m.code : "Máy"} chạm giới hạn sau (ngày)`, value: !m ? "–" : range ? shortRange(range) : d != null ? String(d) : sudden ? "?" : "> 14",
          color: m && (range || d != null) ? RED : sudden ? AMBER_TEXT : GREEN,
          change: m ? { text: range ? (d != null ? `Dễ nhất: ${d}` : "Chưa rõ ngày") : sudden ? "Do quá tải" : "Chưa thấy", color: range || d != null ? NAVY : sudden ? AMBER_TEXT : GREEN } : null,
          note: range ? "sau số đo cuối" : sudden ? "không báo trước được" : "trong 14 ngày tới" },
      ];
    }
    function motorCards(m) {
      const [now, before] = m ? m.weeks : [[], []], hours = m && hotHours([m], last - 6, last);
      const of = (i, opts) => (m ? change(now[i], before[i], opts) : null);
      return [
        { icon: "temperature-high", title: "Nhiệt độ đỉnh, 7 ngày cuối (°C)", value: m ? fmt(now[0], 1) : "–", color: NAVY, change: of(0, { digits: 1, unit: " °C" }), note: WEEK },
        marginCard(m, "Còn cách giới hạn (°C)"),
        { icon: "heat", title: "Chỉ số nhiệt trở (1,0: tốt)", value: m && now[2] != null ? fmt(now[2], 1) : "–", color: NAVY, change: of(2, { relative: true }), note: WEEK },
        { icon: "fire-flame-simple", title: "Giờ quá nhiệt, 7 ngày cuối", value: m ? fmt(hours) : "–", color: NAVY, change: m ? change(hours, hotHours([m], last - 13, last - 7), { unit: " giờ" }) : null, note: WEEK },
      ];
    }

    function overloadNote(list) {
      const hit = list.filter((m) => overloads90(m));
      return hit.length ? "Quá tải đột ngột, dự báo không thấy trước: " + (codes(hit, 5) || hit.length + " máy") : "90 ngày qua không máy nào chạm giới hạn vì quá tải";
    }
    function location(m) {
      const open = openRepairs(m), done = m.repairs.filter((r) => r[0] === 4).map((r) => round(r[3] / 60));
      const [a, b] = [Math.min(...done), Math.max(...done)];
      return [
        ["Công trình", `${m.building}, ${m.position}`], ["Cao độ", `${m.floor}, ${m.elevation > 0 ? "+" : ""}${m.elevation} m`],
        ["Ô bản đồ", `${m.grid} (x ${m.x} m, y ${m.y} m)`], ["GPS", `${m.lat.toFixed(6)}, ${m.lon.toFixed(6)}`],
        ["Từ xưởng", `${m.walk} m, khoảng ${Math.ceil(m.walk / 75)} phút`], ["Cắt điện tại", m.panel],
        ["Phụ trách", open.length ? open[0][2] : level(m) <= 2 ? "Chưa giao, chưa có lệnh" : "Không có lệnh đang mở"],
        ["Dừng máy", done.length ? `${a === b ? a : `${a}–${b}`} giờ (${done.length} lần trước)` : "Chưa từng sửa"],
      ];
    }
    function profile(m) {
      const repairs = m.events.filter((e) => e[1] === "Sửa chữa");
      return [
        ["Khu vực", m.area], ["Máy", `${m.kw} kW, ${m.maker}`], ["Cách điện", `${m.insulation}, ${m.limit} °C`], ["Quan trọng", `Nhóm ${m.criticality}`],
        ["Tuổi", `${yearOf[last] - m.installed} năm`], ["Đã sửa", `${repairs.length} lần`], ["Sửa cuối", repairs.length ? dmy(repairs[0][0]) : "Chưa có"], ["Chạm sau", reachText(m)],
      ];
    }

    return {
      data, motors, byCode, last, date, dm, dmy, yearOf, monthOf, hotHours, level, margin, byRisk, causeHours, topCause, cause7, suddenHeat, step, dueIn, dueText,
      decision, reachDay, reachText, reachWords, limitsAt, unattended, filterMotors, inDates, filterDays, homeHeadline, trendHeadline, motorHeadline, homeCards, trendCards, motorCards, overloadNote, location, profile,
    };
  }

  root.Metrics = { create, compareCells, fmt, round, sum, lower, LEVELS, BINS };
  if (typeof module !== "undefined") module.exports = root.Metrics;
})(typeof window === "undefined" ? globalThis : window);
