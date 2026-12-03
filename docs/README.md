# Documentation

This documentation is written in English. The application UI may be localized
separately; English documentation is the repository convention.

## Guides

| Guide | Use it when |
| --- | --- |
| [Architecture](ARCHITECTURE.md) | Adding a feature, domain model, or integration. |
| [Frontend](FRONTEND.md) | Changing React, TypeScript, styling, routes, or UI state. |
| [Backend](BACKEND.md) | Changing Rust, Tauri commands, SQLite, backups, or filesystem access. |
| [Security](SECURITY.md) | Adding APIs, providers, credentials, networking, or permissions. |
| [Quality](QUALITY.md) | Preparing a change, pull request, or release. |
| [SIF / VERI*FACTU readiness](VERIFACTU.md) | Working on invoice issue, fiscal records, or AEAT integration. |
| [Project website](site/index.html) | Source for the GitHub Pages overview. |

## Non-negotiable boundaries

1. Keep domain rules independent of React, Tauri, SQLx, SQLite, HTTP, and the filesystem.
2. Keep Tauri commands thin: validate input, delegate, and map errors.
3. Treat frontend input, local storage, imported files, and backup files as untrusted.
4. Preserve historical invoice snapshots and never mutate issued invoices.
5. Do not claim tax compliance or enable AEAT transmission without completed
   implementation, current official requirements, and independent review.
6. Add tests proportional to risk and pass the checks in [Quality](QUALITY.md).
