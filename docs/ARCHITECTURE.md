# Architecture

VIBECODRR has two browser hosts. The portable Node server uses a small allowlist of pages and static assets. Next.js provides a development and production build from the same React views. Both bind to loopback and use the same local API handlers.

## Inspection

1. The user chooses a folder, a standard ZIP, or an authorized public page. The file picker and drop handler pass File objects to a dedicated worker. Local files are never posted to an API.
2. The input layer indexes paths, rejects invalid entries and reads supported text within limits. ZIP entries are selected from the central directory and verified against their lengths and CRC. Deflate output is capped as it streams.
3. The shared engine records media sizes from file metadata. It uses parse5, TypeScript in an in-memory compiler host and static path matching. It builds issues with explicit severity, location, reference and fix. No inspected dependency, executable configuration or user script runs.
4. A separate keyword classifier suggests a project type and records the signals. Product suggestions are computed from that type. Users may override it. Results cross back to the UI without file bodies. The UI terminates the worker and retains only reports for comparison.
5. The portable CLI uses a Node worker and the same engine. It skips symbolic links during directory traversal. It never installs packages or writes to the selected directory.

## Network boundary

The optional page handler checks consent and a strict URL shape, requires public DNS results, pins an address and uses the original domain for TLS verification. It fetches one HTML body without cookies, redirects or subrequests. Content is never inserted into the browser DOM. Local Ollama receives only predefined guidance. The MCP process uses standard input and output with a fixed decision code.

## Release data

The local Release desk uses a revisioned SQLite repository. Requests check the loopback host, first-party header and write origin. Project mutations validate revisions. Report exports are generated in the browser. Configuration tools generate drafts without applying changes.

See [development](DEVELOPER_GUIDE.md), [coverage](FEATURE_MATRIX.md) and [integration setup](INTEGRATIONS.md).
