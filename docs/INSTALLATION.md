# Run VIBECODRR locally

Use Node.js 22.13+ in the 22 series or Node.js 24+. A recent desktop Chrome or Edge browser is the simplest choice for folder selection, browser workers and streaming ZIP support.

1. Download the ZIP and use **Extract All**. Choose a clean destination so you keep your other projects separate.
2. Inside the extracted folder, check that `Start VIBECODRR.cmd`, `package.json`, `package-lock.json` and the `runtime` directory are together.
3. Double-click the launcher or run `node runtime/start.cjs` from that folder. Open the displayed address. The app listens on 127.0.0.1. Its first choice is port 3000. An automatically selected free port is used if that default is busy.
4. Choose your project folder or select a ZIP. Keep the terminal open. Stop with Ctrl+C.

## Quick checks in PowerShell

```powershell
node -v
Get-ChildItem -Name
node --test .\checks\local.mjs
node .\runtime\start.cjs
```

The tests use disposable data. Only run the last command when you want to start the app.

| Symptom | What to do |
| --- | --- |
| npm reports ENOENT or a missing lockfile | Use the folder with both npm files. Extracting GitHub source may add one outer folder. The portable launcher does not require npm. |
| PowerShell blocks a script | Use the Node command above. For optional development commands, use `npm.cmd`. You do not need to change the execution policy. |
| Node is missing | Install a supported version from the [Node.js website](https://nodejs.org/) and reopen PowerShell. |
| The ZIP cannot be read | Extract it separately and choose the source folder. Avoid encrypted, split or ZIP64 archives. |
| No source found | Select the folder with the project source. Exclude dependencies and build output. |
| Live page returns a redirect or an error | Paste the final public HTTPS URL without a query string, credentials or a fragment. Use the folder for private or JavaScript-rendered content. |
| The model is unavailable | File checks work without it. See [local AI setup](INTEGRATIONS.md). |
| Release desk cannot save | Move VIBECODRR to a writable directory. Make a backup of the hidden .data directory with the server stopped before moving existing records. |

For development, run `npm.cmd ci` and `npm.cmd run dev` from the directory containing the package files. Read [the developer guide](DEVELOPER_GUIDE.md) before changing the inspector.
