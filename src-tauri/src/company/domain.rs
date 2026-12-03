use crate::phone::is_valid_phone;
use crate::tax_id::{is_valid_spanish_tax_id, normalize_tax_id};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct CompanyProfile {
    pub legal_name: String,
    pub tax_id: String,
    pub address: String,
    pub postal_code: String,
    pub city: String,
    pub province: String,
    pub country_code: String,
    pub email: String,
    pub phone: String,
    #[sqlx(default)]
    pub logo_data_url: String,
}

impl CompanyProfile {
    pub fn validate(self) -> Result<Self, &'static str> {
        let legal_name = self.legal_name.trim();
        if legal_name.is_empty() {
            return Err("El nombre o razón social es obligatorio.");
        }

        let country_code = if self.country_code.trim().is_empty() {
            "ES".to_owned()
        } else {
            self.country_code.trim().to_uppercase()
        };
        let tax_id = normalize_tax_id(&self.tax_id);
        if country_code == "ES" && !tax_id.is_empty() && !is_valid_spanish_tax_id(&tax_id) {
            return Err("El NIF/NIE/CIF no es válido para España.");
        }
        if !is_valid_phone(&self.phone, &country_code) {
            return Err("El teléfono no tiene un formato válido.");
        }

        Ok(Self {
            legal_name: legal_name.to_owned(),
            tax_id,
            address: self.address.trim().to_owned(),
            postal_code: self.postal_code.trim().to_owned(),
            city: self.city.trim().to_owned(),
            province: self.province.trim().to_owned(),
            country_code,
            email: self.email.trim().to_owned(),
            phone: self.phone.trim().to_owned(),
            logo_data_url: self.logo_data_url,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::CompanyProfile;

    #[test]
    fn trims_fields_and_normalizes_identifiers() {
        let profile = CompanyProfile {
            legal_name: "  Empresa Ejemplo SL  ".into(),
            tax_id: " b12345674 ".into(),
            country_code: " es ".into(),
            ..CompanyProfile::default()
        }
        .validate()
        .unwrap();

        assert_eq!(profile.legal_name, "Empresa Ejemplo SL");
        assert_eq!(profile.tax_id, "B12345674");
        assert_eq!(profile.country_code, "ES");
    }

    #[test]
    fn requires_a_legal_name() {
        assert!(CompanyProfile::default().validate().is_err());
    }
}
