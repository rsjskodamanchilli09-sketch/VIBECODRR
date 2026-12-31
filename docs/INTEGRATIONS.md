# Local AI and editor connections

## Inspector guidance

Expand **Local AI** above the findings and choose **Ask local AI** to request general guidance. The local service receives a project category and issue topic inside a fixed prompt. No file path or code body is sent. For a specific code review, use **Copy AI prompt** beside a finding or **Preview & edit** above the list and check the included filenames before pasting it into an editor. This works independently of Ollama.

## Release desk explanations

1. Install [Ollama for Windows](https://ollama.com/download/windows) and open it. The optional [Qwen 2.5 1.5B model](https://ollama.com/library/qwen2.5:1.5b) needs a one-time download of about 1 GB plus runtime space. Check its license first. Neither software nor weights are included in the ZIP.
2. Run these commands in PowerShell.

```powershell
ollama pull qwen2.5:1.5b
ollama list
```

3. Open a saved report. Select **Local AI** and **Check model**. This asks the loopback service whether the chosen model is installed. No other model names are displayed.
4. Choose **Release summary** or an individual topic. Select **Ask Ollama**. The first answer may take longer while the model loads. A request times out after 90 seconds. For an offline handoff without a model, expand **Editor prompt**.

The browser submits a twelve-letter code and a predefined topic to the local application. VIBECODRR calculates exact counts and lists up to three open items, with follow-ups first. Ollama receives the built-in wording of one topic or a fixed closing question. The model never determines your counts, status or order. Every AI reply is optional advice. Verify it before using it. No reply is executed or written to the database.

The local service must use `127.0.0.1:11434`. Only [model listing](https://docs.ollama.com/api/tags) and [generation](https://docs.ollama.com/api/generate) are used. The app requests the named local model, rejects redirects, limits response sizes and does not provide a cloud fallback. Use a trusted local installation. The model service has its own settings.

## Read-only MCP

The bundled [official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) runs locally using [standard input and output](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports).

1. Open **Reports → MCP setup**. Choose the standard mcpServers format or [VS Code](https://code.visualstudio.com/docs/agent-customization/mcp-servers).
2. Select **Show local configuration**. Inspect the paths. The command points to the Node installation that started VIBECODRR. The first argument is `runtime/mcp.cjs` in this extracted folder. The second argument starts with VC1- and represents exactly twelve decisions. The configuration can reveal your Windows username through file paths.
3. Select **Copy configuration**. Merge only the vibecodrr entry into the existing mcpServers or servers object in your trusted editor. Preserve other entries. Keep it out of shared repository settings.
4. Enable the server and ask the editor to call `vibecodrr_summary` with empty arguments. Compare the numbers with your report.

| Tool | What it returns |
| --- | --- |
| vibecodrr_summary | Built-in titles, manual states and counts |
| vibecodrr_next_steps | Follow-ups first, then pending decisions and their standard guidance |
| vibecodrr_handoff | A short checklist for discussing work with an editor |

The server works after closing the dashboard. It reads the decision code from its startup arguments and has no database, website, code-editing or user-file tool. The editor can send replies to its own AI provider. Decide whether to share before enabling. Regenerate settings if you move the folder or choose another report. To stop, remove the entry and restart the editor. Deleting the original report cannot erase copies in editors, histories or backups.

## Diagnostic test

Run `node --test .\checks\local.mjs` from the ZIP root. It uses temporary data and launches the MCP server. No real model, editor or user project is required. The MCP entry point speaks JSON-RPC and has no browser UI. Do not paste a private editor configuration into a public issue.
