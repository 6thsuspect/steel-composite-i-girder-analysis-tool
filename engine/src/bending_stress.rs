//! Elastic bending stress calculations using the transformed-section method.
//!
//! Sign convention:
//!   Tension = positive, Compression = negative.
//!   Sagging moment = positive (negative stress / compression at top fibres).
//!   y measured upward from bottom of bottom flange; neutral axis at props.y_bar.

use crate::composite_section::CompositeSection;
use crate::concrete_section::{critical_concrete_fibres, ConcreteSection};
use crate::model::Input;
use crate::section_properties::SectionProperties;
use crate::steel_section::{critical_steel_fibres, SteelSection};

/// Bending stress in a material whose modulus ratio is `m = Es/E_mat`.
/// For concrete, m = n so σ_c = σ_transformed / n (strain compatibility).
pub fn bending_stress_at_y(y: f64, props: &SectionProperties, m: f64, moment_nmm: f64) -> f64 {
    if props.ixx <= 0.0 || m <= 0.0 {
        return 0.0;
    }
    moment_nmm * (props.y_bar - y) / props.ixx / m
}

/// Uniform axial stress in a material (positive tension).
pub fn axial_stress_in_material(axial_n: f64, props: &SectionProperties, m: f64) -> f64 {
    if props.area <= 0.0 || m <= 0.0 {
        return 0.0;
    }
    axial_n / props.area / m
}

/// Effective bending properties for Module 1: composite transformed or steel-only.
pub fn active_bending_properties<'a>(
    input: &Input,
    steel: &'a SteelSection,
    comp: &'a CompositeSection,
) -> &'a SectionProperties {
    if input.steel_only_bending {
        &steel.props
    } else {
        &comp.props
    }
}

pub fn active_bending_modulus_factor(input: &Input, n: f64, is_concrete: bool) -> f64 {
    if input.steel_only_bending {
        if is_concrete { 0.0 } else { 1.0 }
    } else if is_concrete {
        n
    } else {
        1.0
    }
}

#[derive(Clone, Debug)]
pub struct FibreStress {
    pub name: String,
    pub material: String,
    pub y: f64,
    pub distance_from_na: f64,
    pub bending: f64,
    pub axial: f64,
    pub shrinkage: f64,
    pub combined: f64,
    pub condition: String,
}

pub fn stress_condition(stress: f64, tol: f64) -> &'static str {
    if stress > tol { "Tension" } else if stress < -tol { "Compression" } else { "Zero" }
}

/// Build stresses at all 6 steel critical fibres plus concrete top & bottom.
/// `shrinkage_stress` is a closure returning the shrinkage stress at (material, y).
pub fn critical_fibre_stresses<F>(
    input: &Input,
    steel: &SteelSection,
    conc: &ConcreteSection,
    comp: &CompositeSection,
    shrinkage_stress: F,
) -> Vec<FibreStress>
where
    F: Fn(bool, f64) -> f64,
{
    let props = active_bending_properties(input, steel, comp);
    let moment = input.net_moment_nmm();
    let axial_n = if input.include_axial { input.axial_force * 1000.0 } else { 0.0 };
    let mut rows = Vec::new();

    for (label, y) in critical_steel_fibres(steel) {
        let m = active_bending_modulus_factor(input, comp.n, false);
        let bending = if input.include_bending { bending_stress_at_y(y, props, m, moment) } else { 0.0 };
        let axial = axial_stress_in_material(axial_n, &comp.props, 1.0);
        let shrinkage = if input.include_shrinkage { shrinkage_stress(false, y) } else { 0.0 };
        let combined = bending + axial + shrinkage;
        rows.push(FibreStress {
            name: label.to_string(),
            material: "steel".to_string(),
            y,
            distance_from_na: y - comp.props.y_bar,
            bending,
            axial,
            shrinkage,
            combined,
            condition: stress_condition(combined, 1e-6).to_string(),
        });
    }
    for (label, y) in critical_concrete_fibres(conc) {
        let m = active_bending_modulus_factor(input, comp.n, true);
        let bending = if input.include_bending { bending_stress_at_y(y, props, m, moment) } else { 0.0 };
        let axial = axial_stress_in_material(axial_n, &comp.props, comp.n);
        let shrinkage = if input.include_shrinkage { shrinkage_stress(true, y) } else { 0.0 };
        let combined = bending + axial + shrinkage;
        rows.push(FibreStress {
            name: label.to_string(),
            material: "concrete".to_string(),
            y,
            distance_from_na: y - comp.props.y_bar,
            bending,
            axial,
            shrinkage,
            combined,
            condition: stress_condition(combined, 1e-6).to_string(),
        });
    }
    rows
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::composite_section::build_composite_section;
    use crate::concrete_section::build_concrete_section;
    use crate::steel_section::build_steel_section;

    #[test]
    fn sagging_moment_compresses_top_and_tensions_bottom() {
        let inp = Input::default();
        let n = inp.effective_modular_ratio();
        let s = build_steel_section(&inp);
        let c = build_concrete_section(&inp, s.y_top, n);
        let comp = build_composite_section(&inp, &s, &c, n);
        let m = 1000.0e6;
        let s_top = bending_stress_at_y(s.y_top, &comp.props, 1.0, m);
        let s_bot = bending_stress_at_y(0.0, &comp.props, 1.0, m);
        let c_top = bending_stress_at_y(c.slab_top, &comp.props, n, m);
        assert!(s_top < 0.0 && s_bot > 0.0 && c_top < 0.0);
        // Concrete stress is 1/n of the transformed equivalent stress at the same fibre
        assert!((s_top - c_top * n * (comp.props.y_bar - s.y_top) / (comp.props.y_bar - c.slab_top)).abs() < 1e-9);
    }
}
