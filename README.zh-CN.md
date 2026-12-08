# Claude Code 和 Codex 用的 HappyWan skill

[English](README.md)

装上这个 skill，Claude Code 或 Codex 就能用阿里最新的视频模型 HappyWan 做视频，通过 [HaryAI](https://haryai.com/zh/happywan?utm_source=github&utm_medium=readme&utm_campaign=happywan-skill) 调用，价格是阿里官方价 92 折。用大白话说想要什么，agent 会自己写提示词、先报价、再通过 HappyWan API 提交任务、等结果、把 mp4 存下来。不用开阿里云账号。HaryAI 是超创、AI 导演和独立开发者的模型超市，视频、图片和对话模型都比官方价便宜。

能做的事：一次最长生成 45 秒带声音的视频，文生视频，指定首帧和尾帧，一个任务最多给 50 张参考图、10 段参考视频和 10 段音频（一共 70 份），让角色和商品在每个镜头里保持一致，还能修改你给的视频，或者把它往后延长。

## 安装

Claude Code：

```sh
git clone https://github.com/haryai-com/happywan-skill /tmp/happywan-skill
cp -r /tmp/happywan-skill/skills/happywan ~/.claude/skills/
```

Codex：同样的做法，放进 `~/.codex/skills/`。

Gemini CLI（安装时会让你填 key）或 Antigravity：

```sh
gemini extensions install https://github.com/haryai-com/happywan-skill
agy plugin install https://github.com/haryai-com/happywan-skill
```

其他能加载 skill 的 Agent（Cursor、OpenCode、Hermes Agent、OpenClaw 等）：把 `skills/happywan` 复制到它读取 skill 的目录，很多都读 `~/.agents/skills/`。

然后把 key 交给它，key 在 [HaryAI 账户页](https://haryai.com/zh/dashboard?utm_source=github&utm_medium=readme&utm_campaign=happywan-skill) 复制。桌面应用不读 shell 配置文件里的 `export`，所以要把 key 存在 Agent 自己保存配置的地方，名字叫 `HARYAI_KEY`（Codex 是 `~/.codex/config.toml` 的 `[shell_environment_policy.set]`，Claude Code 是 `~/.claude/settings.json` 的 `env`），或者把 key 单独存成一个文本文件 `~/.haryai/key`（Windows 上是 `%USERPROFILE%\.haryai\key`，文件名后面不要带 `.txt`）。

需要 Node 18 或更新版本，没有别的依赖（装了 ffprobe 的话，给视频做输入时报价会更准）。

还想出图，或者想让 Agent 每次挑最便宜的模型？Claude Code 和 Codex 可以装 [HaryAI 插件](https://github.com/haryai-com/plugins)，两样都能做；这个 skill 只管 HappyWan。

## 使用

直接跟 agent 说，比如："做一段 30 秒的竖屏视频，黄昏的街边集市，一镜到底，要有声音。" 它提交前会先告诉你多长、什么分辨率、大概多少钱，等你确认了才提交（在 Claude Code 里是一张确认卡），做好的视频存在 `./out`。

脚本也可以单独用：

```sh
node ~/.claude/skills/happywan/scripts/happywan.mjs "雨水沟里漂着一只纸船，特写" --duration 10 --ratio 9:16
node ~/.claude/skills/happywan/scripts/happywan.mjs "她转过身笑了" --first frame.jpg --resolution 480p
node ~/.claude/skills/happywan/scripts/happywan.mjs "图片 1 里的男人和图片 2 里的女人深夜在厨房吵架" --ref-image him.jpg --ref-image her.jpg --duration 20
node ~/.claude/skills/happywan/scripts/happywan.mjs "改成夜景，街上下着雨" --ref-video clip.mp4 --edit
node ~/.claude/skills/happywan/scripts/happywan.mjs "车继续往前开进隧道" --ref-video clip.mp4 --extend --duration 10
node ~/.claude/skills/happywan/scripts/happywan.mjs --task <id>    # 接着查之前提交的任务
node ~/.claude/skills/happywan/scripts/happywan.mjs "她转过身笑了" --first frame.jpg --estimate   # 只估价，不提交
```

## 费用

按视频秒数从 HaryAI 余额扣费，价格是阿里官方价 92 折：480p 每秒 $0.046，720p 每秒 $0.092（阿里官方价 $0.1），1080p 每秒 $0.184，跟画面比例无关。给它拿来修改、延长或者参考的视频，也按秒数用同样的单价计费。生成声音不另外收钱。失败或审核没过的任务全额退款。在 Claude Code 里用这个 skill，Claude 照常用你自己的订阅，只有视频从 HaryAI 扣费。全部价格见 [HappyWan API](https://haryai.com/zh/happywan?utm_source=github&utm_medium=readme&utm_campaign=happywan-skill)。

## 相关

- [seedance-skill](https://github.com/haryai-com/seedance-skill)：Seedance 2.5 的同款 skill
- [comfyui-haryai](https://github.com/haryai-com/comfyui-haryai)：在 ComfyUI 里用 HappyWan、Seedance 和图片模型
- [plugins](https://github.com/haryai-com/plugins)：Claude Code 和 Codex 用的 HaryAI 插件，视频、图片和对话模型都能用
- 接口文档：[docs/video.md](https://haryai.com/docs/video.md#happywan)

MIT 许可。价格截至 2026-12-08。
