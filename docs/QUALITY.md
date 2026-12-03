# Quality gates

Run the relevant checks before asking for review:

```sh
pnpm install --frozen-lockfile
pnpm audit
pnpm build
pnpm test
pnpm lint
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets --all-features -- -D warnings
```

## Test expectations

- Cover domain validation and persistence behavior.
- Test both success and failure/rollback paths for transaction-sensitive code.
- Test that issued invoices and their lines cannot be edited or deleted.
- Test backup/restore with invoice numbering and integrity safeguards.
- Test user-visible interaction and accessible labels for frontend changes.

## Release checklist

1. Confirm all three application version fields match.
2. Review dependency audit and all test/build/lint results.
3. Update English documentation and user-facing translations as needed.
4. Tag the exact version as `vMAJOR.MINOR.PATCH`.
5. Confirm GitHub Actions builds and publishes the expected macOS (Apple
   Silicon and Intel), Linux x64, and Windows x64 bundles and SHA-256 file.

The release workflow currently produces unsigned installers. macOS signing
and notarization and Windows code signing require certificates and secrets
that have not been configured. Verify these requirements before describing
the downloads as ready for general distribution.
