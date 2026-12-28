# Codex Cloud setup (one-time, user authorized)

Choose Work in → Cloud → mygames environment. Local Mac configuration and local OpenCode authentication are not automatically transferred. Install the official OpenCode V2 CLI in the environment setup/install script (preserve existing setup and verify the pinned package version):
```sh
npm install -g @opencode/cli@2.5.1
opencode --version
```
Official source: https://opencode.ai/docs/ . If global npm installation is unavailable use an approved user-local installation or the official standalone binary.

In the Cloud environment, allow only the necessary OpenCode Go HTTPS endpoint `opencode.ai` and any required installation endpoints according to the user's network permissions. In the personal vault / environment network secrets, configure `OPENCODE_API_KEY` with the user's OpenCode Go Console API key, using a network secret restricted to `opencode.ai`; no raw API key in a Git file, setup script, prompt, or logs. Select `opencode-go/deepseek-v4.1-flash` via the official provider. Go uses `https://opencode.ai/inference/go`; its Console key is distinct from a DeepSeek API key. Keep Use balance disabled, and ask the user to review Go's Global region setting if DeepSeek is not listed. Network-secret substitution may require the client to respect the configured HTTPS proxy. Verify the env actually permits the official provider before any paid run. Do not lower or bypass networking/security policy. The current Cloud setup documentation is https://learn.chatgpt.com/docs/environments/cloud-environments .

This bundle may be placed in the Git repository under `.agents/skills/astra-ds/`; personal cloud skill upload is not available on every plan. The user can select it in a new Astra Cloud chat via `$astra-ds` once the repository includes it. Do not add/push anything to mygames without explicit approval. Confirm the skill is available in that cloud session and check CLI/auth status before attempting the first bounded task; without credentials, report blocked rather than switching providers. Go documentation: https://opencode.ai/docs/console/go/
