# lux032 · 2026 年度音乐回顾 (Year in Music)

**在线访问**：[https://lux032.github.io/Music_2026/](https://lux032.github.io/Music_2026/)（直达：[03 初回限定盤](https://lux032.github.io/Music_2026/#/obi) · [05 墨流し流体声景池](https://lux032.github.io/Music_2026/#/suminagashi) · [06 流媒体舞台](https://lux032.github.io/Music_2026/#/stage)）

基于 `listenbrainz.org/user/lux032/` 2026 全年 **10,987 条**真实收听记录（`2026.01.01 02:25` – `2026.12.26 01:16` UTC+8，含 64 张实拍 Cover Art Archive 专辑封面）打造的静态年度音乐回顾应用，完整实现**三大独立视觉世界**并针对桌面端与手机端（`390×844`）深度适配，可直接一键部署至 GitHub Pages。

## 三大独立视觉版本（支持站内无损切换与深度链接）

- **03 初回限定盤 · CD Obi & Liner-Note Sleeve** (`#/obi`) — 日系和纸画册、满高钴蓝唱片侧标（帯）、可交互 CD 盒扇形阵列与内页折页。
- **05 墨流し流体声景池 · Suminagashi Ink Basin** (`#/suminagashi`) — 60fps 纯 2D Canvas 水面流墨物理池、可拖拽牵引墨纹与水墨纪念笺。
- **06 商业流媒体年度报告范式 · Streaming Wrapped Stage** (`#/stage`) — 9 幕可滑动/自动推进暗夜舞台故事流 + 无缝衔接的深度交互实验室与全榜单。

## 五项原生数据交互创新

1. **只差一首（107 vs 106 午夜反超）**：默认停在 `2026-12-25 21:38:30` 的 `106:106` 平局，向右推进一格亲手揭晓 `12-26 01:13:35`《ビビデバ》压哨反超《プリマドンナ》及 172 秒后收官曲《月に向かって撃て》，附 HIMEHINA 同名曲夹页对照。
2. **双钟拉开（`listened_at` vs `inserted_at`）**：还原 `11-18 22:48:15`（Last.fm 导入末条）与 `11-19 12:29:50`（自建 `032-Music-Server` 首条）同为 Aiobahn +81《DEMON'S SHOT》的无缝交接，中位入库延迟由 `2,432 秒` 降至 `132 秒`。
3. **把一天折成早晚两半**：360 天逐小时矩阵与双锚筛选（早 09 点 × 晚 18 点命中 **201 天**），支持 `收听时间 ⇄ 入库时间` 切换核验凌晨 04–05 点零真实播放，内置零依赖 **Web Audio 2:3:4 和声数据合成**（注明数据合成声，无歌曲采样）。
4. **1,346 段艺人共现与跳转图谱**：Top 20 规范艺人交互网络，支持同段共现与直接相接箭头切换，点击任意连线读取真实前后曲目交接现场。
5. **三风格离线高清 PNG 纪念海报工坊**：客户端 Canvas 离屏渲染 `9:16 (1080×1920)` 手机分享图与 `3:4 (1800×2400)` 收藏打印图，嵌入本地真实封面、当日 24 小时声纹与 `#v1/d/...` 可复现直链。

## 本地开发与构建

```bash
npm install
npm run dev       # 本地预览 http://127.0.0.1:5173
npm run build     # 输出纯静态 dist/（含 .nojekyll 与全部 64 张本地封面）
npm run preview   # 本地验证构建产物
```

## 更新年度数据（可选）

```bash
python3 scripts/fetch_listenbrainz.py
python3 scripts/analyze_2026.py
python3 scripts/build_frontend_data.py
npm run build
```

## 部署至 GitHub Pages

仓库已内置 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) 且 Vite 配置为相对路径 `base: './'`（兼容 `https://<user>.github.io/<repo>/` 任意子路径）：

1. 将本目录推送至 GitHub 仓库 `main` 分支。
2. 在仓库 **Settings → Pages → Build and deployment** 中选择 **GitHub Actions**。
3. 推送后工作流会自动执行 `npm ci && npm run build` 并发布 `./dist`。
