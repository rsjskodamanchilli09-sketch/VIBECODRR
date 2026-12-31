# Trust boundaries

Use VIBECODRR on a single trusted workstation. Do not expose the local app through a tunnel or public host. Local processes and other users of the same account may have access to reports and work files. The application provides no user authentication or file encryption.

Treat projects, archives and remote HTML as data. VIBECODRR parses them in a worker without loading or executing their application code. It limits sizes, time, paths and output. These controls cannot eliminate parser defects or all resource exhaustion. Work with trusted inputs and a supported browser and runtime.

Use Website URL only for authorized pages. Domain resolution and the page request leave your device. The handler requires public addresses and a valid TLS connection. It accepts a single bounded, uncompressed HTML response and does not follow redirects. A locked-down network or a JavaScript-only page may provide incomplete results.

The optional local model can give incorrect advice. Verify each suggestion against the project. Consider names in reports or prompts untrusted text. Review before sharing, applying code or changing settings. MCP snapshots continue to exist wherever copied. See [privacy](../PRIVACY.md) for storage and removal.
