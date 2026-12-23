# Optional Roblox image uploads

Use this guide when someone asks to "set up .env", "create an API key" or "enable image uploads". Figma inspection, local preview, SHOP01 and manual asset mapping work without a key. The key authorizes Roblox Open Cloud operations. It does not connect Figma or select a Studio place.

## 1. Decide who should own the images

Choose **User** and the numeric Roblox user ID for personal uploads, or **Group** and the numeric group ID for team assets. Do not substitute a place ID, experience ID or username. Confirm the intended owner before enabling uploads. Use an account with the required access to that creator.

## 2. Generate a dedicated key in Creator Hub

1. Sign in yourself and open [Creator Hub → API Keys](https://create.roblox.com/dashboard/credentials). Select **Create API Key**. Use a descriptive name such as `FigtoBlox local image upload`.
2. In **Access Permissions**, select the Assets API for the intended creator and choose **Read** and **Write** for upload and operation status. Remove unrelated permissions. The bridge creates a decal and polls the returned operation. See [Roblox's Assets API guide](https://create.roblox.com/docs/cloud/guides/usage-assets).
3. Review the creator and allowed resources. Restrict access to approved outbound IPs where practical. Plan expiration and rotation. For group automation, use a dedicated account with limited group permissions. See [Roblox API key management](https://create.roblox.com/docs/cloud/auth/api-keys).
4. Select **Save & Generate key**. Copy the secret directly into your local secret store or private editor. The AI can guide this step. Never give a chat assistant the key, a screenshot of the key, a password or a session cookie.

## 3. Configure the local bridge

From the repository root, create the file only if it does not already exist.

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
git check-ignore .env bridge-local/.env
```

Edit the root `.env` privately. Use these field names. Leave both empty values blank to keep the example offline. For uploads, fill the key and creator ID locally and choose exactly `User` or `Group`.

```dotenv
PORT=8790
ROBLOX_API_KEY=
ROBLOX_CREATOR_TYPE=User
ROBLOX_CREATOR_ID=
```

Keep comments on separate lines. The bridge treats trailing comments as part of a value. The root file loads first, then `bridge-local/.env`, then matching process environment variables. The last defined value wins, even if blank. Prefer one configuration source. The plugin's Save action rewrites the root file, so preserve unrelated settings separately. Avoid sharing screen recordings during setup.

Restart the bridge you control after editing the file. Do not start a second listener. Run `node bridge-local/server.mjs` from the repository root if stopped.

## 4. Check readiness without uploading

```powershell
(Invoke-RestMethod http://127.0.0.1:8790/api/mcp/status).openCloudConfigured
```

Only the Boolean is needed. False means the running bridge lacks a key or creator ID. True means values are present. It does not prove the key is valid, the creator is correct or Roblox will approve an asset. Do not print the configuration endpoint or the environment file.

- **No upload** — use `figtoblox_preview`, manual JSON/ZIP or explicit `uploadImages: false` for a requested MCP send. The MCP send defaults to false.
- **Actual upload** — verify the exact Figma selection, image list, creator and Studio receiver. Use `uploadImages: true` only for an authorized send. The Figma panel's **Send to Studio** path requests image upload when configured. Raw bridge exports can also upload when the flag is omitted. Use preview for a dry run.
- **Verify separately** — record image mapping, warnings or moderation, transfer receipt and Studio appearance. A cached asset or an applied receipt alone cannot verify a new upload.
- **Problems** — check for overrides, expired keys, creator permissions and IP restrictions. Avoid repeated submissions after a timeout. If a key leaks, disable or revoke it in Creator Hub, replace it locally and restart the bridge. Remove the key from every active configuration source to disable uploads.

## Copyable AI prompts

**Set up a key**

> Help me enable FigtoBlox image uploads for a Roblox group. Ask for the group ID if needed. Explain the exact Creator Hub permissions and prepare the empty local template only if missing. I will generate and enter the secret privately. Never read or print my key. Stop before uploading.

**Check the connection**

> Check my running bridge using only the Open Cloud readiness Boolean. Verify the target Figma session and preview the selected frame. Report the image count and warnings. Do not upload or send anything.

**Send after review**

> Upload the reviewed artwork from the selected frame for my confirmed creator and send it to the identified test Studio receiver. Stop if the file, owner or receiver differs. Report asset mapping, receipt and remaining Play checks without exposing credentials.
