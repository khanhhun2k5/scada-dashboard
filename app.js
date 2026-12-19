'use strict';

const $ = (id) => document.getElementById(id);
const data = window.SCADA;
const fmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const money = (amount) => amount >= 1e9 ? `${fmt.format(amount / 1e9)} tỷ ₫` : `${fmt.format(amount / 1e6)} triệu ₫`;
const priorityLabels = ['', 'Sự cố', 'Nguy hiểm', 'Mất tín hiệu', 'Cảnh báo', 'Đang chạy', 'Dừng'];
const priorityColors = ['', 'critical', 'critical', 'info', 'warning', 'neutral', 'neutral'];
const controls = ['area', 'motor', 'metric', 'from', 'to', 'grain'];
let currentTrend = null;

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function row(cells) {
  const tr = element('tr');
  for (const value of cells) {
    const td = element('td');
    td.append(value);
    tr.append(td);
  }
  return tr;
}

function emptyRow(columns, text) {
  const tr = element('tr');
  const cell = element('td', text, 'empty');
  cell.colSpan = columns;
  tr.append(cell);
  return tr;
}

function setOptions(select, options, placeholder) {
  const previous = select.value;
  select.replaceChildren(...(placeholder ? [new Option(placeholder, '')] : []), ...options.map(([value, label]) => new Option(label, value)));
  if (Array.from(select.options).some((option) => option.value === previous)) select.value = previous;
}

function setMotorOptions() {
  const motors = data.motors.filter((motor) => !$('area').value || motor.area === $('area').value);
  setOptions($('motor'), motors.map((motor) => [motor.id, `${motor.id} · ${motor.name}`]), 'Tất cả máy');
}

function deviceLabel(motor) {
  const node = element('span', motor.id, 'device');
  node.append(element('small', motor.name));
  return node;
}

function level(priority) {
  return element('span', priorityLabels[priority], `level ${priorityColors[priority]}`);
}

function setKpis(items) {
  $('kpis').replaceChildren(...items.map(([label, value, urgent]) => {
    const box = element('div', undefined, urgent ? 'kpi urgent' : 'kpi');
    box.append(element('strong', value), element('span', label));
    return box;
  }));
}

function overview(motors) {
  const queue = motors.filter((motor) => motor.open.length).sort((a, b) => a.priority - b.priority || b.open[0].hours - a.open[0].hours || a.id.localeCompare(b.id));
  setKpis([
    ['Máy cần xử lý', fmt.format(queue.length), queue.length],
    ['Máy đang chạy', fmt.format(motors.filter((motor) => motor.status === 'Đang chạy').length)],
    ['Thiệt hại đang phát sinh', money(motors.reduce((sum, motor) => sum + motor.activeLoss, 0))],
    ['Máy trong phạm vi', fmt.format(motors.length)],
  ]);
  $('queue').replaceChildren(...(queue.length ? queue.map((motor, index) => {
    const alarm = motor.open[0];
    const warning = level(alarm.priority);
    if (alarm.type !== priorityLabels[alarm.priority]) warning.textContent = alarm.type;
    return row([String(index + 1), deviceLabel(motor), warning, `${fmt.format(alarm.hours)} giờ`, alarm.action]);
  }) : [emptyRow(5, 'Không có cảnh báo đang mở trong phạm vi này.')]));

  const headings = element('tr');
  for (const title of ['Khu vực', 'Máy', 'Trạng thái', ...data.metrics.map((metric) => `${metric.name} (${metric.unit})`)]) {
    const head = element('th', title);
    head.scope = 'col';
    headings.append(head);
  }
  $('status-head').replaceChildren(headings);
  const ordered = [...motors].sort((a, b) => a.area.localeCompare(b.area, 'vi') || a.id.localeCompare(b.id));
  $('status-body').replaceChildren(...ordered.map((motor) => row([
    motor.area, deviceLabel(motor), level(motor.priority), ...motor.values.map((value, index) => {
      const metric = data.metrics[index];
      if (value === null) return '—';
      const state = value >= metric.danger ? 'Nguy hiểm' : value >= metric.warning ? 'Cảnh báo' : 'Bình thường';
      const reading = element('span', `${state === 'Bình thường' ? '' : '▲ '}${fmt.format(value)}`, state === 'Nguy hiểm' ? 'level critical' : state === 'Cảnh báo' ? 'level warning' : 'neutral');
      reading.title = state;
      return reading;
    }),
  ])));
}

function period(day) {
  if ($('grain').value === 'day') return day;
  if ($('grain').value === 'month') return day.slice(0, 7);
  return `${day.slice(0, 4)} Q${Math.ceil(Number(day.slice(5, 7)) / 3)}`;
}

function periodLabel(key) {
  if (key.includes(' Q')) return key.split(' ').reverse().join(' ').replace('Q', 'Quý ');
  return key.split('-').reverse().join('/');
}

function analytics(motors) {
  const first = $('from').value || data.firstDay;
  const last = $('to').value || data.asOf.slice(0, 10);
  $('error').hidden = first <= last;
  $('error').textContent = 'Chọn ngày kết thúc bằng hoặc sau ngày bắt đầu.';
  const index = Number($('metric').value);
  const metric = data.metrics[index];
  const breakdown = new Map();
  const times = new Map();
  const heatmap = new Map();
  let exceedance = 0;
  let failures = 0;
  let reactiveDowntime = 0;
  let reactive = 0;
  const dimension = (motor) => $('area').value ? motor.id : motor.area;

  for (const motor of motors) {
    const group = dimension(motor);
    if (!heatmap.has(group)) heatmap.set(group, Array(24).fill(0));
    const heat = heatmap.get(group);
    for (const [day, metrics] of Object.entries(motor.days)) {
      if (day < first || day > last) continue;
      const [sum, count, max, hours] = metrics[index];
      const key = period(day);
      if (!times.has(key)) times.set(key, { sum: 0, count: 0, max: 0 });
      const point = times.get(key);
      point.sum += sum;
      point.count += count;
      point.max = Math.max(point.max, max);
      hours.forEach((value, hour) => { heat[hour] += value; exceedance += value; });
    }
    if (!breakdown.has(group)) breakdown.set(group, { preventive: 0, reactive: 0 });
    const cost = breakdown.get(group);
    for (const [day, amounts] of Object.entries(motor.costs)) {
      if (day < first || day > last) continue;
      cost.preventive += amounts.preventive;
      cost.reactive += amounts.reactive;
      reactive += amounts.reactive;
      failures += amounts.failures;
      reactiveDowntime += amounts.reactiveDowntime;
    }
  }

  setKpis([
    ['Chi phí do sự cố', money(reactive), reactive > 0],
    ['Giờ vượt ngưỡng', fmt.format(exceedance)],
    ['Sự cố ghi nhận', fmt.format(failures)],
    ['Giờ dừng do sự cố', fmt.format(reactiveDowntime)],
  ]);
  const points = [...times].sort(([a], [b]) => a.localeCompare(b)).filter(([, point]) => point.count).map(([key, point]) => ({ key, mean: point.sum / point.count, max: point.max }));
  $('trend-caption').textContent = `${metric.name} (${metric.unit}) · ${periodLabel(first)} – ${periodLabel(last)}`;
  $('trend-table').replaceChildren(...(points.length ? points.map((point) => row([periodLabel(point.key), fmt.format(point.mean), fmt.format(point.max)])) : [emptyRow(3, 'Không có số đo trong khoảng ngày này.') ]));
  currentTrend = { points, metric };
  $('trend').setAttribute('aria-label', `Số đo ${metric.name}, ngưỡng cảnh báo ${fmt.format(metric.warning)} ${metric.unit}, ngưỡng nguy hiểm ${fmt.format(metric.danger)} ${metric.unit}`);
  $('trend-legend').replaceChildren(legend('Trung bình', '--accent'), legend('Cao nhất', '--max'), legend(`Cảnh báo ${fmt.format(metric.warning)}`, '--warn'), legend(`Nguy hiểm ${fmt.format(metric.danger)}`, '--urgent'));
  paintTrend();
  drawHeatmap(heatmap, $('area').value ? 'Máy' : 'Khu vực');
  drawCosts(breakdown);
}

function legend(text, color) {
  const item = element('span', text);
  item.style.setProperty('--series', `var(${color})`);
  return item;
}

function paintTrend() {
  if (!currentTrend || $('analytics').hidden) return;
  const { points, metric } = currentTrend;
  const canvas = $('trend');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  ctx.font = '12px Segoe UI, sans-serif';
  ctx.fillStyle = color('--muted');
  if (!points.length) {
    ctx.fillText('Không có số đo trong khoảng ngày này.', 12, 28);
    return;
  }
  const left = 42;
  const right = width - 28;
  const top = 14;
  const bottom = height - 31;
  const limit = Math.max(metric.danger, ...points.map((point) => point.max)) * 1.08;
  const x = (i) => left + (right - left) * (points.length === 1 ? 0.5 : i / (points.length - 1));
  const y = (value) => bottom - (bottom - top) * value / limit;
  ctx.textAlign = 'right';
  for (let tick = 0; tick <= 4; tick++) {
    const value = limit * tick / 4;
    ctx.fillText(fmt.format(value), left - 6, y(value) + 4);
    ctx.strokeStyle = color('--line');
    ctx.beginPath(); ctx.moveTo(left, y(value)); ctx.lineTo(right, y(value)); ctx.stroke();
  }
  ctx.textAlign = 'center';
  const labels = Math.min(points.length, Math.max(2, Math.floor((right - left) / 78)));
  for (let mark = 0; mark < labels; mark++) {
    const i = labels === 1 ? 0 : Math.round(mark * (points.length - 1) / (labels - 1));
    ctx.fillText(periodLabel(points[i].key), x(i), bottom + 19);
  }
  ctx.setLineDash([5, 4]);
  for (const [threshold, tone] of [[metric.warning, '--warn'], [metric.danger, '--urgent']]) {
    ctx.strokeStyle = color(tone);
    ctx.beginPath(); ctx.moveTo(left, y(threshold)); ctx.lineTo(right, y(threshold)); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  for (const [key, tone] of [['max', '--max'], ['mean', '--accent']]) {
    ctx.strokeStyle = color(tone);
    ctx.fillStyle = color(tone);
    ctx.beginPath();
    points.forEach((point, i) => i === 0 ? ctx.moveTo(x(i), y(point[key])) : ctx.lineTo(x(i), y(point[key])));
    ctx.stroke();
    if (points.length <= 28) points.forEach((point, i) => {
      ctx.beginPath(); ctx.arc(x(i), y(point[key]), 2.5, 0, 2 * Math.PI); ctx.fill();
    });
  }
}

function drawHeatmap(heatmap, groupLabel) {
  const table = element('table', undefined, 'heat-table');
  const head = element('thead');
  const headers = element('tr');
  for (const title of [groupLabel, ...Array.from({ length: 24 }, (_, hour) => `${hour}h`)]) {
    const th = element('th', title);
    th.scope = 'col';
    headers.append(th);
  }
  head.append(headers);
  const body = element('tbody');
  const maximum = Math.max(1, ...[...heatmap.values()].flat());
  for (const [group, hours] of [...heatmap].sort(([a], [b]) => a.localeCompare(b, 'vi'))) {
    const tr = row([group, ...hours.map((hour) => hour ? fmt.format(hour) : '·')]);
    hours.forEach((hour, index) => {
      if (!hour) return;
      const td = tr.children[index + 1];
      const strength = 12 + hour / maximum * 78;
      td.dataset.heat = '';
      td.style.setProperty('--strength', `${strength}%`);
      if (strength > 55) td.dataset.strong = '';
    });
    body.append(tr);
  }
  table.append(head, body);
  $('heat').replaceChildren(table);
}

function drawCosts(costs) {
  const sorted = [...costs].sort(([, a], [, b]) => (b.reactive + b.preventive) - (a.reactive + a.preventive));
  const maximum = Math.max(1, ...sorted.map(([, cost]) => cost.reactive + cost.preventive));
  const rows = sorted.map(([group, cost]) => {
    const line = element('div', undefined, 'cost-line');
    const track = element('div', undefined, 'cost-track');
    for (const key of ['preventive', 'reactive']) {
      const bar = element('span');
      bar.style.width = `${100 * cost[key] / maximum}%`;
      track.append(bar);
    }
    const descriptive = `Bảo trì chủ động ${money(cost.preventive)}; sự cố ${money(cost.reactive)}`;
    track.setAttribute('role', 'img');
    track.setAttribute('aria-label', descriptive);
    line.title = descriptive;
    line.append(element('span', group), track, element('span', money(cost.reactive + cost.preventive), 'cost-value'));
    return line;
  });
  const key = element('div', undefined, 'legend');
  key.append(legend('Bảo trì chủ động', '--accent'), legend('Sự cố', '--warn'));
  $('costs').replaceChildren(...rows, key);
  $('costs').closest('article').querySelector('h2').textContent = $('area').value ? 'Chi phí theo máy' : 'Chi phí theo khu vực';
}

function render() {
  const isAnalysis = location.hash === '#phan-tich';
  $('title').textContent = isAnalysis ? 'Phân tích vận hành' : 'Tổng quan vận hành';
  $('subtitle').textContent = isAnalysis ? 'Theo dõi số đo, giờ vượt ngưỡng và chi phí bảo trì.' : 'Cảnh báo đang mở và tình trạng động cơ tại thời điểm chốt dữ liệu.';
  $('overview-tab').ariaCurrent = isAnalysis ? 'false' : 'page';
  $('analytics-tab').ariaCurrent = isAnalysis ? 'page' : 'false';
  $('overview').hidden = isAnalysis;
  $('analytics').hidden = !isAnalysis;
  document.querySelectorAll('.analysis-filter').forEach((item) => { item.hidden = !isAnalysis; });
  $('error').hidden = true;
  const motors = data.motors.filter((motor) => (!$('area').value || motor.area === $('area').value) && (!$('motor').value || motor.id === $('motor').value));
  if (isAnalysis) analytics(motors);
  else overview(motors);
}

function setTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = theme;
  $('theme').setAttribute('aria-pressed', String(dark));
  $('theme').textContent = dark ? 'Giao diện sáng' : 'Giao diện tối';
  paintTrend();
}

function setup() {
  const areas = [...new Set(data.motors.map((motor) => motor.area))].sort((a, b) => a.localeCompare(b, 'vi'));
  setOptions($('area'), areas.map((area) => [area, area]), 'Tất cả khu vực');
  setMotorOptions();
  setOptions($('metric'), data.metrics.map((metric, i) => [String(i), `${metric.name} (${metric.unit})`]));
  const last = data.asOf.slice(0, 10);
  for (const id of ['from', 'to']) {
    $(id).min = data.firstDay;
    $(id).max = last;
    $(id).value = id === 'from' ? data.firstDay : last;
  }
  $('snapshot').textContent = `${periodLabel(last)} ${data.asOf.slice(11)} (UTC+7)`;
  let theme = 'light';
  try { theme = localStorage.getItem('scada-theme') || theme; } catch { /* Storage can be unavailable. */ }
  setTheme(theme);
  $('theme').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('scada-theme', next); } catch { /* Theme still applies for this visit. */ }
  });
  for (const id of controls) $(id).addEventListener('change', () => {
    if (id === 'area') setMotorOptions();
    render();
  });
  $('reset').addEventListener('click', () => {
    $('area').value = '';
    setMotorOptions();
    $('motor').value = '';
    $('metric').value = '0';
    $('grain').value = 'month';
    $('from').value = data.firstDay;
    $('to').value = last;
    render();
  });
  window.addEventListener('hashchange', render);
  new ResizeObserver(paintTrend).observe($('trend'));
  render();
}

if (data) setup();
else {
  $('error').textContent = 'Không tải được dữ liệu. Hãy tải lại trang.';
  $('error').hidden = false;
}
