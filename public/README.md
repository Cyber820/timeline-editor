
# public：电子游戏史时间轴与二维矩阵前端

文件路径：`public/README.md`

## 1. 目录与页面

`public/` 是 Express／Railway 提供的静态网页目录；原有横向时间轴与新增二维矩阵保持独立。

| 页面 | 作用 |
| --- | --- |
| `videogametimeline-china-zh.html` | 中国电子游戏史中文横向时间轴 |
| `videogametimeline-china-en.html` | 中国电子游戏史英文横向时间轴 |
| `videogametimeline-world-zh.html` | 世界电子游戏史中文横向时间轴 |
| `videogametimeline-world-en.html` | 世界电子游戏史英文横向时间轴 |
| `videogamematrix-world-zh.html` | 世界电子游戏史中文二维日期×年份矩阵 |
| `editor.html` | 原有编辑工具 |
| `submit.html`、`theview.html`、`beta.html`、`beta-en.html`、`test.html` | 原有辅助／测试页面；不因矩阵功能修改 |

| 子目录 | 作用 |
| --- | --- |
| `src/` | 浏览器端功能模块，详见 `src/README.md` |
| `src/matrix/` | 二维矩阵独立模块，详见 `src/matrix/README.md` |
| `src/timeline/` | 原横向时间轴的读取、标准化和渲染相关模块 |
| `src/filter/` | 共享过滤 UI、状态及判断引擎 |
| `src/style/` | 共享样式编译、应用、事件属性匹配 |
| `src/variant/` | 语言／地区数据接口配置 |
| `src/_staging/` | 原项目保留的常量、样式状态转换等辅助逻辑 |
| `src/config/`、`src/state/`、`src/ui/`、`src/ui-text/`、`src/utils/` | 原项目其他模块 |
| `server/`、`archive/` | 静态辅助代码、历史归档 |

## 2. 二维矩阵入口与依赖

入口：`public/videogamematrix-world-zh.html`。

页面配置：

```javascript
window.TIMELINE_REGION = 'world';
window.TIMELINE_LANG = 'zh';
```

页面加载的矩阵模块：

| JavaScript | CSS | 功能 |
| --- | --- | --- |
| `src/matrix/matrix.js` | `src/matrix/matrix.css` | 378列普通矩阵、连续年份、过滤重绘 |
| `src/matrix/matrix-style-ui.js` | `src/matrix/matrix-style-ui.css` | 五个样式窗口及样式应用 |
| `src/matrix/matrix-date-jump.js` | `src/matrix/matrix-date-jump.css` | 日期跳转：目标日期左对齐 |
| `src/matrix/matrix-year-jump.js` | `src/matrix/matrix-year-jump.css` | 年份跳转与“纵轴间距”滑块 |
| `src/matrix/matrix-today.js` | `src/matrix/matrix-today.css` | “历史上的今天”独立单日取景 |

`matrix-data.js` 由其他矩阵模块导入，不需要 HTML 单独加载。

## 3. 数据与坐标约定

- 原时间轴继续使用 Apps Script `/exec`；矩阵请求 `/exec?action=matrix`；原有 `/exec?action=options` 保持原行为。
- 日期横轴：**378列**＝366个真实日期＋每月1个`00日（日期未知）`。
- `YYYY-MM-00` 为合法的矩阵月度日期，表示只知道年月；`YYYY-00-00`及`YYYY-13-00`无效。
- 横轴以2000年的闰年日历建坐标，包含2月29日；事件是否拥有有效具体日期仍需按事件年份校验。
- 纵轴按年份降序连续排列，允许无事件年份；用户可跳转至当前数据年份范围以外的1—9999年。
- Apps Script 在返回数据前已排除的非法日期，不计入前端`skipped`。

## 4. 普通浏览模式

- 可双向滚动，日期标题栏与年份栏使用 sticky 固定效果。
- 隐藏单元格网格线；事件卡片保留边框。
- 过滤器与原时间轴使用同一套条件、AND／OR 逻辑和 Reset 操作。
- 五个样式窗口分别绑定 EventType、Platform、ConsolePlatform、Company、Region；支持文字颜色、背景、边框、字体、光晕效果。
- 样式状态只存在当前页面内存中，刷新丢失，不写入原时间轴的状态。
- **日期跳转：** 目标列成为固定年份栏右侧的第一列；目标日期即使没有事件也能定位。最右端使用额外水平留白保障左对齐，不能据此把留白误判为新日期列。
- **年份跳转：** 只纵向滚动，可定位空白年份；范围外年份按需扩展连续纵轴。
- **纵轴间距：** 工具栏按钮调整普通矩阵年份行的*最小高度*（设计范围24—240px，默认80px）；事件内容及既有 CSS 最小高度约束可能让实际行高更大。此功能**不保证年份之间严格等像素距离**。

## 5. “历史上的今天”单日取景模式

- 通过独立“历史上的今天”按钮选择月、日，包括每月`00日`。
- 只显示所选日期的事件；直接从**当前已过滤的普通矩阵 DOM**提取卡片并克隆，不再次请求数据。
- 单日画布显示日期表头、年份轴及事件卡片；当前CSS隐藏“当前筛选：X条事件”和“像素／年”的辅助文字。
- 以当日事件最早／最晚年份作为取景范围；事件年份的坐标按真实年份差**线性分布**，显示部分中间年份刻度以体现年代跨度。
- 卡片保持正常字体及已应用的自定义样式。因卡片高度发生挤压时，会进行避让，并可用线条连接原始年份坐标；过密时允许纵向滚动。
- “返回矩阵”恢复原矩阵及进入模式前的双向滚动位置。
- 当前是适合**手工浏览器截图**的单日视图，**没有页面内 PNG 导出功能**。

## 6. 待开发和限制

- 按起止日期／起止年份选择矩形区域，以及跨日期截图模式。
- 独立 PNG 导出、可指定输出尺寸与比例、与浏览器窗口无关的高分辨率绘制。
- 完整的横纵轴独立缩放及截图画布自适应。
- 极端年份跨度、大量事件卡片的碰撞避让与性能优化。
- 普通浏览模式的年份行高目前由内容布局决定，不能将“纵轴间距”视为严格线性历史坐标轴；严格时间比例在独立单日视图中处理。

## 7. 开发及文档规范

1. 代码文件头部标明相对项目根目录的完整路径。
2. 二维矩阵新增逻辑优先放在`src/matrix/`，不修改旧时间轴绘制代码。
3. 新模块的函数、参数、返回值、依赖、选择器记录在`src/matrix/README.md`；模块增减同步更新`src/README.md`及本文件。
4. 已实现、已部署截图验证、尚未实现三个状态分别记录；不能把布局代码交付等同于全面浏览器回归测试。
5. 本文件取代不了原有`README.txt`中的历史编辑器部署说明。
