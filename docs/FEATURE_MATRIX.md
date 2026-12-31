# Inspection coverage

VIBECODRR checks supplied web projects without installing their packages or executing their scripts. Results are limited to evidence present in the input.

| Area | Automated checks | Review manually |
| --- | --- | --- |
| Project type | Keywords in headings, code, filenames, dependencies and selected documentation. A specific heading can override a weaker guess. | Mixed-purpose apps and content in different languages. The type can be changed in the report. |
| HTML | Title, language, viewport, description, headings, duplicate IDs, labels, alt text, link names, empty links, fragment targets and selected parse errors | Rendered layout, contrast, keyboard flow, custom widgets, behavior after hydration |
| Local references | Relative imports and exports, literal dynamic imports and require calls, HTML assets and pages, common CSS URLs, simple TypeScript path mappings, root public assets and case mismatches | Bundler-specific resolution, multiple alias fallbacks, generated files, dynamic expressions and external URLs |
| JavaScript and TypeScript | Compiler syntax diagnostics, selected primitive mismatches and duplicate declarations. Inline scripts in local HTML are parsed for syntax. | Complete type checking with libraries, full build and runtime behavior |
| Manifest and config | JSON and JSONC syntax, selected missing scripts or entry points and directly imported packages absent from a single root manifest | Workspaces, package versions, transitive dependencies and custom loaders |
| Framework context | Common dependency names, JSX, public files and selected JSX attributes. Vue, Astro and Svelte sources provide context. | Template compilation, framework routers and server behavior |
| Public page | Initial HTML of one approved HTTPS page, including visible text, metadata and accessibility clues | Linked destinations, scripts, client-side content, asset availability, private pages and server source |
| Media | Read sizes from file metadata, flag empty media and items over 1 MiB for images and fonts or 8 MiB for audio and video | Actual network transfer, compression, screen sizes and visual quality |
| Pre-deployment | Missing npm task calls, multiple root lockfiles, selected return/throw mistakes, debugger statements, heading order, named frames, ARIA references, zoom and personal inputs in GET forms | Real build, rendered forms, database rules, permissions, deletions, restore and rollback |
| Monitoring | Opt-in five-minute recheck of one approved page, round trip time and HTML changes | Availability outside this open report, authenticated states and changes from dynamic content |
| Workflow | Contextual suggestions, severity filters, search, six recent reports per tab, comparison, editable prompts for individual or selected findings, exports | Reproduce each issue and decide which changes to make |

## Limits

- Standard UTF-8 ZIPs, stored or deflated, up to 100 MiB and 25,000 archive entries. No passwords, split archives or ZIP64. Invalid paths and duplicate files are rejected.
- Up to 12,000 indexed files, 2,000 readable text files, 1 MiB per local text file and 16 MiB total source text. Other assets usually contribute a filename only. Files such as environment files, common key formats and credentials files are excluded by name. This is not a guarantee that a project is free of private information.
- Dependency folders, common generated directories, version control data, minified JS and CSS, and selected lockfiles are skipped. Skipped counts can include indexed files and whole directories. Folder pickers may list dependency names before filtering.
- Compiler budget of 650 source files and about 6.5 million characters. Selected type checks cover up to 200 TypeScript files. An inline script over 250,000 characters is skipped. Up to 30 syntax errors per file, 50,000 references and 600 stored findings, plus journey ideas. The worker stops after one minute.
- A public page must return uncompressed HTML with HTTP 200 over standard HTTPS in 12 seconds. The size limit is 2 MiB. Use the final URL. The app does not follow redirects, attach cookies or try private addresses. Some hosts may decline such a request.
- Comparisons match the previous report in the current tab by source mode and project name. A moved line counts as a change. Live page comparisons use the hostname and path. Compare the same page to interpret them accurately.
- A clean result says only that these checks reported no issues. The inspector does not discover vulnerabilities, evaluate secrets, inspect production databases, certify security, monitor availability, automatically repair code or sync a cloud account.

## Release desk

The separate release checklist records human answers. Twelve answered questions measure completion. An imported JSON release report supplies only validated decisions. The optional MCP server exposes a fixed checklist to an editor. Inspector reports cannot be imported as manual checklists.
