# DSH Global Prompt

[简体中文](README.md) · v1.0.1 · DeepSeek Harness 0.4.0-rc.1

Edit shared instructions for conversations across workspaces in the DSH desktop app. Disable them temporarily without deleting the saved text. The settings rail uses a speech bubble registered through `settings.section.icon`.

## Install from GitHub

1. Go to **Plugins → Add plugin → Install a third-party plugin**.
2. Paste `https://github.com/linanbuan/dsh-global-prompt` into **Package name or address**.
3. Click **Install** and restart DSH when prompted.

Skip these steps if you already have the local `@local/dsh-global-prompt` bundle installed.

## Use

Open **Settings → Global prompt**. Enter your instructions, enable the switch and click **Save** or press **Ctrl+S** in the editor. The default prompt is empty. Double braces are treated as literal text.

Saved changes apply when DSH next assembles a model request for a new or existing conversation. They do not affect requests already in progress. To pause the instructions, turn the switch off and save. To remove them, clear the editor and save. **Revert changes** discards unsaved edits.

Regular presets receive an additional system section. Presets that supply a complete system prompt receive the instructions as runtime context. This covers agents that use the host's prompt assembly service.

## Storage and privacy

The plugin stores plain text in `storages/dsh-global-prompt.json` under the DSH home directory, which defaults to `~/.dsh` and respects `DSH_HOME`. Instructions go to the model provider and may remain in session history after you change or remove them. Keep credentials and other secrets out of the prompt.

## Tests

Run `node --test "test/*.test.mjs"` with Node.js 20 or later. The integration test in `test/runtime.mjs` uses the desktop Electron executable in Node mode with `DSH_TEST_RUNTIME` pointing to the DSH runtime directory containing `node_modules`. It uses a temporary home and simulated sessions.
