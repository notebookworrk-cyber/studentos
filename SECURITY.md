# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| 3.4.x | Yes |
| < 3.4 | No |

## Reporting a Vulnerability

If you discover a security vulnerability in StudentOS, please report it responsibly:

1. **Do NOT open a public GitHub issue.**
2. Email: [open an issue](https://github.com/notebookworrk-cyber/studentos/issues) with the title **[SECURITY]** and a description of the vulnerability.
3. You should receive a response within 72 hours.

## What to include

- Description of the vulnerability
- Steps to reproduce
- Potential impact assessment
- Suggested fix (if any)

## Scope

In scope:
- Electron main process security (IPC, preload, shell.openExternal)
- AI key storage and handling
- Update system integrity
- Filesystem access controls
- Renderer sandbox escapes

Out of scope:
- Vulnerabilities in bundled third-party models (node-llama-cpp)
- Issues requiring physical access to the machine
- Social engineering attacks
- Issues in development mode only

## Security Measures

StudentOS implements the following security measures:
- Content Security Policy (CSP) enforced in production
- Context isolation + sandbox on all BrowserWindow and WebContentsView instances
- No `nodeIntegration` in any renderer process
- API keys encrypted at rest via Electron safeStorage (DPAPI on Windows)
- `shell.openExternal` restricted to http/https protocols
- Permission requests (camera, mic, geolocation) denied by default
- Local AI worker uses per-launch random auth token on localhost only
- Update feed URLs validated (HTTPS required, localhost exempt)

## Terms & Privacy

See [TERMS.md](TERMS.md) for licensing terms, the privacy statement (local-first, no telemetry), and the AI disclaimer.
