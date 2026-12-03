const DNI_LETTERS: &[u8; 23] = b"TRWAGMYFPDXBNJZSQVHLCKE";
const CIF_LETTERS: &[u8; 10] = b"JABCDEFGHI";

pub fn normalize_tax_id(value: &str) -> String {
    value
        .chars()
        .filter(|character| !character.is_whitespace() && !matches!(character, '-' | '.'))
        .flat_map(char::to_uppercase)
        .collect()
}

pub fn is_valid_spanish_tax_id(value: &str) -> bool {
    let value = normalize_tax_id(value);
    let bytes = value.as_bytes();

    if bytes.len() == 9
        && bytes[..8].iter().all(u8::is_ascii_digit)
        && bytes[8].is_ascii_uppercase()
    {
        let number = value[..8].parse::<usize>().unwrap_or(usize::MAX);
        return number != usize::MAX && bytes[8] == DNI_LETTERS[number % DNI_LETTERS.len()];
    }

    if bytes.len() == 9
        && matches!(bytes[0], b'X' | b'Y' | b'Z')
        && bytes[1..8].iter().all(u8::is_ascii_digit)
        && bytes[8].is_ascii_uppercase()
    {
        let prefix = match bytes[0] {
            b'X' => "0",
            b'Y' => "1",
            _ => "2",
        };
        let number = format!("{prefix}{}", &value[1..8])
            .parse::<usize>()
            .unwrap_or(usize::MAX);
        return number != usize::MAX && bytes[8] == DNI_LETTERS[number % DNI_LETTERS.len()];
    }

    if bytes.len() == 9
        && matches!(bytes[0], b'K' | b'L' | b'M')
        && bytes[1..8].iter().all(u8::is_ascii_digit)
        && bytes[8].is_ascii_uppercase()
    {
        let number = value[1..8].parse::<usize>().unwrap_or(usize::MAX);
        return number != usize::MAX && bytes[8] == DNI_LETTERS[number % DNI_LETTERS.len()];
    }

    is_valid_cif(bytes)
}

fn is_valid_cif(value: &[u8]) -> bool {
    if value.len() != 9
        || !b"ABCDEFGHJNPQRSUVW".contains(&value[0])
        || !value[1..8].iter().all(u8::is_ascii_digit)
    {
        return false;
    }

    let mut sum = 0u32;
    for (index, digit) in value[1..8].iter().enumerate() {
        let digit = u32::from(digit - b'0');
        if index % 2 == 0 {
            let doubled = digit * 2;
            sum += doubled / 10 + doubled % 10;
        } else {
            sum += digit;
        }
    }
    let control = ((10 - sum % 10) % 10) as usize;
    let numeric_control = b'0' + control as u8;
    let letter_control = CIF_LETTERS[control];

    match value[0] {
        b'A' | b'B' | b'E' | b'H' => value[8] == numeric_control,
        b'P' | b'Q' | b'S' => value[8] == letter_control,
        _ => value[8] == numeric_control || value[8] == letter_control,
    }
}

#[cfg(test)]
mod tests {
    use super::{is_valid_spanish_tax_id, normalize_tax_id};

    #[test]
    fn validates_dni_nie_and_cif_checksums() {
        for tax_id in [
            "12345678Z",
            "X1234567L",
            "Y1234567X",
            "B12345674",
            "P1234567D",
        ] {
            assert!(is_valid_spanish_tax_id(tax_id), "{tax_id}");
        }
        for tax_id in ["12345678A", "X1234567A", "B12345679", "I12345678"] {
            assert!(!is_valid_spanish_tax_id(tax_id), "{tax_id}");
        }
    }

    #[test]
    fn accepts_common_separators_and_normalizes_case() {
        assert_eq!(normalize_tax_id(" x-123 4567 l "), "X1234567L");
        assert!(is_valid_spanish_tax_id("x-123 4567 l"));
    }
}
