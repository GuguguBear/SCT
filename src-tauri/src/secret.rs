const PREFIX: &str = "dpapi:";

pub fn protect(plain: &str) -> String {
    if plain.is_empty() || plain.starts_with(PREFIX) {
        return plain.to_string();
    }
    match protect_bytes(plain.as_bytes()) {
        Some(bytes) => format!("{PREFIX}{}", encode(&bytes)),
        None => plain.to_string(),
    }
}

pub fn unprotect(value: &str) -> String {
    let Some(encoded) = value.strip_prefix(PREFIX) else {
        return value.to_string();
    };
    decode(encoded)
        .and_then(|bytes| unprotect_bytes(&bytes))
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .unwrap_or_default()
}

pub fn is_protected(value: &str) -> bool {
    value.starts_with(PREFIX)
}

fn encode(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        out.push(HEX[(byte >> 4) as usize] as char);
        out.push(HEX[(byte & 0x0f) as usize] as char);
    }
    out
}

fn decode(text: &str) -> Option<Vec<u8>> {
    if text.len() % 2 != 0 {
        return None;
    }
    let mut out = Vec::with_capacity(text.len() / 2);
    let bytes = text.as_bytes();
    for chunk in bytes.chunks(2) {
        let hi = from_hex(chunk[0])?;
        let lo = from_hex(chunk[1])?;
        out.push((hi << 4) | lo);
    }
    Some(out)
}

fn from_hex(value: u8) -> Option<u8> {
    match value {
        b'0'..=b'9' => Some(value - b'0'),
        b'a'..=b'f' => Some(value - b'a' + 10),
        b'A'..=b'F' => Some(value - b'A' + 10),
        _ => None,
    }
}

#[cfg(windows)]
fn protect_bytes(plain: &[u8]) -> Option<Vec<u8>> {
    crypt(plain, true)
}

#[cfg(windows)]
fn unprotect_bytes(cipher: &[u8]) -> Option<Vec<u8>> {
    crypt(cipher, false)
}

#[cfg(not(windows))]
fn protect_bytes(_plain: &[u8]) -> Option<Vec<u8>> {
    None
}

#[cfg(not(windows))]
fn unprotect_bytes(_cipher: &[u8]) -> Option<Vec<u8>> {
    None
}

#[cfg(windows)]
fn crypt(input: &[u8], protect: bool) -> Option<Vec<u8>> {
    use std::ptr;
    use windows_sys::Win32::Foundation::{LocalFree, BOOL};
    use windows_sys::Win32::Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };

    let mut input_blob = CRYPT_INTEGER_BLOB {
        cbData: input.len() as u32,
        pbData: input.as_ptr() as *mut u8,
    };
    let mut output_blob = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: ptr::null_mut(),
    };
    let ok: BOOL = unsafe {
        if protect {
            CryptProtectData(
                &mut input_blob,
                ptr::null(),
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output_blob,
            )
        } else {
            CryptUnprotectData(
                &mut input_blob,
                ptr::null_mut(),
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output_blob,
            )
        }
    };
    if ok == 0 || output_blob.pbData.is_null() {
        return None;
    }
    let bytes = unsafe { std::slice::from_raw_parts(output_blob.pbData, output_blob.cbData as usize) }.to_vec();
    unsafe {
        LocalFree(output_blob.pbData as _);
    }
    Some(bytes)
}

#[cfg(test)]
mod tests {
    use super::{is_protected, protect, unprotect};

    #[test]
    fn round_trip_keeps_secret() {
        let sealed = protect("sct-secret");
        if cfg!(windows) {
            assert!(is_protected(&sealed));
            assert_ne!(sealed, "sct-secret");
        }
        assert_eq!(unprotect(&sealed), "sct-secret");
        assert_eq!(unprotect("plain-old"), "plain-old");
        assert_eq!(protect(""), "");
    }
}
