
/**
 * 文件路径：public/src/matrix/matrix-year-jump.js
 *
 * 功能：
 * - 原有“年份跳转”：支持无事件年份及扩展连续纵轴
 * - 新增“纵轴间距”：独立调整年份的最小行高
 * - 调整时不改变日期滚动位置、事件字体与卡片样式
 * - 保持当前可见年份附近的位置，便于截图构图
 *
 * 依赖：matrix.js 的 matrix:ensure-year 事件、matrix-year-jump.css。
 * 不修改过滤、样式引擎或源事件。
 */

const DEFAULT_YEAR_HEIGHT = 80;
const MIN_YEAR_HEIGHT = 24;
const MAX_YEAR_HEIGHT = 240;

let initialized = false;
let wrap = null;
let trigger = null;
let panel = null;
let input = null;
let message = null;

let scaleWrap = null;
let scaleTrigger = null;
let scalePanel = null;
let scaleRange = null;
let scaleNumber = null;
let yearHeight = DEFAULT_YEAR_HEIGHT;

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}

function makeButton(text, className = '') {
  const node = el('button', className, text);
  node.type = 'button';
  return node;
}

function validateYear(value) {
  const raw = String(value ?? '').trim();
  if (!/^\d{1,4}$/.test(raw)) return null;
  const year = Number(raw);
  return year >= 1 && year <= 9999 ? year : null;
}

function closePanel() {
  if (!panel) return;
  panel.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
}

function openPanel() {
  if (!panel) return;
  closeScalePanel();
  const scroll = document.getElementById('matrix');
  const savedYear = scroll?.dataset.jumpYear;
  const firstYear = scroll?.querySelector('.matrix-year-row')?.dataset.year;
  input.value = savedYear || firstYear || String(new Date().getFullYear());
  message.textContent = '';
  panel.hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  input.focus();
  input.select();
}

/**
 * 跳转指定年份，允许没有事件的年份。
 * @param {number} year 1至9999之间的整数
 * @returns {boolean} 是否成功跳转
 */
export function jumpToMatrixYear(year) {
  if (!Number.isInteger(year) || year < 1 || year > 9999) return false;
  const scroll = document.getElementById('matrix');
  if (!scroll) return false;

  const request = { year, ready: false };
  document.dispatchEvent(new CustomEvent('matrix:ensure-year', { detail: request }));
  if (!request.ready) return false;

  const row = scroll.querySelector(`.matrix-year-row[data-year="${year}"]`);
  if (!row) return false;

  const header = scroll.querySelector('.matrix-header-row');
  const scrollRect = scroll.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  const stickyHeaderHeight = header?.getBoundingClientRect().height || 0;
  const visibleHeight = Math.max(0, scroll.clientHeight - stickyHeaderHeight);
  const visibleCenter = scrollRect.top + stickyHeaderHeight + visibleHeight / 2;
  const targetCenter = rowRect.top + rowRect.height / 2;

  scroll.scrollTop = Math.max(0, scroll.scrollTop + targetCenter - visibleCenter);
  console.info('[matrix-year-jump] Located:', year);
  return true;
}

function createPanel() {
  const pane = el('div', 'mx-year-jump-panel');
  pane.id = 'matrix-year-jump-panel';
  pane.hidden = true;
  pane.setAttribute('role', 'group');
  pane.setAttribute('aria-label', '年份跳转设置');
  pane.appendChild(el('div', 'mx-year-jump-heading', '跳转到年份'));
  pane.appendChild(el(
    'p', 'mx-year-jump-hint',
    '无需该年存在事件。缺失的年份会以空白行显示。'
  ));

  const field = el('label', 'mx-year-jump-field');
  field.appendChild(el('span', '', '年份'));
  input = el('input', 'mx-year-jump-input');
  input.type = 'number';
  input.min = '1';
  input.max = '9999';
  input.step = '1';
  input.placeholder = '例如 1985';
  input.setAttribute('aria-label', '输入目标年份');
  field.appendChild(input);
  pane.appendChild(field);

  message = el('p', 'mx-year-jump-message');
  message.setAttribute('role', 'status');
  message.setAttribute('aria-live', 'polite');
  pane.appendChild(message);

  const actions = el('div', 'mx-year-jump-actions');
  const cancel = makeButton('取消');
  const go = makeButton('跳转', 'mx-year-jump-primary');
  cancel.addEventListener('click', () => {
    closePanel();
    trigger.focus();
  });

  function performJump() {
    const year = validateYear(input.value);
    if (year === null) {
      message.textContent = '请输入1至9999之间的整数年份。';
      return;
    }
    if (jumpToMatrixYear(year)) {
      closePanel();
      trigger.focus();
    } else {
      message.textContent = '跳转失败：矩阵尚未加载完成。';
    }
  }

  go.addEventListener('click', performJump);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') performJump();
  });
  actions.append(cancel, go);
  pane.appendChild(actions);
  return pane;
}

// ============================================================================
// 纵轴间距：只修改年份最小行高，不改变卡片、字体、日期列宽。
// ============================================================================

/**
 * 设置年份最小行高；有较多事件的年份仍可自然撑高。
 * 保持当前可见第一行年份的屏幕位置，减少调整时的视野漂移。
 *
 * @param {number} height 像素值，24至240
 * @returns {boolean} 是否成功应用
 */
export function setMatrixYearMinHeight(height) {
  if (!Number.isFinite(height)) return false;
  const nextHeight = Math.max(
    MIN_YEAR_HEIGHT,
    Math.min(MAX_YEAR_HEIGHT, Math.round(height))
  );
  const scroll = document.getElementById('matrix');
  if (!scroll) return false;

  const oldScrollLeft = scroll.scrollLeft;
  const stickyHeader = scroll.querySelector('.matrix-header-row');
  const visibleTop = scroll.getBoundingClientRect().top +
    (stickyHeader?.getBoundingClientRect().height || 0);

  let anchorRow = null;
  for (const row of scroll.querySelectorAll('.matrix-year-row')) {
    if (row.getBoundingClientRect().bottom > visibleTop) {
      anchorRow = row;
      break;
    }
  }
  const anchorBefore = anchorRow?.getBoundingClientRect().top ?? null;

  scroll.style.setProperty('--matrix-row-min-height', `${nextHeight}px`);
  yearHeight = nextHeight;

  if (anchorRow && anchorBefore !== null) {
    const anchorAfter = anchorRow.getBoundingClientRect().top;
    scroll.scrollTop += anchorAfter - anchorBefore;
  }
  scroll.scrollLeft = oldScrollLeft;

  if (scaleRange) scaleRange.value = String(nextHeight);
  if (scaleNumber) scaleNumber.textContent = `${nextHeight}px`;
  return true;
}

function closeScalePanel() {
  if (!scalePanel) return;
  scalePanel.hidden = true;
  scaleTrigger.setAttribute('aria-expanded', 'false');
}

function openScalePanel() {
  closePanel();
  scalePanel.hidden = false;
  scaleTrigger.setAttribute('aria-expanded', 'true');
  scaleRange.focus();
}

function createScalePanel() {
  const pane = el('div', 'mx-year-scale-panel');
  pane.id = 'matrix-year-scale-panel';
  pane.hidden = true;
  pane.setAttribute('role', 'group');
  pane.setAttribute('aria-label', '纵轴年份间距设置');

  pane.appendChild(el('div', 'mx-year-jump-heading', '纵轴间距'));
  pane.appendChild(el(
    'p', 'mx-year-jump-hint',
    '仅调整年份行的最小高度。事件卡片和字体不缩小，内容较多的行可能自动变高。'
  ));

  const label = el('label', 'mx-year-scale-label');
  label.appendChild(el('span', '', '年份最小行高'));
  scaleNumber = el('strong', 'mx-year-scale-number', `${yearHeight}px`);
  label.appendChild(scaleNumber);
  pane.appendChild(label);

  scaleRange = el('input', 'mx-year-scale-range');
  scaleRange.type = 'range';
  scaleRange.min = String(MIN_YEAR_HEIGHT);
  scaleRange.max = String(MAX_YEAR_HEIGHT);
  scaleRange.step = '4';
  scaleRange.value = String(yearHeight);
  scaleRange.setAttribute('aria-label', '年份最小行高');
  scaleRange.addEventListener('input', () => {
    setMatrixYearMinHeight(Number(scaleRange.value));
  });
  pane.appendChild(scaleRange);

  const limits = el('div', 'mx-year-scale-limits');
  limits.append(el('span', '', '紧凑 24px'), el('span', '', '宽松 240px'));
  pane.appendChild(limits);

  const actions = el('div', 'mx-year-jump-actions');
  const reset = makeButton('恢复默认（80px）');
  const close = makeButton('完成', 'mx-year-jump-primary');
  reset.addEventListener('click', () => {
    setMatrixYearMinHeight(DEFAULT_YEAR_HEIGHT);
  });
  close.addEventListener('click', () => {
    closeScalePanel();
    scaleTrigger.focus();
  });
  actions.append(reset, close);
  pane.appendChild(actions);
  return pane;
}

/**
 * 在日期跳转后创建年份跳转与纵轴间距两个按钮。
 * @returns {void}
 */
export function initMatrixYearJump() {
  if (initialized) return;
  const dateJump = document.querySelector('.mx-jump-wrap');
  if (!dateJump) return;

  initialized = true;
  wrap = el('div', 'mx-year-jump-wrap');
  trigger = makeButton('年份跳转', 'mx-year-jump-trigger');
  trigger.setAttribute('aria-controls', 'matrix-year-jump-panel');
  trigger.setAttribute('aria-expanded', 'false');
  panel = createPanel();
  wrap.append(trigger, panel);
  dateJump.after(wrap);

  scaleWrap = el('div', 'mx-year-scale-wrap');
  scaleTrigger = makeButton('纵轴间距', 'mx-year-scale-trigger');
  scaleTrigger.setAttribute('aria-controls', 'matrix-year-scale-panel');
  scaleTrigger.setAttribute('aria-expanded', 'false');
  scalePanel = createScalePanel();
  scaleWrap.append(scaleTrigger, scalePanel);
  wrap.after(scaleWrap);

  trigger.addEventListener('click', event => {
    event.stopPropagation();
    if (panel.hidden) openPanel();
    else closePanel();
  });
  scaleTrigger.addEventListener('click', event => {
    event.stopPropagation();
    if (scalePanel.hidden) openScalePanel();
    else closeScalePanel();
  });

  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !wrap.contains(event.target)) closePanel();
    if (!scalePanel.hidden && !scaleWrap.contains(event.target)) closeScalePanel();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!panel.hidden) {
      closePanel();
      trigger.focus();
    }
    if (!scalePanel.hidden) {
      closeScalePanel();
      scaleTrigger.focus();
    }
  });
}

function start() {
  if (document.querySelector('.mx-jump-wrap')) {
    initMatrixYearJump();
    return;
  }
  const observer = new MutationObserver(() => {
    if (document.querySelector('.mx-jump-wrap')) {
      observer.disconnect();
      initMatrixYearJump();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
