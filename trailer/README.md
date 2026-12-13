# APEX RUSH｜限界突破

36 秒日语版概念预告。Three.js 按时间轴生成 2,160 帧画面，Python 合成原创配乐《Zero Margin》和车辆音效，FFmpeg 输出两个 60 fps 的 MP4。日文字卡直接绘入画面。

## 快速预览

在本目录运行。保留同级的 `../game/`，渲染器直接读取其中的 `lighting.js`、`race.js`、`wear.js`、`road.webp` 和 `sky.webp`。只需在本目录安装依赖。

- 预览使用 Node.js 22、npm、支持 WebGL 2 的 Chrome 和日文字体。原版使用 Windows 的 Yu Gothic 或 MS Gothic，仪表盘优先用 Bahnschrift。其他系统请安装含日文字形的字体，如 Noto Sans CJK JP。
- 默认用本机 Chrome。可用环境变量 `CHROME_PATH` 指定浏览器可执行文件，或执行 `npx playwright install chromium` 后设置 `CHROME_CHANNEL=chromium`。PowerShell 可用 `$env:CHROME_CHANNEL = "chromium"`。

```sh
npm ci
npm run preview
```

查看 `render/preview/` 的 12 张 640 × 360 样片。建议检查 2.7 秒的转速表、6.6 秒的日语字卡和 34.2 秒的片名。若出现缺字，请安装日文字体后重新预览。

## 重建成片

还需要 Python 3.12、FFmpeg 和 ffprobe。请将三个命令 `python`、`ffmpeg`、`ffprobe` 加入 PATH。FFmpeg 需含 libx264、AAC 编码器及 ebur128 滤镜。建议在 Python 虚拟环境中安装依赖。

```sh
python -m pip install -r requirements.txt
npm run build
```

可按下面的顺序单独运行各阶段。全部生成物均在 Git 忽略的 `render/` 下。

| 命令 | 生成物与检查 |
| --- | --- |
| `npm run audio` | `trailer_music.wav`、`effects.wav`、`mixed.wav`，48 kHz 立体声 |
| `npm run frames` | `final/00000.jpg` 至 `final/02159.jpg`，2560 × 1440、每帧 8 次时间采样、2× MSAA，部分高速镜头加倍时间采样 |
| `npm run encode` | `APEX-RUSH-LIMIT-JP-1440p60.mp4`、`APEX-RUSH-LIMIT-JP-1080p60.mp4`。1080p 优先尝试 NVENC，失败时切至 libx264 |
| `npm run verify` | 检查时长、分辨率、编解码器、帧数与可解码性，输出静音段和落地段峰值，并生成两张抽帧总览 |

画面渲染中断后，重复运行即可跳过已写完的 JPEG。改动镜头、素材或字体后，请先移走 `render/final/` 中需要更新的帧，避免混用缓存。不同字体、显卡驱动和编码器可能使画面细节与文件大小有差异。

## 调整镜头

`movie.js` 调度各层，`route.js` 控制车辆走线和机位，`coupe.js`、`scenery.js`、`fx.js`、`post.js` 分别处理车体、场景、特效和后期。`type.js` 绘制日语字卡，`tach.js` 的两段转速跟随 `mix.py` 的转速曲线。`score.py` 编曲，`score_voices.py` 合成乐器。

下例抽看 14.2、15.4 秒，文件写入 `render/corner/`。参数依次为宽度、时间采样次数、秒数列表、输出子目录、帧率、MSAA 和图片格式。秒数列表可换成帧号区间，例如 `840:900` 表示第 840 至 899 帧。

```sh
node shoot.cjs 1280 4 14.2,15.4 corner 60 2 png
```

Inter、JetBrains Mono 和 Three.js 的许可文本见 [游戏许可目录](../game/licenses/)。

## 发布到 Pages

在本目录运行 `python web.py`，从 `render/APEX-RUSH-LIMIT-JP-1440p60.mp4` 生成桌面和移动版本。已有高清成片时可用 `python web.py --master /path/to/master.mp4`。只校验已有视频可用 `python web.py --verify`。脚本会先校验临时文件，再替换 `../docs/media/` 中的成品。
