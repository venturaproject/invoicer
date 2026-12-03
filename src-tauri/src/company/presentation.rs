use tauri::State;

use crate::{db::AppState, error::AppError};

use super::{application, domain::CompanyProfile};

#[tauri::command]
pub async fn get_company_profile(
    state: State<'_, AppState>,
) -> Result<Option<CompanyProfile>, AppError> {
    application::get_company_profile(&state.db).await
}

#[tauri::command]
pub async fn save_company_profile(
    state: State<'_, AppState>,
    profile: CompanyProfile,
) -> Result<CompanyProfile, AppError> {
    application::save_company_profile(&state.db, profile).await
}
