(function (root) {
  "use strict";
  const { fmt } = root.Metrics;
  const LEVEL_COLOR = ["", "#C62828", "#F07C00", "#F5C400", "#4C9A6A"];
  const LEVEL_LABEL = ["", ["#C62828", "#fff"], ["#B45309", "#fff"], ["#F5C400", "#2E2600"], ["#2E7D4F", "#fff"]];
  const edge = (level) => (level === 3 ? "#7A5F00" : "#fff");
  const CAUSE_COLOR = ["#8A94A0", "#6A3FB5", "#1A9BA8", "#A8327A", "#B06F2A"];
  const n = (x) => +x.toFixed(2);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  const tip = (rows) => `data-tip="${esc(JSON.stringify(rows.filter((r) => r[1] != null && r[1] !== "")))}"`;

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
  const grid = (values, y, x1, x2, digits = 0) => values.map((v) => line(x1, y(v), x2, y(v), "#E9ECF0") + text(x1 - 8, y(v) + 4, fmt(v, digits), 'text-anchor="end"')).join("");

  function levelMark(level, x, y, r, extra = "") {
    const shape = level === 1 ? `<path d="M0 ${-r * 1.1}L${r * 1.1} ${r * .8}H${-r * 1.1}Z"/>` : level === 2 ? `<path d="M0 ${-r * 1.15}L${r * 1.15} 0 0 ${r * 1.15} ${-r * 1.15} 0Z"/>` : `<circle r="${r}"/>`;
    return `<g transform="translate(${n(x)} ${n(y)})" fill="${LEVEL_COLOR[level]}" stroke="${edge(level)}" ${extra}>${shape}</g>`;
  }
  const dot = (color) => `<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="${color}"/></svg>`;
  const key = (level) => `<svg viewBox="-7 -7 14 14">${levelMark(level, 0, 0, 5.5)}</svg>`;
  const legend = (items) => `<div class="legend">${items.map(([mark, label, attrs, dim]) => (attrs ? `<button type="button" ${attrs} class="${dim ? "dim" : ""}">${mark}${esc(label)}</button>` : `<span>${mark}${esc(label)}</span>`)).join("")}</div>`;

  function columns(w, h, { label, bars, stacked = false, values = false, active = false, gap = .3 }) {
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
        const shape = (tall, q, attrs) => `<path d="M${n(x0)} ${n(y0)}V${n(y0 - tall + q)}q0 ${-q} ${q} ${-q}h${n(ww - 2 * q)}q${q} 0 ${q} ${q}V${n(y0)}Z" fill="${p.color}" ${attrs}/>`, part = active ? (height * p.on) / p.value : 0;
        return height ? shape(height, r, `${p.attrs || ""} ${p.tip ? tip(p.tip) : ""} ${active ? 'class="back"' : ""}`) + (part > 0 ? shape(part, Math.min(r, part), 'pointer-events="none"') : "") : "";
      }).join("");
      const total = stacked ? b.total : b.parts[0].value, shown = active ? b.parts.reduce((t, p) => t + p.on, 0) : total;
      return `<g class="bar" ${b.attrs || ""}><rect x="${n(left + band * i)}" y="0" width="${n(band)}" height="${n(h)}" fill="transparent"/>${marks}`
        + (values && shown > 0 && band > 24 ? text(x + width / 2, y(total) - 5, fmt(shown), 'class="value" text-anchor="middle"') : "")
        + ((bars.length - 1 - i) % every === 0 ? text(Math.min(x + width / 2, w - 16), h - 6, b.label, 'text-anchor="middle"') : "") + "</g>";
    }).join("");
    return svg(w, h, label, grid(ticks(max), y, left, w) + body);
  }

  function temperature(w, h, { label, M, m, days, trend = false, repairs = [], marks: chosen = [], pick = null, compact = false }) {
    const left = compact ? 28 : 36, bottom = compact ? 4 : 22, top = 6, right = compact ? 4 : 10;
    const ahead = days[days.length - 1] === M.last ? m.forecast : [];
    const end = days[days.length - 1] + (ahead.length ? 14 : 0);
    const seen = days.map((d) => m.peak[d]).filter((v) => v != null);
    const spans = m.limits.map(([from, warning, , limit], i) => ({ from: Math.max(from, days[0]), to: Math.min(i + 1 < m.limits.length ? m.limits[i + 1][0] : end, end), warning, limit })).filter((p) => p.to > p.from || p.from === end);
    const low = 20 * Math.floor(Math.min(...seen, ...ahead.map((f) => f[2]), ...spans.map((p) => p.warning)) / 20);
    const high = 10 * Math.ceil((Math.max(...spans.map((p) => p.limit), ...seen, ...ahead.map((f) => f[3])) + (spans.length > 1 && !compact ? 24 : 9)) / 10);
    const x = scale(days[0], end, left, w - right), y = scale(low, high, h - bottom, top);
    const track = (series, attrs) => {
      const runs = []; let before = null;
      days.forEach((d) => { if (before == null || d - before > 1) runs.push([]); before = d; if (series[d] != null) runs[runs.length - 1].push([x(d), y(series[d])]); });
      return `<path d="${runs.filter((r) => r.length).map(path).join("")}" fill="none" stroke-linejoin="round" ${attrs}/>`;
    };
    let s = spans.map((p) => `<rect x="${n(x(p.from))}" y="${top}" width="${n(x(p.to) - x(p.from))}" height="${n(y(p.limit) - top)}" fill="#FBF0EF"/>`).join("");
    const bands = []; for (const d of chosen) { const run = bands[bands.length - 1]; if (d < days[0] || d > end) continue; if (run && d === run[1] + 1) run[1] = d; else bands.push([d, d]); }
    s += bands.map(([a, b]) => { const wide = Math.max(3, x(b + 1) - x(a)); return `<rect x="${n(x(a + (b - a) / 2) - wide / 2)}" y="${top}" width="${n(wide)}" height="${n(h - bottom - top)}" fill="#2370CD" fill-opacity=".2"/>`; }).join("");
    const step = high - low > 100 ? 50 : 25, marks = [];
    for (let v = Math.ceil(low / step) * step; v < high; v += step) marks.push(v);
    s += grid(marks, y, left, w - right);
    const dashed = 'stroke-width="1.6" stroke-dasharray="6 4"';
    s += spans.map((p) => line(x(p.from), y(p.limit), x(p.to), y(p.limit), "#C62828", dashed) + line(x(p.from), y(p.warning), x(p.to), y(p.warning), "#E87500", dashed)).join("");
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
      if (reach != null) s += line(x(M.last + reach), top, x(M.last + reach), h - bottom, "#C62828", 'stroke-dasharray="1 4"') + `<circle cx="${n(x(M.last + reach))}" cy="${n(y(ahead[reach][1]))}" r="5" fill="#C62828" stroke="#fff" stroke-width="1.5"/>`;
    }
    if (compact) return svg(w, h, label, s);
    const halo = 'stroke="#fff" stroke-width="3" paint-order="stroke"';
    s += spans.map((p, i) => {
      const at = i ? x(p.from) + 3 : left + 2, below = i ? 13 : -5;
      return text(at, y(p.limit) + below, i ? p.limit : `Giới hạn: ${p.limit}`, `class="axis" style="fill:#C62828" ${halo}`) + text(at, y(p.warning) + below, i ? p.warning : `Cảnh báo: ${p.warning}`, `class="axis" style="fill:#9A4B00" ${halo}`);
    }).join("");
    for (const d of repairs) {
      let k = d; while (k < M.last && m.peak[k] == null) k++;
      if (m.peak[k] != null) s += `<path transform="translate(${n(x(d))} ${n(y(m.peak[k]))})" d="M0-8L7.5 5H-7.5Z" fill="#0D2F52" stroke="#fff"/>`;
    }
    s += timeAxis(M, days[0], end, x, h - 6, w - left - right);
    const wide = (x(end) - x(days[0])) / (end - days[0] || 1), strip = (d, rows) => `<g class="hit" ${tip(rows)} ${pick && d <= M.last ? pick(d) : ""}><rect x="${n(x(d) - wide / 2)}" y="${top}" width="${n(Math.max(wide, 1))}" height="${n(h - bottom - top)}"/>${line(x(d), top, x(d), h - bottom, "#5B6673")}</g>`;
    const degrees = (v, digits) => (v == null ? null : `${fmt(v, digits)} °C`);
    s += days.filter((d) => m.peak[d] != null || (trend && m.trend[d] != null) || repairs.includes(d)).map((d) => strip(d, [["Ngày", M.dmy(d)], ["Đo mỗi ngày", degrees(m.peak[d], 1), trend ? "#B9D0EA" : "#2370CD"], ["Xu hướng", trend ? degrees(m.trend[d], 1) : null, "#2370CD"], ["Việc sửa", repairs.includes(d) ? "Sửa chữa" : null]])).join("");
    s += ahead.slice(1).map((f) => strip(M.last + f[0], [["Ngày", M.dmy(M.last + f[0])], ["Dự báo", degrees(f[1]), "#0D2F52"], ["Thấp nhất", degrees(f[2])], ["Cao nhất", degrees(f[3])]])).join("");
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

  const signValue = (value, unit) => `${fmt(value, unit === "lần" ? 2 : 1)} ${unit}`;
  function signs(w, h, { label, rows }) {
    const left = 104, right = 46, max = Math.max(1.35, ...rows.map((r) => r[4])), x = scale(0, max, left, w - right), band = (h - 8) / Math.max(4, rows.length);
    return svg(w, h, label, line(x(1), 2, x(1), h - 2, "#E87500", 'stroke-width="2"') + rows.map(([name, value, unit, threshold, ratio, attrs, dim], i) => {
      const y = 4 + band * i, bar = Math.min(26, band * .62), y0 = y + (band - bar) / 2, len = x(ratio) - left;
      return `<g class="bar ${dim ? "dim" : ""}" ${attrs} ${tip([["Dấu hiệu", name], ["Đo được", signValue(value, unit)], ["Cho phép", signValue(threshold, unit)], ["So với mức cho phép", fmt(ratio * 100) + "%"]])}><rect x="0" y="${n(y)}" width="${n(w)}" height="${n(band)}" fill="transparent"/><path d="M${left} ${n(y0)}h${n(Math.max(0, len - 3))}q3 0 3 3v${n(bar - 6)}q0 3-3 3H${left}Z" fill="${ratio >= 1 ? "#C62828" : "#7FA8D6"}"/>`
        + text(left - 8, y + band / 2 + 4, name, 'text-anchor="end"') + text(x(ratio) + 7, y + band / 2 + 4, fmt(ratio * 100) + "%", 'class="value" stroke="#fff" stroke-width="4" paint-order="stroke"') + "</g>";
    }).join(""));
  }

  function rows(w, h, { label, rows: list, active }) {
    const left = 104, right = 40, x = scale(0, Math.max(1, ...list.map((r) => r.value)), left, w - right), band = Math.min(80, h / Math.max(1, list.length));
    return svg(w, h, label, list.map((r, i) => {
      const y = band * i, bar = Math.min(40, band * .62), y0 = y + (band - bar) / 2, shape = (v, attrs) => `<rect x="${left}" y="${n(y0)}" width="${n(Math.max(v > 0 ? 1.5 : 0, x(v) - left))}" height="${n(bar)}" rx="2" fill="${r.color}" ${attrs}/>`;
      return `<g class="bar" ${r.attrs} ${tip(r.tip)} tabindex="0" role="button" aria-label="${esc(`${r.name}, ${fmt(r.value)} giờ`)}"><rect y="${n(y)}" width="${n(w)}" height="${n(band)}" fill="transparent"/>${shape(r.value, active ? 'class="back"' : "")}${active && r.on ? shape(r.on, "") : ""}`
        + text(left - 8, y + band / 2 + 4, r.name, 'text-anchor="end"') + text(x(r.value) + 7, y + band / 2 + 4, fmt(active ? r.on : r.value), 'class="value"') + "</g>";
    }).join(""));
  }

  function stretch(plan, k) {
    const read = (s, name) => +(s.match(new RegExp(` ${name}='([^']+)'`)) || [])[1], put = (s, name, v) => s.replace(new RegExp(` ${name}='[^']+'`), ` ${name}='${n(v)}'`);
    const shapes = plan.match(/<(?:text[^>]*>[^<]*<\/text|[^>]*\/)>/g), boxes = shapes.map((s) => (s.startsWith("<rect") ? { x: read(s, "x"), y: read(s, "y"), w: read(s, "width"), h: read(s, "height") }
      : s.startsWith("<circle") ? { x: read(s, "cx") - read(s, "r"), y: read(s, "cy") - read(s, "r"), w: 2 * read(s, "r"), h: 2 * read(s, "r") } : null)).filter((b) => b && b.w < 480);
    return shapes.map((s) => {
      if (s.startsWith("<rect")) return put(put(s, "y", read(s, "y") * k), "height", read(s, "height") * k);
      if (s.startsWith("<circle")) return put(s, "cy", read(s, "cy") * k);
      if (s.startsWith("<path")) return s.replace(/V280/g, `V${n(280 * k)}`).replace(/M(\d+) (\d+)(H|L)(\d+)(?: (\d+))?/g, (_, a, b, c, d, e) => `M${a} ${n(b * k)}${c}${d}${e == null ? "" : " " + n(e * k)}`);
      const x = read(s, "x"), y = read(s, "y"), box = boxes.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      const from = box ? (s.includes("text-anchor") ? box.y + box.h / 2 : box.y) : y > 270 ? 280 : y > 250 ? 255 : y;
      return put(s, "y", from * k + y - from);
    }).join("");
  }

  function siteMap({ M, motors, m, plan, faded, k = 1 }) {
    const y = (o) => (280 - o.y) * k, special = motors.filter((o) => M.level(o) < 4 || o === m), normal = motors.filter((o) => !special.includes(o));
    let s = stretch(plan, k);
    const road = m && m.route.split(" ").map((p) => { const [a, b] = p.split(","); return `${a},${n((280 - b) * k)}`; }).join(" ");
    if (m) s += `<g stroke-linejoin="round"><polyline points="${road}" stroke="#fff" stroke-width="5.4"/><polyline points="${road}" stroke="#1257B0" stroke-width="2.8" stroke-dasharray="7 2.5"/></g><circle cx="43" cy="${n(156 * k)}" r="4" fill="#1257B0" stroke="#fff" stroke-width="1.2"/><text x="43" y="${n(174 * k + 13)}" font-size="6.6" font-weight="600" fill="#0B3F85" text-anchor="middle">Xuất phát</text>`;
    s += normal.map((o) => `<g data-motor="${o.code}" class="${faded(o) ? "dim" : ""}"><circle cx="${o.x}" cy="${y(o)}" r="7" fill="transparent"/><circle cx="${o.x}" cy="${y(o)}" r="3.1" fill="${LEVEL_COLOR[4]}" stroke="#fff" stroke-width=".7"/>${normal.length <= 14 ? `<text x="${o.x}" y="${y(o) + 11}" font-size="7" fill="#33475B" text-anchor="middle">${o.code}</text>` : ""}</g>`).join("");
    s += [...special].sort((a, b) => M.level(b) - M.level(a)).map((o) => {
      const level = M.level(o), [color, ink] = LEVEL_LABEL[level], stops = o.route.split(" "), before = +stops[stops.length - 2].split(",")[0];
      const edge = o.x > 420, nx = edge ? o.x - 17 : o === m && before > o.x ? o.x - 45 : o.x + 11, ny = edge ? y(o) + 17 : y(o);
      return `<g data-motor="${o.code}" class="${faded(o) ? "dim" : ""}" tabindex="0" role="button" aria-label="${esc(o.code + ", " + o.name)}">${level === 1 || o === m ? `<circle cx="${o.x}" cy="${y(o)}" r="13" fill="${color}" fill-opacity=".18"/>` : ""}${levelMark(level, o.x, y(o), level < 3 ? 7.5 : 6, 'stroke-width="1.2"')}<rect x="${nx}" y="${ny - 7}" width="34" height="14" rx="3" fill="${color}" stroke="#fff"/><text x="${nx + 17}" y="${ny + 3.4}" font-size="9.6" font-weight="700" fill="${ink}" text-anchor="middle">${o.code}</text></g>`;
    }).join("");
    return `<svg width="100%" height="100%" viewBox="0 0 480 ${n(280 * k)}" fill="none" role="group" aria-label="Bản đồ nhà máy">${s}</svg>`;
  }
  const small = (w, body, label) => `<svg width="${w}" height="24" viewBox="0 0 ${w} 24" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const levelIcon = (level, name) => small(24, levelMark(level, 12, 12, 9) + (level < 3 ? '<path d="M12 7.5V13M12 15V17" stroke="#fff" stroke-width="2"/>' : `<circle cx="12" cy="12" r="3.2" fill="${level === 3 ? "#5C4700" : "#fff"}"/>`), name);

  root.Charts = { LEVEL_COLOR, CAUSE_COLOR, esc, dot, key, legend, columns, rows, temperature, signs, signValue, siteMap, levelIcon };
})(window);
