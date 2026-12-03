# Architecture

## Overview

Invoicer is a local-first desktop application. React renders the UI, Tauri
exposes a narrow native boundary, Rust implements application behavior, and
SQLite stores local data. Current product areas include company profile,
customers, products, invoices, invoice lines, and payments.

## Dependency direction

```text
React UI / Tauri commands / external adapters
                    ↓
             Application use cases
                    ↓
                  Domain
                    ↑
     Infrastructure (SQLite, SQLx, filesystem)
```

Dependencies point inward. The domain must not import presentation frameworks
or infrastructure details.

| Layer | Responsibility | Must not contain |
| --- | --- | --- |
| Domain | Rules, value types, invariants, and contracts. | `invoke`, SQL, JSX, process or filesystem APIs. |
| Application | Orchestrates use cases and transaction boundaries. | Widget details or framework-specific routing. |
| Infrastructure | Repositories, persistence, filesystem, and external providers. | Duplicated business rules. |
| Presentation/adapters | Accepts input, presents state, maps formats and errors. | SQL queries or complex business rules. |

## Feature boundaries

Organize code around product capabilities rather than technical layers alone.
As a feature grows, consider:

```text
<feature>/
  domain/
  application/
  infrastructure/
  presentation/
```

Do not create empty layers for trivial features. Keep responsibilities
separated even when a small feature temporarily lives in one file.

## Modeling and use cases

- Use meaningful types for concepts with rules, such as tax identifiers,
  money, invoice numbers, and tax rates.
- Validate at the input boundary and enforce invariants in the backend.
- Keep business errors semantic and map them to user-facing text at the edge.
- A use case expresses intent (for example, `IssueInvoice` or
  `RecordPayment`), not an implementation detail such as inserting a row.
- Preserve invoice snapshots. Issued invoices are immutable; corrections must
  be new linked records under a reviewed workflow.

## Evolution

Prefer incremental extraction when complexity justifies it. Avoid broad
architectural migrations without a product need. Every external integration
must follow the [security guide](SECURITY.md).
