use sqlx::SqlitePool;

use crate::error::AppError;

use super::{domain::CompanyProfile, repository};

pub async fn get_company_profile(pool: &SqlitePool) -> Result<Option<CompanyProfile>, AppError> {
    Ok(repository::get(pool).await?)
}

pub async fn save_company_profile(
    pool: &SqlitePool,
    profile: CompanyProfile,
) -> Result<CompanyProfile, AppError> {
    let profile = profile
        .validate()
        .map_err(|message| AppError::Other(message.to_owned()))?;
    repository::save(pool, &profile).await?;
    Ok(profile)
}
