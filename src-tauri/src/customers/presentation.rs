use tauri::State;

use crate::{db::AppState, error::AppError};

use super::{
    application,
    domain::{Customer, CustomerInput},
};

#[tauri::command]
pub async fn list_customers(state: State<'_, AppState>) -> Result<Vec<Customer>, AppError> {
    application::list_customers(&state.db).await
}

#[tauri::command]
pub async fn save_customer(
    state: State<'_, AppState>,
    input: CustomerInput,
) -> Result<Customer, AppError> {
    application::save_customer(&state.db, input).await
}

#[tauri::command]
pub async fn delete_customer(state: State<'_, AppState>, id: String) -> Result<(), AppError> {
    application::delete_customer(&state.db, id).await
}
