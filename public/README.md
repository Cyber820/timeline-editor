
# timeline-editor：电子游戏史时间轴与二维矩阵

文件路径：`README.md`

## 项目概述

本项目通过 Express 提供静态前端页面及部分 API。历史事件数据主要通过 Google Apps Script 接口从 Google Sheets 获取。前端包含原有横向电子游戏史时间轴，以及新增的独立二维矩阵。

**开发边界：** 二维矩阵功能应尽量放在 `public/src/matrix/`，复用原有公共模块；除明确需要外，不修改原有四个横向时间轴页面与绘制流程。

## 顶层目录与文件

| 路径 | 说明 |
| --- | --- |
| `index.js` | Express 服务入口，静态托管 `public/`，提供部分 API |
| `package.json` | Node.js 项目元数据及启动脚本（`npm start`） |
| `config.js` | 原项目使用的服务端数据配置；不要在文档中复制私密配置值 |
| `google-api.js` | Google API 相关服务端逻辑 |
| `public/` | 网页、静态资源和浏览器端代码；详见 `public/README.md` |
| `public/src/` | 可复用前端模块；详见 `public/src/README.md` |
| `public/src/matrix/` | 二维矩阵专用模块；详见 `public/src/matrix/README.md` |
| `server/` | 服务端 API 与样式编译器 |

## 前端功能

### 原有横向时间轴

- 中国／世界两个范围，各有中文／英文页面。
- 保留原有事件读取、过滤、自定义样式和时间轴呈现。
- 原 Google Apps Script 事件接口 `/exec` 的行为不受新增矩阵影响。

### 二维矩阵：世界电子游戏史中文版

入口：`public/videogamematrix-world-zh.html`。

- 横轴：378个日期坐标（366个具体日期 + 每月一个`00日`）。
- 纵轴：按年份降序排列，允许无事件年份。
- 支持过滤、五个样式窗口、日期跳转、年份跳转。
- 日期跳转的目标日期对齐到固定年份栏右侧的**第一列**，不依赖目标日期是否有事件。
- “纵轴间距”控件调整普通矩阵年份的**最小**行高，并非严格线性比例截图轴。
- “历史上的今天”是独立单日取景视图，只显示选定月日的事件；年份坐标按线性时间比例分布，卡片必要时进行避让。
- 单日视图顶部仅保留日期标题，事件数／像素每年等辅助文字被 CSS 隐藏。
- 目前通过浏览器区域截图取图；未实现页面内 PNG 导出。

## 数据接口约定

| 接口 | 使用者 | 日期规则 |
| --- | --- | --- |
| Apps Script `/exec` | 原有横向时间轴 | 现有完整日期处理逻辑 |
| Apps Script `/exec?action=options` | 原有候选项相关流程 | 保持原逻辑 |
| Apps Script `/exec?action=matrix` | 新二维矩阵 | 额外支持 `YYYY-MM-00` |

`YYYY-MM-00` 表示已知年月但未知具体日。`YYYY-00-00`、`YYYY-13-00` 不是合法月度日期。源端已经丢弃的无效记录不会计入前端的 `skipped`。

## 启动与部署

- 依照现有 `package.json`，通常以 `npm start` 启动 Express 服务；线上由 Railway 托管。
- 事件数据使用已部署的 Google Apps Script URL，矩阵通过 `action=matrix` 读取。
- 改动静态文件后，应分别回归测试二维矩阵和原有时间轴。
- 不要在 README 中填写真实 token、API 密钥或其他凭证。

## 文档维护规范

1. 新增／修改 JavaScript、CSS、HTML 文件时，在**文件顶部注释**写明相对项目根目录的完整路径。
2. 优先提供完整替换文件；保留旧版备份，部署验证后再更新文档中的验收状态。
3. 根 README 描述项目级结构；`public/README.md` 描述页面及静态目录；`public/src/README.md` 描述模块目录；模块级 README 描述具体函数、参数、返回值、依赖和 CSS 类。
4. 已实现的单日取景与**尚未实现的** PNG 导出、跨日期范围截图、独立横纵缩放须严格区分。
5. 对极端年份跨度、卡片堆叠、浏览器取景分辨率进行后续专门验证，不在本阶段声称已有完整自动化截图方案。
