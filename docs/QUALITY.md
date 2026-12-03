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
5. Confirm the GitHub Actions release validation passes before publishing.

The current release automation creates a source release only. It does not
produce signed desktop installers.
