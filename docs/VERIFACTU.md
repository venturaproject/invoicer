# SIF / VERI*FACTU readiness

## Purpose and current limitations

This document tracks technical preparation for Spain's invoicing computer
systems (SIF) and a possible future VERI*FACTU mode.

**Invoicer is not declared or certified as compliant SIF software or
VERI*FACTU.** The current local issue action is a development/preparation step:
it does not transmit records to AEAT, produce an official verification QR code,
or make invoices verifiable through AEAT.

The app uses local SQLite. Any future AEAT transmission requires connectivity
and must follow the official specifications and failure/recovery rules in force
at implementation time. Do not promise legally valid offline issuance.

## Implemented safeguards

- Draft invoices remain editable and deletable.
- Explicit local issue assigns the next persisted number for the selected
  series in a SQLite transaction and displays it in the list and PDF.
- Sequence records are stored per series and are initialized from existing
  invoice numbers.
- SQLite blocks updates/deletes of non-draft invoices and changes to their
  lines.
- Company/customer details are stored as invoice snapshots.
- Rectification is expected to create a new linked document, not edit or reopen
  an issued invoice.
- UI and PDF identify local issue as a test step, not AEAT submission or
  VERI*FACTU compliance.

These are integrity safeguards, not cryptographic tamper-proofing. A person
with access to the device or SQLite file can modify the database or disable
constraints.

## Design principles

1. Drafting and issuing are distinct states. Only the backend performs the
   transition.
2. Issuing must freeze a complete, versioned snapshot: issuer, recipient,
   lines, amounts, declared taxes, series/number, dates, currency, and any
   rectification link.
3. Issued documents must not be edited or deleted. Corrections, cancellations,
   and rectifications require new records under the reviewed legal workflow.
   Payments remain separate events.
4. Changes to company settings or footer preferences must not rewrite a
   historical issue or its representation.
5. Do not invent fiscal rules. Numbering, rounding, dates, exemptions,
   surcharges, and document types require product decisions and professional
   review.
6. VERI*FACTU transmission and a non-transmission SIF mode have different
   requirements; do not conflate or simulate them.

## Target architecture

### Persistence and records

- Keep SQLite as operational local storage.
- Implement a separate, append-only, versioned record for applicable issue and
  cancellation events.
- Store canonical content, its hash, previous hash, timezone-aware timestamp,
  and validation/transmission outcomes.
- Keep document creation, numbering, and record creation within a coherent
  transaction.
- Ensure preferences, restore operations, and UI errors cannot silently alter
  closed records.
- Verify backup integrity before resuming work after restore.

SQL constraints are defense in depth, not a substitute for the exact
cryptographic requirements of the selected mode.

### AEAT integration

If VERI*FACTU is selected:

- Isolate the AEAT client in a Rust adapter, outside the domain and React UI.
- Follow the official schemas, services, certificates, responses, and retry
  rules current at implementation.
- Record every attempt and response without duplicating logical records.
- Define and test behavior for network loss, rejection, service unavailability,
  and recovery using official test environments.
- Protect certificates and credentials using OS facilities; exclude them from
  backups and logs.

No live transmission should be enabled before credentials, environments,
operations, recovery, and user consent are defined and approved.

### UI and PDFs

- Keep issue separate from saving a draft and require explicit confirmation.
- Show the actual transmission state and errors.
- Do not use “VERI*FACTU” or “verifiable invoice” as decorative or premature
  labels.
- Add QR codes and legal legends only when required by the selected mode and
  current official specifications.
- Do not expose edit/delete actions for issued invoices.
- At issue time, snapshot configurable footer activation/content or preserve
  the final PDF. Draft PDFs may use current preferences.

## Work phases

### Phase 0 — Preparation (current)

- Database safeguards for non-draft records.
- Document limits, decisions, and official sources.
- Keep the product in draft/demo/local-test mode, without transmission or
  compliance claims.

### Phase 1 — Functional and fiscal requirements

- Confirm supported users and operations.
- Agree series, numbering, dates, rounding, and document types with tax
  professionals.
- Select a mode (VERI*FACTU or non-transmission SIF) and connectivity policy.
- Review required responsible declarations and distributed documentation.

### Phase 2 — Issue model

- Specify and version issue/cancellation records and events.
- Agree transaction, numbering, and retention behavior.
- Test immutability, ordering, hashes, retries, and recovery.

### Phase 3 — Official integration

- Implement formats, hashes, signatures where required, QR, and communication
  against current AEAT documentation.
- Test responses, errors, and connectivity scenarios in the official
  environment.

### Phase 4 — Review and distribution

- Complete independent legal/technical review and required declarations.
- Test installation, updates, backups, restore, and support.
- Only then enable fiscal issue for users and describe the actual release scope.

## Open decisions

- Initial mode and whether both modes will be supported.
- Taxpayer type and supported operations.
- Fiscal review of the proposed series below before enabling a distributed
  issue workflow.
- Complete/simplified invoice and correction/cancellation rules.
- Offline behavior and local queue policy.
- Certificate custody, backup, and technical support.
- Applicable legal timelines, subject to official updates and validation.

## Local numbering behavior

Numbering is assigned when the user confirms issue, never when creating a
draft. Drafts may carry a proposed series but do not reserve a number.

The implementation must:

1. Validate required data before reserving a number.
2. In one SQLite transaction, verify the record is still a draft, obtain the
   next persisted number, store number and snapshots, change status, and create
   the issue/outbox record. `UNIQUE(series, number)` should be the final
   collision safeguard.
3. Commit or roll back all changes together.
4. Never release or reuse an issued number after commit, even if AEAT
   transmission fails. Retry the same logical record; cancellation or
   rectification follows the applicable procedure and links to the original.
5. Never calculate the next number in React, `localStorage`, or the visible
   invoice list. SQLite owns the sequence and serializes concurrent allocation.

The initial proposal pending tax review is:

- `F`: ordinary invoices, continuous persistent sequence.
- `R`: separate continuous persistent sequence for rectifying invoices.
- No automatic yearly reset or implicit year in the series.

This proposal is not final tax advice or validation. Ordinary local issue
normalizes a draft's series to uppercase and assigns a per-series number. The
`R` series is reserved and blocked until the rectification workflow exists.

The local transaction and sequence are implemented. The versioned fiscal
record, transmission outbox, AEAT response/retry handling, and rectification
workflow are not implemented. SQL immutability does not replace them.

## Official sources to recheck

- [Royal Decree 1007/2023 (BOE), consolidated text](https://www.boe.es/buscar/act.php?id=BOE-A-2023-24840)
- [Royal Decree 1619/2012 (BOE), invoicing regulation](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696)
- [Royal Decree-law 43/2026 (BOE)](https://www.boe.es/buscar/doc.php?id=BOE-A-2026-24701), which amended the adaptation calendar by linking it to B2B e-invoicing deadlines.
- [AEAT technical documentation for SIF and VERI*FACTU developers](https://www.agenciatributaria.es/AEAT.desarrolladores/Desarrolladores/_menu_/Documentacion/Sistemas_Informaticos_de_Facturacion_y_Sistemas_VERI_FACTU/Sistemas_Informaticos_de_Facturacion_y_Sistemas_VERI_FACTU.html)

Technical requirements may change independently of this document. Before each
subsequent phase, recheck current BOE and AEAT material and record the date,
version, and decisions made.
