(function (root) {
  "use strict";
  const LEVELS = ["", "Khẩn cấp", "Cao", "Theo dõi", "Bình thường"];
  const RED = "#B3261E", GREEN = "#1B7F5C", GRAY = "#5B6673", NAVY = "#0D2F52", AMBER_TEXT = "#8A5A00";
  const PLAIN_CAUSES = [["Chưa rõ", "Kiểm tra tại chỗ"], ["Chạy quá tải", "Giảm tải, kiểm tra lượng liệu vào"], ["Điện không đều", "Kiểm tra nguồn điện, siết lại đầu dây"],
    ["Vòng bi mòn", "Thay vòng bi, bôi trơn lại"], ["Tắc gió làm mát", "Vệ sinh đường gió và quạt"]];
  const PLAIN_WORDS = { "Siết lại đầu cực, cân bằng pha": "Siết lại đầu dây điện", "Thay ổ bi và bôi trơn lại": "Thay vòng bi, bôi trơn lại", "Không chạm giới hạn": "Không tới giới hạn",
    "Quá nhiệt": "Quá nóng", "Báo sớm": "Cảnh báo sớm", "Nhiệt trở": "Làm mát kém", "Tải": "Tải nặng", "Độ rung": "Rung mạnh", "Lệch pha điện áp": "Điện không đều" };
  const BINS = ["00-04", "04-08", "08-12", "12-16", "16-20", "20-24"];
  const DAY_MS = 86400000;

  const sum = (list, f = (x) => x) => list.reduce((t, x) => t + (f(x) || 0), 0);
  const round = (x, digits = 0) => { const k = 10 ** digits; return Math.sign(x) * Math.round(Math.abs(x) * k + 1e-9) / k; };
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

  function fmt(x, digits = 0) {
    if (x == null) return "";
    const [whole, part] = Math.abs(round(x, digits)).toFixed(digits).split(".");
    return (round(x, digits) < 0 ? "-" : "") + whole.replace(/\B(?=(\d{3})+$)/g, ".") + (part ? "," + part : "");
  }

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
    const plain = (s) => { const i = data.causes.findIndex((c) => c[0] === s); return PLAIN_WORDS[s] || (i >= 0 ? PLAIN_CAUSES[i][0] : s.replace(/^Chạm sau/, "Tới giới hạn sau")); };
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
      return hotHours(list, last - 6, last) >= 12 && top ? PLAIN_CAUSES[top.cause][1] : "Theo dõi; giảm tải nếu tái diễn";
    }
    function decision(m) {
      return level(m) === 1 ? "Dừng máy, " + lower(action([m])) : level(m) === 2 ? "Lên lịch " + lower(action([m]))
        : level(m) === 3 ? "Giảm tải nếu tái diễn" : "Vận hành bình thường";
    }
    const soonest = (m) => (m.status[0].earliest === 0 ? "sớm nhất: hôm nay" : `sớm nhất: ${m.status[0].earliest} ngày`);
    function reachWords(m) {
      const { days, surging, cooled, earliest } = m.status[0];
      if (surging) return ["Đang tăng nhanh", ""];
      if (days === 0) return ["Đã chạm", ""];
      if (earliest != null) return days == null ? [`Sớm nhất ${earliest} ngày`, ""] : [`Khoảng ${days} ngày`, soonest(m)];
      if (cooled) return ["Đã nguội", ""];
      return suddenHeat(m) ? ["Khi chạy quá tải", ""] : ["Trên 14 ngày", ""];
    }
    const limitsAt = (m, day) => [...m.limits].reverse().find((l) => l[0] <= day) || m.limits[0];
    const unattended = (m) => (level(m) <= 2 && step(m) === 0 ? m.serious : 0);
    function reachDay(m) { const p = m.forecast.find((f) => f[0] > 0 && f[1] >= m.limit); return p ? p[0] : null; }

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
    const EMPTY = "Không có máy nào khớp bộ lọc";

    const SIGN_CAUSE = { "Tải": 1, "Lệch pha điện áp": 2, "Độ rung": 3, "Nhiệt trở": 4 };
    const eventCause = (e) => data.causes.findIndex((c) => c[0] === e[2] || c[1] === e[2]);
    function focusHeadline(m) {
      const s = motorHeadline(m), named = s.startsWith(LEVELS[level(m)] + ":");
      return m.code + (named ? ", mức " : ": ") + lower(s) + urgentElsewhere([m], "phần đang chọn");
    }
    const homeHeadline = (list, place = "bộ lọc") => conclusion(list, place) + urgentElsewhere(list, place);
    function urgentElsewhere(list, place) {
      const hidden = motors.filter((m) => level(m) === 1 && !list.includes(m));
      return (hidden.length ? `; ngoài ${place} còn ${codes(hidden, 3) || hidden.length + " máy"} khẩn cấp` : "");
    }
    function conclusion(list, place) {
      if (!list.length) return EMPTY;
      const urgent = list.filter((m) => level(m) === 1), high = list.filter((m) => level(m) === 2);
      const waiting = [...urgent, ...high].filter((m) => step(m) === 0);
      const order = waiting.length ? `; giao việc sửa ${codes(waiting, 1) || waiting.length + " máy"}` : "";
      if (urgent.length) {
        const late = urgent.filter((m) => dueIn(m) < 0).sort((a, b) => dueIn(a) - dueIn(b))[0];
        const who = late ? late.code : codes(urgent, 3) || urgent.length + " máy";
        const what = lower(action(late ? [late] : urgent));
        return (what.startsWith("giảm tải") ? `Xử lý ${who} ngay: ${what}` : `Dừng ${who} để ${what}`) + (late ? `, đã trễ ${-dueIn(late)} ngày` : "") + order;
      }
      return high.length ? `Lên lịch sửa ${high.length} máy${order}` : list.length < motors.length ? `Không có máy khẩn cấp trong ${place}` : "Không có máy khẩn cấp";
    }
    function trendHeadline(m) {
      if (!m) return EMPTY;
      const d = reachDay(m), e = m.status[0].earliest;
      if (d == null && e == null) return m.code + (suddenHeat(m) ? " có thể nóng đột ngột khi chạy quá tải, không đoán trước được ngày" : " chưa tới giới hạn nhiệt trong 14 ngày tới");
      return `${m.code} có thể tới giới hạn nhiệt ` + (d == null ? `sớm nhất ${dm(last + e)}` : `khoảng ${dm(last + d)}` + (e == null || e === d ? "" : `, sớm nhất ${dm(last + e)}`));
    }
    function motorHeadline(m) {
      if (!m) return EMPTY;
      const n = overloads90(m), due = dueDay(m), d = dueIn(m);
      if (level(m) === 4 && n) return `Đang bình thường, nhưng 90 ngày qua có ${n} lần tới giới hạn nhiệt vì quá tải`;
      return `${LEVELS[level(m)]}: ${lower(decision(m))}` + (due == null ? "" : d < 0 ? `, đã trễ ${-d} ngày` : `, hạn ${dm(due)}`)
        + (n ? `; 90 ngày qua có ${n} lần tới giới hạn nhiệt vì quá tải` : "");
    }

    const WEEK = "so với tuần trước";
    const marginCard = (m, title) => ({
      icon: "shield-exclamation", title, value: m ? fmt(margin(m), 1) + "°" : "–", color: m && margin(m) <= 10 ? RED : NAVY,
      change: m ? change(margin(m), m.weeks[1][1], { digits: 1, unit: "°", badUp: false }) : null, note: WEEK,
    });
    function urgentChange(list) {
      const now = list.filter((m) => level(m) === 1), before = list.filter((m) => m.status[1].level === 1);
      const added = now.filter((m) => !before.includes(m)), gone = before.filter((m) => !now.includes(m));
      const name = (l) => codes(l, 1) || l.length + " máy";
      if (added.length) return { text: "+ " + name(added), color: NAVY, note: gone.length ? `− ${name(gone)}, tuần qua` : WEEK };
      return gone.length ? { text: "− " + name(gone), color: GREEN, note: WEEK } : { text: "Không đổi", color: GRAY, note: WEEK };
    }
    function homeCards(list, m) {
      const urgent = list.filter((x) => level(x) === 1).length, serious = list.filter((x) => level(x) <= 2);
      const waiting = serious.filter((x) => step(x) < 3), late = serious.filter((x) => dueIn(x) < 0).length, none = serious.filter((x) => step(x) === 0);
      const up = urgentChange(list), now = hotHours(list, last - 6, last);
      return [
        { icon: "triangle-warning", title: "Số máy khẩn cấp", value: fmt(urgent), color: urgent ? RED : NAVY, change: up, note: up.note },
        { icon: "temperature-high", title: "Số giờ quá nóng, 7 ngày qua", value: fmt(now), color: NAVY, change: change(now, hotHours(list, last - 13, last - 7), { relative: true }), note: WEEK },
        marginCard(m, `Khoảng cách tới giới hạn${m ? ", " + m.code : ""}`),
        { icon: "list-check", title: "Số máy chờ sửa", value: fmt(waiting.length), color: NAVY,
          change: { text: late ? `${late} trễ hạn` : waiting.length ? "Chưa trễ" : "Không có việc", color: late ? NAVY : GRAY },
          note: none.length ? `${codes(none, 1) || none.length + " máy"} chưa giao việc` : waiting.length ? "đã giao việc hết" : "" },
      ];
    }
    const pickedCard = (p) => ({ icon: "fire-flame-simple", title: "Số giờ quá nóng, phần đang chọn", value: fmt(p.hours), color: NAVY, change: { text: p.total ? fmt((100 * p.hours) / p.total) + "%" : "0%", color: NAVY }, note: `của tổng ${fmt(p.total)} giờ` });
    function trendCards(list, m, picked) {
      const rising = list.filter((x) => x.status[0].rising).length, before = list.filter((x) => x.status[1].rising).length;
      const now = hotHours(list, last - 29, last);
      const yearAgo = Math.round((Date.UTC(yearOf[last] - 1, monthOf[last] - 1, date(last).getUTCDate()) - start) / DAY_MS);
      const then = hotHours(list, yearAgo - 29, yearAgo);
      const peak = m && Math.max(...m.forecast.map((f) => f[1])), d = m && reachDay(m), early = m ? m.status[0].earliest : null, sudden = m && suddenHeat(m);
      return [
        picked ? { icon: "heat", title: "Số máy quá nóng, phần đang chọn", value: fmt(picked.motors), color: NAVY, change: { text: `trên ${list.length}`, color: NAVY }, note: "máy đang xem" } : { icon: "heat", title: "Số máy đang nóng dần", value: fmt(rising), color: NAVY, change: change(rising, before, { unit: " máy" }), note: WEEK },
        { icon: "chart-line-up", title: `Đỉnh nhiệt 14 ngày tới${m ? ", " + m.code : ""}`, value: m ? fmt(peak) + "°" : "–", color: NAVY,
          change: m ? change(peak, m.forecast[0][1], { unit: "°", noise: 4 }) : null, note: "so với hiện tại" },
        picked ? pickedCard(picked) : { icon: "fire-flame-simple", title: "Số giờ quá nóng, 30 ngày qua", value: fmt(now), color: NAVY, change: change(now, then, { unit: " giờ" }), note: `năm ngoái: ${fmt(then)} giờ` },
        { icon: "calendar-days", title: `Thời gian tới giới hạn${m ? ", " + m.code : ""}`, value: !m ? "–" : d != null ? `${d} ngày` : early != null ? `${early}+ ngày` : sudden ? "?" : "> 14 ngày",
          color: m && (early != null || d != null) ? RED : sudden ? AMBER_TEXT : GREEN,
          change: early != null && d != null ? { text: "Sớm nhất", color: NAVY } : early == null && d == null && sudden ? { text: "Do quá tải", color: AMBER_TEXT } : null,
          note: early != null && d != null ? (early === 0 ? "hôm nay" : `${early} ngày`) : "không đoán trước được" },
      ];
    }
    function motorCards(m, picked) {
      const [now, before] = m ? m.weeks : [[], []], hours = m && hotHours([m], last - 6, last);
      const extra = (x) => Math.max(0, round((x - 1) * 100));
      const of = (i, opts) => (m ? change(now[i], before[i], opts) : null);
      return [
        { icon: "temperature-high", title: "Nhiệt độ cao nhất, 7 ngày qua", value: m ? fmt(now[0], 1) + "°" : "–", color: NAVY, change: of(0, { digits: 1, unit: "°" }), note: WEEK },
        marginCard(m, "Khoảng cách tới giới hạn"),
        { icon: "heat", title: "Mức nóng thêm so với lúc máy tốt", value: m && now[2] != null ? extra(now[2]) + "%" : "–", color: NAVY,
          change: m && now[2] != null && before[2] != null ? { ...change(extra(now[2]), extra(before[2])), text: extra(now[2]) === extra(before[2]) ? "Không đổi" : `${now[2] > before[2] ? "▲" : "▼"} từ ${extra(before[2])}%` } : null, note: WEEK },
        picked ? pickedCard(picked) : { icon: "fire-flame-simple", title: "Số giờ quá nóng, 7 ngày qua", value: m ? fmt(hours) : "–", color: NAVY, change: m ? change(hours, hotHours([m], last - 13, last - 7), { unit: " giờ" }) : null, note: WEEK },
      ];
    }

    function overloadNote(list) {
      const hit = list.filter((m) => overloads90(m));
      return hit.length ? "Dễ nóng đột ngột khi quá tải: " + (codes(hit, 5) || hit.length + " máy") : "";
    }
    function location(m) {
      const open = openRepairs(m), done = m.repairs.filter((r) => r[0] === 4).map((r) => round(r[3] / 60));
      const [a, b] = [Math.min(...done), Math.max(...done)];
      return [
        ["Vị trí", `${m.building}, ${lower(m.floor)}`], ["Ô trên bản đồ", m.grid],
        ["Đi bộ từ xưởng", `${m.walk} m, khoảng ${Math.ceil(m.walk / 75)} phút`], ["Ngắt điện tại tủ", m.panel],
        ["Người phụ trách", open.length ? open[0][2] : level(m) <= 2 ? "Chưa giao" : "Không cần"],
        ["Lần trước sửa mất", done.length ? `${a === b ? a : `${a}–${b}`} giờ` : "Chưa từng sửa"],
      ];
    }
    function profile(m) {
      const repairs = m.events.filter((e) => e[1] === "Sửa chữa");
      return [
        ["Khu vực", m.area], ["Công suất", `${m.kw} kW`], ["Giới hạn nhiệt", `${m.limit} °C`], ["Đã dùng", `${yearOf[last] - m.installed} năm`],
        ["Đã sửa", repairs.length ? `${repairs.length} lần, gần nhất ${dmy(repairs[0][0])}` : "Chưa lần nào"], ["Thời gian tới giới hạn", reachWords(m)[0]],
      ];
    }

    return {
      data, motors, byCode, last, date, dm, dmy, yearOf, monthOf, hotHours, level, margin, byRisk, causeHours, topCause, cause7, suddenHeat, step, dueIn, dueText,
      decision, reachDay, reachWords, plain, causes: PLAIN_CAUSES.map((c) => c[0]), limitsAt, unattended, filterMotors, inDates, filterDays, homeHeadline, focusHeadline, trendHeadline, motorHeadline, eventCause, SIGN_CAUSE, homeCards, trendCards, motorCards, overloadNote, location, profile,
    };
  }

  root.Metrics = { create, compareCells, fmt, round, sum, lower, LEVELS, BINS };
  if (typeof module !== "undefined") module.exports = root.Metrics;
})(typeof window === "undefined" ? globalThis : window);
