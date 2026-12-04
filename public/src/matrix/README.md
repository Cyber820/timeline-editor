
# Matrix：电子游戏史二维矩阵模块

文件路径：`public/src/matrix/README.md`

## 1. 目的、边界及入口

入口：`public/videogamematrix-world-zh.html`。

本目录是独立的世界电子游戏史中文版二维矩阵模块。它不调用原横向时间轴的 `mountTimeline()`，但复用现有变体配置、事件读取、过滤、样式编译器。模块有两种布局状态：

1. **普通矩阵：** 378列固定月日 × 连续年份；日期和年份可独立跳转，允许空日期／年份。
2. **“历史上的今天”：** 从当前矩阵提取某一个月日的卡片，只显示该日事件，年份坐标按真实年份差线性分布，卡片独立避让，供手工截图。

单日取景不是 PNG 导出器，也不自动改变原矩阵的年份行高规则。

## 2. 当前文件与依赖关系

| 文件 | 作用 | 依赖 |
| --- | --- | --- |
| `matrix-data.js` | 日期校验、378列索引与事件分组 | 无外部模块 |
| `matrix.js` | 读数据、渲染普通矩阵、过滤、连续年份及年份扩展 | `variant`、`timeline/fetch`、`filter-engine`、`style/engine`、`matrix-data`、`matrix-filter-ui` |
| `matrix.css` | 普通矩阵 Grid、sticky 坐标栏、默认卡片样式 | HTML结构／CSS变量 |
| `matrix-filter-ui.js` | 原过滤 UI 与矩阵回调桥接 | `filter/filter-ui`、`filter/filter-state` |
| `matrix-style-ui.js` | 五个样式窗口、规则转译、CSS 编译／注入 | `timeline/fetch`、`_staging/constants`、`style/engine` |
| `matrix-style-ui.css` | 样式窗口、颜色／字体控件、属性选择器 | 对应DOM |
| `matrix-date-jump.js` | 日期跳转、左对齐、右端滚动留白 | `matrix-data.js`、日期跳转CSS |
| `matrix-date-jump.css` | 日期跳转面板和日期高亮 | 对应DOM |
| `matrix-year-jump.js` | 年份跳转；“纵轴间距”控件 | `matrix:ensure-year` 事件、年份CSS |
| `matrix-year-jump.css` | 年份跳转面板、空年份占位和纵轴间距面板样式 | 对应DOM／CSS变量 |
| `matrix-today.js` | 独立单日取景、线性年份刻度、卡片避让、返回矩阵 | `matrix-data.js`、当前矩阵 DOM、`matrix-today.css` |
| `matrix-today.css` | 单日取景画布、年份轴、卡片和引导线、工具栏UI | 对应DOM |

历史测试文件 `matrix-data-test.html` 只用于日期映射单元测试，正式运行不依赖它。

### 页面加载顺序

HTML 按顺序引用矩阵相关 CSS 和 JS。`matrix.js` 初始化过滤 UI，其他模块通过 DOM 出现检测／`MutationObserver` 等待相关按钮出现，不直接改动原时间轴模块。

## 3. `matrix-data.js`：日期与事件映射

路径：`public/src/matrix/matrix-data.js`。

| 函数 | 参数 | 返回 | 功能 |
| --- | --- | --- | --- |
| `isLeapYear(year)` | 整数年份 | `boolean` | 公历闰年判断 |
| `getDaysInMonth(year,month)` | 年份、1—12月 | `number`；非法为0 | 指定月天数 |
| `parseExactDate(value)` | 字符串或Date | `{year,month,day}`或`null` | 验证完整年月日，不接受00日 |
| `parseMatrixDate(value)` | 字符串或Date | `{year,month,day,precision}`或`null` | 完整日期及`YYYY-MM-00` |
| `getDayIndex(month,day)` | 月份1—12；日0—当月最大日 | `0..377`或`-1` | 固定横轴的0起始列索引 |
| `buildDayColumns()` | 无 | 378个 `{index,month,day,label,precision}` | 每月先00列、再具体日 |
| `buildMatrixData(events)` | 标准化事件数组 | `{columns,years,cells,total,skipped}` | 按年与日期列分组 |

固定横轴以2000年的闰年日历构造：1月00日=0，1月1日=1，2月00日=32，2月29日=61，3月00日=62，12月31日=377。合法的`YYYY-MM-00`表示已知年月、未知具体日。`YYYY-00-00`、`YYYY-13-00`不合法。

`cells`的结构是`Map<year,Map<columnIndex,event[]>>`；`years`仅包含本次数据中有事件的年份。**普通矩阵是否显示空白年份，由`matrix.js`的`yearRange`控制。** `skipped`仅计算前端收到而无法解析的记录，不含 Apps Script 已丢弃的行。

## 4. `matrix.js`：普通矩阵与过滤

路径：`public/src/matrix/matrix.js`。

### 导出与核心函数

| 函数 | 参数 | 返回 | 作用 |
| --- | --- | --- | --- |
| `createElement(tag,className,text)` | HTML标签、类名、纯文本 | `HTMLElement` | DOM辅助（内部） |
| `createEventCard(event)` | 标准化事件 | `HTMLElement` | 绘制标题卡片，并通过`attachEventDataAttrs()`附加事件属性（内部） |
| `createHeaderRow(columns,highlightedIndex=-1)` | 日期列、需高亮列号 | `HTMLElement` | 日期标题行（内部） |
| `createYearRow(year,columns,yearCells,highlighted=false)` | 年份、日期列、该年Map、是否高亮 | `HTMLElement` | 有事件年份的378列或空年份占位（内部） |
| `renderMatrix(container,matrixData,yearRange={})` | 容器、矩阵数据、可选最早／最晚年份 | `void` | 重新绘制整张普通矩阵（导出） |
| `setStatus(message,isError=false)` | 文字、错误标记 | `void` | 更新顶部状态（内部） |
| `countMonthlyEvents(events)` | 事件数组 | `number` | 统计月度00事件（内部） |
| `initMatrix()` | 无 | `Promise<void>` | 初始化矩阵、数据与过滤（导出） |

### `initMatrix()` 内部逻辑

| 函数 | 参数 | 返回 | 作用 |
| --- | --- | --- | --- |
| `updateMatrixStatus(matrixData)` | 矩阵数据 | `void` | 更新当前／原始事件数、月份00事件数等 |
| `redrawCurrentEvents()` | 无 | `void` | 以当前过滤结果重绘，恢复滚动位置和高亮 |
| `applyMatrixFilter(state)` | 过滤状态 | `void` | 使用共享`applyFilters()`产生`currentEvents` |
| `ensureYear(year)` | 1—9999整数 | `boolean` | 保证目标年份存在于纵轴，必要时扩展连续范围 |

`yearRange`从**原始有效事件**决定，过滤不删除其范围内的空白年份。空白年份使用`.matrix-year-row-empty`与`.matrix-year-empty-fill`，不会创建378个空日期格；其他年份继续按普通 CSS Grid 排列。

`matrix.js`在`document`上监听`matrix:ensure-year`事件。年份跳转模块发出`detail={year,ready:false}`；同步监听器调用`ensureYear()`并写回`detail.ready`。此通信不访问网络。

普通矩阵卡片是`.matrix-card.event`，标题是`.event-title`；事件卡片的属性由共享样式引擎附加。过滤后的新卡片仍可被已经注入的 CSS 规则匹配。

## 5. `matrix-filter-ui.js`：过滤接线

路径：`public/src/matrix/matrix-filter-ui.js`。

| 函数 | 参数 | 返回 | 作用 |
| --- | --- | --- | --- |
| `initMatrixFilterUI({getItems,onApply})` | `getItems():object[]`供 UI 选择候选值；`onApply(state):void`通知重绘 | `void` | 创建原过滤面板，登记规则操作，通知矩阵筛选 |

新增规则只保存状态；点击AND／OR、删除规则或Reset时应用。Reset恢复全部事件而不清除自定义样式。过滤引擎来自`../filter/filter-engine.js`。

## 6. `matrix-style-ui.js`：五个样式窗口

路径：`public/src/matrix/matrix-style-ui.js`。

属性：`EventType`、`Platform`、`ConsolePlatform`、`Company`、`Region`。效果类型：`fontColor`、`backgroundColor`、`borderColor`、`fontFamily`、`haloColor`。每个属性只能绑定一种效果，每种效果只能由一个属性占用；同一属性值不能被两条样式规则重复占用。

### 导出函数

| 函数 | 参数 | 返回 | 作用 |
| --- | --- | --- | --- |
| `initMatrixStyleUI()` | 无 | `void` | 初始化五个按钮和共用窗口 |
| `getMatrixEngineStyleState()` | 无 | 引擎样式状态 | 用`ENGINE_KEY_MAP`、`buildEngineStyleState()`转换临时规则 |
| `applyMatrixStyles()` | 无 | `void` | `compileStyleRules()`后调用`injectUserStyle()` |

### 内部函数

| 函数 | 参数 | 返回／作用 |
| --- | --- | --- |
| `el(tag,className,text)` | 标签、类名、文字 | `HTMLElement` |
| `button(text,handler,className)` | 文本、点击回调、类名 | `HTMLButtonElement` |
| `getAttribute(key)`、`getType(key)` | 属性／效果名 | 配置或undefined |
| `getBoundType(key)` | 属性名 | 已绑定类型或null |
| `getRules(key)` | 属性名 | 规则数组 |
| `getOwner(type)` | 效果类型 | 已占用属性或undefined |
| `createRule(type)` | 效果类型 | `{id,type,style,values}` |
| `normalizeHex(input)` | HEX颜色字符串 | 规范六位HEX或null |
| `splitValues(value)` | 字符串／数组 | 拆分后的字符串数组 |
| `getEvents()` | 无 | `Promise<object[]>`，带缓存 |
| `collectOptions(key)` | 数据属性 | 排序去重的候选值数组 |
| `createStyleControl(rule)`、`createValueChips(rule)` | 规则对象 | 输入控件／已选标签DOM |
| `openValuePicker(attributeKey,rule)` | 属性、规则 | `void`；搜索和多选弹窗 |
| `renderRules(attributeKey,tbody)` | 属性、表格body | `void` |
| `renderEditor()`、`closeEditor()` | 无 | `void` |
| `openEditor(attributeKey)` | 属性 | `Promise<void>` |
| `createDialog()` | 无 | 共用对话框DOM |
| `start()` | 无 | `void`；等待按钮出现后初始化 |

用户确认规则并点击“保存并应用”后，编译 CSS 并作用于矩阵卡片。状态仅存页面内存，刷新丢失，不写入原时间轴。单日取景通过克隆已有卡片保留类名和`data-*`属性，使这些CSS规则继续匹配。

## 7. `matrix-date-jump.js`：左对齐日期跳转

路径：`public/src/matrix/matrix-date-jump.js`。

| 函数 | 参数 | 返回 | 作用 |
| --- | --- | --- | --- |
| `initMatrixDateJump()` | 无 | `void` | 在工具栏加入日期跳转按钮与面板，监听矩阵变更和容器尺寸 |
| `jumpToMatrixDate(month,day)` | 月份1—12、日0—当月最大日 | `boolean` | 定位378列中的指定日期、左对齐并高亮 |
| `syncRightGutter()`（内部） | 无 | `void` | 计算并设置矩阵右侧留白，使年底日期也可左对齐 |
| `updateDayOptions(month)`（内部） | 月份 | `void` | 按2000年闰年日历填充日期，包括00日 |
| `formatCoordinate(month,day)`（内部） | 月、日 | `string`，`MM-DD` |
| `openPanel()`、`closePanel()`、`togglePanel()`（内部） | 无 | `void` |
| `createJumpPanel()`（内部） | 无 | 日期选择面板`HTMLElement` |
| `createElement(tag,className,text)`、`createButton(text,className)`（内部） | DOM参数 | DOM元素 |
| `start()`（内部） | 无 | `void`；等待过滤按钮出现 |

**核心变化：** 2026-12-01后，跳转目标不再居中，而是成为固定年份栏右侧的**第一个日期列**。`syncRightGutter()`以实际 DOM 尺寸设置`.matrix-grid`的`padding-right`，不会新增第379列；跳转只改变`scrollLeft`，保留`scrollTop`。目标日期没有事件也可以定位。容器变化／过滤重绘后重新计算末端留白。

跳转成功后在`.matrix-scroll`保存`data-jump-month`、`data-jump-day`、`data-jump-index`，并高亮`.mx-jump-target`；`matrix.js`在重绘时依据索引恢复高亮。

## 8. `matrix-year-jump.js`：年份定位与纵轴间距

路径：`public/src/matrix/matrix-year-jump.js`。

### 年份跳转

| 函数 | 参数 | 返回 | 作用 |
| --- | --- | --- | --- |
| `initMatrixYearJump()` | 无 | `void` | 初始化年份跳转按钮与纵轴间距按钮 |
| `jumpToMatrixYear(year)` | 1—9999整数 | `boolean` | 请求`matrix:ensure-year`、定位纵轴并高亮 |
| `validateYear(value)`（内部） | 年份文本 | 合法整数或null |
| `openPanel()`、`closePanel()`（内部） | 无 | `void` |
| `createPanel()`（内部） | 无 | 年份输入面板 DOM |
| `start()`（内部） | 无 | `void`；等待日期跳转按钮出现 |

不要求年份有事件。已存在年份直接跳转，范围外年份会先创建连续空白行。只滚动`scrollTop`，保留横向日期。

### “纵轴间距”控件

| 函数 | 参数 | 返回 | 作用 |
| --- | --- | --- | --- |
| `setMatrixYearMinHeight(height)` | `number`，像素值 | `boolean` | 限制在24—240px范围内，设置矩阵容器CSS变量`--matrix-row-min-height`，尝试保留当前可见年份位置 |
| `openScalePanel()`、`closeScalePanel()`（内部） | 无 | `void` |
| `createScalePanel()`（内部） | 无 | 创建滑块、数值和重置按钮的DOM |

默认80px，滑块步进4px。此控件设计为改变**普通矩阵每年的最小高度**，而非改变卡片字体大小。现有`.matrix-cell`、`.matrix-year-empty-fill`等CSS规则可能还有独立最小高度约束；**不能保证设置为24px后每年都实际只有24px**。此外，普通矩阵有事件的年份可能被当年任意日期的卡片撑高，它不是严格等比例的历史年份轴。

截图需要严格线性年份刻度时，使用独立的“历史上的今天”单日模式，而不是把普通矩阵行高当作时间比例。

## 9. `matrix-today.js`：单日取景模式

路径：`public/src/matrix/matrix-today.js`。

**依赖：** `./matrix-data.js`的`getDayIndex()`、`getDaysInMonth()`；普通矩阵已有 DOM；`matrix-today.css`。不直接读取数据接口，不调用过滤引擎。

### 导出函数

| 函数 | 参数 | 返回 | 作用 |
| --- | --- | --- | --- |
| `collectDayCards(grid,month,day)` | 普通矩阵根DOM、月、日（含00日） | `Array<{year:number,cards:HTMLElement[]}>` | 从当前已过滤矩阵的指定日期列提取卡片，按年份降序 |
| `layoutTodayView()` | 无 | `void` | 计算线性年份刻度、卡片避让位置和必要的引导线 |
| `renderTodayMode()` | 无 | `boolean` | 从选定日期创建／更新单日视图 |
| `showTodayMode(month,day)` | 月份1—12、日0—月末 | `boolean` | 进入单日模式，保存原滚动位置并隐藏原矩阵 |
| `hideTodayMode()` | 无 | `void` | 退出模式，恢复原矩阵及滚动位置 |
| `initMatrixToday()` | 无 | `void` | 在工具栏加入“历史上的今天”和“返回矩阵”按钮，绑定监听 |

### 内部函数

| 函数 | 参数 | 返回／作用 |
| --- | --- | --- |
| `el(tag,className,text)` | 标签、类名、文本 | `HTMLElement` |
| `button(text,className)` | 文本、类名 | `HTMLButtonElement` |
| `matrixScroll()` | 无 | `HTMLElement|null`，`#matrix` |
| `matrixGrid()` | 无 | `HTMLElement|null`，普通矩阵网格 |
| `updateDays(month)` | 月份 | `void`；构造含00日的日期选项 |
| `openPanel()`、`closePanel()` | 无 | `void`；选择面板开合 |
| `setNavigationEnabled(enabled)` | `boolean` | `void`；在单日模式暂时禁用其他跳转／间距控件 |
| `addYearMark(axis,year,top,important)` | 年份轴DOM、年份、纵向坐标、是否为事件年份 | `void`；创建刻度 |
| `createTodayView(month,day,groups)` | 月、日、事件分组 | `HTMLElement`；生成单日画布 |
| `scheduleLayout()` | 无 | `void`；由`requestAnimationFrame`合并布局调整 |
| `createPanel()` | 无 | `HTMLElement`；日期面板 |
| `start()` | 无 | `void`；等待工具栏出现后初始化 |

### 布局公式与行为

事件年份按照真实年差线性映射：

```text
y(year) = topAnchor + (newestYear - year) × pixelsPerYear
```

年份刻度位置不因卡片高度改变。`layoutTodayView()`测量各事件组高度，使用当前视口与卡片总需求高度决定单日画布高度。**卡片仍保持正常字号**；发生碰撞时移动卡片位置，通过`.mx-today-leader`引导线连接原年份刻度。卡片过多时允许纵向滚动，而非把字体缩成不可读大小。

年份间距所表达的是**刻度之间**的历史距离，卡片经过避让后可能不位于精确年份刻度位置；读图时应以年份标签与引导线为准。中间年份刻度按密度自动抽样；发生事件的年份标签保留。

进入单日模式会隐藏原`.matrix-grid`，将`.matrix-card.event`克隆到新的`.mx-today-event-group`，保留已有`data-*`样式匹配属性。`showTodayMode()`保存原来`scrollLeft`和`scrollTop`，退出时`hideTodayMode()`恢复。原过滤导致矩阵网格重绘时，模块尝试同步更新单日模式。

当前CSS限制单日画布为`width: min(560px,100%)`，因此它是适于手工截取的固定宽度取景区域，不是完整全屏矩阵。

## 10. CSS 文件、变量和选择器

### `matrix.css`

路径：`public/src/matrix/matrix.css`。

- 变量：`--matrix-column-count`（378）、`--matrix-cell-width`、`--matrix-year-width`、`--matrix-header-height`、`--matrix-card-background`、`--matrix-card-border`。
- 布局：`.matrix-page`、`.matrix-topbar`、`.matrix-main`、`.matrix-scroll`、`.matrix-grid`、`.matrix-header-row`、`.matrix-year-row`。
- 坐标：`.matrix-corner`、`.matrix-day-header`、`.matrix-month-header`、`.matrix-year-label`、`.matrix-cell`、`.matrix-month-cell`。
- 卡片：`.matrix-card`、`.event-title`；提示：`.matrix-message`。

### `matrix-style-ui.css`

路径：`public/src/matrix/matrix-style-ui.css`。

`.mx-style-trigger`、`.mx-style-overlay`、`.mx-style-panel`、`.mx-style-actions`、`.mx-style-table`、`.mx-style-color`、`.mx-style-hex`、`.mx-style-chips`、`.mx-style-picker-overlay`、`.mx-style-value-grid`等。

### `matrix-date-jump.css`

路径：`public/src/matrix/matrix-date-jump.css`。

`.mx-jump-wrap`、`.mx-jump-trigger`、`.mx-jump-panel`、`.mx-jump-fields`、`.mx-jump-select`、`.mx-jump-actions`、`.mx-jump-target`等。目标日期高亮仅作用于表头。

### `matrix-year-jump.css`

路径：`public/src/matrix/matrix-year-jump.css`。

`.mx-year-jump-wrap`、`.mx-year-jump-trigger`、`.mx-year-jump-panel`、`.mx-year-jump-input`、`.mx-year-jump-target`、`.matrix-year-row-empty`、`.matrix-year-empty-fill`；新增间距UI：`.mx-year-scale-wrap`、`.mx-year-scale-trigger`、`.mx-year-scale-panel`、`.mx-year-scale-range`、`.mx-year-scale-number`、`.mx-year-scale-limits`。

备注：`matrix-year-jump.js`写入变量`--matrix-row-min-height`；若 CSS 不消费该变量或仍有更高的`min-height`，实际压缩会受到限制。后续修复前不得将其标注为严格的固定高度缩放。

### `matrix-today.css`

路径：`public/src/matrix/matrix-today.css`。

- 工具栏／弹窗：`.mx-today-wrap`、`.mx-today-trigger`、`.mx-today-return`、`.mx-today-panel`、`.mx-today-fields`、`.mx-today-select`、`.mx-today-actions`。
- 画布／日期：`.mx-today-view`、`.mx-today-header`、`.mx-today-corner`、`.mx-today-date`。
- 线性年份轴：`.mx-today-body`、`.mx-today-axis`、`.mx-today-year-mark`、`.is-event-year`。
- 卡片／引导线：`.mx-today-event-layer`、`.mx-today-event-group`、`.mx-today-leaders`、`.mx-today-leader`。
- 变量：`--mx-today-year-width`（通常100px；窄屏84px）。
- **截图精简：** `.mx-today-count`和`.mx-today-fit-note`设置为`display:none!important`；JavaScript仍生成这些统计文字但不会显示。日期表头高度约58px，只保留月日标题。

## 11. 验收状态与已知限制

| 功能 | 状态／证据 |
| --- | --- |
| 378列日期映射 | 23项单元测试全部通过 |
| `YYYY-MM-00` | `1984-06-00`已验证可展示；无效月份不渲染 |
| 过滤 UI 与功能 | 已接线，先前反馈可用 |
| 五种样式 | 已接线，先前反馈可用 |
| 日期跳转 | 已验证可定位；后续已改为**左对齐**，需持续回归极端日期 |
| 年份跳转 | 支持空年份及范围扩展 |
| 纵轴间距控件 | 已提供滑块和CSS变量设置；实际压缩范围仍受现有最小高度约束，不能称为严格缩放 |
| “历史上的今天” | 已有实机截图，显示某日不同年份的两张事件卡及年份比例刻度 |
| 日期标题精简 | 已提供替换CSS，仅显示日期标题；如未重新部署验证，不标作完整验收 |
| 页面内PNG导出 | **未实现**，当前依赖浏览器截图 |
| 多日期／年份范围取景 | **未实现** |
| 独立横纵缩放与虚拟化 | **未实现** |

## 12. 后续截图模式设计原则

1. 普通矩阵继续服务于浏览、过滤和按月日／年份跳转；不要为了单日截图重写378列原布局。
2. 单日视图使用**年份线性比例**体现例如20年与10年跨度之比2:1；事件卡片正常大小，允许避让，必要时显示引导线。
3. 当前第一版只处理**一个选定月日**，包括`00`；未来再扩展指定日期区间和年份区间。
4. 截图应有完整日期标题、年份刻度及事件卡片；不需要输出筛选总数和像素／年文字。
5. 若以后实现导出，应与浏览器视口脱钩，并保留用户的过滤和样式；现阶段没有PNG按钮或导出接口。
6. 性能与准确性问题分别处理：不要通过非等比例折叠空白年份来伪造历史距离。

## 13. 维护约定

- 新增／更新JS、CSS、HTML，文件头**必须写完整相对根目录路径**。
- 优先完整替换文件，回归测试普通矩阵、过滤、样式、日期与年份跳转、单日模式的进入／退出。
- 新增函数需记录参数、返回值、依赖；新增CSS选择器和自定义事件需同步维护本文件。
- 更新HTML模块引入时同步更新`public/README.md`、`public/src/README.md`。
- 文档中的“已实现”“已在Railway验收”“未来计划”必须区分。
