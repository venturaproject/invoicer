# Backend conventions

## Tauri commands

- Commands are adapters: parse and validate requests, delegate to application
  behavior, and return typed results.
- Do not put SQL or substantial business logic in commands.
- Keep command names, arguments, and serialized response types explicit.
- Register commands in `src-tauri/src/lib.rs`.

## Persistence

- Use SQLx with SQLite and bind parameters for values.
- Keep schema creation and migrations safe to rerun.
- Put multi-record business operations in a transaction.
- Use constraints and indexes to reinforce backend validation.
- Do not treat SQLite triggers as tamper-proof security; a device owner can
  modify the database.
- Preserve snapshots on issued invoices and include new tables in backup,
  restore, and compatibility checks.

## Errors and external systems

- Return typed application errors; do not leak SQL details, paths, credentials,
  or full process output to the UI.
- Keep network and filesystem operations behind infrastructure adapters.
- Bound resource use, validate paths, and handle cancellation/timeouts where
  relevant.
- Do not add AEAT transmission or claim fiscal compliance until the work in
  [SIF / VERI*FACTU readiness](VERIFACTU.md) is complete and reviewed.

## Rust checks

```sh
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --all-features -- -D warnings
```
