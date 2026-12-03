
/**
 * 文件路径：public/src/matrix/matrix-date-jump.js
 *
 * 功能：
 * - 在工具栏创建“日期跳转”按钮与月日选择面板
 * - 支持378个日期坐标及每月00日（日期未知）
 * - 跳转后将目标日期对齐到固定年份栏右侧第一列
 * - 为矩阵末尾补足水平滚动空间，确保12月末也能左对齐
 * - 仅改变横向滚动；保留纵向位置、过滤及事件样式
 *
 * 依赖：./matrix-data.js、./matrix-date-jump.css
 */

import { getDayIndex, getDaysInMonth } from './matrix-data.js';

let initialized = false;
let jumpButton = null;
let jumpPanel = null;
let monthSelect = null;
let daySelect = null;
let feedback = null;

function createElement(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}

function createButton(text, className = '') {
  const button = createElement('button', className, text);
  button.type = 'button';
  return button;
}

function updateDayOptions(month) {
  const previousDay = daySelect.value;
  const maxDay = getDaysInMonth(2000, month);
  daySelect.replaceChildren();
  daySelect.add(new Option('00日（日期未知）', '0'));
  for (let day = 1; day <= maxDay; day++) {
    daySelect.add(new Option(`${day}日`, String(day)));
  }
  const previousNumber = Number(previousDay);
  daySelect.value = Number.isInteger(previousNumber) &&
    previousNumber >= 0 && previousNumber <= maxDay
    ? String(previousNumber)
    : '0';
}

function formatCoordinate(month, day) {
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function openPanel() {
  if (!jumpPanel) return;
  jumpPanel.hidden = false;
  jumpButton.setAttribute('aria-expanded', 'true');
  monthSelect.focus();
}

function closePanel() {
  if (!jumpPanel) return;
  jumpPanel.hidden = true;
  jumpButton.setAttribute('aria-expanded', 'false');
}

function togglePanel() {
  if (jumpPanel.hidden) openPanel();
  else closePanel();
}

/**
 * 让最后一个日期列也有充足空间移动到年份固定栏的右侧。
 * 不创建额外的日期列，也不影响378个日期的索引。
 *
 * @returns {void}
 */
function syncRightGutter() {
  const scroll = document.getElementById('matrix');
  const grid = scroll?.querySelector('.matrix-grid');
  const headerRow = grid?.querySelector('.matrix-header-row');
  const corner = headerRow?.querySelector('.matrix-corner');
  const lastHeader = headerRow?.lastElementChild;
  if (!scroll || !grid || !corner || !lastHeader) return;

  const yearWidth = corner.getBoundingClientRect().width;
  const dayWidth = lastHeader.getBoundingClientRect().width;
  const extra = Math.max(0, scroll.clientWidth - yearWidth - dayWidth);

  // CSS Grid 的右侧内边距增加实际可滚动宽度。
  // 这样即使跳转到12月31日，也能将这一列放在最左侧日期位置。
  grid.style.paddingRight = `${Math.ceil(extra)}px`;
}

/**
 * 跳转到指定月份、日期的矩阵列。与是否存在事件无关。
 *
 * @param {number} month 1至12
 * @param {number} day 0至当月最后一天；0代表日期未知
 * @returns {boolean} 定位是否成功
 */
export function jumpToMatrixDate(month, day) {
  const index = getDayIndex(month, day);
  if (index < 0) return false;

  const scroll = document.getElementById('matrix');
  const grid = scroll?.querySelector('.matrix-grid');
  const headerRow = grid?.querySelector('.matrix-header-row');
  const corner = headerRow?.querySelector('.matrix-corner');
  const target = headerRow?.children.item(index + 1);

  if (!scroll || !grid || !corner || !target ||
      !target.classList.contains('matrix-day-header')) {
    return false;
  }

  syncRightGutter();

  const scrollTopBefore = scroll.scrollTop;
  const scrollRect = scroll.getBoundingClientRect();
  const leftOfFirstDate = scrollRect.left + scroll.clientLeft +
    corner.getBoundingClientRect().width;
  const targetLeft = target.getBoundingClientRect().left;

  // 目标日期成为年份固定栏右边的第一个完整日期。
  // 不使用scrollIntoView()，因为它可能同时移动纵轴。
  scroll.scrollLeft = Math.max(
    0,
    scroll.scrollLeft + targetLeft - leftOfFirstDate
  );
  scroll.scrollTop = scrollTopBefore;

  headerRow.querySelectorAll('.mx-jump-target').forEach(node => {
    node.classList.remove('mx-jump-target');
  });
  target.classList.add('mx-jump-target');

  // 保留跳转目标，供过滤后重绘与后续取景功能读取。
  scroll.dataset.jumpMonth = String(month);
  scroll.dataset.jumpDay = String(day);
  scroll.dataset.jumpIndex = String(index);

  console.info('[matrix-date-jump] Left aligned:', formatCoordinate(month, day));
  return true;
}

function createJumpPanel() {
  const panel = createElement('div', 'mx-jump-panel');
  panel.id = 'matrix-date-jump-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', '日期跳转设置');

  const heading = createElement('div', 'mx-jump-heading', '跳转到日期');
  const hint = createElement(
    'p', 'mx-jump-hint',
    '跳转后该日期成为左侧第一列。00日表示该月日期未知。'
  );
  const fields = createElement('div', 'mx-jump-fields');

  const monthField = createElement('label', 'mx-jump-field');
  monthField.appendChild(createElement('span', '', '月份'));
  monthSelect = createElement('select', 'mx-jump-select');
  monthSelect.setAttribute('aria-label', '选择月份');
  for (let month = 1; month <= 12; month++) {
    monthSelect.add(new Option(`${month}月`, String(month)));
  }
  monthSelect.value = '1';
  monthField.appendChild(monthSelect);

  const dayField = createElement('label', 'mx-jump-field');
  dayField.appendChild(createElement('span', '', '日期'));
  daySelect = createElement('select', 'mx-jump-select');
  daySelect.setAttribute('aria-label', '选择日期');
  dayField.appendChild(daySelect);
  fields.append(monthField, dayField);
  updateDayOptions(1);

  monthSelect.addEventListener('change', () => {
    updateDayOptions(Number(monthSelect.value));
  });

  const actions = createElement('div', 'mx-jump-actions');
  const cancelButton = createButton('取消');
  const goButton = createButton('跳转', 'mx-jump-primary');

  cancelButton.addEventListener('click', () => {
    closePanel();
    jumpButton.focus();
  });

  goButton.addEventListener('click', () => {
    const month = Number(monthSelect.value);
    const day = Number(daySelect.value);
    if (jumpToMatrixDate(month, day)) {
      feedback.textContent = `已定位至${month}月${String(day).padStart(2, '0')}日`;
      closePanel();
      jumpButton.focus();
    } else {
      feedback.textContent = '跳转失败：矩阵尚未加载或日期无效。';
      console.warn('[matrix-date-jump] Unable to jump:', month, day);
    }
  });

  actions.append(cancelButton, goButton);
  panel.append(heading, hint, fields, actions);
  return panel;
}

/**
 * 在现有五个样式按钮后插入日期跳转按钮。
 * @returns {void}
 */
export function initMatrixDateJump() {
  if (initialized) return;
  const filterButton = document.querySelector(
    '[data-role="filter-toggle"], [data-te-filter-toggle]'
  );
  if (!filterButton) return;

  initialized = true;
  const wrap = createElement('div', 'mx-jump-wrap');
  jumpButton = createButton('日期跳转', 'mx-jump-trigger');
  jumpButton.setAttribute('aria-expanded', 'false');
  jumpButton.setAttribute('aria-controls', 'matrix-date-jump-panel');
  jumpPanel = createJumpPanel();
  wrap.append(jumpButton, jumpPanel);

  const styleButtons = [...document.querySelectorAll('.mx-style-trigger')];
  const anchor = styleButtons.length
    ? styleButtons[styleButtons.length - 1]
    : filterButton;
  anchor.after(wrap);

  feedback = createElement('span', 'mx-jump-sr-only');
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-live', 'polite');
  wrap.appendChild(feedback);

  jumpButton.addEventListener('click', event => {
    event.stopPropagation();
    togglePanel();
  });

  document.addEventListener('pointerdown', event => {
    if (!jumpPanel.hidden && !wrap.contains(event.target)) closePanel();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !jumpPanel.hidden) {
      closePanel();
      jumpButton.focus();
    }
  });

  // 首次加载、过滤重绘、改变窗口宽度后同步末端滚动留白。
  const scroll = document.getElementById('matrix');
  if (scroll) {
    syncRightGutter();
    const observer = new MutationObserver(syncRightGutter);
    observer.observe(scroll, { childList: true });
    if (typeof ResizeObserver !== 'undefined') {
      const resizeObserver = new ResizeObserver(syncRightGutter);
      resizeObserver.observe(scroll);
    } else {
      window.addEventListener('resize', syncRightGutter);
    }
  }
}

function start() {
  const selector = '[data-role="filter-toggle"], [data-te-filter-toggle]';
  if (document.querySelector(selector)) {
    initMatrixDateJump();
    return;
  }
  const observer = new MutationObserver(() => {
    if (document.querySelector(selector)) {
      observer.disconnect();
      initMatrixDateJump();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
