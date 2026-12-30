//! Steel composite I-girder elastic stress analysis engine.
//!
//! All structural calculations are performed here in Rust and exposed to the browser
//! through a small, dependency-free WebAssembly ABI (see `analyze_str` / WASM exports).

pub mod bending_stress;
pub mod composite_section;
pub mod concrete_section;
pub mod json;
pub mod model;
pub mod section_properties;
pub mod shrinkage_analysis;
pub mod steel_section;
pub mod stress_distribution;
pub mod validation;

use model::Input;
use stress_distribution::full_analysis;

/// Analyze a flat key=value input payload and return a JSON result string.
pub fn analyze_str(payload: &str) -> String {
    let input = Input::from_kv(payload);
    full_analysis(&input).to_string()
}

// ---------------------------------------------------------------------------
// WebAssembly ABI
// ---------------------------------------------------------------------------
// JS side:
//   const ptr = wasm.alloc(bytes.length);
//   new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
//   wasm.analyze(ptr, bytes.length);
//   const out = new Uint8Array(wasm.memory.buffer, wasm.result_ptr(), wasm.result_len());
//   const result = JSON.parse(new TextDecoder().decode(out));
//   wasm.free_input(ptr, bytes.length);
//   wasm.free_result();

static mut LAST_RESULT: Option<Vec<u8>> = None;

#[no_mangle]
pub extern "C" fn abi_version() -> u32 {
    1
}

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    let mut buf = vec![0u8; len];
    let ptr = buf.as_mut_ptr();
    std::mem::forget(buf);
    ptr
}

/// Free a buffer allocated by `alloc`. `len` must equal the length passed to `alloc`.
#[no_mangle]
pub unsafe extern "C" fn free_input(ptr: *mut u8, len: usize) {
    if !ptr.is_null() {
        drop(Vec::from_raw_parts(ptr, 0, len));
    }
}

#[no_mangle]
pub unsafe extern "C" fn analyze(ptr: *const u8, len: usize) -> i32 {
    if ptr.is_null() {
        return -1;
    }
    let bytes = std::slice::from_raw_parts(ptr, len);
    let ok = std::panic::catch_unwind(|| {
        let payload = String::from_utf8_lossy(bytes);
        let result = analyze_str(&payload);
        LAST_RESULT = Some(result.into_bytes());
    });
    if ok.is_ok() { 0 } else { -2 }
}

#[no_mangle]
pub extern "C" fn result_ptr() -> *const u8 {
    unsafe {
        match &*std::ptr::addr_of!(LAST_RESULT) {
            Some(v) => v.as_ptr(),
            None => std::ptr::null(),
        }
    }
}

#[no_mangle]
pub extern "C" fn result_len() -> usize {
    unsafe {
        match &*std::ptr::addr_of!(LAST_RESULT) {
            Some(v) => v.len(),
            None => 0,
        }
    }
}

#[no_mangle]
pub unsafe extern "C" fn free_result() {
    LAST_RESULT = None;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn analyze_str_returns_valid_json_with_required_sections() {
        let s = analyze_str("btf=300\nttf=20\nhw=1000\ntw=12\nbbf=300\ntbf=25\n");
        assert!(s.starts_with('{'));
        for key in [
            "\"valid\":true", "\"steel_section\"", "\"concrete_section\"",
            "\"composite_section\"", "\"shrinkage\"", "\"fibres\"",
            "\"selected_point\"", "\"slider_point\"", "\"profile\"",
        ] {
            assert!(s.contains(key), "missing {}", key);
        }
    }

    #[test]
    fn invalid_input_reports_error_without_panicking() {
        let s = analyze_str("tw=0\nec=-5\n");
        assert!(s.contains("\"valid\":false"));
        assert!(s.contains("\"field\":\"tw\""));
    }
}
