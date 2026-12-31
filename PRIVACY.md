# Privacy in VIBECODRR

**Project files.** Folder and ZIP checks run inside a browser worker. No project upload endpoint exists. Reports stay in the current tab until you navigate away or reload. Up to six recent reports are held in memory. Use New inspection, then Recent scans and Clear history to remove them, or reload. Fonts are bundled locally. The app has no analytics or trackers. The local CLI reads the specified folder or ZIP and writes to standard output.

**Display.** Theme and motion choices use local storage. A session flag skips repeat intro animations in the tab. Clear site data to reset these preferences. No project data is saved in these settings.

**Website URL.** When you confirm permission and choose Check page, the server on your computer resolves the domain and requests that one public HTTPS page. Normal DNS and web server logs may contain your address and request details. The response goes to your browser for inert parsing. Use a public URL without private data. If enabled, monitoring repeats this request every five minutes while results stay open. Browser alerts can appear on your device. Only a digest is held in memory to compare page content.

**Saved decisions.** The Release desk stores aliases, labels, decisions, revisions and timestamps under `.data/workspace.sqlite` by default. Delete a project using its trash control. Remove any exports and backups separately. Work on a trusted computer. The database and local files are unencrypted.

**Optional tools.** The inspector sends two predefined labels to the local Ollama integration only when requested. The release assistant uses predefined checklist topics. Read the settings of your local model service. The editor integration shares selected decisions and may reveal local paths. Editors may send data to their own providers.

**Sharing.** Reports and copied prompts can reveal project names, file paths and missing reference names. Exclusions by filename are best effort. Never put private data in project names, URLs, public reports or bug reports. Keep the local app on loopback.
