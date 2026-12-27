/* Hàm vẽ SVG. Mỗi hàm nhận kích thước và số liệu, trả về chuỗi SVG; không giữ trạng thái. */
(function (root) {
  "use strict";
  const { fmt } = root.Metrics;
  const LEVEL_COLOR = ["", "#B3261E", "#E09600", "#2370CD", "#9FB0C2"];
  const CAUSE_COLOR = ["#8A94A0", "#7A4FB0", "#2370CD", "#A8327A", "#12A594"];
  const n = (x) => +x.toFixed(2);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  const svg = (w, h, label, body) => `<svg width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(w)} ${n(h)}" role="group" aria-label="${esc(label)}">${body}</svg>`;
  const text = (x, y, s, attrs = "") => `<text x="${n(x)}" y="${n(y)}" ${attrs.includes("class") ? "" : 'class="axis"'} ${attrs}>${esc(s)}</text>`;
  const line = (x1, y1, x2, y2, color, extra = "") => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${color}" ${extra}/>`;
  const scale = (a, b, from, to) => (v) => from + ((v - a) / (b - a || 1)) * (to - from);
  const path = (points) => points.map(([x, y], i) => `${i ? "L" : "M"}${n(x)} ${n(y)}`).join("");

  function ticks(max, count = 3) {
    const raw = max / count, power = 10 ** Math.floor(Math.log10(raw || 1));
    const size = [1, 2, 2.5, 5, 10].map((k) => k * power).find((k) => k >= raw) || power;
    const list = []; for (let v = 0; v <= max * 1.0001; v += size) list.push(v);
    return list;
  }
  const grid = (values, y, x1, x2, digits = 0) => values.map((v) => line(x1, y(v), x2, y(v), "#E1E5EA", 'stroke-dasharray="1 4"') + text(x1 - 8, y(v) + 4, fmt(v, digits), 'text-anchor="end"')).join("");

  /** Hình của từng mức: tam giác, thoi, tròn, để không chỉ dựa vào màu. */
  function levelMark(level, x, y, r, extra = "") {
    const shape = level === 1 ? `<path d="M0 ${-r * 1.1}L${r * 1.1} ${r * .8}H${-r * 1.1}Z"/>` : level === 2 ? `<path d="M0 ${-r * 1.15}L${r * 1.15} 0 0 ${r * 1.15} ${-r * 1.15} 0Z"/>` : `<circle r="${r}"/>`;
    return `<g transform="translate(${n(x)} ${n(y)})" fill="${LEVEL_COLOR[level]}" stroke="#fff" ${extra}>${shape}</g>`;
  }
  const dot = (color) => `<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="${color}"/></svg>`;
  const key = (level) => `<svg viewBox="-7 -7 14 14">${levelMark(level, 0, 0, 5.5)}</svg>`;
  const legend = (items) => `<div class="legend">${items.map(([mark, label]) => `<span>${mark}${esc(label)}</span>`).join("")}</div>`;

  /** Cột đứng, xếp chồng hoặc đặt cạnh nhau. bars: [{label, tip, attrs, total, parts: [{value, color}]}] */
  function columns(w, h, { label, bars, stacked = false, values = false, gap = .3 }) {
    const left = 38, bottom = 22, top = values ? 20 : 8;
    const max = Math.max(1, ...bars.map((b) => (stacked ? b.total : Math.max(...b.parts.map((p) => p.value)))));
    const y = scale(0, max, h - bottom, top), band = (w - left) / bars.length, width = Math.min(96, band * (1 - gap));
    const every = Math.ceil(40 / band);
    const body = bars.map((b, i) => {
      const x = left + band * i + (band - width) / 2;
      let base = 0;
      const each = stacked ? width : width / b.parts.length, last = b.parts.filter((p) => p.value > 0).length - 1;
      const marks = (stacked ? b.parts.filter((p) => p.value > 0) : b.parts).map((p, k) => {
        const x0 = stacked ? x : x + each * k, y0 = y(base), y1 = y(base + p.value);
        if (stacked) base += p.value;
        const height = Math.max(0, y0 - y1 - (stacked && k < last && y0 - y1 > 4 ? 1.5 : 0)), r = !stacked || k === last ? Math.min(3, height, each / 2) : 0;
        const cut = stacked ? 0 : b.parts.length > 1 ? 1 : 0, ww = Math.max(1, each - cut);
        return height ? `<path d="M${n(x0)} ${n(y0)}V${n(y0 - height + r)}q0 ${-r} ${r} ${-r}h${n(ww - 2 * r)}q${r} 0 ${r} ${r}V${n(y0)}Z" fill="${p.color}"/>` : "";
      }).join("");
      const total = stacked ? b.total : b.parts[0].value;
      return `<g class="bar" ${b.attrs || ""}><rect x="${n(left + band * i)}" y="0" width="${n(band)}" height="${n(h)}" fill="transparent"/>${marks}`
        + (values && total > 0 && band > 24 ? text(x + width / 2, y(total) - 5, fmt(total), 'class="value" text-anchor="middle"') : "")
        + ((bars.length - 1 - i) % every === 0 ? text(x + width / 2, h - 6, b.label, 'text-anchor="middle"') : "") + "</g>";
    }).join("");
    return svg(w, h, label, grid(ticks(max), y, left, w) + body);
  }

  /** Đỉnh nhiệt độ theo ngày: thực tế, xu hướng, dự báo và khoảng 80%. */
  function temperature(w, h, { label, M, m, days, trend = false, repairs = [], compact = false }) {
    const left = compact ? 28 : 36, bottom = compact ? 4 : 22, top = 6, right = compact ? 4 : 10;
    const ahead = days[days.length - 1] === M.last ? m.forecast : [];
    const end = days[days.length - 1] + (ahead.length ? 14 : 0);
    const seen = days.map((d) => m.peak[d]).filter((v) => v != null);
    const low = 20 * Math.floor(Math.min(...seen, ...ahead.map((f) => f[2]), m.warning) / 20);
    const high = 10 * Math.ceil((Math.max(m.limit, ...seen, ...ahead.map((f) => f[3])) + 9) / 10);
    const x = scale(days[0], end, left, w - right), y = scale(low, high, h - bottom, top);
    // Ngắt nét khi bộ lọc bỏ hẳn một quãng thời gian; ngày máy nghỉ thì vẫn nối.
    const track = (series, attrs) => {
      const runs = []; let before = null;
      days.forEach((d) => { if (before == null || d - before > 1) runs.push([]); before = d; if (series[d] != null) runs[runs.length - 1].push([x(d), y(series[d])]); });
      return `<path d="${runs.filter((r) => r.length).map(path).join("")}" fill="none" stroke-linejoin="round" ${attrs}/>`;
    };
    let s = `<rect x="${left}" y="${top}" width="${n(w - right - left)}" height="${n(y(m.limit) - top)}" fill="#FBF0EF"/>`;
    const step = high - low > 100 ? 50 : 25, marks = [];
    for (let v = Math.ceil(low / step) * step; v < high; v += step) marks.push(v);
    s += grid(marks, y, left, w - right);
    s += line(left, y(m.limit), w - right, y(m.limit), "#B3261E", 'stroke-width="1.6" stroke-dasharray="6 4"') + line(left, y(m.warning), w - right, y(m.warning), "#E09600", 'stroke-width="1.6" stroke-dasharray="6 4"');
    s += track(m.peak, trend ? 'stroke="#B9D0EA" stroke-width="1.6"' : `stroke="#2370CD" stroke-width="${days.length > 200 ? 1.1 : 2}"`);
    if (trend) s += track(m.trend, `stroke="#2370CD" stroke-width="${compact ? 2 : 3.2}"`);
    if (ahead.length) {
      const at = (i) => ahead.map((f) => [x(M.last + f[0]), y(f[i])]);
      s += `<path d="${path(at(3))}${path(at(2).reverse()).replace("M", "L")}Z" fill="#0D2F52" fill-opacity=".22"/><path d="${path(at(1))}" fill="none" stroke="#0D2F52" stroke-width="${compact ? 2 : 3}" stroke-dasharray="3 3"/>`;
      if (!compact) {
        const near = x(M.last) - left > 90;
        s += line(x(M.last), top, x(M.last), h - bottom, "#5B6673") + text(x(M.last) + (near ? -6 : 6), top + 14, "Số đo cuối", near ? 'text-anchor="end"' : "");
      }
      const reach = trend && !compact ? M.reachDay(m) : null;
      if (reach != null) s += line(x(M.last + reach), top, x(M.last + reach), h - bottom, "#B3261E", 'stroke-dasharray="1 4"') + `<circle cx="${n(x(M.last + reach))}" cy="${n(y(ahead[reach][1]))}" r="5" fill="#B3261E" stroke="#fff" stroke-width="1.5"/>`;
    }
    if (compact) return svg(w, h, label, s);
    const halo = 'stroke="#fff" stroke-width="3" paint-order="stroke"';
    s += text(left + 2, y(m.limit) - 5, `Giới hạn cách điện: ${m.limit}`, `class="axis" style="fill:#B3261E"`) + text(left + 2, y(m.warning) - 5, `Cảnh báo: ${m.warning}`, `class="axis" style="fill:#8A5A00" ${halo}`);
    for (const d of repairs) {
      let k = d; while (k < M.last && m.peak[k] == null) k++;
      if (m.peak[k] != null) s += `<path transform="translate(${n(x(d))} ${n(y(m.peak[k]))})" d="M0-8L7.5 5H-7.5Z" fill="#0D2F52" stroke="#fff"/>`;
    }
    s += timeAxis(M, days[0], end, x, h - 6, w - left - right);
    const wide = (x(end) - x(days[0])) / (end - days[0] || 1), strip = (d, t) => `<g class="hit" data-tip="${esc(t)}"><rect x="${n(x(d) - wide / 2)}" y="${top}" width="${n(Math.max(wide, 1))}" height="${n(h - bottom - top)}"/>${line(x(d), top, x(d), h - bottom, "#5B6673")}</g>`;
    s += days.map((d) => strip(d, `${M.dmy(d)}\n` + (m.peak[d] == null ? "Máy chạy dưới 12 giờ, không có đỉnh" : `Đỉnh ${fmt(m.peak[d], 1)} °C`) + (trend && m.trend[d] != null ? `\nXu hướng ${fmt(m.trend[d], 1)} °C` : "") + (repairs.includes(d) ? "\nSửa chữa" : ""))).join("");
    s += ahead.slice(1).map((f) => strip(M.last + f[0], `${M.dmy(M.last + f[0])}, dự báo\n${fmt(f[1])} °C\nKhoảng 80%: ${fmt(f[2])} đến ${fmt(f[3])} °C`)).join("");
    return svg(w, h, label, s);
  }

  function timeAxis(M, from, to, x, y, room) {
    const months = [];
    for (let d = from; d <= to; d++) if (M.date(d).getUTCDate() === 1) months.push(d);
    if (!months.length) months.push(from);
    const every = Math.ceil(months.length / Math.max(1, Math.floor(room / 78)));
    return months.filter((_, i) => i % every === 0).map((d) => {
      const t = M.date(d); return text(Math.min(Math.max(x(d), x(from) + 14), x(to) - 24), y, `Th${t.getUTCMonth() + 1}/${t.getUTCFullYear()}`, 'text-anchor="middle"');
    }).join("");
  }

  function risk(w, h, { label, M, motors, focus }) {
    const left = 58, bottom = 38, top = 10, right = 10;
    const cool = motors.map((m) => m.weeks[0][2]).filter((v) => v != null);
    const far = 10 * Math.ceil((Math.max(...motors.map(M.margin)) + 2) / 10), near = Math.min(0, 10 * Math.floor(Math.min(...motors.map(M.margin)) / 10));
    const lo = Math.min(.9, ...cool) - .05, hi = Math.max(1.3, ...cool) + .1;
    const x = scale(near, far, left + 8, w - right), y = scale(lo, hi, h - bottom, top);
    const xs = ticks(far, 4), body = [...motors].filter((m) => m.weeks[0][2] != null).sort((a, b) => M.level(b) - M.level(a)).map((m) => {
      const px = x(M.margin(m)), py = y(m.weeks[0][2]), k = M.level(m), named = k < 4 || m.code === focus;
      return `<g data-motor="${m.code}" ${named ? `tabindex="0" role="button" aria-label="${m.code}"` : ""}><circle cx="${n(px)}" cy="${n(py)}" r="12" fill="transparent"/>${m.code === focus ? `<circle cx="${n(px)}" cy="${n(py)}" r="10" fill="none" stroke="#0D2F52" stroke-width="2"/>` : ""}${levelMark(k, px, py, 5.5)}${named ? text(px + 12, py + 4, m.code) : ""}</g>`;
    }).join("");
    const marks = []; for (let v = Math.ceil(lo * 2) / 2; v <= hi; v += hi - lo > 1.2 ? .5 : .25) marks.push(v);
    return svg(w, h, label, grid(marks, y, left, w - right, hi - lo > 1.2 ? 1 : 2) + xs.map((v) => text(x(v), h - 20, fmt(v), 'text-anchor="middle"')).join("")
      + text((left + w) / 2, h - 4, "Còn cách giới hạn (°C)", 'text-anchor="middle"') + text(11, (h - bottom) / 2, "Chỉ số nhiệt trở", `text-anchor="middle" transform="rotate(-90 11 ${n((h - bottom) / 2)})"`) + body);
  }

  function signs(w, h, { label, rows }) {
    const left = 104, right = 46, max = Math.max(1.35, ...rows.map((r) => r[4])), x = scale(0, max, left, w - right), band = (h - 8) / Math.max(4, rows.length);
    return svg(w, h, label, line(x(1), 2, x(1), h - 2, "#E09600", 'stroke-width="2"') + rows.map(([name, value, unit, threshold, ratio], i) => {
      const y = 4 + band * i, bar = Math.min(26, band * .62), y0 = y + (band - bar) / 2, len = x(ratio) - left;
      return `<g class="bar" data-tip="${esc(`${name}\n${fmt(value, 2)} ${unit}, ngưỡng ${fmt(threshold, 2)} ${unit}`)}"><rect x="0" y="${n(y)}" width="${n(w)}" height="${n(band)}" fill="transparent"/><path d="M${left} ${n(y0)}h${n(Math.max(0, len - 3))}q3 0 3 3v${n(bar - 6)}q0 3-3 3H${left}Z" fill="${ratio >= 1 ? "#B3261E" : "#7FA8D6"}"/>`
        + text(left - 8, y + band / 2 + 4, name, 'text-anchor="end"') + text(x(ratio) + 7, y + band / 2 + 4, fmt(ratio * 100) + "%", 'class="value" stroke="#fff" stroke-width="4" paint-order="stroke"') + "</g>";
    }).join(""));
  }

  function load(w, h, { label, points }) {
    const left = 36, bottom = 36, top = 8, loads = points.map((p) => p[1]);
    const x0 = 5 * Math.floor(Math.min(...loads) / 5), x1 = 5 * Math.ceil(Math.max(...loads) / 5), top1 = 20 * Math.ceil((Math.max(...points.map((p) => p[2])) + 5) / 20);
    const x = scale(x0, x1, left + 6, w - 12), y = scale(0, top1, h - bottom, top), xs = [], gap = x1 - x0 > 40 ? 20 : x1 - x0 > 20 ? 10 : 5;
    for (let v = Math.ceil(x0 / gap) * gap; v <= x1; v += gap) xs.push(v);
    return svg(w, h, label, grid(ticks(top1), y, left, w) + xs.map((v) => text(x(v), h - 19, fmt(v), 'text-anchor="middle"')).join("") + text((left + w) / 2, h - 4, "Tải (%)", 'text-anchor="middle"')
      + points.map((p) => `<circle cx="${n(x(p[1]))}" cy="${n(y(p[2]))}" r="4" fill="${p[0] ? "#2370CD" : "#A9B5C1"}" fill-opacity=".85" stroke="#fff" stroke-width=".6" data-tip="${esc(`${p[0] ? "Bảy ngày cuối" : "Đối chứng"}\nTải ${fmt(p[1], 1)}%, nóng hơn môi trường ${fmt(p[2], 1)} °C`)}"/>`).join(""));
  }

  function cooling(w, h, { label, M, m, days }) {
    const left = 36, bottom = 22, values = days.map((d) => m.cooling[d]).filter((v) => v != null);
    const lo = Math.min(.9, ...values) - .02, hi = Math.max(1.3, ...values) + .05, x = scale(days[0], days[days.length - 1], left + 4, w - 8), y = scale(lo, hi, h - bottom, 8);
    const known = days.filter((d) => m.cooling[d] != null), wide = (w - left) / days.length, marks = [];
    for (let v = 1; v < hi; v += .25) marks.push(v);
    return svg(w, h, label, grid(marks, y, left, w, 2) + line(left, y(1.2), w, y(1.2), "#E09600", 'stroke-width="2"') + text(left + 4, y(1.2) - 6, "Mốc cần vệ sinh 1,2", 'class="axis" style="fill:#8A5A00"')
      + `<path d="${path(known.map((d) => [x(d), y(m.cooling[d])]))}" fill="none" stroke="#2370CD" stroke-width="2.6" stroke-linejoin="round"/>` + timeAxis(M, days[0], days[days.length - 1], x, h - 6, w - left)
      + known.map((d) => `<g class="hit" data-tip="${esc(`${M.dmy(d)}\nChỉ số nhiệt trở ${fmt(m.cooling[d], 2)}`)}"><rect x="${n(x(d) - wide / 2)}" y="0" width="${n(wide)}" height="${n(h - bottom)}"/>${line(x(d), 8, x(d), h - bottom, "#5B6673")}</g>`).join(""));
  }

  /** Mặt bằng nhà máy, đường đi tới máy đang xem và nhãn của các máy có cảnh báo. */
  function siteMap({ M, motors, m, plan }) {
    const y = (o) => 280 - o.y, special = motors.filter((o) => M.level(o) < 4 || o === m), normal = motors.filter((o) => !special.includes(o));
    let s = plan;
    if (m) s += `<g transform="matrix(1 0 0 -1 0 280)" stroke-linejoin="round"><polyline points="${m.route}" stroke="#fff" stroke-width="5"/><polyline points="${m.route}" stroke="#0B2E52" stroke-width="2.4" stroke-dasharray="6 3"/></g><circle cx="43" cy="156" r="4" fill="#0B2E52" stroke="#fff" stroke-width="1.2"/><text x="43" y="187" font-size="6.6" font-weight="600" fill="#0B2E52" text-anchor="middle">Xuất phát</text>`;
    s += normal.map((o) => `<g data-motor="${o.code}"><circle cx="${o.x}" cy="${y(o)}" r="7" fill="transparent"/><circle cx="${o.x}" cy="${y(o)}" r="2.7" fill="#9FB0C2" stroke="#7E91A6" stroke-width=".5"/>${normal.length <= 14 ? `<text x="${o.x}" y="${y(o) + 11}" font-size="7" fill="#33475B" text-anchor="middle">${o.code}</text>` : ""}</g>`).join("");
    s += [...special].sort((a, b) => M.level(b) - M.level(a)).map((o) => {
      const k = M.level(o), color = ["", "#B3261E", "#B87A00", "#2370CD", "#2370CD"][k], stops = o.route.split(" "), before = +stops[stops.length - 2].split(",")[0];
      const edge = o.x > 420, nx = edge ? o.x - 17 : o === m && before > o.x ? o.x - 45 : o.x + 11, ny = edge ? y(o) + 17 : y(o);
      return `<g data-motor="${o.code}" tabindex="0" role="button" aria-label="${esc(o.code + ", " + o.name)}">${k === 1 || o === m ? `<circle cx="${o.x}" cy="${y(o)}" r="13" fill="${color}" fill-opacity=".18"/>` : ""}${levelMark(k, o.x, y(o), k < 3 ? 7.5 : 6, 'stroke-width="1.2"')}<rect x="${nx}" y="${ny - 7}" width="34" height="14" rx="3" fill="${color}" stroke="#fff"/><text x="${nx + 17}" y="${ny + 3.4}" font-size="9.6" font-weight="700" fill="#fff" text-anchor="middle">${o.code}</text></g>`;
    }).join("");
    return `<svg width="100%" height="100%" viewBox="0 0 480 280" fill="none" role="group" aria-label="Bản đồ nhà máy">${s}</svg>`;
  }
  function closeUp({ M, all, m, plan }) {
    const w = 120, h = 107, y = 280 - m.y, vx = Math.max(0, Math.min(480 - w, m.x - w / 2)), vy = Math.max(0, Math.min(280 - h, y - h / 2)), color = ["", "#B3261E", "#B87A00", "#2370CD", "#2370CD"][M.level(m)];
    const near = all.filter((o) => o !== m && o.x > vx + 4 && o.x < vx + w - 4 && 280 - o.y > vy + 3 && 280 - o.y < vy + h - 6);
    return `<svg width="100%" height="100%" viewBox="${vx} ${vy} ${w} ${h}" preserveAspectRatio="xMidYMid slice" fill="none" role="img" aria-label="Khu vực quanh ${m.code}">${plan}<polyline transform="matrix(1 0 0 -1 0 280)" points="${m.route}" stroke="#0B2E52" stroke-width="1.5" stroke-dasharray="3 1.6"/>`
      + near.map((o) => `<circle cx="${o.x}" cy="${280 - o.y}" r="1.8" fill="#9FB0C2"/><text x="${o.x}" y="${280 - o.y + 6.4}" font-size="4.4" fill="#5B6673" text-anchor="middle">${o.code}</text>`).join("")
      + `<circle cx="${m.x}" cy="${y}" r="5" fill="${color}" fill-opacity=".22"/><circle cx="${m.x}" cy="${y}" r="2.8" fill="${color}" stroke="#fff" stroke-width=".7"/><text x="${m.x}" y="${y + 11}" font-size="6" font-weight="700" fill="${color}" stroke="#fff" paint-order="stroke" text-anchor="middle">${m.code}</text></svg>`;
  }

  // Biểu tượng nguyên nhân, cùng hình với bản Power BI.
  const G = "#5B6673", CAUSE_SHAPE = [
    `<text x="12" y="18" font-size="17" fill="${G}" text-anchor="middle">?</text>`,
    `<path d="M4 20H20L17.5 9H6.5ZM12 9V6" fill="none" stroke="${G}" stroke-width="2"/><circle cx="12" cy="5" r="2.2" fill="none" stroke="${G}" stroke-width="2"/>`,
    `<path d="M2 12C5 2 8 2 11.5 12S18 22 22 12" fill="none" stroke="${G}" stroke-width="2.4"/><path d="M2 12H22" stroke="${G}" stroke-width="1.2"/>`,
    `<circle cx="12" cy="12" r="9.5" fill="none" stroke="${G}" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="${G}" stroke-width="2"/><g fill="${G}"><circle cx="12" cy="5.2" r="1.5"/><circle cx="12" cy="18.8" r="1.5"/><circle cx="5.2" cy="12" r="1.5"/><circle cx="18.8" cy="12" r="1.5"/></g>`,
    `<path fill="${G}" d="M12 12C8 8 9 2 13 2 16 3 15 8 12 12ZM12 12C16 8 22 9 22 13 21 16 16 15 12 12ZM12 12C16 16 15 22 11 22 8 21 9 16 12 12ZM12 12C8 16 2 15 2 11 3 8 8 9 12 12Z"/>`,
  ];
  const small = (w, body, label) => `<svg width="${w}" height="24" viewBox="0 0 ${w} 24" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const causeIcon = (cause, name) => (cause == null ? "–" : small(24, CAUSE_SHAPE[cause], name));
  const levelIcon = (level, name) => small(24, levelMark(level, 12, 12, 9) + (level < 3 ? '<path d="M12 7.5V13M12 15V17" stroke="#fff" stroke-width="2"/>' : '<circle cx="12" cy="12" r="6.5" fill="#fff"/><circle cx="12" cy="12" r="3.4" fill="#2370CD"/>'), name);
  function steps(step, late) {
    const on = late ? "#B3261E" : "#2370CD", off = "#B8C1CB", names = ["chưa có lệnh", "đã báo", "đã nhận", "đang sửa"];
    return small(80, `<path d="M8 12H70" stroke="${off}" stroke-width="2"/>${step >= 2 ? `<path d="M8 12H${step >= 3 ? 70 : 39}" stroke="${on}" stroke-width="2"/>` : ""}` + [8, 39, 70].map((x, i) => `<circle cx="${x}" cy="12" r="5.5" stroke-width="2" stroke="${step > i ? on : off}" fill="${step > i ? on : "#fff"}"/>`).join(""), names[step]);
  }
  function reach(m, sudden) {
    const { days, earliest, latest, surging, cooled } = m.status[0], bolt = '<path d="M10 2L3 13.5H8.5L7.5 22 16 9.5H10Z" fill="#7A4FB0"/>';
    const words = (icon, s, x = 21) => small(108, icon + text(x, 17, s, 'class="value"'), s);
    if (surging) return words(bolt, "Đang tăng");
    if (days === 0) return words("", "Đã chạm", 3);
    if (earliest != null) {
      const near = days != null && days <= 3, x = (d) => 4 + d * 6;
      return small(108, `<rect x="4" y="10" width="84" height="4" rx="2" fill="#E6EAEF"/><rect x="${x(earliest)}" y="8" width="${Math.max((latest ?? 14) - earliest, 1) * 6}" height="8" rx="4" fill="${near ? "#EDA6A0" : "#F3CE8A"}"/>${days == null ? "" : `<circle cx="${x(days)}" cy="12" r="5" fill="${near ? "#B3261E" : "#C98500"}"/>${text(94, 17, String(days), 'class="value"')}`}`, `Từ ${earliest} đến ${latest ?? "hơn 14"} ngày${days == null ? "" : `, dễ nhất ${days} ngày`}`);
    }
    if (cooled) return words(`<path d="M9 4V20M2 8L16 16M16 8L2 16" stroke="${G}" stroke-width="1.8"/>`, "Đã nguội");
    return sudden ? words(bolt, "Khi quá tải") : words("", "–", 3);
  }

  root.Charts = { LEVEL_COLOR, CAUSE_COLOR, esc, dot, key, legend, columns, temperature, risk, signs, load, cooling, siteMap, closeUp, causeIcon, levelIcon, steps, reach };
})(window);
