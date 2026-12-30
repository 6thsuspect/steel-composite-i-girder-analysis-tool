//! Minimal, dependency-free JSON writer and flat key=value input parser.
//! Used by the WASM boundary so the engine compiles with zero external crates.

use std::collections::HashMap;

#[derive(Clone, Debug, PartialEq)]
pub enum Json {
    Null,
    Bool(bool),
    Num(f64),
    Str(String),
    Arr(Vec<Json>),
    Obj(Vec<(String, Json)>),
}

impl Json {
    pub fn num(v: f64) -> Json {
        if v.is_finite() {
            Json::Num(v)
        } else {
            Json::Null
        }
    }

    pub fn obj(pairs: Vec<(&str, Json)>) -> Json {
        Json::Obj(pairs.into_iter().map(|(k, v)| (k.to_string(), v)).collect())
    }

    pub fn write(&self, out: &mut String) {
        match self {
            Json::Null => out.push_str("null"),
            Json::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
            Json::Num(n) => {
                // Enough precision for engineering reporting without exponent noise for typical values.
                if *n == 0.0 {
                    out.push('0');
                } else {
                    out.push_str(&format!("{:.10}", n));
                    while out.ends_with('0') {
                        out.pop();
                    }
                    if out.ends_with('.') {
                        out.pop();
                    }
                }
            }
            Json::Str(s) => write_escaped(out, s),
            Json::Arr(items) => {
                out.push('[');
                for (i, item) in items.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    item.write(out);
                }
                out.push(']');
            }
            Json::Obj(pairs) => {
                out.push('{');
                for (i, (k, v)) in pairs.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    write_escaped(out, k);
                    out.push(':');
                    v.write(out);
                }
                out.push('}');
            }
        }
    }

    pub fn to_string(&self) -> String {
        let mut s = String::with_capacity(4096);
        self.write(&mut s);
        s
    }
}

fn write_escaped(out: &mut String, s: &str) {
    out.push('"');
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
}

/// Parse a flat `key=value` payload (one entry per line, '#' comments allowed).
pub fn parse_kv(input: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    for line in input.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if let Some((k, v)) = line.split_once('=') {
            map.insert(k.trim().to_string(), v.trim().to_string());
        }
    }
    map
}

pub fn get_f64(map: &HashMap<String, String>, key: &str, default: f64) -> f64 {
    match map.get(key) {
        Some(s) => s.parse::<f64>().unwrap_or(f64::NAN),
        None => default,
    }
}

pub fn get_str<'a>(map: &'a HashMap<String, String>, key: &str, default: &'a str) -> &'a str {
    map.get(key).map(|s| s.as_str()).unwrap_or(default)
}

pub fn get_bool(map: &HashMap<String, String>, key: &str, default: bool) -> bool {
    map.get(key)
        .map(|s| s == "1" || s.eq_ignore_ascii_case("true"))
        .unwrap_or(default)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_kv_and_numbers() {
        let m = parse_kv("# comment\nBtf=300\nTtf=25.5\nflag=true\ngrade=M30\n");
        assert_eq!(get_f64(&m, "Btf", 0.0), 300.0);
        assert_eq!(get_f64(&m, "Ttf", 0.0), 25.5);
        assert_eq!(get_f64(&m, "missing", 42.0), 42.0);
        assert!(get_bool(&m, "flag", false));
        assert_eq!(get_str(&m, "grade", "custom"), "M30");
    }

    #[test]
    fn serializes_json_safely() {
        let v = Json::obj(vec![
            ("a", Json::num(1.25)),
            ("b", Json::Str("M30 \"grade\"".into())),
            ("c", Json::Arr(vec![Json::Bool(true), Json::Null])),
        ]);
        assert_eq!(v.to_string(), r#"{"a":1.25,"b":"M30 \"grade\"","c":[true,null]}"#);
    }
}
