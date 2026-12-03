# Security

Invoicer is a desktop application that handles business and customer
information. Local storage reduces reliance on a hosted service; it does not
make data inherently secure or protect it from someone with access to the
device.

## Data handling

- Treat the SQLite database and backups as sensitive business data.
- Do not log tax identifiers, addresses, contact data, invoice contents, or
  credentials unnecessarily.
- Never include secrets in frontend bundles, source control, or exported
  backups.
- Use the operating system's secure storage for future credentials or
  certificates; do not use `localStorage`.
- Explain that file-level access and direct database edits are outside the
  protection offered by application-level constraints.

## Input and persistence

- Treat UI input, imported spreadsheets, backup archives, and database contents
  as untrusted.
- Validate in Rust even when the UI validates for convenience.
- Bind SQL values; avoid building SQL from user-controlled strings.
- Validate archive paths and reject traversal or unexpected entries.
- Keep restore operations transactional and verify integrity/compatibility
  before replacing current data.

## Network and permissions

- The current invoice issue flow does not contact AEAT.
- Review every new URL, network client, Tauri capability, filesystem scope, and
  CSP change.
- Restrict origins and protocols to the minimum needed.
- Do not enable external transmission without an explicit product and security
  review, documented failure/retry behavior, and tests.

## Reporting

Do not publish sensitive database files, screenshots, logs, or personal
information in bug reports. Include a minimal reproduction and redact customer
data.
