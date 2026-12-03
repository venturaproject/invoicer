use sqlx::SqlitePool;

use super::domain::{Customer, CustomerInput};

pub async fn list(pool: &SqlitePool) -> Result<Vec<Customer>, sqlx::Error> {
    sqlx::query_as::<_, Customer>(
        "SELECT id, legal_name, tax_id, address, postal_code, city, province,
                country_code, email, phone, notes, logo_data_url, created_at, updated_at
         FROM customers ORDER BY legal_name COLLATE NOCASE",
    )
    .fetch_all(pool)
    .await
}

pub async fn save(pool: &SqlitePool, input: CustomerInput) -> Result<Customer, sqlx::Error> {
    let id = input.id.unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    let logo_data_url = if input.logo_data_url.is_empty() {
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' rx='48' fill='%23F1F5F9'/%3E%3Ccircle cx='48' cy='35' r='15' fill='%2394A3B8'/%3E%3Cpath d='M20 82c2-16 13-25 28-25s26 9 28 25' fill='%2394A3B8'/%3E%3C/svg%3E"
    } else {
        &input.logo_data_url
    };
    sqlx::query(
        "INSERT INTO customers
            (id, legal_name, tax_id, address, postal_code, city, province,
             country_code, email, phone, notes, logo_data_url, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
         ON CONFLICT(id) DO UPDATE SET
            legal_name = excluded.legal_name,
            tax_id = excluded.tax_id,
            address = excluded.address,
            postal_code = excluded.postal_code,
            city = excluded.city,
            province = excluded.province,
            country_code = excluded.country_code,
            email = excluded.email,
            phone = excluded.phone,
             notes = excluded.notes,
             logo_data_url = excluded.logo_data_url,
            updated_at = datetime('now')",
    )
    .bind(&id)
    .bind(&input.legal_name)
    .bind(&input.tax_id)
    .bind(&input.address)
    .bind(&input.postal_code)
    .bind(&input.city)
    .bind(&input.province)
    .bind(&input.country_code)
    .bind(&input.email)
    .bind(&input.phone)
    .bind(&input.notes)
    .bind(logo_data_url)
    .execute(pool)
    .await?;

    sqlx::query_as::<_, Customer>(
        "SELECT id, legal_name, tax_id, address, postal_code, city, province,
                country_code, email, phone, notes, logo_data_url, created_at, updated_at
         FROM customers WHERE id = ?",
    )
    .bind(id)
    .fetch_one(pool)
    .await
}

pub async fn delete(pool: &SqlitePool, id: &str) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM customers WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{delete, list, save};
    use crate::{customers::domain::CustomerInput, db::test_pool};

    #[tokio::test]
    async fn creates_updates_lists_and_deletes_customer() {
        let pool = test_pool().await;
        let input = CustomerInput {
            legal_name: "Cliente Uno".into(),
            country_code: "ES".into(),
            logo_data_url: "data:image/svg+xml,test-logo".into(),
            ..CustomerInput::default()
        };
        let created = save(&pool, input).await.unwrap();
        assert_eq!(list(&pool).await.unwrap(), vec![created.clone()]);

        let updated = save(
            &pool,
            CustomerInput {
                id: Some(created.id.clone()),
                legal_name: "Cliente Actualizado".into(),
                country_code: "ES".into(),
                ..CustomerInput::default()
            },
        )
        .await
        .unwrap();
        assert_eq!(updated.legal_name, "Cliente Actualizado");
        assert!(updated.logo_data_url.starts_with("data:image/svg+xml,"));

        delete(&pool, &updated.id).await.unwrap();
        assert!(list(&pool).await.unwrap().is_empty());
    }
}
