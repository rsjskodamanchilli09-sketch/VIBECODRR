# VIBECODRR · Community Edition

**You vibe. We verify.** A local web project inspector by **JAS Studios**.

Choose a folder or ZIP to find missing assets, broken local imports, syntax errors and page issues. Get a file, line and practical next step. The app runs on your computer without an account, API key or subscription. Source inspection works offline.

![VIBECODRR Community Edition by JAS Studios](docs/banner.svg)

## Try it in a minute

1. Install Node.js 22.13 or newer in the 22 series, or Node.js 24+. Extract the entire ZIP. The launcher and both npm files are at its top level.
2. On Windows, double-click **Start VIBECODRR.cmd**. On macOS or Linux, run `node runtime/start.cjs` from the extracted directory. If a browser tab does not open, use the address printed in the terminal.
3. Click **Choose folder** and point to your website project, or choose **Select ZIP**. You can test with the VIBECODRR ZIP itself.
4. Read the results. Fix a confirmed issue in your editor and choose **New inspection** to check again. Keep the terminal open while you work. Press Ctrl+C to stop.

The packaged app needs no npm install. For source development use [the developer guide](docs/DEVELOPER_GUIDE.md).

## New in 3.0

- Find empty media, large downloads, missing npm tasks, conflicting lockfiles, unreachable statements, restricted zoom and personal fields in GET forms.
- Check release readiness with seven manual decisions on admin access, database permissions, private settings, privacy and deletion, backup recovery, builds and mobile usability. Mark evidence yourself and copy an AI test plan for open questions.
- See which previous findings are still listed. Review the full location when files or lines move. Open **Recent scans** in the inspector to revisit up to six reports in this tab.
- Monitor one authorized public page for changes every five minutes while its results stay open. Browser alerts are opt-in. The monitor checks initial HTML and reports request failures. Background throttling, sleep, closing the tab or leaving the report can delay or stop it.
- Use the sliding glass selector to switch inputs. The smaller green glow adjusts to each theme. System reduced motion overrides animation.

## Which input should I use?

| Input | Good for | What happens |
| --- | --- | --- |
| Folder | Your development project | A browser worker reads supported files and indexes asset names locally. |
| ZIP | An exported project or GitHub source archive | Selected text is decompressed in memory. Files are never extracted to disk. |
| Website URL | A quick check of a page you own or can review | Your local server fetches the initial HTML of one public HTTPS page. It skips scripts and linked resources. |
| Command line | Local automation or a CI job | The same file checks run in a Node worker with text, JSON or Markdown output. |

## Read the report

- **Errors** identify concrete static issues such as malformed JSON or an unresolved relative import in the provided files.
- **Warnings** call out items to verify, including differences in filename case, a possible type mismatch or an image without alt text.
- **Suggestions** ask product questions. A shop may need size guidance, while a game might need a restart control. Select a different project type if the automatic guess is wrong.

Use **Copy AI prompt** on a finding for a single fix. For a combined prompt, tick the relevant checkboxes or use the search and severity filters. A selection takes priority across filters. Without a selection, the top button copies all matches. **Preview & edit** lets you remove private paths and tailor the instructions before pasting them into an AI chat. No model or account is needed to create the text.

Use **New inspection** to check another project, or open **Recent scans** to revisit up to six reports in this tab. Recheck the same project name with the same input method to compare findings. A changed line number counts as a change. Clear history or reload to remove these reports. Markdown, JSON and Print export the full report.

The sun or moon button changes themes. The wave button pauses animation, and the app respects the system reduced-motion setting. The new [VIBECODRR mark](docs/VIBECODRR-mark.png) is included with the [SVG icon](app/icon.svg).

## Command line

From the extracted VIBECODRR directory run one of these commands. Substitute your own path.

```powershell
node .\runtime\inspect.cjs "..\my-project"
node .\runtime\inspect.cjs "..\my-project.zip" --json
node .\runtime\inspect.cjs "..\my-project" --markdown
```

The program writes to standard output. Exit code `0` means no errors in the supported checks, `1` means at least one error, and `2` means it could not finish. Warnings and suggestions alone do not fail the command.

## More tools

- **Release desk** stores a manual 12-question release checklist in local SQLite. Compare revisions and export PDF, Markdown, HTML, JSON or SARIF. Manual review reports are separate from inspector output.
- **Tools** drafts configuration files for review. It has no access to your database or hosting account.
- **Local AI** is optional. Ask Ollama for general guidance on a category. The editor prompt feature works offline without a model.
- **MCP** shares a fixed copy of one release checklist with a compatible editor. [Setup and privacy details](docs/INTEGRATIONS.md).

## Scope

Static checks cannot see every dynamic route, framework alias, generated file, runtime bug or product requirement. Use your real build and tests before release. VIBECODRR does not run submitted code, edit files, hunt for vulnerabilities or secrets, or issue a security rating. Review exports and prompts before sharing them. File names and paths can be private.

[Coverage and limits](docs/FEATURE_MATRIX.md) · [Installation help](docs/INSTALLATION.md) · [Architecture](docs/ARCHITECTURE.md) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)

Made by **JAS Studios**. If VIBECODRR helped you catch a real issue, a small reproducible example is a great contribution.
