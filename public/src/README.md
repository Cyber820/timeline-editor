
# public/src：前端模块索引

文件路径：`public/src/README.md`

## 定位

本目录包含原有横向时间轴的前端功能模块，以及独立的二维矩阵模块。此文件**按目录和模块依赖关系索引**；具体函数的参数、返回值、DOM／CSS 协议记录在各模块目录的 README 中（如 `matrix/README.md`）。

## 模块目录

| 路径 | 主要职责 | 二维矩阵如何使用 |
| --- | --- | --- |
| `app.js`、`bootstrap.js` | 原时间轴应用入口与启动逻辑 | 不作为矩阵入口；矩阵使用独立 HTML 和 `matrix/matrix.js` |
| `config/` | 页面变体及公共配置 | 间接依赖 |
| `variant/` | 根据语言、地区确定事件接口；`getVariant()` | 取得 `world-zh` 的事件 URL |
| `timeline/` | 原时间轴读取、标准化、渲染 | 只复用 `fetchAndNormalize()`；不调用旧版渲染入口 |
| `filter/` | 过滤界面、规则状态、判断引擎 | 复用 `initFilterUI()`、`getState()`、`applyFilters()` 等 |
| `style/` | 自定义样式编译、注入与 DOM 属性匹配 | 复用 `compileStyleRules()`、`injectUserStyle()`、`attachEventDataAttrs()` |
| `state/` | 原时间轴状态相关模块 | 矩阵样式不写入旧页面共享状态 |
| `_staging/` | 原项目保留的常量及辅助模块 | 样式 UI 使用 `ENGINE_KEY_MAP`、`buildEngineStyleState()` |
| `ui/` | 原有窗口、选择器等 UI | 保持原项目逻辑，矩阵专用 UI 不在此重复修改 |
| `ui-text/` | 中文／英文界面文本 | 原有页面使用 |
| `utils/` | 通用工具函数 | 按需复用 |
| **`matrix/`** | **378列日期×年份矩阵、过滤桥接、五个样式窗口、日期与年份跳转、单日取景** | **详见 `matrix/README.md`** |

项目快照中还存在若干保留文件或占位模块，不能仅凭文件名推定它们已在生产页面启用。

## Matrix 模块结构

| 文件 | 职责 |
| --- | --- |
| `matrix/matrix-data.js` | 有效日期解析、月度 `00` 日与378列坐标、事件分组 |
| `matrix/matrix.js` | Apps Script `action=matrix`、矩阵渲染、连续年份、过滤重绘 |
| `matrix/matrix.css` | 浏览模式的网格、卡片、表头与年份栏布局 |
| `matrix/matrix-filter-ui.js` | 复用原过滤面板与规则状态，触发矩阵重新筛选 |
| `matrix/matrix-style-ui.js`、`matrix/matrix-style-ui.css` | 五个样式窗口、样式引擎接线与编辑 UI |
| `matrix/matrix-date-jump.js`、`matrix/matrix-date-jump.css` | 按固定月日跳转；左对齐到第一列；为末端日期增加水平滚动留白 |
| `matrix/matrix-year-jump.js`、`matrix/matrix-year-jump.css` | 跳转无事件年份／扩展年份范围；普通矩阵纵轴间距控件 |
| `matrix/matrix-today.js`、`matrix/matrix-today.css` | “历史上的今天”单日取景、年份比例坐标、卡片避让、返回矩阵 |
| `matrix/README.md` | 每个矩阵文件的函数、参数、返回值、依赖、CSS 选择器、现有限制 |

## 两种矩阵显示状态

### 普通浏览模式

使用 `matrix.js` 渲染全部378列。日期和年份可以独立跳转；过滤与自定义样式可作用于矩阵卡片。年份行高度仍受内容影响，“纵轴间距”仅设置最小行高，**不保证每年等像素高度**。

### “历史上的今天”单日取景

`matrix-today.js` 从**当前已经过滤的矩阵 DOM**提取选定日期的卡片，克隆到独立单日视图，继承 DOM 上的自定义样式匹配属性，不再请求数据。年份刻度按线性时间差分布，卡片可以避让，必要时显示引导线；较密集的日期允许纵向滚动。返回后恢复原矩阵和滚动位置。

两种状态共用数据与已有样式规则，但布局计算独立。单日取景**不等于**已实现 PNG 导出。

## 接口与维护边界

- **不要**为了矩阵专用 UI 修改 `timeline/mount.js` 或原有四个时间轴页面。
- `YYYY-MM-00` 仅用于矩阵月度未知日记录；具体日的合法性遵从原日期解析要求。
- 修改矩阵模块的导出函数、回调协议、自定义事件或 CSS 类名时，更新 `matrix/README.md`。
- 每个被新增／更新的源码文件头部需注明完整相对根目录路径。
- 后续多日期截图、PNG 导出、尺寸控制应与已通过验收的过滤和样式功能隔离开发。
