# APEX RUSH · 极速狂飙

[**在线试玩**](https://himing234-collab.github.io/apex-rush/)　·　[**观看《限界突破》**](https://himing234-collab.github.io/apex-rush/#trailer)　·　[离线游戏](https://github.com/himing234-collab/apex-rush/releases/download/v2.1.0/APEX-RUSH-2.1.html)　·　[视频、配乐与拉片室](https://github.com/himing234-collab/apex-rush/releases/tag/v2.1.0)

[![金色赛车驶过落日海湾的主菜单，点击进入游戏](.github/previews/title.jpg)](https://himing234-collab.github.io/apex-rush/)

浏览器里的 3D 街头赛车。驾驶一辆可换漆、可调校的双门跑车，沿海岸与城市高架追逐对手。三条路线各有街头竞速、幽灵计时和限时穿流三种玩法。车身四个区域独立记录擦伤和凹陷，比赛中可按 F 拍下车身细节，结算时可查看各区损伤。

**Play in your browser.** Pick a course in the lower right, then press the yellow race button. Use WASD or the arrow keys to drive, Space to drift and Shift for nitrous. Touch controls appear on mobile. A WebGL 2 browser is required.

| [霓虹下城 · 游戏实机](https://himing234-collab.github.io/apex-rush/) | [《限界突破》· 日语概念预告](https://himing234-collab.github.io/apex-rush/#trailer) |
|:--:|:--:|
| ![在雨后市区追赶三名对手](.github/previews/race.jpg) | ![宣传片中金色跑车飞越山谷](.github/previews/film.jpg) |

## 第一场比赛

打开[试玩页](https://himing234-collab.github.io/apex-rush/)，点击右下角的赛道名称，选一条路线，按黄色按钮起跑。手机建议横屏操作。首次进入 3D 场景时浏览器需要编译着色器，帧率偏低时可在设置中切换到「流畅」。

| 路线 | 长度 | 看点 |
| --- | ---: | --- |
| 灯塔海湾 | 3.6 km | 摩天轮、海岸线和长缓弯 |
| 云端跨海桥 | 4.4 km | 海上风机、长坡和桥顶冲刺 |
| 霓虹下城 | 4.8 km | 湿路反光、隧道灯带和连续转向 |

| 操作 | 键位 |
| --- | --- |
| 油门、刹车、方向 | W / S / A / D 或方向键 |
| 漂移、氮气 | 转向时按空格、按住 Shift |
| 切换视角、摄影 | C、F |
| 暂停、重开 | Esc 或 P、R |

进度与最佳幽灵保存在当前浏览器。切换设备、清除站点数据或改用离线文件后，记录不会同步。[完整玩法与车损说明](game/README.md)

## 宣传片

点击菜单右上角的「观看预告」，或打开[影片直达页](https://himing234-collab.github.io/apex-rush/#trailer)。36 秒的《限界突破》使用独立的三维渲染、日语字卡和原创配乐《Zero Margin》。片中的山道排水渠与断崖飞跃是为宣传片设计的场景。实际可玩的赛道见上表。

- 只有打开播放器时才请求 MP4。默认使用 1080p60，窄屏或开启节流模式的浏览器优先使用 720p30。
- [下载 1440p60 原片](https://github.com/himing234-collab/apex-rush/releases/download/v2.1.0/APEX-RUSH-LIMIT-JP-1440p60.mp4) · [下载无损配乐](https://github.com/himing234-collab/apex-rush/releases/download/v2.1.0/APEX-RUSH-Zero-Margin.flac) · [下载离线拉片室](https://github.com/himing234-collab/apex-rush/releases/download/v2.1.0/APEX-RUSH-Film-Study.html)
- [预告片制作说明](trailer/README.md)包含镜头、车辆、混音、逐帧渲染和成片校验步骤。

## 本地开发

使用 Node.js 22 或 24。在项目根目录执行以下命令。

```sh
npm --prefix game ci
npm --prefix game test
npm --prefix game run build
npm --prefix game run pages
```

- `build` 生成可单独带走的 `game/APEX-RUSH-2.1.html`，包含贴图、字体和游戏逻辑。
- `pages` 生成含播放器的 `docs/index.html`。在仓库根目录运行 `python -m http.server 8080 --bind 127.0.0.1 --directory docs`，用浏览器访问 [localhost:8080](http://localhost:8080/)。
- `test` 覆盖三条路线、三种模式、三种调校构成的 27 个完赛组合，以及六组不转向对照、赛道坡度、车损和碰撞等测试。
- GitHub Pages 从 `main` 分支的 `/docs` 发布。修改游戏后，重建 Pages 并将源码与页面一并提交。重新制作视频时，使用 [Web 转码脚本](trailer/web.py) 更新站点媒体。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| [game/](game/) | Three.js 渲染、赛道与驾驶模拟、Web Audio、HUD、车库和美术素材 |
| [game/pages/](game/pages/) | 网页版播放器、响应式样式、分享信息和输入隔离 |
| [trailer/](trailer/) | 预告片工程，含导演时间轴、调色、镜头、配乐与编码脚本 |
| [docs/](docs/) | 可直接部署的静态站点、移动端及桌面端视频 |

第三方依赖 Three.js、Inter、JetBrains Mono 的许可见 [game/licenses](game/licenses/)。四幅原始美术素材及其[生成说明](game/美术提示词.md)随源码提供。
