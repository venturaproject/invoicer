pub fn is_valid_phone(value: &str, country_code: &str) -> bool {
    let value = value.trim();
    if value.is_empty() {
        return true;
    }

    let mut normalized = String::new();
    for (index, character) in value.chars().enumerate() {
        match character {
            '0'..='9' => normalized.push(character),
            '+' if index == 0 => normalized.push(character),
            ' ' | '-' | '.' | '(' | ')' => {}
            _ => return false,
        }
    }

    let is_international = normalized.starts_with('+') || normalized.starts_with("00");
    let digits = if let Some(number) = normalized.strip_prefix('+') {
        number
    } else if let Some(number) = normalized.strip_prefix("00") {
        number
    } else {
        normalized.as_str()
    };

    if !digits.bytes().all(|digit| digit.is_ascii_digit()) {
        return false;
    }

    if country_code.eq_ignore_ascii_case("ES") {
        let spanish_national = if let Some(number) = digits.strip_prefix("34") {
            if normalized.starts_with('+') || normalized.starts_with("0034") {
                number
            } else {
                digits
            }
        } else {
            digits
        };
        if is_international && !digits.starts_with("34") {
            return (8..=15).contains(&digits.len()) && !digits.starts_with('0');
        }
        return spanish_national.len() == 9
            && matches!(spanish_national.as_bytes()[0], b'6' | b'7' | b'8' | b'9');
    }

    if is_international {
        (8..=15).contains(&digits.len()) && !digits.starts_with('0')
    } else {
        (7..=15).contains(&digits.len())
    }
}

#[cfg(test)]
mod tests {
    use super::is_valid_phone;

    #[test]
    fn validates_spanish_national_and_international_formats() {
        for phone in [
            "612345678",
            "91 123 45 67",
            "+34 612 345 678",
            "0034 612345678",
        ] {
            assert!(is_valid_phone(phone, "ES"), "{phone}");
        }
        for phone in ["123456789", "+34 012345678", "61234567", "abc"] {
            assert!(!is_valid_phone(phone, "ES"), "{phone}");
        }
    }

    #[test]
    fn validates_generic_international_numbers_and_allows_empty_values() {
        assert!(is_valid_phone("+1 (202) 555-0123", "US"));
        assert!(is_valid_phone("", "ES"));
        assert!(!is_valid_phone("12", "US"));
    }
}
