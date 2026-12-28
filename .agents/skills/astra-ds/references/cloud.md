# Codex Cloud setup (one-time, user authorized)

Choose Work in → Cloud → mygames environment. Local Mac configuration and local OpenCode authentication are not automatically transferred. Install the official OpenCode V2 CLI in the environment setup/install script (preserve existing setup and verify the pinned package version):
```sh
npm install -g @opencode/cli@2.5.1
opencode --version
```
Official source: https://opencode.ai/docs/ . If global npm installation is unavailable use an approved user-local installation or the official standalone binary.

In the Cloud environment, allow only the necessary DeepSeek HTTPS endpoint `api.deepseek.com` and any required installation endpoints according to the user's network permissions. In the personal vault / environment network secrets, configure the user's credential securely; no raw API key in a Git file, setup script, prompt, or logs. Select OpenCode's DeepSeek provider using its supported credential flow; environment-specific network secret delivery may require configuring the appropriate Authorization header injection. Verify the env actually permits the official provider before any paid run. Do not lower or bypass networking/security policy. The current Cloud setup documentation is https://learn.chatgpt.com/docs/environments/cloud-environments .

Upload this skill bundle privately to ChatGPT Skills (Add > Upload from computer). The user can select it in a new Astra Cloud chat via `$astra-ds`. Do not add/push anything to mygames without explicit approval. Confirm the skill is available in that cloud session and check CLI/auth status before attempting the first bounded task; without credentials, report blocked rather than switching providers.
