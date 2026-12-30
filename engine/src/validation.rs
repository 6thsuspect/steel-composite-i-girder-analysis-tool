//! Input validation: dimensions, materials, loads, shrinkage and coordinates.

use crate::model::{Input, ValidationIssue};

pub fn validate(input: &Input) -> Vec<ValidationIssue> {
    let mut issues = Vec::new();

    let dims: [(&str, f64); 10] = [
        ("btf", input.btf), ("ttf", input.ttf), ("hw", input.hw),
        ("tw", input.tw), ("bbf", input.bbf), ("tbf", input.tbf),
        ("beff", input.beff), ("tc", input.tc),
        ("bh", input.bh), ("th", input.th),
    ];
    for (field, value) in dims {
        if !value.is_finite() {
            issues.push(ValidationIssue::error(field, "Value must be a finite number."));
        } else if value <= 0.0 {
            issues.push(ValidationIssue::error(field, "Dimension must be greater than zero."));
        } else if value > 100_000.0 {
            issues.push(ValidationIssue::error(field, "Dimension exceeds 100,000 mm; check units (mm expected)."));
        }
    }

    if input.haunch_enabled && (input.th <= 0.0 || input.bh <= 0.0) {
        issues.push(ValidationIssue::error("th", "Enabled haunch requires positive thickness and width."));
    }
    if !input.haunch_enabled && input.th > 0.0 {
        issues.push(ValidationIssue::warning("th", "Haunch is disabled; haunch thickness is ignored."));
    }
    if input.haunch_enabled && input.bh < input.tw {
        issues.push(ValidationIssue::warning("bh", "Haunch width is narrower than the web thickness."));
    }
    if !input.slab_offset_x.is_finite() || input.slab_offset_x.abs() > 100_000.0 {
        issues.push(ValidationIssue::error("slab_offset_x", "Invalid horizontal slab eccentricity."));
    }
    if !input.slab_gap_y.is_finite() || input.slab_gap_y < 0.0 || input.slab_gap_y > 10_000.0 {
        issues.push(ValidationIssue::error("slab_gap_y", "Slab-to-steel vertical distance must be between 0 and 10,000 mm."));
    }

    if !input.es.is_finite() || input.es <= 0.0 {
        issues.push(ValidationIssue::error("es", "Steel Young's modulus must be positive (MPa)."));
    }
    if !input.nu.is_finite() || input.nu < 0.0 || input.nu >= 0.5 {
        issues.push(ValidationIssue::error("nu", "Poisson's ratio must be in [0, 0.5)."));
    }
    if !input.fy.is_finite() || input.fy <= 0.0 {
        issues.push(ValidationIssue::error("fy", "Steel yield strength must be positive (MPa)."));
    }
    if !input.steel_density.is_finite() || input.steel_density < 0.0 {
        issues.push(ValidationIssue::error("steel_density", "Steel density must be non-negative."));
    }

    if !input.ec.is_finite() || input.ec <= 0.0 {
        issues.push(ValidationIssue::error("ec", "Concrete Young's modulus must be positive (MPa)."));
    }
    if !input.concrete_density.is_finite() || input.concrete_density < 0.0 {
        issues.push(ValidationIssue::error("concrete_density", "Concrete density must be non-negative."));
    }
    let n = input.effective_modular_ratio();
    if !n.is_finite() || n <= 0.0 {
        issues.push(ValidationIssue::error("modular_ratio", "Modular ratio n = Es/Ec must be positive."));
    } else if !input.auto_modular_ratio && (n - input.es / input.ec).abs() > 1.0e-6 {
        issues.push(ValidationIssue::warning(
            "modular_ratio",
            "Manual modular ratio differs from Es/Ec; verify that this is intentional.",
        ));
    }

    for (field, val) in [
        ("m_sag", input.m_sag), ("m_hog", input.m_hog),
        ("m_extra", input.m_extra), ("axial_force", input.axial_force),
    ] {
        if !val.is_finite() {
            issues.push(ValidationIssue::error(field, "Load must be a finite number."));
        }
    }

    if !input.shrinkage_microstrain.is_finite() || input.shrinkage_microstrain < 0.0 {
        issues.push(ValidationIssue::error("shrinkage_microstrain", "Shrinkage strain must be non-negative."));
    } else if input.shrinkage_microstrain > 20_000.0 {
        issues.push(ValidationIssue::error("shrinkage_microstrain", "Shrinkage exceeds 20,000 microstrain (2%); check units."));
    }
    if !input.degree_of_restraint.is_finite() || input.degree_of_restraint < 0.0 || input.degree_of_restraint > 1.0 {
        issues.push(ValidationIssue::error("degree_of_restraint", "Degree of restraint must be between 0 and 1."));
    }

    for (field, val) in [("point_x", input.point_x), ("point_y", input.point_y), ("slider_y", input.slider_y)] {
        if !val.is_finite() || val.abs() > 100_000.0 {
            issues.push(ValidationIssue::error(field, "Coordinate must be finite and within +/-100,000 mm."));
        }
    }

    issues
}

pub fn has_errors(issues: &[ValidationIssue]) -> bool {
    issues.iter().any(|i| i.severity == "error")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_input_is_valid() {
        let issues = validate(&Input::default());
        assert!(!has_errors(&issues), "{:?}", issues);
    }

    #[test]
    fn catches_invalid_dimensions_and_materials() {
        let mut inp = Input::default();
        inp.tw = 0.0;
        inp.ttf = -5.0;
        inp.ec = 0.0;
        inp.shrinkage_microstrain = -100.0;
        inp.nu = 0.8;
        let issues = validate(&inp);
        let fields: Vec<&str> = issues.iter().filter(|i| i.severity == "error").map(|i| i.field.as_str()).collect();
        assert!(fields.contains(&"tw"));
        assert!(fields.contains(&"ttf"));
        assert!(fields.contains(&"ec"));
        assert!(fields.contains(&"shrinkage_microstrain"));
        assert!(fields.contains(&"nu"));
    }
}
