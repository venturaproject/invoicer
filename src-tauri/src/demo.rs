use serde::Serialize;
use sqlx::SqlitePool;
use tauri::State;

use crate::{
    db::{demo_customer_logo, AppState},
    error::AppError,
};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DemoSeedResult {
    pub company_name: String,
    pub customers_created: u8,
}

async fn seed_demo_data(pool: &SqlitePool) -> Result<DemoSeedResult, AppError> {
    let mut transaction = pool.begin().await?;
    let company_exists: (i64,) =
        sqlx::query_as("SELECT COUNT(*) FROM company_profile WHERE id = 'default'")
            .fetch_one(&mut *transaction)
            .await?;
    let customers_exist: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM customers")
        .fetch_one(&mut *transaction)
        .await?;

    if company_exists.0 > 0 || customers_exist.0 > 0 {
        return Err(AppError::Other(
            "Los datos de demostración solo se pueden cargar en una base sin empresa ni clientes."
                .into(),
        ));
    }

    let company_name = "Empresa de demostración — datos ficticios".to_owned();
    sqlx::query(
        "INSERT INTO company_profile
            (id, legal_name, tax_id, address, postal_code, city, province,
             country_code, email, phone, created_at, updated_at)
         VALUES ('default', ?, '', 'Calle de Ejemplo, 123', '28000',
                  'Madrid', 'Madrid', 'ES', 'empresa@example.com',
                  '', datetime('now'), datetime('now'))",
    )
    .bind(&company_name)
    .execute(&mut *transaction)
    .await?;

    let customers = [
        (
            "Cliente de prueba — Particular 01",
            "",
            "particular01@example.com",
        ),
        (
            "Cliente de prueba — Empresa 02",
            "",
            "empresa02@example.com",
        ),
        (
            "Cliente de prueba — Profesional 03",
            "",
            "profesional03@example.com",
        ),
    ];

    for (index, (name, tax_id, email)) in customers.iter().enumerate() {
        sqlx::query(
            "INSERT INTO customers
                (id, legal_name, tax_id, address, postal_code, city, province,
                 country_code, email, phone, notes, logo_data_url, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'ES', ?, ?, 'Registro ficticio de demostración', ?,
                      datetime('now'), datetime('now'))",
        )
        .bind(format!("demo-customer-{:03}", index + 1))
        .bind(name)
        .bind(tax_id)
        .bind(format!("Avenida de Prueba, {}", index + 10))
        .bind(format!("280{:02}", index + 1))
        .bind("Madrid")
        .bind("Madrid")
        .bind(email)
        .bind(format!("+34 600 000 00{}", index + 1))
        .bind(demo_customer_logo(index))
        .execute(&mut *transaction)
        .await?;
    }

    transaction.commit().await?;
    Ok(DemoSeedResult {
        company_name,
        customers_created: customers.len() as u8,
    })
}

#[tauri::command]
pub async fn load_demo_data(state: State<'_, AppState>) -> Result<DemoSeedResult, AppError> {
    seed_demo_data(&state.db).await
}

#[cfg(test)]
mod tests {
    use super::seed_demo_data;
    use crate::db::test_pool;

    #[tokio::test]
    async fn seeds_a_fictional_company_and_three_customers_once() {
        let pool = test_pool().await;
        let result = seed_demo_data(&pool).await.unwrap();

        assert!(result.company_name.contains("ficticios"));
        assert_eq!(result.customers_created, 3);
        let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM customers")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count.0, 3);
        let logo_count: (i64,) =
            sqlx::query_as("SELECT COUNT(*) FROM customers WHERE logo_data_url <> ''")
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(logo_count.0, 3);
        assert!(seed_demo_data(&pool).await.is_err());
    }
}
