use serde::Deserialize;
use sqlx::Acquire;
use tauri::AppHandle;
use tauri::State;
use tauri_plugin_dialog::DialogExt;

use crate::db::{AppState, INVOICE_IMMUTABILITY_TRIGGERS};
use crate::error::AppError;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Csv,
    Pdf,
    Xlsx,
}

impl ExportFormat {
    fn extension(&self) -> &'static str {
        match self {
            Self::Csv => "csv",
            Self::Pdf => "pdf",
            Self::Xlsx => "xlsx",
        }
    }

    fn filter_name(&self) -> &'static str {
        match self {
            Self::Csv => "CSV",
            Self::Pdf => "PDF",
            Self::Xlsx => "Libro de Excel",
        }
    }
}

#[tauri::command]
pub async fn save_customer_export(
    app: AppHandle,
    format: ExportFormat,
    bytes: Vec<u8>,
) -> Result<bool, AppError> {
    if bytes.is_empty() || bytes.len() > 25 * 1024 * 1024 {
        return Err(AppError::Other(
            "El archivo está vacío o supera el límite de 25 MB.".into(),
        ));
    }

    let extension = format.extension();
    let filter_name = format.filter_name();
    let file_name = format!("clientes.{extension}");
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file_path) = app
            .dialog()
            .file()
            .add_filter(filter_name, &[extension])
            .set_file_name(&file_name)
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let path = file_path.as_path().ok_or_else(|| {
            AppError::Other("No se pudo resolver la ruta de destino seleccionada.".into())
        })?;
        std::fs::write(path, bytes)?;
        Ok(true)
    })
    .await
    .map_err(|error| AppError::Other(format!("No se pudo guardar la exportación: {error}")))?
}

#[tauri::command]
pub async fn save_generated_file(
    app: AppHandle,
    format: ExportFormat,
    filename: String,
    bytes: Vec<u8>,
) -> Result<bool, AppError> {
    if bytes.is_empty() || bytes.len() > 25 * 1024 * 1024 {
        return Err(AppError::Other(
            "El archivo está vacío o supera el límite de 25 MB.".into(),
        ));
    }
    let safe_name = filename
        .chars()
        .filter(|ch| ch.is_ascii_alphanumeric() || *ch == '-' || *ch == '_')
        .take(64)
        .collect::<String>();
    let extension = format.extension();
    let filter_name = format.filter_name();
    let file_name = format!("{safe_name}.{extension}");
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file_path) = app
            .dialog()
            .file()
            .add_filter(filter_name, &[extension])
            .set_file_name(&file_name)
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let path = file_path.as_path().ok_or_else(|| {
            AppError::Other("No se pudo resolver la ruta de destino seleccionada.".into())
        })?;
        std::fs::write(path, bytes)?;
        Ok(true)
    })
    .await
    .map_err(|error| AppError::Other(format!("No se pudo guardar el archivo: {error}")))?
}

#[tauri::command]
pub async fn backup_database(app: AppHandle, state: State<'_, AppState>) -> Result<bool, AppError> {
    let destination = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("Base de datos SQLite", &["sqlite", "db"])
            .set_file_name("invoicer-backup.sqlite")
            .blocking_save_file()
            .map(|file| {
                file.as_path()
                    .map(|path| path.to_path_buf())
                    .ok_or_else(|| {
                        AppError::Other("No se pudo resolver la ruta de destino.".into())
                    })
            })
            .transpose()
    })
    .await
    .map_err(|error| AppError::Other(format!("No se pudo abrir el diálogo: {error}")))??;
    let Some(destination) = destination else {
        return Ok(false);
    };
    if destination.exists() {
        return Err(AppError::Other(
            "El archivo ya existe. Elige otro nombre para no sobrescribirlo.".into(),
        ));
    }
    let destination = destination.to_string_lossy().to_string();
    sqlx::query("VACUUM INTO ?")
        .bind(destination)
        .execute(&state.db)
        .await?;
    Ok(true)
}

#[tauri::command]
pub async fn restore_database(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<bool, AppError> {
    let source = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("Copia de seguridad SQLite", &["sqlite", "db"])
            .blocking_pick_file()
            .map(|file| {
                file.as_path()
                    .map(|path| path.to_path_buf())
                    .ok_or_else(|| {
                        AppError::Other("No se pudo resolver el archivo seleccionado.".into())
                    })
            })
            .transpose()
    })
    .await
    .map_err(|error| AppError::Other(format!("No se pudo abrir el diálogo: {error}")))??;
    let Some(source) = source else {
        return Ok(false);
    };
    if source == state.db_path {
        return Err(AppError::Other(
            "Selecciona un archivo de copia distinto de la base de datos activa.".into(),
        ));
    }

    restore_from_path(&state.db, &state.db_path, &source).await?;
    Ok(true)
}

async fn restore_from_path(
    pool: &sqlx::SqlitePool,
    db_path: &std::path::Path,
    source: &std::path::Path,
) -> Result<(), AppError> {
    let source_path = source.to_string_lossy().to_string();
    let mut connection = pool.acquire().await?;
    let escaped_path = source_path.replace('\'', "''");
    sqlx::query(sqlx::AssertSqlSafe(format!(
        "ATTACH DATABASE '{escaped_path}' AS restore_source"
    )))
    .execute(&mut *connection)
    .await?;

    let result = async {
        let integrity: (String,) = sqlx::query_as("PRAGMA restore_source.integrity_check")
            .fetch_one(&mut *connection)
            .await?;
        if integrity.0 != "ok" {
            return Err(AppError::Other(
                "La copia está dañada y no se puede restaurar.".into(),
            ));
        }
        let expected = [
            "company_profile",
            "customers",
            "products",
            "invoices",
            "invoice_sequences",
            "invoice_lines",
            "payments",
        ];
        for table in expected {
            let exists: (i64,) = sqlx::query_as(
                "SELECT COUNT(*) FROM restore_source.sqlite_master WHERE type='table' AND name=?",
            )
            .bind(table)
            .fetch_one(&mut *connection)
            .await?;
            if exists.0 != 1 {
                return Err(AppError::Other(format!(
                    "La copia no tiene un esquema compatible (falta {table})."
                )));
            }
            let source_rows: Vec<(i64, String, String, i64, Option<String>, i64)> = sqlx::query_as(
                sqlx::AssertSqlSafe(format!("PRAGMA restore_source.table_info({table})")),
            )
            .fetch_all(&mut *connection)
            .await?;
            let current_rows: Vec<(i64, String, String, i64, Option<String>, i64)> =
                sqlx::query_as(sqlx::AssertSqlSafe(format!(
                    "PRAGMA main.table_info({table})"
                )))
                .fetch_all(&mut *connection)
                .await?;
            let source_columns: Vec<_> = source_rows.into_iter().map(|row| row.1).collect();
            let current_columns: Vec<_> = current_rows.into_iter().map(|row| row.1).collect();
            if source_columns != current_columns {
                return Err(AppError::Other(format!(
                    "La estructura de {table} no es compatible con esta versión."
                )));
            }
        }

        let safety_copy =
            db_path.with_extension(format!("pre-restore-{}.sqlite", uuid::Uuid::new_v4()));
        let safety_path = safety_copy.to_string_lossy().replace('\'', "''");
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "VACUUM main INTO '{safety_path}'"
        )))
        .execute(&mut *connection)
        .await?;

        let mut transaction = connection.begin().await?;
        let copy_result: Result<(), AppError> = async {
            for trigger in [
                "prevent_issued_invoice_update",
                "prevent_issued_invoice_delete",
                "prevent_issued_invoice_line_insert",
                "prevent_issued_invoice_line_update",
                "prevent_issued_invoice_line_delete",
            ] {
                sqlx::query(sqlx::AssertSqlSafe(format!(
                    "DROP TRIGGER IF EXISTS {trigger}"
                )))
                .execute(&mut *transaction)
                .await?;
            }
            for table in [
                "payments",
                "invoice_lines",
                "invoices",
                "invoice_sequences",
                "products",
                "customers",
                "company_profile",
            ] {
                sqlx::query(sqlx::AssertSqlSafe(format!("DELETE FROM main.{table}")))
                    .execute(&mut *transaction)
                    .await?;
            }
            for table in [
                "company_profile",
                "customers",
                "products",
                "invoices",
                "invoice_sequences",
                "invoice_lines",
                "payments",
            ] {
                sqlx::query(sqlx::AssertSqlSafe(format!(
                    "INSERT INTO main.{table} SELECT * FROM restore_source.{table}"
                )))
                .execute(&mut *transaction)
                .await?;
            }
            for statement in INVOICE_IMMUTABILITY_TRIGGERS {
                sqlx::query(statement).execute(&mut *transaction).await?;
            }
            Ok(())
        }
        .await;
        match copy_result {
            Ok(()) => transaction.commit().await?,
            Err(error) => {
                transaction.rollback().await?;
                let _ = std::fs::remove_file(safety_copy);
                return Err(error);
            }
        }
        Ok::<(), AppError>(())
    }
    .await;

    let detach_result = sqlx::query("DETACH DATABASE restore_source")
        .execute(&mut *connection)
        .await;
    result?;
    detach_result?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::restore_from_path;
    use crate::db::connect;

    #[tokio::test]
    async fn restore_validates_and_replaces_data_atomically() {
        let prefix = format!("tauri-restore-test-{}", uuid::Uuid::new_v4());
        let current_path = std::env::temp_dir().join(format!("{prefix}-current.sqlite"));
        let source_path = std::env::temp_dir().join(format!("{prefix}-backup.sqlite"));

        let source = connect(&source_path).await.unwrap();
        sqlx::query("INSERT INTO customers (id, legal_name, created_at, updated_at) VALUES ('from-backup', 'Cliente restaurado', datetime('now'), datetime('now'))")
            .execute(&source).await.unwrap();
        sqlx::query("INSERT INTO invoices (id, customer_id, series, status, issue_date, issued_at, created_at, updated_at) VALUES ('issued-backup', 'from-backup', 'F', 'draft', '2026-12-03', NULL, datetime('now'), datetime('now'))")
            .execute(&source).await.unwrap();
        sqlx::query("INSERT INTO invoice_lines (id, invoice_id, position, description, quantity_milliunits, unit_price_cents, tax_rate_basis_points) VALUES ('issued-line', 'issued-backup', 0, 'Servicio', 1000, 1000, 2100)")
            .execute(&source).await.unwrap();
        sqlx::query("UPDATE invoices SET number=1, status='issued', issued_at=datetime('now') WHERE id='issued-backup'")
            .execute(&source).await.unwrap();
        sqlx::query("INSERT INTO invoice_sequences (series, last_number) VALUES ('F', 1)")
            .execute(&source)
            .await
            .unwrap();
        source.close().await;
        let current = connect(&current_path).await.unwrap();
        sqlx::query("INSERT INTO customers (id, legal_name, created_at, updated_at) VALUES ('current', 'Cliente actual', datetime('now'), datetime('now'))")
            .execute(&current).await.unwrap();

        restore_from_path(&current, &current_path, &source_path)
            .await
            .unwrap();
        let names: Vec<(String,)> = sqlx::query_as("SELECT legal_name FROM customers ORDER BY id")
            .fetch_all(&current)
            .await
            .unwrap();
        assert_eq!(names, vec![("Cliente restaurado".into(),)]);
        let restored_invoice: (String, i64) =
            sqlx::query_as("SELECT status, number FROM invoices WHERE id='issued-backup'")
                .fetch_one(&current)
                .await
                .unwrap();
        assert_eq!(restored_invoice, ("issued".into(), 1));
        assert!(sqlx::query("DELETE FROM invoices WHERE id='issued-backup'")
            .execute(&current)
            .await
            .is_err());
        let safety_prefix = format!("{prefix}-current.pre-restore-");
        let safety_copies: Vec<_> = std::fs::read_dir(std::env::temp_dir())
            .unwrap()
            .filter_map(Result::ok)
            .map(|entry| entry.path())
            .filter(|path| {
                path.file_name()
                    .and_then(|name| name.to_str())
                    .is_some_and(|name| name.starts_with(&safety_prefix))
            })
            .collect();
        assert_eq!(safety_copies.len(), 1);

        current.close().await;
        let _ = std::fs::remove_file(current_path);
        let _ = std::fs::remove_file(source_path);
        for safety_copy in safety_copies {
            let _ = std::fs::remove_file(safety_copy);
        }
    }
}
