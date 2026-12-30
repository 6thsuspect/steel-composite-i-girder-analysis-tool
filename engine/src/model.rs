//! Input / output data model shared by native tests and the WASM boundary.

use crate::json::{get_bool, get_f64, get_str, parse_kv};

/// All units are mm, N, MPa unless noted in the field comment.
/// Coordinates: x = 0 at web centreline, y = 0 at bottom surface of bottom flange,
/// y increasing upward through steel girder, haunch and concrete slab.
#[derive(Clone, Debug)]
pub struct Input {
    // Steel girder geometry (mm)
    pub btf: f64,
    pub ttf: f64,
    pub hw: f64,
    pub tw: f64,
    pub bbf: f64,
    pub tbf: f64,

    // Concrete slab & haunch geometry (mm)
    pub beff: f64,
    pub tc: f64,
    pub th: f64,              // haunch thickness (vertical distance steel top -> slab soffit)
    pub bh: f64,              // haunch width
    pub slab_offset_x: f64,   // horizontal eccentricity of slab/haunch relative to web CL
    pub slab_gap_y: f64,      // user-defined vertical distance from haunch top / steel top to slab soffit
    pub haunch_enabled: bool,

    // Steel material
    pub es: f64,              // MPa
    pub nu: f64,
    pub fy: f64,              // MPa
    pub steel_density: f64,   // kg/m^3

    // Concrete material
    pub concrete_grade: String,
    pub ec: f64,              // MPa
    pub modular_ratio: f64,   // n = Es / Ec (can be manually overridden)
    pub auto_modular_ratio: bool,
    pub concrete_density: f64, // kg/m^3

    // Applied loading
    pub m_sag: f64,           // kN.m (positive sagging)
    pub m_hog: f64,           // kN.m (positive magnitude of hogging)
    pub m_extra: f64,         // kN.m (signed additional moment)
    pub axial_force: f64,     // kN (positive tension)

    // Shrinkage
    pub shrinkage_microstrain: f64, // positive = contraction, microstrain (me)
    pub degree_of_restraint: f64,   // 0..1 (1 = full restraint)

    // Point / slider location (mm)
    pub point_x: f64,
    pub point_y: f64,
    pub slider_y: f64,

    // Combination switches
    pub include_bending: bool,
    pub include_shrinkage: bool,
    pub include_axial: bool,
    pub steel_only_bending: bool,
}

impl Default for Input {
    fn default() -> Self {
        let es = 200_000.0;
        let ec = concrete_ec_from_grade("M30");
        Self {
            btf: 300.0,
            ttf: 20.0,
            hw: 1000.0,
            tw: 12.0,
            bbf: 300.0,
            tbf: 25.0,
            beff: 2000.0,
            tc: 150.0,
            th: 40.0,
            bh: 360.0,
            slab_offset_x: 0.0,
            slab_gap_y: 0.0,
            haunch_enabled: true,
            es,
            nu: 0.3,
            fy: 250.0,
            steel_density: 7850.0,
            concrete_grade: "M30".to_string(),
            ec,
            modular_ratio: es / ec,
            auto_modular_ratio: true,
            concrete_density: 2500.0,
            m_sag: 1500.0,
            m_hog: 0.0,
            m_extra: 0.0,
            axial_force: 0.0,
            shrinkage_microstrain: 300.0,
            degree_of_restraint: 1.0,
            point_x: 0.0,
            point_y: 0.0,
            slider_y: 0.0,
            include_bending: true,
            include_shrinkage: true,
            include_axial: true,
            steel_only_bending: false,
        }
    }
}

impl Input {
    pub fn from_kv(text: &str) -> Self {
        let map = parse_kv(text);
        let mut inp = Input::default();
        inp.btf = get_f64(&map, "btf", inp.btf);
        inp.ttf = get_f64(&map, "ttf", inp.ttf);
        inp.hw = get_f64(&map, "hw", inp.hw);
        inp.tw = get_f64(&map, "tw", inp.tw);
        inp.bbf = get_f64(&map, "bbf", inp.bbf);
        inp.tbf = get_f64(&map, "tbf", inp.tbf);

        inp.beff = get_f64(&map, "beff", inp.beff);
        inp.tc = get_f64(&map, "tc", inp.tc);
        inp.th = get_f64(&map, "th", inp.th);
        inp.bh = get_f64(&map, "bh", inp.bh);
        inp.slab_offset_x = get_f64(&map, "slab_offset_x", inp.slab_offset_x);
        inp.slab_gap_y = get_f64(&map, "slab_gap_y", inp.slab_gap_y);
        inp.haunch_enabled = get_bool(&map, "haunch_enabled", inp.haunch_enabled);

        inp.es = get_f64(&map, "es", inp.es);
        inp.nu = get_f64(&map, "nu", inp.nu);
        inp.fy = get_f64(&map, "fy", inp.fy);
        inp.steel_density = get_f64(&map, "steel_density", inp.steel_density);

        inp.concrete_grade = get_str(&map, "concrete_grade", "M30").to_string();
        inp.ec = get_f64(&map, "ec", inp.ec);
        inp.auto_modular_ratio = get_bool(&map, "auto_modular_ratio", inp.auto_modular_ratio);
        inp.modular_ratio = get_f64(&map, "modular_ratio", inp.es / inp.ec);
        inp.concrete_density = get_f64(&map, "concrete_density", inp.concrete_density);

        inp.m_sag = get_f64(&map, "m_sag", inp.m_sag);
        inp.m_hog = get_f64(&map, "m_hog", inp.m_hog);
        inp.m_extra = get_f64(&map, "m_extra", inp.m_extra);
        inp.axial_force = get_f64(&map, "axial_force", inp.axial_force);

        inp.shrinkage_microstrain = get_f64(&map, "shrinkage_microstrain", inp.shrinkage_microstrain);
        inp.degree_of_restraint = get_f64(&map, "degree_of_restraint", inp.degree_of_restraint);

        inp.point_x = get_f64(&map, "point_x", inp.point_x);
        inp.point_y = get_f64(&map, "point_y", inp.point_y);
        inp.slider_y = get_f64(&map, "slider_y", inp.slider_y);

        inp.include_bending = get_bool(&map, "include_bending", inp.include_bending);
        inp.include_shrinkage = get_bool(&map, "include_shrinkage", inp.include_shrinkage);
        inp.include_axial = get_bool(&map, "include_axial", inp.include_axial);
        inp.steel_only_bending = get_bool(&map, "steel_only_bending", inp.steel_only_bending);
        inp
    }

    pub fn effective_modular_ratio(&self) -> f64 {
        if self.auto_modular_ratio {
            self.es / self.ec
        } else {
            self.modular_ratio
        }
    }

    /// Net applied bending moment in kN.m (sagging positive).
    pub fn net_moment_knm(&self) -> f64 {
        self.m_sag - self.m_hog + self.m_extra
    }

    /// Net applied bending moment in N.mm.
    pub fn net_moment_nmm(&self) -> f64 {
        self.net_moment_knm() * 1.0e6
    }
}

pub fn concrete_ec_from_grade(grade: &str) -> f64 {
    let fck: f64 = match grade.trim().to_uppercase().as_str() {
        "M20" => 20.0,
        "M25" => 25.0,
        "M30" => 30.0,
        "M35" => 35.0,
        "M40" => 40.0,
        "M45" => 45.0,
        "M50" => 50.0,
        _ => 30.0,
    };
    // IS 456:2004 short-term static modulus Ec = 5000 * sqrt(fck) MPa
    5000.0 * fck.sqrt()
}

#[derive(Clone, Debug)]
pub struct ValidationIssue {
    pub field: String,
    pub severity: String, // "error" | "warning"
    pub message: String,
}

impl ValidationIssue {
    pub fn error(field: &str, message: &str) -> Self {
        Self { field: field.to_string(), severity: "error".to_string(), message: message.to_string() }
    }
    pub fn warning(field: &str, message: &str) -> Self {
        Self { field: field.to_string(), severity: "warning".to_string(), message: message.to_string() }
    }
    pub fn to_json(&self) -> crate::json::Json {
        crate::json::Json::obj(vec![
            ("field", crate::json::Json::Str(self.field.clone())),
            ("severity", crate::json::Json::Str(self.severity.clone())),
            ("message", crate::json::Json::Str(self.message.clone())),
        ])
    }
}
