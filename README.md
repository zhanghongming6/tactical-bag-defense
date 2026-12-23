# 《末日军火箱》 Tactical Bag Defense

> 一款面向 **微信小游戏 / 抖音小游戏 / H5 竖屏端** 设计的现代末日题材肉鸽塔防游戏。
> 核心循环：**背包网格拼装合成 + 相邻配件赋能连携 + 10 波尸潮自动防守 + 局外永久科技养成**。

![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)
![HTML5 Canvas](https://img.shields.io/badge/Renderer-Canvas%202D-F59E0B)
![Status](https://img.shields.io/badge/Stage-MVP%201.0%20Playable-22C55E)

---

## 📸 实机截图预览

| 主界面 · 末日基地与科技养成 | 整备阶段 · 武器箱拼装与连携 | 实战阶段 · 尸潮防线自动开火 |
| :---: | :---: | :---: |
| ![主界面](docs/screenshots/home.png) | ![军火箱整备](docs/screenshots/prep.png) | ![尸潮实战](docs/screenshots/combat.png) |

---

## 🎮 核心玩法与特色

1. **竖屏单手操作（9:16 适配）**
   - **上半屏战场**：废土柏油公路 + 沙袋铁丝网防线 + 自动化双联炮台迎战 10 波尸潮（含第 5 波重装精英与第 10 波尸王 Boss）。
   - **下半屏战术军火箱**：初始 `3×3` 格子，波间最高可扩至 `5×6 = 30` 格。支持**拖拽摆放、轻点 90° 智能吸附旋转、同类同级重叠合成升星（Lv1→Lv4 质变）、拖至底部 60% 回收**。
2. **四向相邻连携构筑（摆位即策略）**
   - **高能电池 (`1×1`)**：上下左右相邻武器攻速 `+25% ~ +120%`
   - **扩容弹匣 (`1×2`)**：相邻武器齐射弹丸/连发数 `+1 ~ +5`
   - **全息瞄准镜 (`1×1`)**：相邻武器暴击率 `+20% ~ +85%`（超过 100% 按 `1:1.5` 转化为额外爆伤）
   - **高危燃烧罐 (`1×1`)**：相邻武器附魔灼烧 DoT（Lv3+ 解锁击杀殉爆）
3. **5 大差异化枪械与 Lv3/Lv4 觉醒质变**
   - **战术手枪 (`1×1`)**：Lv3 二连发 / Lv4 三连发+弹头跳弹
   - **防暴霰弹枪 (`1×2`)**：扇形击退 / Lv3 穿透 / Lv4 龙息灼烧弹
   - **反器材狙击 (`1×3`)**：锁高血穿透 / Lv3 击杀冲击波 / Lv4 全屏轨道电磁炮
   - **火神加特林 (`2×2`)**：高频弹幕 / Lv3 双联管 / Lv4 过热狂暴
   - **高爆手雷 (`1×1`)**：聚怪处抛投 AOE / Lv3 分裂 2 子雷 / Lv4 温压集束 4 子雷
4. **轻度局外养成 + 纯 IAA 激励视频接口预留**
   - 内置 4 项永久基地科技（钢筋防线、军需补给、战术扩容、全局火力），使用 `localStorage` 本地持久化。
   - 统一封装 `AdService.ts` 激励视频接口（H5 阶段为 1.5s 模拟激励弹窗，上线微信/抖音小游戏可直接替换 `wx.createRewardedVideoAd`）。

---

## 🚀 本地运行与构建

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器（默认 http://localhost:5173）
npm run dev

# 3. TypeScript 类型检查 + 生产构建
npm run build
```

---

## 🗂️ 项目目录结构

```text
tactical-bag-defense/
├── public/assets/              # 厚涂军事卡通美术资产（背景、9种武器配件、5种丧尸+炮台）
├── docs/screenshots/           # 实机预览截图
├── src/
│   ├── config/                 # items.ts / waves.ts / meta.ts 数据驱动配置表
│   ├── core/                   # BagGrid.ts / CombatEngine.ts / GameSession.ts / MetaStore.ts
│   ├── render/                 # CanvasRenderer.ts / BagRenderer.ts / UIOverlay.ts
│   ├── services/               # AssetLoader.ts / SoundFX.ts / AdService.ts
│   ├── styles.css              # 立体军事 HUD 与 3D 按钮样式
│   └── main.ts                 # DPI 适配、触控/鼠标统一交互与主循环
└── package.json
```

---

## 📋 开发进度与路线图（Roadmap）

### ✅ 已完成（Phase 1：MVP 1.0 + 厚涂美术与立体 UI 升级）
- [x] 完成核心策划案（GDD）：数值模型、四向相邻连携公式、10 波尸潮经济曲线与 IAA 埋点规划
- [x] 搭建 `Vite + TypeScript + HTML5 Canvas 2D` 竖屏游戏架构
- [x] 实现完整背包网格系统：拖拽、90° 边缘吸附旋转、Lv1–Lv4 同级合成升星、波间扩格、60% 回收与实时连携光束预览
- [x] 实现 10 波尸潮战斗系统：5 种差异化丧尸（含精英掉落、尸王召唤护卫）、弹道/穿透/击退/灼烧/集束手雷/轨道炮与 2x 倍速
- [x] 接入成套厚涂军事卡通美术（主界面海报、柏油防线战场、9 种武器配件透明精灵、5 种丧尸与防线炮台精灵）
- [x] 升级爆款级立体军事 UI（3D 厚度高光按钮、斜切装甲 HUD、黄黑警示条纹弹窗、Boss 顶部血条横幅）
- [x] 实现 Web Audio API 程序化音效、4 项局外永久科技养成与 6 个模拟 IAA 激励视频埋点

### 🚧 进行中 / 下一阶段规划（Phase 2：体验打磨与内容扩展）
- [ ] **武器详情浮窗**：长按或点击武器/商店卡显示实时 DPS、当前吃到的连携加成明细与 Lv3/Lv4 进化预告
- [ ] **数值与手感精调**：基于实机 10 波全通测试微调 W4/W5/W8/W10 压力曲线与合成节奏
- [ ] **更多关卡与流派**：新增第 2 关（冰雪废土）与冰冻枪/电磁塔等元素反应流派

### 📅 远期规划（Phase 3：小游戏平台发布）
- [ ] 对接微信小游戏 / 抖音小游戏 Adapter 与 `wx.createRewardedVideoAd` 真实激励视频广告
- [ ] 接入云开发排行榜与无尽模式（Endless Mode）
- [ ] 首包资源分包压缩与提审发布
