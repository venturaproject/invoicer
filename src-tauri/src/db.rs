use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::SqlitePool;
use std::path::{Path, PathBuf};

pub struct AppState {
    pub db: SqlitePool,
    pub db_path: PathBuf,
}

pub const INVOICE_IMMUTABILITY_TRIGGERS: [&str; 5] = [
    "CREATE TRIGGER IF NOT EXISTS prevent_issued_invoice_update
     BEFORE UPDATE ON invoices
     WHEN OLD.status <> 'draft'
     BEGIN
         SELECT RAISE(ABORT, 'Issued invoices are immutable.');
     END",
    "CREATE TRIGGER IF NOT EXISTS prevent_issued_invoice_delete
     BEFORE DELETE ON invoices
     WHEN OLD.status <> 'draft'
     BEGIN
         SELECT RAISE(ABORT, 'Issued invoices cannot be deleted.');
     END",
    "CREATE TRIGGER IF NOT EXISTS prevent_issued_invoice_line_insert
     BEFORE INSERT ON invoice_lines
     WHEN (SELECT status FROM invoices WHERE id=NEW.invoice_id) <> 'draft'
     BEGIN
         SELECT RAISE(ABORT, 'Cannot add lines to an issued invoice.');
     END",
    "CREATE TRIGGER IF NOT EXISTS prevent_issued_invoice_line_update
     BEFORE UPDATE ON invoice_lines
     WHEN (SELECT status FROM invoices WHERE id=OLD.invoice_id) <> 'draft'
       OR (SELECT status FROM invoices WHERE id=NEW.invoice_id) <> 'draft'
     BEGIN
         SELECT RAISE(ABORT, 'Cannot modify lines of an issued invoice.');
     END",
    "CREATE TRIGGER IF NOT EXISTS prevent_issued_invoice_line_delete
     BEFORE DELETE ON invoice_lines
     WHEN (SELECT status FROM invoices WHERE id=OLD.invoice_id) <> 'draft'
     BEGIN
         SELECT RAISE(ABORT, 'Cannot delete lines from an issued invoice.');
     END",
];

pub fn demo_customer_logo(index: usize) -> &'static str {
    match index {
        0 => "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='24' fill='%23DBEAFE'/%3E%3Ccircle cx='48' cy='35' r='14' fill='%232563EB'/%3E%3Cpath d='M21 79c2-15 12-24 27-24s25 9 27 24' fill='%232563EB'/%3E%3C/svg%3E",
        1 => "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='24' fill='%23D1FAE5'/%3E%3Cpath d='M21 77V39l27-19 27 19v38H58V54H38v23z' fill='%23059669'/%3E%3Cpath d='M43 77V60h10v17' fill='none' stroke='white' stroke-width='4'/%3E%3C/svg%3E",
        _ => "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='24' fill='%23F3E8FF'/%3E%3Crect x='20' y='27' width='56' height='45' rx='8' fill='%239333EA'/%3E%3Cpath d='M37 27v-5a11 11 0 0 1 22 0v5M20 45h56M43 45v7h10v-7' fill='none' stroke='white' stroke-width='4'/%3E%3C/svg%3E",
    }
}

pub async fn connect(db_path: &Path) -> Result<SqlitePool, sqlx::Error> {
    let options = SqliteConnectOptions::new()
        .filename(db_path)
        .create_if_missing(true)
        .foreign_keys(true);

    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(options)
        .await?;

    create_schema(&pool).await?;
    Ok(pool)
}

async fn create_schema(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    // Amounts use integer cents to avoid floating-point arithmetic.
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS company_profile (
            id TEXT PRIMARY KEY CHECK (id = 'default'),
            legal_name TEXT NOT NULL DEFAULT '',
            tax_id TEXT NOT NULL DEFAULT '',
            address TEXT NOT NULL DEFAULT '',
            postal_code TEXT NOT NULL DEFAULT '',
            city TEXT NOT NULL DEFAULT '',
            province TEXT NOT NULL DEFAULT '',
            country_code TEXT NOT NULL DEFAULT 'ES',
            email TEXT NOT NULL DEFAULT '',
            phone TEXT NOT NULL DEFAULT '',
            logo_data_url TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )",
    )
    .execute(pool)
    .await?;

    let company_columns: Vec<(String,)> =
        sqlx::query_as("SELECT name FROM pragma_table_info('company_profile')")
            .fetch_all(pool)
            .await?;
    if !company_columns
        .iter()
        .any(|(name,)| name == "logo_data_url")
    {
        sqlx::query(
            "ALTER TABLE company_profile ADD COLUMN logo_data_url TEXT NOT NULL DEFAULT ''",
        )
        .execute(pool)
        .await?;
    }

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS customers (
            id TEXT PRIMARY KEY,
            legal_name TEXT NOT NULL,
            tax_id TEXT NOT NULL DEFAULT '',
            address TEXT NOT NULL DEFAULT '',
            postal_code TEXT NOT NULL DEFAULT '',
            city TEXT NOT NULL DEFAULT '',
            province TEXT NOT NULL DEFAULT '',
            country_code TEXT NOT NULL DEFAULT 'ES',
            email TEXT NOT NULL DEFAULT '',
            phone TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            logo_data_url TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )",
    )
    .execute(pool)
    .await?;

    let customer_columns: Vec<(String,)> =
        sqlx::query_as("SELECT name FROM pragma_table_info('customers')")
            .fetch_all(pool)
            .await?;
    if !customer_columns
        .iter()
        .any(|(name,)| name == "logo_data_url")
    {
        sqlx::query("ALTER TABLE customers ADD COLUMN logo_data_url TEXT NOT NULL DEFAULT ''")
            .execute(pool)
            .await?;
    }

    for (index, (id, tax_id, old_color, old_initial)) in [
        ("demo-customer-001", "DEMO-NIF-C001", "#2563eb", "P"),
        ("demo-customer-002", "DEMO-NIF-C002", "#059669", "E"),
        ("demo-customer-003", "DEMO-NIF-C003", "#9333ea", "P"),
    ]
    .into_iter()
    .enumerate()
    {
        let previous_logo = format!(
            "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='48' fill='{old_color}'/%3E%3Ctext x='48' y='61' text-anchor='middle' font-family='Arial' font-size='42' font-weight='700' fill='white'%3E{old_initial}%3C/text%3E%3C/svg%3E"
        );
        sqlx::query(
            "UPDATE customers SET logo_data_url=? WHERE (id=? OR tax_id=?) AND (logo_data_url='' OR logo_data_url=?)",
        )
        .bind(demo_customer_logo(index))
        .bind(id)
        .bind(tax_id)
        .bind(previous_logo)
        .execute(pool)
        .await?;
    }

    let default_customer_logo = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='48' fill='%23F1F5F9'/%3E%3Ccircle cx='48' cy='35' r='15' fill='%2394A3B8'/%3E%3Cpath d='M20 82c2-16 13-25 28-25s26 9 28 25' fill='%2394A3B8'/%3E%3C/svg%3E";
    sqlx::query("UPDATE customers SET logo_data_url=? WHERE logo_data_url=''")
        .bind(default_customer_logo)
        .execute(pool)
        .await?;

    sqlx::query("UPDATE company_profile SET tax_id='', phone='' WHERE tax_id='DEMO-NIF-0000' AND phone='+34 000 000 000'")
        .execute(pool)
        .await?;
    for (id, tax_id, phone) in [
        ("demo-customer-001", "DEMO-NIF-C001", "+34 000 000 001"),
        ("demo-customer-002", "DEMO-NIF-C002", "+34 000 000 002"),
        ("demo-customer-003", "DEMO-NIF-C003", "+34 000 000 003"),
    ] {
        sqlx::query("UPDATE customers SET tax_id='', phone=? WHERE id=? AND tax_id=? AND phone=?")
            .bind(match id {
                "demo-customer-001" => "+34 600 000 001",
                "demo-customer-002" => "+34 600 000 002",
                _ => "+34 600 000 003",
            })
            .bind(id)
            .bind(tax_id)
            .bind(phone)
            .execute(pool)
            .await?;
    }

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
            tax_rate_basis_points INTEGER NOT NULL DEFAULT 2100
                CHECK (tax_rate_basis_points >= 0 AND tax_rate_basis_points <= 10000),
            active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS invoices (
            id TEXT PRIMARY KEY,
            customer_id TEXT REFERENCES customers(id) ON DELETE RESTRICT,
            seller_name_snapshot TEXT NOT NULL DEFAULT '',
            seller_tax_id_snapshot TEXT NOT NULL DEFAULT '',
            seller_address_snapshot TEXT NOT NULL DEFAULT '',
            customer_name_snapshot TEXT NOT NULL DEFAULT '',
            customer_tax_id_snapshot TEXT NOT NULL DEFAULT '',
            customer_address_snapshot TEXT NOT NULL DEFAULT '',
            series TEXT NOT NULL DEFAULT 'F',
            number INTEGER,
            status TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft', 'issued', 'void', 'rectified')),
            issued_at TEXT,
            issue_date TEXT NOT NULL,
            due_date TEXT,
            currency TEXT NOT NULL DEFAULT 'EUR',
            notes TEXT NOT NULL DEFAULT '',
            rectifies_invoice_id TEXT REFERENCES invoices(id) ON DELETE RESTRICT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            UNIQUE(series, number)
        )",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS invoice_sequences (
            series TEXT PRIMARY KEY,
            last_number INTEGER NOT NULL DEFAULT 0 CHECK (last_number >= 0)
        )",
    )
    .execute(pool)
    .await?;
    sqlx::query(
        "INSERT INTO invoice_sequences (series, last_number)
         SELECT UPPER(TRIM(series)), MAX(number) FROM invoices
         WHERE number IS NOT NULL GROUP BY UPPER(TRIM(series))
         ON CONFLICT(series) DO UPDATE SET
           last_number = MAX(invoice_sequences.last_number, excluded.last_number)",
    )
    .execute(pool)
    .await?;

    let invoice_snapshot_columns = [
        ("issued_at", "ALTER TABLE invoices ADD COLUMN issued_at TEXT"),
        ("seller_postal_code_snapshot", "ALTER TABLE invoices ADD COLUMN seller_postal_code_snapshot TEXT NOT NULL DEFAULT ''"),
        ("seller_city_snapshot", "ALTER TABLE invoices ADD COLUMN seller_city_snapshot TEXT NOT NULL DEFAULT ''"),
        ("seller_province_snapshot", "ALTER TABLE invoices ADD COLUMN seller_province_snapshot TEXT NOT NULL DEFAULT ''"),
        ("seller_country_code_snapshot", "ALTER TABLE invoices ADD COLUMN seller_country_code_snapshot TEXT NOT NULL DEFAULT 'ES'"),
        ("seller_email_snapshot", "ALTER TABLE invoices ADD COLUMN seller_email_snapshot TEXT NOT NULL DEFAULT ''"),
        ("seller_phone_snapshot", "ALTER TABLE invoices ADD COLUMN seller_phone_snapshot TEXT NOT NULL DEFAULT ''"),
        ("seller_logo_data_url_snapshot", "ALTER TABLE invoices ADD COLUMN seller_logo_data_url_snapshot TEXT NOT NULL DEFAULT ''"),
        ("customer_postal_code_snapshot", "ALTER TABLE invoices ADD COLUMN customer_postal_code_snapshot TEXT NOT NULL DEFAULT ''"),
        ("customer_city_snapshot", "ALTER TABLE invoices ADD COLUMN customer_city_snapshot TEXT NOT NULL DEFAULT ''"),
        ("customer_province_snapshot", "ALTER TABLE invoices ADD COLUMN customer_province_snapshot TEXT NOT NULL DEFAULT ''"),
        ("customer_country_code_snapshot", "ALTER TABLE invoices ADD COLUMN customer_country_code_snapshot TEXT NOT NULL DEFAULT 'ES'"),
        ("customer_email_snapshot", "ALTER TABLE invoices ADD COLUMN customer_email_snapshot TEXT NOT NULL DEFAULT ''"),
        ("customer_phone_snapshot", "ALTER TABLE invoices ADD COLUMN customer_phone_snapshot TEXT NOT NULL DEFAULT ''"),
        ("snapshot_version", "ALTER TABLE invoices ADD COLUMN snapshot_version INTEGER NOT NULL DEFAULT 0"),
    ];
    let existing_invoice_columns: Vec<(String,)> =
        sqlx::query_as("SELECT name FROM pragma_table_info('invoices')")
            .fetch_all(pool)
            .await?;
    for (column, statement) in invoice_snapshot_columns {
        if !existing_invoice_columns
            .iter()
            .any(|(name,)| name == column)
        {
            sqlx::query(statement).execute(pool).await?;
        }
    }

    // Backfill available details into snapshots for invoices created before this migration.
    sqlx::query(
        "UPDATE invoices SET
           seller_postal_code_snapshot = COALESCE((SELECT postal_code FROM company_profile WHERE id='default'), ''),
           seller_city_snapshot = COALESCE((SELECT city FROM company_profile WHERE id='default'), ''),
           seller_province_snapshot = COALESCE((SELECT province FROM company_profile WHERE id='default'), ''),
           seller_country_code_snapshot = COALESCE((SELECT country_code FROM company_profile WHERE id='default'), 'ES'),
           seller_email_snapshot = COALESCE((SELECT email FROM company_profile WHERE id='default'), ''),
           seller_phone_snapshot = COALESCE((SELECT phone FROM company_profile WHERE id='default'), ''),
           seller_logo_data_url_snapshot = COALESCE((SELECT logo_data_url FROM company_profile WHERE id='default'), ''),
           customer_postal_code_snapshot = COALESCE((SELECT postal_code FROM customers WHERE customers.id=invoices.customer_id), ''),
           customer_city_snapshot = COALESCE((SELECT city FROM customers WHERE customers.id=invoices.customer_id), ''),
           customer_province_snapshot = COALESCE((SELECT province FROM customers WHERE customers.id=invoices.customer_id), ''),
           customer_country_code_snapshot = COALESCE((SELECT country_code FROM customers WHERE customers.id=invoices.customer_id), 'ES'),
           customer_email_snapshot = COALESCE((SELECT email FROM customers WHERE customers.id=invoices.customer_id), ''),
           customer_phone_snapshot = COALESCE((SELECT phone FROM customers WHERE customers.id=invoices.customer_id), ''),
           snapshot_version = 1
         WHERE snapshot_version = 0",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS invoice_lines (
            id TEXT PRIMARY KEY,
            invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
            position INTEGER NOT NULL,
            description TEXT NOT NULL,
            quantity_milliunits INTEGER NOT NULL CHECK (quantity_milliunits > 0),
            unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
            tax_rate_basis_points INTEGER NOT NULL
                CHECK (tax_rate_basis_points >= 0 AND tax_rate_basis_points <= 10000),
            UNIQUE(invoice_id, position)
        )",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS payments (
            id TEXT PRIMARY KEY,
            invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE RESTRICT,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            paid_at TEXT NOT NULL,
            method TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )",
    )
    .execute(pool)
    .await?;

    for statement in INVOICE_IMMUTABILITY_TRIGGERS {
        sqlx::query(statement).execute(pool).await?;
    }

    sqlx::query("CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(legal_name)")
        .execute(pool)
        .await?;
    sqlx::query("CREATE INDEX IF NOT EXISTS idx_invoices_issue_date ON invoices(issue_date DESC)")
        .execute(pool)
        .await?;
    sqlx::query("CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON payments(invoice_id)")
        .execute(pool)
        .await?;

    Ok(())
}

#[cfg(test)]
pub async fn test_pool() -> SqlitePool {
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect("sqlite::memory:")
        .await
        .expect("failed to open in-memory sqlite db");
    create_schema(&pool).await.expect("failed to create schema");
    pool
}

#[cfg(test)]
mod tests {
    use super::{create_schema, test_pool};

    #[tokio::test]
    async fn schema_creates_billing_tables_and_enables_foreign_keys() {
        let pool = test_pool().await;
        let tables: (i64,) = sqlx::query_as(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'
             AND name IN ('company_profile', 'customers', 'products', 'invoices', 'invoice_sequences', 'invoice_lines', 'payments')",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        let foreign_keys: (i64,) = sqlx::query_as("PRAGMA foreign_keys")
            .fetch_one(&pool)
            .await
            .unwrap();

        assert_eq!(tables.0, 7);
        assert_eq!(foreign_keys.0, 1);
    }

    #[tokio::test]
    async fn demo_customer_logos_are_backfilled_without_overwriting_custom_logos() {
        let pool = test_pool().await;
        sqlx::query("INSERT INTO customers (id, legal_name, logo_data_url, created_at, updated_at) VALUES ('demo-customer-001', 'Demo 1', '', '', ''), ('demo-customer-002', 'Demo 2', 'custom-logo', '', '')")
            .execute(&pool)
            .await
            .unwrap();

        create_schema(&pool).await.unwrap();

        let logos: Vec<(String, String)> =
            sqlx::query_as("SELECT id, logo_data_url FROM customers ORDER BY id")
                .fetch_all(&pool)
                .await
                .unwrap();
        assert!(logos[0].1.starts_with("data:image/svg+xml,"));
        assert_eq!(logos[1].1, "custom-logo");
    }

    #[tokio::test]
    async fn issued_invoice_and_lines_cannot_be_changed_or_removed() {
        let pool = test_pool().await;
        let invoice_id = "invoice-1";
        sqlx::query("INSERT INTO invoices (id, status, issue_date, created_at, updated_at) VALUES (?, 'draft', '2026-12-03', '', '')")
            .bind(invoice_id)
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO invoice_lines (id, invoice_id, position, description, quantity_milliunits, unit_price_cents, tax_rate_basis_points) VALUES ('line-1', ?, 1, 'Servicio', 1000, 10000, 2100)")
            .bind(invoice_id)
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query("UPDATE invoices SET status='issued' WHERE id=?")
            .bind(invoice_id)
            .execute(&pool)
            .await
            .unwrap();

        let delete_line = sqlx::query("DELETE FROM invoice_lines WHERE invoice_id = ?")
            .bind(invoice_id)
            .execute(&pool)
            .await;

        let update_line =
            sqlx::query("UPDATE invoice_lines SET description='Modificada' WHERE invoice_id=?")
                .bind(invoice_id)
                .execute(&pool)
                .await;
        let insert_line = sqlx::query("INSERT INTO invoice_lines (id, invoice_id, position, description, quantity_milliunits, unit_price_cents, tax_rate_basis_points) VALUES ('line-2', ?, 2, 'Nueva', 1000, 10000, 2100)")
            .bind(invoice_id)
            .execute(&pool)
            .await;
        let update_invoice = sqlx::query("UPDATE invoices SET notes='Modificada' WHERE id=?")
            .bind(invoice_id)
            .execute(&pool)
            .await;
        let delete_invoice = sqlx::query("DELETE FROM invoices WHERE id = ?")
            .bind(invoice_id)
            .execute(&pool)
            .await;

        assert!(delete_line.is_err());
        assert!(update_line.is_err());
        assert!(insert_line.is_err());
        assert!(update_invoice.is_err());
        assert!(delete_invoice.is_err());
    }
}
