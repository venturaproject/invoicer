![Invoicer — local-first invoicing for freelancers and small businesses](docs/header.png)

# Invoicer

> A local-first invoicing desktop app for freelancers and small businesses.

Invoicer is built with Tauri 2, React, TypeScript, Rust, and SQLite. The user
interface currently targets Spanish-language workflows. **The current local
issue flow is preparatory only: Invoicer is not certified or declared compliant
with Spanish invoicing regulations or VERI*FACTU, and it does not transmit
records to the Spanish Tax Agency (AEAT).**

The header image is a product concept illustration; figures and interface
elements shown there are illustrative and may not reflect the current app.

## Contents

- [Project status](#project-status)
- [Features](#features)
- [Technology](#technology)
- [Getting started](#getting-started)
- [Development commands](#development-commands)
- [Versioning and releases](#versioning-and-releases)
- [Documentation](#documentation)
- [Data and privacy](#data-and-privacy)
- [Legal and tax scope](#legal-and-tax-scope)
- [Contributing](#contributing)
- [License](#license)

## Project status

Invoicer is under active development. It stores business data locally and
supports customers, products, invoice drafts, local numbering, payments, PDF
exports, and backup/restore. Do not use the local issue action as a substitute
for a legally valid invoicing system.

## Features

- Local SQLite storage through the Rust/Tauri backend.
- Company and customer snapshots on invoices.
- Editable drafts and explicit local issue action.
- Per-series persistent numbering and post-issue immutability safeguards.
- Invoice PDF preview/export and payment tracking.
- Local backup and restore.

The `R` series is reserved for a future rectification workflow and is currently
blocked from ordinary issue. See [the tax-readiness notes](docs/VERIFACTU.md)
for implemented safeguards, assumptions, and outstanding work.

## Technology

| Area | Stack |
| --- | --- |
| Desktop shell | Tauri 2 |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Backend | Rust, SQLx, SQLite |
| Checks | Vitest, Testing Library, Oxlint, Cargo |
| Package manager | pnpm |

## Getting started

### Prerequisites

- Node.js 22 or newer and pnpm 10.
- Rust stable and the platform prerequisites required by Tauri 2.

See the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/) for
OS-specific dependencies.

### Run the desktop app

```sh
pnpm install --frozen-lockfile
pnpm tauri dev
```

For frontend-only work:

```sh
pnpm dev
```

## Development commands

```sh
pnpm build       # TypeScript checks and production frontend build
pnpm test        # Frontend tests
pnpm lint        # Oxlint
pnpm lint:rust   # Rust Clippy
pnpm audit       # Dependency vulnerability audit
cargo test --manifest-path src-tauri/Cargo.toml
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
```

## Versioning and releases

Invoicer follows [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`).
The version in the root `package.json`, `src-tauri/Cargo.toml`, and
`src-tauri/tauri.conf.json` must stay identical.

1. Update all three version fields and commit the change.
2. Push a tag matching the version, for example `v0.2.0`.
3. The release workflow checks that the tag and all package versions match,
   builds macOS (Apple Silicon and Intel), Linux (x64), and Windows (x64)
   installers, generates SHA-256 checksums, and publishes them with generated
   release notes.

Release assets are currently **unsigned and not notarized**. macOS may block
the app by default, and Windows SmartScreen may show a warning. A user must
manually bypass these warnings to run the installers. Do not treat these
packages as trusted production distribution until signing and notarization are
configured and verified. Linux packages are unsigned as well.

## Documentation

All repository documentation is maintained in English. The app interface may
still be localized independently.

- [Documentation index](docs/README.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Frontend conventions](docs/FRONTEND.md)
- [Backend conventions](docs/BACKEND.md)
- [Security](docs/SECURITY.md)
- [Quality checks](docs/QUALITY.md)
- [SIF / VERI*FACTU readiness](docs/VERIFACTU.md)
- [Project website source](docs/site/index.html)

## Data and privacy

Business records are stored in the local application database. Backups contain
business data and should be handled as sensitive files. SQL constraints and
local storage are integrity measures, not protection against someone who has
access to the device or database file. Review [the security guide](docs/SECURITY.md).

## Legal and tax scope

Invoicer is not currently certified or declared compliant as invoicing
management software, and it must not be represented as VERI*FACTU-compliant.
It does not generate an official verification QR code or send records to AEAT.
Any future fiscal issue workflow is gated on official requirements and
independent professional review. See [the detailed status and plan](docs/VERIFACTU.md).

## Contributing

Keep changes focused, add tests proportional to risk, and run the applicable
checks from [the quality guide](docs/QUALITY.md). Architecture, frontend,
backend, and security conventions are documented in the links above.

## License

Invoicer is licensed under the **GNU Affero General Public License v3.0
(AGPL-3.0)**. See [`LICENSE`](LICENSE) for the complete license text.
