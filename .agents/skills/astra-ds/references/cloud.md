# Codex Cloud setup

Choose Work in → Cloud → mygames. Local Mac installation and login are separate from cloud tasks. For a reusable environment, preserve the existing Install script and add the official OpenCode V2 CLI:
```sh
npm install -g @opencode/cli@2.5.1
opencode --version
```
Alternatively use the official Linux installer in https://opencode.ai/docs/ if npm global install is unavailable. Install/verify in the environment setup conversation or cloud terminal, save and Publish the environment to reuse its prepared filesystem. Installing in an ordinary temporary task alone need not persist across new tasks. Do not publish local authentication files, credentials, or tokens in a shared snapshot.

Allow the minimum endpoints required by installation (for npm, registry.npmjs.org) and official OpenCode runtime (opencode.ai; add other official catalog or authentication domains only if the actual setup requires them and the user authorizes it). Use the configured proxy and approved network controls. Verify:
```sh
opencode --standalone models | grep -Fx 'opencode/deepseek-v4.1-flash-free'
```
If listed, use the default free model through OpenCode CLI, not a direct API or another harness. The official free model is limited-time and requires the OpenCode client. Try the CLI first without a paid subscription or API key; if it requests login, run `opencode` then `/connect` → OpenCode and the user completes authentication in the cloud desktop if available. If a task cannot complete login or use the free endpoint under its permitted network, stop and report; no paid fallback or security bypass. Do not add a personal secret unless required and supplied securely by the user. 
   
For an explicitly requested Go model only, confirm valid Go subscription and exact model ID from CLI catalog. If needed configure the user's OpenCode Console API key as personal HTTP secret `OPENCODE_API_KEY` restricted to `opencode.ai` in environment settings; do not paste secrets into the terminal chat, code, Git or setup script. Go uses https://opencode.ai/inference/go; do not switch to ordinary pay-as-you-go. Keep Use balance disabled. For other requested workers verify provider, model, billing, data terms and authorized network before running.

Repository skill: `.agents/skills/astra-ds/`. Start a new Astra cloud chat from the latest repository version after the skill is merged. Invoke `$astra-ds`, optionally with `执行模型改用 <provider/model-id>` for that invocation. Confirm the exact model is listed and run a bounded synthetic free connectivity check before sending authorized project files. Do not push or publish without explicit approval. 
Docs: https://learn.chatgpt.com/docs/environments/cloud-environments ; https://opencode.ai/docs/console/models/#free-models ; https://opencode.ai/docs/console/go/ .
