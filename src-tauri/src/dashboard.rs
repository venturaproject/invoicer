use serde::Serialize;
use sqlx::SqlitePool;
use tauri::State;

use crate::{db::AppState, error::AppError};

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct MonthlyMetric {
    month: String,
    billed_cents: i64,
    outstanding_cents: i64,
    drafts_cents: i64,
    customers_count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardMetrics {
    billed_cents: i64,
    outstanding_cents: i64,
    drafts_cents: i64,
    drafts_count: i64,
    customers_count: i64,
    months: Vec<MonthlyMetric>,
}

#[tauri::command]
pub async fn get_dashboard_metrics(
    state: State<'_, AppState>,
) -> Result<DashboardMetrics, AppError> {
    load_dashboard_metrics(&state.db).await
}

async fn load_dashboard_metrics(db: &SqlitePool) -> Result<DashboardMetrics, AppError> {
    let months: Vec<MonthlyMetric> = sqlx::query_as(
        "WITH RECURSIVE months(n, month) AS (
           SELECT 5, strftime('%Y-%m', date('now', 'start of month', '-5 months'))
           UNION ALL SELECT n - 1, strftime('%Y-%m', date(month || '-01', '+1 month'))
           FROM months WHERE n > 0
         ), line_totals AS (
           SELECT invoice_id,
             SUM(CAST(ROUND(quantity_milliunits * unit_price_cents / 1000.0 *
               (1 + tax_rate_basis_points / 10000.0)) AS INTEGER)) AS total_cents
           FROM invoice_lines GROUP BY invoice_id
         ), payment_totals AS (
           SELECT invoice_id, SUM(amount_cents) AS paid_cents
           FROM payments GROUP BY invoice_id
         )
         SELECT m.month,
           COALESCE(SUM(CASE WHEN i.status IN ('issued', 'rectified') THEN COALESCE(t.total_cents, 0) ELSE 0 END), 0) AS billed_cents,
           COALESCE(SUM(CASE WHEN i.status IN ('issued', 'rectified')
             THEN MAX(COALESCE(t.total_cents, 0) - COALESCE(p.paid_cents, 0), 0) ELSE 0 END), 0) AS outstanding_cents,
           COALESCE(SUM(CASE WHEN i.status = 'draft' THEN COALESCE(t.total_cents, 0) ELSE 0 END), 0) AS drafts_cents,
           (SELECT COUNT(*) FROM customers c
             WHERE strftime('%Y-%m', c.created_at) <= m.month) AS customers_count
         FROM months m
         LEFT JOIN invoices i ON strftime('%Y-%m', i.issue_date) = m.month
         LEFT JOIN line_totals t ON t.invoice_id = i.id
         LEFT JOIN payment_totals p ON p.invoice_id = i.id
         GROUP BY m.month ORDER BY m.month",
    )
    .fetch_all(db)
    .await?;
    let current = months.last();
    let (billed_cents, outstanding_cents, drafts_cents, customers_count) = current
        .map(|item| {
            (
                item.billed_cents,
                item.outstanding_cents,
                item.drafts_cents,
                item.customers_count,
            )
        })
        .unwrap_or_default();
    let drafts_count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM invoices WHERE status='draft'")
        .fetch_one(db)
        .await?;
    Ok(DashboardMetrics {
        billed_cents,
        outstanding_cents,
        drafts_cents,
        drafts_count: drafts_count.0,
        customers_count,
        months,
    })
}

#[cfg(test)]
mod tests {
    use super::load_dashboard_metrics;
    use crate::db::test_pool;

    #[tokio::test]
    async fn dashboard_uses_issued_draft_and_payment_records() {
        let pool = test_pool().await;
        sqlx::query("INSERT INTO customers (id, legal_name, created_at, updated_at) VALUES ('c1', 'Demo', datetime('now'), datetime('now'))")
            .execute(&pool).await.unwrap();
        for (id, status, amount) in [
            ("draft-1", "draft", 10000_i64),
            ("issued-1", "issued", 20000_i64),
        ] {
            sqlx::query("INSERT INTO invoices (id, customer_id, status, issue_date, created_at, updated_at) VALUES (?, 'c1', 'draft', date('now'), datetime('now'), datetime('now'))")
                .bind(id).execute(&pool).await.unwrap();
            sqlx::query("INSERT INTO invoice_lines (id, invoice_id, position, description, quantity_milliunits, unit_price_cents, tax_rate_basis_points) VALUES (?, ?, 0, 'Item', 1000, ?, 0)")
                .bind(format!("line-{id}")).bind(id).bind(amount).execute(&pool).await.unwrap();
            if status == "issued" {
                sqlx::query("UPDATE invoices SET status='issued' WHERE id=?")
                    .bind(id)
                    .execute(&pool)
                    .await
                    .unwrap();
            }
        }
        sqlx::query("INSERT INTO payments (id, invoice_id, amount_cents, paid_at, created_at) VALUES ('p1', 'issued-1', 5000, date('now'), datetime('now'))")
            .execute(&pool).await.unwrap();

        let metrics = load_dashboard_metrics(&pool).await.unwrap();
        assert_eq!(metrics.billed_cents, 20000);
        assert_eq!(metrics.outstanding_cents, 15000);
        assert_eq!(metrics.drafts_cents, 10000);
        assert_eq!(metrics.drafts_count, 1);
        assert_eq!(metrics.customers_count, 1);
        assert_eq!(metrics.months.len(), 6);
    }
}
