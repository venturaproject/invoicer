use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{db::AppState, error::AppError};

#[derive(Debug, Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Product {
    id: String,
    name: String,
    description: String,
    unit_price_cents: i64,
    tax_rate_basis_points: i64,
    active: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProductInput {
    id: Option<String>,
    name: String,
    description: String,
    unit_price_cents: i64,
    tax_rate_basis_points: i64,
    active: bool,
}

#[tauri::command]
pub async fn list_products(state: State<'_, AppState>) -> Result<Vec<Product>, AppError> {
    Ok(sqlx::query_as(
        "SELECT id, name, description, unit_price_cents, tax_rate_basis_points, active
         FROM products ORDER BY name COLLATE NOCASE",
    )
    .fetch_all(&state.db)
    .await?)
}

#[tauri::command]
pub async fn save_product(
    state: State<'_, AppState>,
    input: ProductInput,
) -> Result<Product, AppError> {
    let name = input.name.trim();
    if name.is_empty()
        || input.unit_price_cents < 0
        || !(0..=10000).contains(&input.tax_rate_basis_points)
    {
        return Err(AppError::Other(
            "Revisa el nombre, precio e impuesto del producto.".into(),
        ));
    }
    let id = input
        .id
        .filter(|id| !id.is_empty())
        .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    sqlx::query(
        "INSERT INTO products (id, name, description, unit_price_cents, tax_rate_basis_points, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
         ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description,
         unit_price_cents=excluded.unit_price_cents, tax_rate_basis_points=excluded.tax_rate_basis_points,
         active=excluded.active, updated_at=datetime('now')",
    )
    .bind(&id).bind(name).bind(input.description.trim()).bind(input.unit_price_cents)
    .bind(input.tax_rate_basis_points).bind(input.active)
    .execute(&state.db).await?;
    Ok(sqlx::query_as("SELECT id, name, description, unit_price_cents, tax_rate_basis_points, active FROM products WHERE id=?")
        .bind(id).fetch_one(&state.db).await?)
}

#[tauri::command]
pub async fn delete_product(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    sqlx::query("DELETE FROM products WHERE id=?")
        .bind(id)
        .execute(&state.db)
        .await?;
    Ok(())
}
