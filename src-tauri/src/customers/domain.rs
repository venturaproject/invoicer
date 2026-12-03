use crate::phone::is_valid_phone;
use crate::tax_id::{is_valid_spanish_tax_id, normalize_tax_id};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Customer {
    pub id: String,
    pub legal_name: String,
    pub tax_id: String,
    pub address: String,
    pub postal_code: String,
    pub city: String,
    pub province: String,
    pub country_code: String,
    pub email: String,
    pub phone: String,
    pub notes: String,
    pub logo_data_url: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct CustomerInput {
    pub id: Option<String>,
    pub legal_name: String,
    pub tax_id: String,
    pub address: String,
    pub postal_code: String,
    pub city: String,
    pub province: String,
    pub country_code: String,
    pub email: String,
    pub phone: String,
    pub notes: String,
    #[serde(default)]
    pub logo_data_url: String,
}

impl CustomerInput {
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
            id: self
                .id
                .map(|id| id.trim().to_owned())
                .filter(|id| !id.is_empty()),
            legal_name: legal_name.to_owned(),
            tax_id,
            address: self.address.trim().to_owned(),
            postal_code: self.postal_code.trim().to_owned(),
            city: self.city.trim().to_owned(),
            province: self.province.trim().to_owned(),
            country_code,
            email: self.email.trim().to_owned(),
            phone: self.phone.trim().to_owned(),
            notes: self.notes.trim().to_owned(),
            logo_data_url: self.logo_data_url,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::CustomerInput;

    #[test]
    fn validates_and_normalizes_customer_input() {
        let customer = CustomerInput {
            legal_name: "  Cliente Ejemplo  ".into(),
            tax_id: " b12345674 ".into(),
            country_code: " es ".into(),
            ..CustomerInput::default()
        }
        .validate()
        .unwrap();

        assert_eq!(customer.legal_name, "Cliente Ejemplo");
        assert_eq!(customer.tax_id, "B12345674");
        assert_eq!(customer.country_code, "ES");
    }

    #[test]
    fn requires_a_customer_name() {
        assert!(CustomerInput::default().validate().is_err());
    }
}
