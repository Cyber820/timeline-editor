
/**
 * 文件路径：public/src/matrix/matrix-today.js
 * 功能：独立“历史上的今天”单日取景视图。
 *
 * - 复用矩阵当前已过滤、已附加样式属性的事件卡片；
 * - 年份锚点按真实年份差线性分布；
 * - 正常字号的事件卡片按需避让；
 * - 优先适配当前屏幕，过密时允许纵向滚动；
 * - 退出后恢复普通矩阵和原滚动位置。
 *
 * 依赖：./matrix-data.js、./matrix-today.css、原矩阵DOM。
 */

import {
  getDayIndex,
  getDaysInMonth
} from './matrix-data.js';

const DEFAULT_MONTH = new Date().getMonth() + 1;
const DEFAULT_DAY = new Date().getDate();
const YEAR_WIDTH = 100;
const CARD_GAP = 8;
const BODY_PADDING = 14;

let initialized = false;
let active = false;
let chosenMonth = DEFAULT_MONTH;
let chosenDay = DEFAULT_DAY;
let previousScroll = { left: 0, top: 0 };
let lastGrid = null;
let currentView = null;
let currentGroups = [];
let resizeFrame = 0;
let cardResizeObserver = null;

let trigger;
let panel;
let monthSelect;
let daySelect;
let feedback;
let returnButton;

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}

function button(text, className = '') {
  const node = el('button', className, text);
  node.type = 'button';
  return node;
}

function matrixScroll() {
  return document.getElementById('matrix');
}

function matrixGrid() {
  return matrixScroll()?.querySelector('.matrix-grid') || null;
}

function updateDays(month) {
  const former = Number(daySelect.value);
  const last = getDaysInMonth(2000, month);

  daySelect.replaceChildren(
    new Option('00日（日期未知）', '0')
  );

  for (let day = 1; day <= last; day++) {
    daySelect.add(
      new Option(`${day}日`, String(day))
    );
  }

  daySelect.value =
    Number.isInteger(former) &&
    former >= 0 &&
    former <= last
      ? String(former)
      : '0';
}

function closePanel() {
  panel.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
}

function openPanel() {
  monthSelect.value = String(chosenMonth);
  updateDays(chosenMonth);
  daySelect.value = String(chosenDay);

  feedback.textContent = '';
  panel.hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  monthSelect.focus();
}

function setNavigationEnabled(enabled) {
  for (const selector of [
    '.mx-jump-trigger',
    '.mx-year-jump-trigger',
    '.mx-year-scale-trigger'
  ]) {
    const control = document.querySelector(selector);
    if (control) control.disabled = !enabled;
  }
}

/**
 * 提取当前矩阵指定日期的事件卡片。
 *
 * 读取的是已经应用过滤条件后的DOM，
 * 因此不需要重新执行过滤或重新读取数据。
 *
 * @param {HTMLElement} grid
 * @param {number} month
 * @param {number} day
 * @returns {Array<{year:number,cards:HTMLElement[]}>}
 */
export function collectDayCards(grid, month, day) {
  const index = getDayIndex(month, day);
  if (!grid || index < 0) return [];

  const groups = [];

  for (
    const row of grid.querySelectorAll('.matrix-year-row')
  ) {
    const year = Number(row.dataset.year);

    if (!Number.isInteger(year)) continue;

    const cell = row.children.item(index + 1);

    if (!cell?.classList.contains('matrix-cell')) {
      continue;
    }

    const cards = [
      ...cell.querySelectorAll('.matrix-card.event')
    ];

    if (cards.length) {
      groups.push({ year, cards });
    }
  }

  groups.sort((a, b) => b.year - a.year);
  return groups;
}

function addYearMark(axis, year, top, important) {
  const node = el(
    'div',
    important
      ? 'mx-today-year-mark is-event-year'
      : 'mx-today-year-mark',
    `${year}年`
  );

  node.style.top = `${top}px`;
  axis.appendChild(node);
}

/**
 * 计算单日视图的年份坐标与卡片位置。
 *
 * 年份坐标严格按线性时间分布：
 *
 * y = 起点 + (最新年份 - 当前年份) × 每年像素间距
 *
 * 事件卡片允许避让，但不会移动真实年份刻度。
 *
 * @returns {void}
 */
export function layoutTodayView() {
  if (!active || !currentView || !currentGroups.length) {
    return;
  }

  const scroll = matrixScroll();
  if (!scroll) return;

  const header = currentView.querySelector(
    '.mx-today-header'
  );
  const body = currentView.querySelector(
    '.mx-today-body'
  );
  const axis = currentView.querySelector(
    '.mx-today-axis'
  );
  const lines = currentView.querySelector(
    '.mx-today-leaders'
  );
  const cardNodes = [
    ...currentView.querySelectorAll(
      '.mx-today-event-group'
    )
  ];

  if (
    !header || !body || !axis ||
    !lines || !cardNodes.length
  ) return;

  const heights = cardNodes.map(node =>
    Math.ceil(node.getBoundingClientRect().height)
  );

  const totalCardsHeight = heights.reduce(
    (sum, height) => sum + height,
    0
  );

  const requiredHeight =
    totalCardsHeight +
    (heights.length - 1) * CARD_GAP +
    2 * BODY_PADDING;

  const viewportHeight = Math.max(
    200,
    scroll.clientHeight -
    header.getBoundingClientRect().height
  );

  const bodyHeight = Math.max(
    viewportHeight,
    requiredHeight
  );

  body.style.height = `${Math.ceil(bodyHeight)}px`;

  const newest = currentGroups[0].year;
  const oldest = currentGroups.at(-1).year;
  const yearSpan = newest - oldest;

  const topAnchor =
    BODY_PADDING + heights[0] / 2;

  const bottomAnchor =
    bodyHeight -
    BODY_PADDING -
    heights.at(-1) / 2;

  const pixelsPerYear = yearSpan > 0
    ? Math.max(0, bottomAnchor - topAnchor) / yearSpan
    : 0;

  function yearY(year) {
    return yearSpan > 0
      ? topAnchor +
        (newest - year) * pixelsPerYear
      : bodyHeight / 2;
  }

  // 年份刻度：事件年份始终保留；
  // 过密时减少中间年份标签。
  axis.replaceChildren();

  const eventYears = new Set(
    currentGroups.map(group => group.year)
  );

  let tickStep = 1;

  if (
    pixelsPerYear < 24 &&
    pixelsPerYear > 0
  ) {
    tickStep = [
      5, 10, 20, 25, 50, 100, 200, 500, 1000
    ].find(step =>
      step * pixelsPerYear >= 26
    ) || 1000;
  }

  tickStep = Math.max(
    tickStep,
    Math.ceil((yearSpan + 1) / 150)
  );

  for (
    let year =
      Math.ceil(oldest / tickStep) * tickStep;
    year <= newest;
    year += tickStep
  ) {
    if (eventYears.has(year)) continue;

    const closeToEvent = currentGroups.some(
      group =>
        Math.abs(group.year - year) *
        pixelsPerYear < 24
    );

    if (!closeToEvent) {
      addYearMark(axis, year, yearY(year), false);
    }
  }

  for (const { year } of currentGroups) {
    addYearMark(axis, year, yearY(year), true);
  }

  // 卡片避让：不修改真实年份坐标。
  const anchors = currentGroups.map(
    group => yearY(group.year)
  );

  const tops = [];

  for (let i = 0; i < heights.length; i++) {
    const preferred =
      anchors[i] - heights[i] / 2;

    const floor = i === 0
      ? BODY_PADDING
      : tops[i - 1] +
        heights[i - 1] +
        CARD_GAP;

    tops.push(Math.max(preferred, floor));
  }

  // 如果卡片排到了底部之外，
  // 从下向上重新调整，保证卡片不重叠。
  if (
    tops.at(-1) + heights.at(-1) >
    bodyHeight - BODY_PADDING
  ) {
    for (
      let i = tops.length - 1;
      i >= 0;
      i--
    ) {
      const ceiling =
        i === tops.length - 1
          ? bodyHeight -
            BODY_PADDING -
            heights[i]
          : tops[i + 1] -
            CARD_GAP -
            heights[i];

      tops[i] = Math.min(tops[i], ceiling);
    }
  }

  lines.replaceChildren();

  const bodyWidth = body.clientWidth;

  const yearWidth =
    parseFloat(
      getComputedStyle(currentView)
        .getPropertyValue('--mx-today-year-width')
    ) || YEAR_WIDTH;

  lines.setAttribute(
    'viewBox',
    `0 0 ${bodyWidth} ${Math.ceil(bodyHeight)}`
  );
  lines.setAttribute('width', String(bodyWidth));
  lines.setAttribute(
    'height',
    String(Math.ceil(bodyHeight))
  );

  for (let i = 0; i < cardNodes.length; i++) {
    const cardGroup = cardNodes[i];

    cardGroup.style.top = `${tops[i]}px`;
    cardGroup.style.visibility = 'visible';

    const cardY =
      tops[i] + Math.min(heights[i] / 2, 24);

    // 卡片发生避让时，绘制年份引导线。
    if (Math.abs(cardY - anchors[i]) > 9) {
      const path = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'path'
      );

      path.setAttribute(
        'd',
        `M ${yearWidth - 2} ${anchors[i]} ` +
        `L ${yearWidth + 5} ${anchors[i]} ` +
        `L ${yearWidth + 12} ${cardY}`
      );

      path.setAttribute(
        'class',
        'mx-today-leader'
      );

      lines.appendChild(path);
    }
  }

  const note = currentView.querySelector(
    '.mx-today-fit-note'
  );

  if (note) {
    note.textContent =
      requiredHeight > viewportHeight
        ? '本日卡片较多：为保证文字完整，已启用纵向滚动。'
        : `年份按线性时间比例排列（约 ${pixelsPerYear.toFixed(1)} 像素／年）。`;
  }
}

function createTodayView(month, day, groups) {
  const view = el('section', 'mx-today-view');
  view.setAttribute(
    'aria-label',
    '历史上的今天单日视图'
  );

  const header = el('div', 'mx-today-header');
  const corner = el(
    'div',
    'mx-today-corner',
    '年份 / 日期'
  );

  const dateLabel = day === 0
    ? `${month}月（日期未知）`
    : `${month}月${day}日`;

  const heading = el(
    'div',
    'mx-today-date',
    dateLabel
  );

  const count = groups.reduce(
    (sum, item) => sum + item.cards.length,
    0
  );

  heading.appendChild(
    el(
      'span',
      'mx-today-count',
      `当前筛选：${count}条事件`
    )
  );

  heading.appendChild(
    el('span', 'mx-today-fit-note')
  );

  header.append(corner, heading);
  view.appendChild(header);

  if (!groups.length) {
    view.appendChild(
      el(
        'div',
        'mx-today-empty',
        '该日期在当前过滤条件下没有事件。可重新选择日期，或返回完整矩阵。'
      )
    );

    return view;
  }

  const body = el('div', 'mx-today-body');
  const axis = el('div', 'mx-today-axis');

  const lines = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'svg'
  );

  lines.setAttribute(
    'class',
    'mx-today-leaders'
  );
  lines.setAttribute('aria-hidden', 'true');

  const layer = el(
    'div',
    'mx-today-event-layer'
  );

  for (const group of groups) {
    const row = el(
      'div',
      'mx-today-event-group'
    );

    row.dataset.year = String(group.year);

    for (const card of group.cards) {
      // 保留卡片的样式类与data-*属性。
      row.appendChild(card.cloneNode(true));
    }

    layer.appendChild(row);
  }

  body.append(axis, lines, layer);
  view.appendChild(body);
  return view;
}

/**
 * 重新绘制单日模式。
 * @returns {boolean}
 */
export function renderTodayMode() {
  if (!active) return false;

  const scroll = matrixScroll();
  const grid = matrixGrid();

  const source = grid ||
    scroll?.querySelector(':scope > .matrix-message');

  if (!scroll || !source) return false;

  const groups = collectDayCards(
    grid,
    chosenMonth,
    chosenDay
  );

  lastGrid = source;
  currentGroups = groups;

  if (currentView?.parentNode) {
    currentView.remove();
  }

  source.style.display = 'none';
  cardResizeObserver?.disconnect();

  currentView = createTodayView(
    chosenMonth,
    chosenDay,
    groups
  );

  scroll.appendChild(currentView);
  scroll.scrollLeft = 0;
  scroll.scrollTop = 0;

  layoutTodayView();

  // 字体样式造成卡片高度变化时，重新计算位置。
  if (
    typeof ResizeObserver !== 'undefined' &&
    groups.length
  ) {
    cardResizeObserver ||= new ResizeObserver(
      () => scheduleLayout()
    );

    currentView
      .querySelectorAll('.mx-today-event-group')
      .forEach(group =>
        cardResizeObserver.observe(group)
      );
  }

  return true;
}

/**
 * 进入单日模式。
 * @param {number} month
 * @param {number} day
 * @returns {boolean}
 */
export function showTodayMode(month, day) {
  if (getDayIndex(month, day) < 0) {
    return false;
  }

  const scroll = matrixScroll();

  const hasRenderedSource =
    matrixGrid() ||
    scroll?.querySelector(':scope > .matrix-message');

  const status = document.getElementById(
    'matrix-status'
  );

  if (
    !scroll ||
    !hasRenderedSource ||
    status?.dataset.error === 'true'
  ) {
    return false;
  }

  if (!active) {
    previousScroll = {
      left: scroll.scrollLeft,
      top: scroll.scrollTop
    };
  }

  chosenMonth = month;
  chosenDay = day;
  active = true;

  trigger.setAttribute('aria-pressed', 'true');
  returnButton.hidden = false;
  setNavigationEnabled(false);

  return renderTodayMode();
}

/**
 * 退出单日模式，恢复普通矩阵。
 * @returns {void}
 */
export function hideTodayMode() {
  if (!active) return;

  active = false;
  cardResizeObserver?.disconnect();
  currentGroups = [];

  if (currentView?.parentNode) {
    currentView.remove();
  }

  currentView = null;

  const grid = matrixGrid();
  const source = grid ||
    matrixScroll()?.querySelector(
      ':scope > .matrix-message'
    );

  if (source) source.style.display = '';

  const scroll = matrixScroll();

  if (scroll) {
    scroll.scrollLeft = previousScroll.left;
    scroll.scrollTop = previousScroll.top;
  }

  trigger.setAttribute('aria-pressed', 'false');
  returnButton.hidden = true;
  setNavigationEnabled(true);
  closePanel();
}

function scheduleLayout() {
  if (!active || resizeFrame) return;

  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    if (active) layoutTodayView();
  });
}

function createPanel() {
  const pane = el('div', 'mx-today-panel');
  pane.hidden = true;
  pane.id = 'matrix-today-panel';

  pane.setAttribute(
    'role',
    'group'
  );
  pane.setAttribute(
    'aria-label',
    '历史上的今天日期选择'
  );

  pane.appendChild(
    el(
      'div',
      'mx-today-heading',
      '历史上的今天'
    )
  );

  pane.appendChild(
    el(
      'p',
      'mx-today-hint',
      '只显示选定月日的事件。00日代表该月日期未知。'
    )
  );

  const fields = el(
    'div',
    'mx-today-fields'
  );

  const monthField = el(
    'label',
    'mx-today-field'
  );

  monthField.appendChild(
    el('span', '', '月份')
  );

  monthSelect = el(
    'select',
    'mx-today-select'
  );

  for (let m = 1; m <= 12; m++) {
    monthSelect.add(
      new Option(`${m}月`, String(m))
    );
  }

  monthField.appendChild(monthSelect);

  const dayField = el(
    'label',
    'mx-today-field'
  );

  dayField.appendChild(
    el('span', '', '日期')
  );

  daySelect = el(
    'select',
    'mx-today-select'
  );

  dayField.appendChild(daySelect);

  fields.append(monthField, dayField);
  pane.appendChild(fields);

  monthSelect.value = String(chosenMonth);
  updateDays(chosenMonth);
  daySelect.value = String(chosenDay);

  monthSelect.addEventListener(
    'change',
    () => updateDays(Number(monthSelect.value))
  );

  feedback = el(
    'p',
    'mx-today-message'
  );

  feedback.setAttribute('role', 'status');
  pane.appendChild(feedback);

  const actions = el(
    'div',
    'mx-today-actions'
  );

  const cancel = button('取消');
  const show = button(
    '显示单日',
    'mx-today-primary'
  );

  cancel.addEventListener(
    'click',
    closePanel
  );

  function confirm() {
    const month = Number(monthSelect.value);
    const day = Number(daySelect.value);

    if (showTodayMode(month, day)) {
      closePanel();
      trigger.focus();
    } else {
      feedback.textContent =
        '矩阵尚未加载完成，或日期无效。';
    }
  }

  show.addEventListener('click', confirm);

  daySelect.addEventListener(
    'keydown',
    event => {
      if (event.key === 'Enter') confirm();
    }
  );

  actions.append(cancel, show);
  pane.appendChild(actions);

  return pane;
}

/**
 * 初始化单日模式按钮和交互。
 * @returns {void}
 */
export function initMatrixToday() {
  if (initialized) return;

  const anchor =
    document.querySelector('.mx-year-scale-wrap') ||
    document.querySelector('.mx-year-jump-wrap') ||
    document.querySelector('.mx-jump-wrap');

  if (!anchor) return;

  initialized = true;

  const wrap = el(
    'div',
    'mx-today-wrap'
  );

  trigger = button(
    '历史上的今天',
    'mx-today-trigger'
  );

  trigger.setAttribute('aria-pressed', 'false');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute(
    'aria-controls',
    'matrix-today-panel'
  );

  panel = createPanel();
  wrap.append(trigger, panel);
  anchor.after(wrap);

  returnButton = button(
    '返回矩阵',
    'mx-today-return'
  );

  returnButton.hidden = true;
  wrap.after(returnButton);

  trigger.addEventListener('click', event => {
    event.stopPropagation();

    if (panel.hidden) openPanel();
    else closePanel();
  });

  returnButton.addEventListener(
    'click',
    hideTodayMode
  );

  document.addEventListener('pointerdown', event => {
    if (
      !panel.hidden &&
      !wrap.contains(event.target)
    ) {
      closePanel();
    }
  });

  document.addEventListener('keydown', event => {
    if (
      event.key === 'Escape' &&
      !panel.hidden
    ) {
      closePanel();
    }
  });

  const scroll = matrixScroll();

  if (scroll) {
    // 过滤导致原矩阵DOM变化时，
    // 自动刷新单日视图。
    const observer = new MutationObserver(() => {
      if (!active) return;

      const source = matrixGrid() ||
        scroll.querySelector(
          ':scope > .matrix-message'
        );

      if (source && source !== lastGrid) {
        renderTodayMode();
      }
    });

    observer.observe(scroll, {
      childList: true
    });

    if (typeof ResizeObserver !== 'undefined') {
      const resizeObserver = new ResizeObserver(
        scheduleLayout
      );

      resizeObserver.observe(scroll);
    }
  }
}

function start() {
  if (document.querySelector('.mx-jump-wrap')) {
    initMatrixToday();
    return;
  }

  const observer = new MutationObserver(() => {
    if (document.querySelector('.mx-jump-wrap')) {
      observer.disconnect();
      initMatrixToday();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    start,
    { once: true }
  );
} else {
  start();
}
