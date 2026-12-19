<div align="center">

<img src="./icon.svg" width="88" height="88" alt="Obsidian Prism DSH Logo" />

# Obsidian Prism DSH · 黑曜棱镜

**`RMvdesi/obsidian-prism` (v1.1) 在 DeepSeek Harness (DSH) 上的完整原生 Cordis 复刻实现**

零 CDP 调试劫持 · 零常驻后台守护进程 · 零宿主二进制/DOM 暴力注入 · 热停用零残留

[**English**](./README.en.md) · [**功能说明**](./docs/DETAIL.md) · [**上游项目**](https://github.com/RMvdesi/obsidian-prism) · [**GPL-3.0 协议**](./LICENSE)

</div>

> **非官方社区项目与商标免责声明**
>
> 本项目为独立的开源社区插件，与 DeepSeek、Google LLC 或 RMvdesi 官方无隶属或背书关系；文中提及的 “DeepSeek” 与 “DeepSeek Harness (DSH)” 仅作兼容性说明用途。

> **上游衍生与署名声明 (`GPL-3.0-only` + `NOTICE`)**
>
> Built upon [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by [@RMvdesi](https://github.com/RMvdesi), licensed under [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html). Upstream component notices are preserved in `NOTICE` and `THIRD_PARTY_NOTICES.md`. Cordis host contract findings reference `Neflibata02/dsh-Obsidian-Prism` and `ketter1024/dsh-obsidian-prism`.

---

## 复刻特性一览

| 模块 / 通道 | 实现内容 | 默认状态 / 快捷键 |
| :--- | :--- | :--- |
| **Prism Dock (`Ch20`)** | 右侧可拖拽调宽（`380–560px`）统一控制中枢：三大核心页签（外观 / 工作区 / 系统）+ 三大可隐藏模块页签（壁纸 / 伙伴 / AI），`/` 搜索、数字键 `1–6` 切换、`Esc` 关闭、隐藏模块 **6 秒撤销通知** | `Alt+Shift+P` / 右侧快捷标签 |
| **四套光学配色 & 连续圆角** | 黑曜 / 暖炭 / 晶石 / 雪石（完整覆盖 69 项暗色 / 67 项浅色 `--dsw-*` token，浅色主题保留深色反色 Hovercard/Tooltip），冷/暖自动配对、**跟随模型动态强调色 (`follow-model`)**、三档圆角 + `squircle`、三档光学磨砂（含停靠会话面板右缘收敛与轨迹视图遮罩抑制）、四档氛围光 | 自动配对可选 |
| **动效与流式编排** | 4 档阻尼弹簧微动效（`springLinear`）、低开销 GPU 平滑输入光标、`CSS.highlights` 5 步流式墨迹渐显与语义底缘氛围光（`Conv-Aura`） | 默认开启 |
| **切工水晶胶囊 & 星空滑轨 (`Ch14`)** | 激活配色时挂入 `conversation.input.model.label`（仅美化触发胶囊），星空推理滑轨支持 `OFF_HIDDEN_PROVIDERS`、每模型记忆与键盘切档 | 随配色动态挂载 |
| **2D 元素周期表模型选择器 (`Ch8`)** | 纯 DOM 零常驻显存，按模型家族（`Ds`/`Cl`/`Gp`/`Ge`/`Gl`/`Km`/`Hy`/`Mm`/`St`/`Qw`/`Mx`）展示原子编号、上下文窗口、推理档位点阵、实时搜索、提供商筛选与内联档位切换 | `Alt+M` / 工具栏图标 |
| **512K 浅水物理上下文试管 (`Ch13`)** | 基于 `vial-core.cjs` 24 节点浅水波动物理，点击弹出烟熏玻璃明细卡片（System/Tools/Messages 占比条、四行 Token 明细、可点击切换**最近 / 平均缓存命中率**）；支持 **关闭 / 共存 / 替代原生药丸 (`priority: -1`)** | 默认共存 |
| **壁纸工作室 (`Ch7`)** | 5 套 WebGL2 程序化动态世界（含 2D 回退）+ 本地图片/视频上传（Host HTTP `206 Range` 分段播放，≤30MB），透明度 / 模糊 / 压暗 / **对话区遮罩 (`convOverlay`)** 实时调节 | 默认关闭 (`0 B`) |
| **首页流体色散 & Studio 仪表盘 (`Ch12`)** | 2D 浅水波纹 + 分形字符矩阵 + 地平线极光（20s 静息停帧）与三页签活跃概览（概览热力图 / 模型分布 / 14 天趋势折线） | 默认开启 |
| **五层叠塔像素伙伴 & 18 项图鉴 (`Ch10` / `Ch10.5`)** | DeepSeek 蓝鲸领衔四宠 + 迷你蟹，支持拖拽叠塔、11 款昼夜摆件、**冬日圣诞帽/围巾装扮**、Lv1–Lv5 羁绊等级、**18 项互动图鉴**与喂食互动（甜甜圈 / 咖啡 / 轻拍） | 默认开启 |
| **视觉点缀 (`Ch22`) & 自定义资产 (`Ch19`)** | 棱镜切面 / 极光微边用户气泡、切面代码块、双色状态点缀；自定义界面/代码/终端字体、代码连字与实时 `custom.css` | 按需启用 (`0 B`) |
| **工作台增强 (`Ch15`/`Ch16`/`Ch24`/`Ch25`)** | 长代码块（≥40 行）手动折叠、右侧轮次大纲（`Alt+↑/↓`）、输入框草稿 LRU 守护、上下文临界 `/compact` 提醒 | 按需开启 |
| **思维链翻译 (`Ch5`) & 会话管理** | 零配置机翻 / OpenAI 兼容接口（保留自定义路径、SSRF 防护、免密本地端点、**一键诊断**、3 级缓存、并发限流 `max=3`）；侧栏冷删 / 延迟删除 / 归档管理（拦截 SQLite 防误迁移） | 翻译默认关闭 |

---

## 快速安装

### 方式一：从 GitHub 直接安装到 Web Profile

```bash
dsh plugin --profile web add github:ketter1024/obsidian-prism-dsh
```

### 方式二：本地源码构建并链接

```bash
git clone https://github.com/ketter1024/obsidian-prism-dsh.git
cd obsidian-prism-dsh
npm install
npm run build
npm run check
npm test
```

然后将其链接至 `~/.dsh/profiles/desktop/package.json`（或 Web Profile）的 `dependencies`（`"obsidian-prism-dsh": "link:/绝对路径/obsidian-prism-dsh"`）及 `dsh.profile.bundles` 中，重启或刷新 DSH。

按 **`Alt+Shift+P`** 打开 Prism Dock，按 **`Alt+M`** 打开元素周期表模型选择器。

## 开发与校验

```bash
npm run build   # esbuild 打包 src/index.js → client.js (独立闭包)
npm run check   # node --check 全部 JS 产物 + 6 项 DSH 插件闭包校验
npm test        # 运行全部自动化单元、宿主路由与 Cordis 生命周期测试
```
