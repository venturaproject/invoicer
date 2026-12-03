mod company;
mod customers;
mod dashboard;
mod db;
mod demo;
mod error;
mod export;
mod invoices;
mod phone;
mod products;
mod tax_id;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&app_dir)?;
            let db_path = app_dir.join("app.db");
            let pool = tauri::async_runtime::block_on(db::connect(&db_path))?;
            app.manage(db::AppState { db: pool, db_path });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            company::presentation::get_company_profile,
            company::presentation::save_company_profile,
            customers::presentation::list_customers,
            customers::presentation::save_customer,
            customers::presentation::delete_customer,
            demo::load_demo_data,
            export::save_customer_export,
            export::save_generated_file,
            export::backup_database,
            export::restore_database,
            products::list_products,
            products::save_product,
            products::delete_product,
            invoices::list_invoices,
            invoices::create_invoice_draft,
            invoices::get_invoice_draft,
            invoices::add_invoice_payment,
            invoices::issue_invoice,
            invoices::delete_invoice_draft,
            dashboard::get_dashboard_metrics,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
