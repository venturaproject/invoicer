use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{db::AppState, error::AppError};
use sqlx::SqlitePool;

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Invoice {
    id: String,
    series: String,
    number: Option<i64>,
    customer_name_snapshot: String,
    seller_name_snapshot: String,
    seller_tax_id_snapshot: String,
    seller_address_snapshot: String,
    seller_postal_code_snapshot: String,
    seller_city_snapshot: String,
    seller_province_snapshot: String,
    seller_country_code_snapshot: String,
    seller_email_snapshot: String,
    seller_phone_snapshot: String,
    seller_logo_data_url_snapshot: String,
    customer_tax_id_snapshot: String,
    customer_address_snapshot: String,
    customer_postal_code_snapshot: String,
    customer_city_snapshot: String,
    customer_province_snapshot: String,
    customer_country_code_snapshot: String,
    customer_email_snapshot: String,
    customer_phone_snapshot: String,
    issue_date: String,
    due_date: Option<String>,
    status: String,
    issued_at: Option<String>,
    currency: String,
    total_cents: i64,
    notes: String,
    line_summaries: String,
    lines_json: String,
    paid_cents: i64,
    outstanding_cents: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InvoiceLineInput {
    description: String,
    quantity_milliunits: i64,
    unit_price_cents: i64,
    tax_rate_basis_points: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InvoiceInput {
    id: Option<String>,
    customer_id: String,
    series: String,
    issue_date: String,
    due_date: Option<String>,
    notes: String,
    lines: Vec<InvoiceLineInput>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct InvoiceDraft {
    id: String,
    customer_id: String,
    series: String,
    issue_date: String,
    due_date: Option<String>,
    notes: String,
    lines: Vec<InvoiceLine>,
}

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct InvoiceLine {
    description: String,
    quantity_milliunits: i64,
    unit_price_cents: i64,
    tax_rate_basis_points: i64,
}

#[tauri::command]
pub async fn get_invoice_draft(
    state: State<'_, AppState>,
    id: String,
) -> Result<InvoiceDraft, AppError> {
    let (customer_id, series, issue_date, due_date, notes, status): (
        String,
        String,
        String,
        Option<String>,
        String,
        String,
    ) = sqlx::query_as(
        "SELECT customer_id, series, issue_date, due_date, notes, status FROM invoices WHERE id=?",
    )
    .bind(&id)
    .fetch_one(&state.db)
    .await?;
    if status != "draft" {
        return Err(AppError::Other("Solo se pueden editar borradores.".into()));
    }
    let lines = sqlx::query_as("SELECT description, quantity_milliunits, unit_price_cents, tax_rate_basis_points FROM invoice_lines WHERE invoice_id=? ORDER BY position")
        .bind(&id).fetch_all(&state.db).await?;
    Ok(InvoiceDraft {
        id,
        customer_id,
        series,
        issue_date,
        due_date,
        notes,
        lines,
    })
}

#[tauri::command]
pub async fn list_invoices(state: State<'_, AppState>) -> Result<Vec<Invoice>, AppError> {
    Ok(sqlx::query_as(
        "SELECT i.id, i.series, i.customer_name_snapshot, i.seller_name_snapshot, i.seller_tax_id_snapshot,
          i.seller_address_snapshot, i.seller_postal_code_snapshot, i.seller_city_snapshot,
          i.seller_province_snapshot, i.seller_country_code_snapshot, i.seller_email_snapshot,
          i.seller_phone_snapshot, i.seller_logo_data_url_snapshot,
          i.customer_tax_id_snapshot, i.customer_address_snapshot,
          i.customer_postal_code_snapshot, i.customer_city_snapshot, i.customer_province_snapshot,
          i.customer_country_code_snapshot, i.customer_email_snapshot, i.customer_phone_snapshot,
            i.issue_date, i.due_date, i.status, i.issued_at, i.number, i.currency, i.notes,
           COALESCE(GROUP_CONCAT(l.description, ', '), '') AS line_summaries,
           COALESCE(json_group_array(json_object(
             'description', l.description,
             'quantityMilliunits', l.quantity_milliunits,
             'unitPriceCents', l.unit_price_cents,
             'taxRateBasisPoints', l.tax_rate_basis_points
           )) FILTER (WHERE l.id IS NOT NULL), '[]') AS lines_json,
           COALESCE(SUM(CAST(ROUND(l.quantity_milliunits * l.unit_price_cents / 1000.0 *
             (1 + l.tax_rate_basis_points / 10000.0)) AS INTEGER)), 0) AS total_cents,
           COALESCE((SELECT SUM(p.amount_cents) FROM payments p WHERE p.invoice_id=i.id), 0) AS paid_cents,
           MAX(COALESCE(SUM(CAST(ROUND(l.quantity_milliunits * l.unit_price_cents / 1000.0 *
             (1 + l.tax_rate_basis_points / 10000.0)) AS INTEGER)), 0) -
             COALESCE((SELECT SUM(p.amount_cents) FROM payments p WHERE p.invoice_id=i.id), 0), 0) AS outstanding_cents
         FROM invoices i LEFT JOIN invoice_lines l ON l.invoice_id=i.id
         GROUP BY i.id ORDER BY i.issue_date DESC, i.created_at DESC",
    )
    .fetch_all(&state.db)
    .await?)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PaymentInput {
    invoice_id: String,
    amount_cents: i64,
    paid_at: String,
    method: String,
    notes: String,
}

#[tauri::command]
pub async fn add_invoice_payment(
    state: State<'_, AppState>,
    input: PaymentInput,
) -> Result<(), AppError> {
    if input.amount_cents <= 0 || input.paid_at.trim().is_empty() {
        return Err(AppError::Other(
            "Indica un importe y una fecha de cobro válidos.".into(),
        ));
    }
    let mut tx = state.db.begin().await?;
    let invoice: Option<(String, i64, i64)> = sqlx::query_as(
        "SELECT i.status,
          COALESCE(SUM(CAST(ROUND(l.quantity_milliunits * l.unit_price_cents / 1000.0 *
            (1 + l.tax_rate_basis_points / 10000.0)) AS INTEGER)), 0),
          COALESCE((SELECT SUM(amount_cents) FROM payments WHERE invoice_id=i.id), 0)
         FROM invoices i LEFT JOIN invoice_lines l ON l.invoice_id=i.id
         WHERE i.id=? GROUP BY i.id",
    )
    .bind(&input.invoice_id)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((status, total, paid)) = invoice else {
        return Err(AppError::Other("No se encontró la factura.".into()));
    };
    if !matches!(status.as_str(), "issued" | "rectified") {
        return Err(AppError::Other(
            "Solo se pueden registrar cobros en facturas emitidas.".into(),
        ));
    }
    if input.amount_cents > total - paid {
        return Err(AppError::Other(
            "El importe supera el saldo pendiente.".into(),
        ));
    }
    sqlx::query("INSERT INTO payments (id, invoice_id, amount_cents, paid_at, method, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))")
        .bind(uuid::Uuid::new_v4().to_string()).bind(input.invoice_id).bind(input.amount_cents)
        .bind(input.paid_at).bind(input.method.trim()).bind(input.notes.trim())
        .execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IssuedInvoiceNumber {
    series: String,
    number: i64,
}

#[tauri::command]
pub async fn issue_invoice(
    state: State<'_, AppState>,
    id: String,
) -> Result<IssuedInvoiceNumber, AppError> {
    issue_draft(&state.db, id).await
}

async fn issue_draft(pool: &SqlitePool, id: String) -> Result<IssuedInvoiceNumber, AppError> {
    let mut tx = pool.begin().await?;
    let draft: Option<(String, String, String, String, i64, i64)> = sqlx::query_as(
        "SELECT i.series, i.status, i.seller_name_snapshot, i.customer_name_snapshot,
                i.snapshot_version, COUNT(l.id)
         FROM invoices i LEFT JOIN invoice_lines l ON l.invoice_id=i.id
         WHERE i.id=? GROUP BY i.id",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((series, status, seller_name, customer_name, snapshot_version, line_count)) = draft
    else {
        return Err(AppError::Other("No se encontró el borrador.".into()));
    };
    if status != "draft" {
        return Err(AppError::Other(
            "Solo se pueden emitir borradores. La factura ya tiene un estado definitivo.".into(),
        ));
    }
    if snapshot_version == 0 || seller_name.trim().is_empty() || customer_name.trim().is_empty() {
        return Err(AppError::Other(
            "Completa los datos de empresa y cliente antes de emitir.".into(),
        ));
    }
    if line_count == 0 {
        return Err(AppError::Other(
            "Añade al menos una línea antes de emitir.".into(),
        ));
    }
    let series = series.trim().to_uppercase();
    if series.is_empty() || series.len() > 10 {
        return Err(AppError::Other(
            "La serie debe tener entre 1 y 10 caracteres.".into(),
        ));
    }
    if series == "R" {
        return Err(AppError::Other(
            "La serie R se reserva para rectificativas; ese flujo aún no está disponible.".into(),
        ));
    }

    let (number,): (i64,) = sqlx::query_as(
        "INSERT INTO invoice_sequences (series, last_number) VALUES (?, 1)
         ON CONFLICT(series) DO UPDATE SET last_number=invoice_sequences.last_number + 1
         RETURNING last_number",
    )
    .bind(&series)
    .fetch_one(&mut *tx)
    .await?;
    let updated = sqlx::query(
        "UPDATE invoices
         SET series=?, number=?, status='issued', issued_at=datetime('now'), updated_at=datetime('now')
         WHERE id=? AND status='draft' AND number IS NULL",
    )
    .bind(&series)
    .bind(number)
    .bind(&id)
    .execute(&mut *tx)
    .await?;
    if updated.rows_affected() != 1 {
        return Err(AppError::Other(
            "El borrador cambió mientras se emitía. No se asignó un número.".into(),
        ));
    }
    tx.commit().await?;
    Ok(IssuedInvoiceNumber { series, number })
}

#[tauri::command]
pub async fn create_invoice_draft(
    state: State<'_, AppState>,
    input: InvoiceInput,
) -> Result<String, AppError> {
    if let Some(id) = input.id.clone() {
        update_draft(&state.db, id.clone(), input).await?;
        Ok(id)
    } else {
        create_draft(&state.db, input).await
    }
}

async fn update_draft(pool: &SqlitePool, id: String, input: InvoiceInput) -> Result<(), AppError> {
    validate_invoice_input(&input)?;
    let mut tx = pool.begin().await?;
    let status: Option<(String,)> = sqlx::query_as("SELECT status FROM invoices WHERE id=?")
        .bind(&id)
        .fetch_optional(&mut *tx)
        .await?;
    if status.as_ref().map(|row| row.0.as_str()) != Some("draft") {
        return Err(AppError::Other(
            "Solo se pueden modificar borradores.".into(),
        ));
    }
    let customer: (String, String, String, String, String, String, String, String, String) =
        sqlx::query_as("SELECT legal_name, tax_id, address, postal_code, city, province, country_code, email, phone FROM customers WHERE id=?")
            .bind(&input.customer_id).fetch_one(&mut *tx).await?;
    let seller: (String, String, String, String, String, String, String, String, String, String) =
        sqlx::query_as("SELECT legal_name, tax_id, address, postal_code, city, province, country_code, email, phone, logo_data_url FROM company_profile WHERE id='default'")
            .fetch_optional(&mut *tx).await?.unwrap_or_default();
    sqlx::query(
        "UPDATE invoices SET customer_id=?, seller_name_snapshot=?, seller_tax_id_snapshot=?, seller_address_snapshot=?,
         seller_postal_code_snapshot=?, seller_city_snapshot=?, seller_province_snapshot=?, seller_country_code_snapshot=?,
         seller_email_snapshot=?, seller_phone_snapshot=?, seller_logo_data_url_snapshot=?, customer_name_snapshot=?,
         customer_tax_id_snapshot=?, customer_address_snapshot=?, customer_postal_code_snapshot=?, customer_city_snapshot=?,
         customer_province_snapshot=?, customer_country_code_snapshot=?, customer_email_snapshot=?, customer_phone_snapshot=?,
         series=?, issue_date=?, due_date=?, notes=?, snapshot_version=1, updated_at=datetime('now') WHERE id=?",
    ).bind(&input.customer_id)
        .bind(seller.0).bind(seller.1).bind(seller.2).bind(seller.3).bind(seller.4).bind(seller.5).bind(seller.6).bind(seller.7).bind(seller.8).bind(seller.9)
        .bind(customer.0).bind(customer.1).bind(customer.2).bind(customer.3).bind(customer.4).bind(customer.5).bind(customer.6).bind(customer.7).bind(customer.8)
        .bind(input.series.trim().to_uppercase()).bind(&input.issue_date).bind(&input.due_date).bind(&input.notes).bind(&id)
        .execute(&mut *tx).await?;
    sqlx::query("DELETE FROM invoice_lines WHERE invoice_id=?")
        .bind(&id)
        .execute(&mut *tx)
        .await?;
    insert_lines(&mut tx, &id, &input.lines).await?;
    tx.commit().await?;
    Ok(())
}

async fn create_draft(pool: &SqlitePool, input: InvoiceInput) -> Result<String, AppError> {
    validate_invoice_input(&input)?;
    let id = uuid::Uuid::new_v4().to_string();
    let mut tx = pool.begin().await?;
    let customer: (String, String, String, String, String, String, String, String, String) =
        sqlx::query_as("SELECT legal_name, tax_id, address, postal_code, city, province, country_code, email, phone FROM customers WHERE id=?")
            .bind(&input.customer_id)
            .fetch_one(&mut *tx)
            .await?;
    let seller: (String, String, String, String, String, String, String, String, String, String) = sqlx::query_as(
        "SELECT legal_name, tax_id, address, postal_code, city, province, country_code, email, phone, logo_data_url FROM company_profile WHERE id='default'",
    )
    .fetch_optional(&mut *tx)
    .await?
    .unwrap_or_default();
    sqlx::query(
        "INSERT INTO invoices (
          id, customer_id, seller_name_snapshot, seller_tax_id_snapshot, seller_address_snapshot,
          seller_postal_code_snapshot, seller_city_snapshot, seller_province_snapshot,
          seller_country_code_snapshot, seller_email_snapshot, seller_phone_snapshot, seller_logo_data_url_snapshot,
          customer_name_snapshot, customer_tax_id_snapshot, customer_address_snapshot,
          customer_postal_code_snapshot, customer_city_snapshot, customer_province_snapshot,
          customer_country_code_snapshot, customer_email_snapshot, customer_phone_snapshot,
          series, status, issue_date, due_date, notes, snapshot_version, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, 1, datetime('now'), datetime('now'))",
    ).bind(&id).bind(&input.customer_id)
        .bind(seller.0).bind(seller.1).bind(seller.2).bind(seller.3).bind(seller.4)
        .bind(seller.5).bind(seller.6).bind(seller.7).bind(seller.8).bind(seller.9)
        .bind(customer.0).bind(customer.1).bind(customer.2).bind(customer.3)
        .bind(customer.4).bind(customer.5).bind(customer.6).bind(customer.7).bind(customer.8)
        .bind(input.series.trim().to_uppercase()).bind(&input.issue_date).bind(&input.due_date).bind(&input.notes)
        .execute(&mut *tx).await?;
    insert_lines(&mut tx, &id, &input.lines).await?;
    tx.commit().await?;
    Ok(id)
}

fn validate_invoice_input(input: &InvoiceInput) -> Result<(), AppError> {
    if input.customer_id.trim().is_empty()
        || input.issue_date.trim().is_empty()
        || input.lines.is_empty()
    {
        return Err(AppError::Other(
            "Indica cliente, fecha y al menos una línea.".into(),
        ));
    }
    for line in &input.lines {
        if line.description.trim().is_empty()
            || line.quantity_milliunits <= 0
            || line.unit_price_cents < 0
            || !(0..=10000).contains(&line.tax_rate_basis_points)
        {
            return Err(AppError::Other(
                "Una línea de factura contiene datos no válidos.".into(),
            ));
        }
    }
    Ok(())
}

async fn insert_lines(
    tx: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    invoice_id: &str,
    lines: &[InvoiceLineInput],
) -> Result<(), AppError> {
    for (position, line) in lines.iter().enumerate() {
        sqlx::query("INSERT INTO invoice_lines (id, invoice_id, position, description, quantity_milliunits, unit_price_cents, tax_rate_basis_points) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .bind(uuid::Uuid::new_v4().to_string()).bind(invoice_id).bind(position as i64)
            .bind(line.description.trim()).bind(line.quantity_milliunits).bind(line.unit_price_cents)
            .bind(line.tax_rate_basis_points).execute(&mut **tx).await?;
    }
    Ok(())
}

#[tauri::command]
pub async fn delete_invoice_draft(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    let mut tx = state.db.begin().await?;
    let status: Option<(String,)> = sqlx::query_as("SELECT status FROM invoices WHERE id=?")
        .bind(&id)
        .fetch_optional(&mut *tx)
        .await?;
    if status.as_ref().map(|s| s.0.as_str()) != Some("draft") {
        return Err(AppError::Other(
            "Solo se pueden eliminar borradores.".into(),
        ));
    }
    sqlx::query("DELETE FROM invoice_lines WHERE invoice_id=?")
        .bind(&id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM invoices WHERE id=?")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{create_draft, issue_draft, update_draft, InvoiceInput, InvoiceLineInput};
    use crate::db::test_pool;

    #[tokio::test]
    async fn invoice_creation_keeps_company_customer_and_logo_snapshots() {
        let pool = test_pool().await;
        sqlx::query(
            "INSERT INTO company_profile
             (id, legal_name, tax_id, address, postal_code, city, province, country_code, email, phone, logo_data_url, created_at, updated_at)
             VALUES ('default', 'Empresa Antes', 'B00000000', 'Calle Empresa', '28000', 'Madrid', 'Madrid', 'ES', 'empresa@example.com', '600000000', 'data:image/png;base64,LOGO', datetime('now'), datetime('now'))",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query(
            "INSERT INTO customers
             (id, legal_name, tax_id, address, postal_code, city, province, country_code, email, phone, created_at, updated_at)
             VALUES ('customer-1', 'Cliente Antes', 'C00000000', 'Calle Cliente', '08000', 'Barcelona', 'Barcelona', 'ES', 'cliente@example.com', '611111111', datetime('now'), datetime('now'))",
        )
        .execute(&pool)
        .await
        .unwrap();

        let id = create_draft(
            &pool,
            InvoiceInput {
                id: None,
                customer_id: "customer-1".into(),
                series: "F".into(),
                issue_date: "2026-12-03".into(),
                due_date: None,
                notes: String::new(),
                lines: vec![InvoiceLineInput {
                    description: "Servicio original".into(),
                    quantity_milliunits: 1000,
                    unit_price_cents: 5000,
                    tax_rate_basis_points: 2100,
                }],
            },
        )
        .await
        .unwrap();

        sqlx::query("UPDATE company_profile SET legal_name='Empresa Después', logo_data_url='' WHERE id='default'")
            .execute(&pool).await.unwrap();
        sqlx::query("UPDATE customers SET legal_name='Cliente Después' WHERE id='customer-1'")
            .execute(&pool)
            .await
            .unwrap();

        let snapshot: (String, String, String, String, i64) = sqlx::query_as(
            "SELECT seller_name_snapshot, seller_logo_data_url_snapshot,
                    customer_name_snapshot, customer_email_snapshot, snapshot_version
             FROM invoices WHERE id=?",
        )
        .bind(id)
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!(snapshot.0, "Empresa Antes");
        assert_eq!(snapshot.1, "data:image/png;base64,LOGO");
        assert_eq!(snapshot.2, "Cliente Antes");
        assert_eq!(snapshot.3, "cliente@example.com");
        assert_eq!(snapshot.4, 1);
    }

    #[tokio::test]
    async fn draft_can_be_updated_with_multiple_lines() {
        let pool = test_pool().await;
        sqlx::query("INSERT INTO customers (id, legal_name, created_at, updated_at) VALUES ('customer-1', 'Cliente', datetime('now'), datetime('now'))")
            .execute(&pool).await.unwrap();
        let id = create_draft(
            &pool,
            InvoiceInput {
                id: None,
                customer_id: "customer-1".into(),
                series: "F".into(),
                issue_date: "2026-12-03".into(),
                due_date: None,
                notes: String::new(),
                lines: vec![InvoiceLineInput {
                    description: "Servicio 1".into(),
                    quantity_milliunits: 1000,
                    unit_price_cents: 5000,
                    tax_rate_basis_points: 2100,
                }],
            },
        )
        .await
        .unwrap();
        update_draft(
            &pool,
            id.clone(),
            InvoiceInput {
                id: Some(id.clone()),
                customer_id: "customer-1".into(),
                series: "F".into(),
                issue_date: "2026-12-04".into(),
                due_date: Some("2027-01-03".into()),
                notes: "Actualizada".into(),
                lines: vec![
                    InvoiceLineInput {
                        description: "Servicio 1".into(),
                        quantity_milliunits: 2000,
                        unit_price_cents: 5000,
                        tax_rate_basis_points: 2100,
                    },
                    InvoiceLineInput {
                        description: "Servicio 2".into(),
                        quantity_milliunits: 1000,
                        unit_price_cents: 3000,
                        tax_rate_basis_points: 1000,
                    },
                ],
            },
        )
        .await
        .unwrap();
        let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM invoice_lines WHERE invoice_id=?")
            .bind(id)
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count.0, 2);
    }

    #[tokio::test]
    async fn issuing_allocates_persistent_correlative_numbers_per_series_once() {
        let pool = test_pool().await;
        sqlx::query("INSERT INTO company_profile (id, legal_name, created_at, updated_at) VALUES ('default', 'Empresa', datetime('now'), datetime('now'))")
            .execute(&pool).await.unwrap();
        sqlx::query("INSERT INTO customers (id, legal_name, created_at, updated_at) VALUES ('customer-1', 'Cliente', datetime('now'), datetime('now'))")
            .execute(&pool).await.unwrap();

        let make_draft = |series: &str| InvoiceInput {
            id: None,
            customer_id: "customer-1".into(),
            series: series.into(),
            issue_date: "2026-12-03".into(),
            due_date: None,
            notes: String::new(),
            lines: vec![InvoiceLineInput {
                description: "Servicio".into(),
                quantity_milliunits: 1000,
                unit_price_cents: 5000,
                tax_rate_basis_points: 2100,
            }],
        };
        let f1 = create_draft(&pool, make_draft("f")).await.unwrap();
        let other_series_1 = create_draft(&pool, make_draft("X")).await.unwrap();
        let f2 = create_draft(&pool, make_draft("F")).await.unwrap();

        assert_eq!(issue_draft(&pool, f1.clone()).await.unwrap().number, 1);
        let other_series_number = issue_draft(&pool, other_series_1).await.unwrap();
        assert_eq!(other_series_number.series, "X");
        assert_eq!(other_series_number.number, 1);
        assert_eq!(issue_draft(&pool, f2).await.unwrap().number, 2);
        assert!(issue_draft(&pool, f1.clone()).await.is_err());

        let invoice: (String, i64, String, Option<String>) =
            sqlx::query_as("SELECT series, number, status, issued_at FROM invoices WHERE id=?")
                .bind(f1)
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(invoice.0, "F");
        assert_eq!(invoice.1, 1);
        assert_eq!(invoice.2, "issued");
        assert!(invoice.3.is_some());
    }

    #[tokio::test]
    async fn failed_prevalidation_does_not_consume_a_number() {
        let pool = test_pool().await;
        sqlx::query("INSERT INTO customers (id, legal_name, created_at, updated_at) VALUES ('customer-1', 'Cliente', datetime('now'), datetime('now'))")
            .execute(&pool).await.unwrap();
        let id = create_draft(
            &pool,
            InvoiceInput {
                id: None,
                customer_id: "customer-1".into(),
                series: "F".into(),
                issue_date: "2026-12-03".into(),
                due_date: None,
                notes: String::new(),
                lines: vec![InvoiceLineInput {
                    description: "Servicio".into(),
                    quantity_milliunits: 1000,
                    unit_price_cents: 5000,
                    tax_rate_basis_points: 2100,
                }],
            },
        )
        .await
        .unwrap();
        assert!(issue_draft(&pool, id).await.is_err());

        let sequences: (i64,) =
            sqlx::query_as("SELECT COUNT(*) FROM invoice_sequences WHERE series='F'")
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(sequences.0, 0);
    }
}
