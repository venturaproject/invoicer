use sqlx::SqlitePool;

use super::domain::CompanyProfile;

pub async fn get(pool: &SqlitePool) -> Result<Option<CompanyProfile>, sqlx::Error> {
    sqlx::query_as::<_, CompanyProfile>(
        "SELECT legal_name, tax_id, address, postal_code, city, province,
                 country_code, email, phone, logo_data_url
         FROM company_profile WHERE id = 'default'",
    )
    .fetch_optional(pool)
    .await
}

pub async fn save(pool: &SqlitePool, profile: &CompanyProfile) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO company_profile
             (id, legal_name, tax_id, address, postal_code, city, province,
              country_code, email, phone, logo_data_url, created_at, updated_at)
         VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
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
             logo_data_url = excluded.logo_data_url,
            updated_at = datetime('now')",
    )
    .bind(&profile.legal_name)
    .bind(&profile.tax_id)
    .bind(&profile.address)
    .bind(&profile.postal_code)
    .bind(&profile.city)
    .bind(&profile.province)
    .bind(&profile.country_code)
    .bind(&profile.email)
    .bind(&profile.phone)
    .bind(&profile.logo_data_url)
    .execute(pool)
    .await?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{get, save};
    use crate::db::test_pool;

    #[tokio::test]
    async fn saves_and_reads_the_company_profile() {
        let pool = test_pool().await;
        let expected = super::CompanyProfile {
            legal_name: "Empresa Ejemplo SL".into(),
            tax_id: "B12345678".into(),
            address: "Calle Mayor 1".into(),
            postal_code: "28001".into(),
            city: "Madrid".into(),
            province: "Madrid".into(),
            country_code: "ES".into(),
            email: "hola@example.com".into(),
            phone: "600000000".into(),
            logo_data_url: "data:image/png;base64,dGVzdA==".into(),
        };

        save(&pool, &expected).await.unwrap();

        assert_eq!(get(&pool).await.unwrap(), Some(expected));
    }
}
