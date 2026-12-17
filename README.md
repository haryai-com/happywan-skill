# HappyWan skill for Claude Code and Codex

[中文](README.zh-CN.md)

A skill that lets Claude Code or Codex make videos with HappyWan, Alibaba's newest video model, at 25% off Alibaba's official price through [HaryAI](https://haryai.com/en/happywan?utm_source=github&utm_medium=readme&utm_campaign=happywan-skill). Ask for a clip in plain words; the agent writes the prompt, quotes the price, submits the task through the HappyWan API, waits and saves the mp4. No Alibaba Cloud account needed. HaryAI is the model store for builders, AI filmmakers and dreamers, with video, image and chat models below their official prices.

What it can do: up to 45 seconds with sound in one take, text to video, a first and last frame, up to 50 reference images, 10 reference videos and 10 audio clips in one task (70 in all) to keep characters and products the same, and editing or extending a video you give it.

## Install

Claude Code:

```sh
git clone https://github.com/haryai-com/happywan-skill /tmp/happywan-skill
cp -r /tmp/happywan-skill/skills/happywan ~/.claude/skills/
```

Codex: the same, into `~/.codex/skills/`.

Gemini CLI (asks for your key on install) or Antigravity:

```sh
gemini extensions install https://github.com/haryai-com/happywan-skill
agy plugin install https://github.com/haryai-com/happywan-skill
```

Other agents that load skills (Cursor, OpenCode, Hermes Agent, OpenClaw and others): copy `skills/happywan` into the folder they read skills from; many read `~/.agents/skills/`.

Then give it your key, from your [HaryAI account page](https://haryai.com/en/dashboard?utm_source=github&utm_medium=readme&utm_campaign=happywan-skill). Desktop apps don't read `export` lines in your shell profile, so keep it where your agent keeps its settings, as `HARYAI_KEY` (Codex: `[shell_environment_policy.set]` in `~/.codex/config.toml`; Claude Code: `env` in `~/.claude/settings.json`), or save the key alone in a text file at `~/.haryai/key` (on Windows `%USERPROFILE%\.haryai\key`, with no `.txt` at the end).

Node 18 or later. No other dependencies (ffprobe, if installed, makes quotes for video input exact).

Want images too, or the cheapest model picked for each job? The [HaryAI plugin](https://github.com/haryai-com/plugins) for Claude Code and Codex does both; this skill is the HappyWan-only one.

## Use

Ask the agent, for example: "Make a 30 second vertical clip of a street market at dusk, one continuous shot, with sound." It shows the length, resolution and estimated price and waits for your yes before submitting (a confirmation card in Claude Code), then saves the file to `./out`.

The script also works on its own:

```sh
node ~/.claude/skills/happywan/scripts/happywan.mjs "A paper boat sailing down a rain gutter, close up" --duration 10 --ratio 9:16
node ~/.claude/skills/happywan/scripts/happywan.mjs "She turns and smiles" --first frame.jpg --resolution 480p
node ~/.claude/skills/happywan/scripts/happywan.mjs "The man in image 1 and the woman in image 2 argue in a kitchen at night" --ref-image him.jpg --ref-image her.jpg --duration 20
node ~/.claude/skills/happywan/scripts/happywan.mjs "Make it night, rain on the street" --ref-video clip.mp4 --edit
node ~/.claude/skills/happywan/scripts/happywan.mjs "The car drives on into the tunnel" --ref-video clip.mp4 --extend --duration 10
node ~/.claude/skills/happywan/scripts/happywan.mjs --task <id>    # resume
node ~/.claude/skills/happywan/scripts/happywan.mjs "She turns and smiles" --first frame.jpg --estimate   # price only, nothing submitted
```

## Cost

Paid from your HaryAI balance per second of video, at 25% off Alibaba's price: 480p $0.038 a second, 720p $0.075 (Alibaba's price $0.1), 1080p $0.15, in any aspect ratio. A video you give it to edit, extend or follow is billed by its seconds at the same price. Sound costs nothing extra. A failed or moderated task is refunded. Using the skill in Claude Code still runs on your own Claude plan; only the video is paid from HaryAI. All prices: [HappyWan API](https://haryai.com/en/happywan?utm_source=github&utm_medium=readme&utm_campaign=happywan-skill).

## Related

- [seedance-skill](https://github.com/haryai-com/seedance-skill): the same for Seedance 2.5
- [comfyui-haryai](https://github.com/haryai-com/comfyui-haryai): HappyWan, Seedance and images in ComfyUI
- [plugins](https://github.com/haryai-com/plugins): the HaryAI plugin for Claude Code and Codex, every video, image and chat model
- API reference: [docs/video.md](https://haryai.com/docs/video.md#happywan)

MIT. Prices as of 2026-12-17.
