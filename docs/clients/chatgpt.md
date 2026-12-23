# ChatGPT

Check [Skills in ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) and workspace permissions. Build the [upload pack](README.md#build-an-upload-or-prompt-pack) locally or obtain a reviewed copy. Open **Skills → Add → Upload from your computer** where available. Select `figtoblox-ui.zip` only if the picker accepts that format. Confirm the reviewed skill is enabled and open a new chat. If the picker rejects it or cannot load references, paste the relevant sections of `prompts.md` and supply the referenced file separately.

For an update, replace the prior copy in Skills, then repeat the test. Disable or remove the skill from the library to uninstall. Pasted instructions apply only where you share them.

This checkout ships a local stdio server. ChatGPT's [custom MCP setup](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) needs a compatible authorized connection. Never paste port 8790 or a local executable path into a hosted connector form. Use screenshots and manual exports from the [connection runbook](../START_HERE.md), or use [local Codex](codex.md) for tool access.

## First prompt

> Use figtoblox-ui. Read references/modes.md and tell me what the Plan step produces for a shop. Ask me about the visual style. Stop before editing any files.

Expect a list of screens and decision paths, including retries. If the reference cannot be read, check for a nested folder or attach it manually.

**Test scope · Windows build 26300 · 2026-12-23.** Host build unverified. Skill upload and hosted connection remain untested. See [coverage by capability](COMPATIBILITY.md).
