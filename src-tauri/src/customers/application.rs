use sqlx::SqlitePool;

use crate::error::AppError;

use super::{
    domain::{Customer, CustomerInput},
    repository,
};

pub async fn list_customers(pool: &SqlitePool) -> Result<Vec<Customer>, AppError> {
    Ok(repository::list(pool).await?)
}

pub async fn save_customer(pool: &SqlitePool, input: CustomerInput) -> Result<Customer, AppError> {
    let input = input
        .validate()
        .map_err(|message| AppError::Other(message.to_owned()))?;
    Ok(repository::save(pool, input).await?)
}

pub async fn delete_customer(pool: &SqlitePool, id: String) -> Result<(), AppError> {
    if id.trim().is_empty() {
        return Err(AppError::Other(
            "El identificador del cliente no es válido.".into(),
        ));
    }
    repository::delete(pool, &id).await?;
    Ok(())
}
