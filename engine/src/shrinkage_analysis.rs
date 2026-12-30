//! Differential shrinkage analysis of a composite steel-concrete I-girder.
//!
//! EXPLICIT STRUCTURAL ASSUMPTIONS
//! ------------------------------
//! 1. Stage of composite action: full shear connection is assumed to exist from the
//!    reference strain state onwards. At that reference state both steel and concrete
//!    are stress-free (no locked-in construction-stage stresses are included).
//! 2. Reference strain state: steel free shrinkage strain = 0; concrete undergoes an
//!    imposed free shrinkage contraction of magnitude `eps_cs` (positive = shortening).
//!    The user-supplied `degree_of_restraint` (0..1) scales the effective free shrinkage
//!    strain; 1.0 represents 100% restraint against differential shrinkage.
//! 3. Compatibility: plane sections remain plane, so ε(y) = ε0 + κ(y - y_NA) is common
//!    to steel and concrete at the interface (no slip).
//! 4. Equilibrium: with no external force or moment applied by the shrinkage action,
//!    ΣF = 0 and ΣM = 0 over the whole composite cross-section.
//! 5. Linear-elastic materials; creep is NOT explicitly modelled (use an effective /
//!    long-term shrinkage strain input if long-term behaviour is required).
//!
//! DERIVATION (transformed to equivalent steel, concrete area / n)
//! -------------------------------------------------------------
//!   σ_s(y) = Es [ ε0 + κ (y - y_NA) ]
//!   σ_c(y) = Ec [ ε0 + κ (y - y_NA) + eps_cs ]
//!   A_c,tr = A_c / n,  A_tr = A_s + A_c,tr,  y_c,tr = concrete transformed centroid
//!   P = Es * eps_cs * A_c,tr = Ec * eps_cs * A_c   (equivalent shrinkage force)
//!   M = P * (y_c,tr - y_NA)                        (equivalent shrinkage moment)
//!   ε0 = -P / (Es * A_tr)
//!   κ  = -M / (Es * I_tr)
//!   Steel:  σ_ax = -P / A_tr ,        σ_b(y) = -M (y - y_NA) / I_tr
//!   Concrete: σ_ax = (-P/A_tr + Es*eps_cs)/n = Ec*eps_cs*A_s/A_tr ,
//!           σ_b(y) = -M (y - y_NA) / (n * I_tr)
//! This satisfies ΣF = 0 and ΣM = 0 exactly, and σ_c = (σ_s + Es*eps_cs)/n everywhere.

use crate::composite_section::CompositeSection;
use crate::concrete_section::ConcreteSection;
use crate::model::Input;
use crate::steel_section::SteelSection;

#[derive(Clone, Debug)]
pub struct ShrinkageResult {
    pub eps_cs: f64,                   // effective free shrinkage strain (decimal, positive = contraction)
    pub eps_cs_microstrain: f64,
    pub degree_of_restraint: f64,
    pub steel_area: f64,               // mm^2
    pub concrete_area: f64,            // mm^2 (slab + haunch)
    pub transformed_concrete_area: f64,// mm^2
    pub transformed_area: f64,         // mm^2
    pub neutral_axis: f64,             // mm from bottom of bottom flange
    pub concrete_transformed_centroid: f64, // mm
    pub ixx_transformed: f64,          // mm^4
    pub shrinkage_force_n: f64,        // N (positive magnitude; compressive on composite section)
    pub shrinkage_moment_nmm: f64,     // N.mm
    pub strain_at_na: f64,             // ε0
    pub curvature_per_mm: f64,         // κ
    pub axial_stress_steel: f64,       // MPa (uniform)
    pub axial_stress_concrete: f64,    // MPa (uniform)
    pub zero_stress_y_steel: Option<f64>,
}

pub fn analyze_shrinkage(
    input: &Input,
    steel: &SteelSection,
    conc: &ConcreteSection,
    comp: &CompositeSection,
) -> ShrinkageResult {
    let n = comp.n;
    let eps_cs = input.shrinkage_microstrain * 1.0e-6 * input.degree_of_restraint;
    let a_s = steel.steel_area;
    let a_c = conc.gross_area;
    let a_c_tr = conc.transformed_area;
    let a_tr = comp.props.area;
    let y_na = comp.props.y_bar;
    let y_c_tr = conc.transformed_y;
    let i_tr = comp.props.ixx;

    let p = input.ec * eps_cs * a_c; // = Es * eps_cs * a_c_tr
    let m = p * (y_c_tr - y_na);
    let eps0 = if input.es > 0.0 && a_tr > 0.0 { -p / (input.es * a_tr) } else { 0.0 };
    let kappa = if input.es > 0.0 && i_tr > 0.0 { -m / (input.es * i_tr) } else { 0.0 };
    let ax_s = if a_tr > 0.0 { -p / a_tr } else { 0.0 };
    let ax_c = if a_tr > 0.0 { (-p / a_tr + input.es * eps_cs) / n } else { 0.0 };

    let zero_stress_y_steel = if m.abs() > 1e-9 && i_tr > 0.0 {
        Some(y_na - (p / a_tr) * (i_tr / m))
    } else {
        None
    };

    ShrinkageResult {
        eps_cs,
        eps_cs_microstrain: eps_cs * 1.0e6,
        degree_of_restraint: input.degree_of_restraint,
        steel_area: a_s,
        concrete_area: a_c,
        transformed_concrete_area: a_c_tr,
        transformed_area: a_tr,
        neutral_axis: y_na,
        concrete_transformed_centroid: y_c_tr,
        ixx_transformed: i_tr,
        shrinkage_force_n: p,
        shrinkage_moment_nmm: m,
        strain_at_na: eps0,
        curvature_per_mm: kappa,
        axial_stress_steel: ax_s,
        axial_stress_concrete: ax_c,
        zero_stress_y_steel,
    }
}

/// Axial stress component at a fibre (MPa, tension positive).
pub fn axial_component(res: &ShrinkageResult, is_concrete: bool) -> f64 {
    if is_concrete { res.axial_stress_concrete } else { res.axial_stress_steel }
}

/// Bending stress component at a fibre (MPa, tension positive).
pub fn bending_component(res: &ShrinkageResult, y: f64, is_concrete: bool) -> f64 {
    if res.ixx_transformed <= 0.0 { return 0.0; }
    // n derived from A_c / A_c,tr (falls back safely when concrete area is zero)
    let n = if res.transformed_concrete_area > 0.0 {
        res.concrete_area / res.transformed_concrete_area
    } else {
        1.0
    };
    let div = if is_concrete { n } else { 1.0 };
    -res.shrinkage_moment_nmm * (y - res.neutral_axis) / res.ixx_transformed / div
}

/// Combined shrinkage stress at a fibre (MPa, tension positive).
pub fn combined_component(res: &ShrinkageResult, y: f64, is_concrete: bool) -> f64 {
    axial_component(res, is_concrete) + bending_component(res, y, is_concrete)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::composite_section::build_composite_section;
    use crate::concrete_section::build_concrete_section;
    use crate::steel_section::build_steel_section;

    fn integration_check(inp: &Input) {
        let n = inp.effective_modular_ratio();
        let s = build_steel_section(inp);
        let c = build_concrete_section(inp, s.y_top, n);
        let comp = build_composite_section(inp, &s, &c, n);
        let r = analyze_shrinkage(inp, &s, &c, &comp);

        let mut force = 0.0;
        let mut moment = 0.0;
        for rect in &s.rects {
            let yc = rect.y;
            let f = combined_component(&r, yc, false) * rect.gross_area();
            force += f;
            // ∫ σ (y - y_NA) dA = σ(yc) * A * (yc - y_NA) + σ' * I_local; σ' = -M/I_tr
            let slope = -r.shrinkage_moment_nmm / r.ixx_transformed;
            moment += f * (yc - r.neutral_axis) + slope * rect.gross_area() * rect.h.powi(2) / 12.0;
        }
        for rect in &c.rects {
            let yc = rect.y;
            let f = combined_component(&r, yc, true) * rect.gross_area();
            force += f;
            let slope = -r.shrinkage_moment_nmm / (r.ixx_transformed * n);
            moment += f * (yc - r.neutral_axis) + slope * rect.gross_area() * rect.h.powi(2) / 12.0;
        }
        assert!(force.abs() < 1e-5 * r.shrinkage_force_n.max(1.0), "Force not in equilibrium: {} N", force);
        assert!(moment.abs() < 1e-5 * r.shrinkage_moment_nmm.abs().max(1.0), "Moment not in equilibrium: {} Nmm", moment);
    }

    #[test]
    fn shrinkage_satisfies_force_and_moment_equilibrium() {
        integration_check(&Input::default());
        let mut inp = Input::default();
        inp.slab_offset_x = 250.0;
        inp.th = 80.0;
        inp.tc = 200.0;
        inp.shrinkage_microstrain = 500.0;
        inp.degree_of_restraint = 0.75;
        integration_check(&inp);
    }

    #[test]
    fn shrinkage_puts_steel_top_in_compression_and_concrete_in_tension() {
        let inp = Input::default();
        let n = inp.effective_modular_ratio();
        let s = build_steel_section(&inp);
        let c = build_concrete_section(&inp, s.y_top, n);
        let comp = build_composite_section(&inp, &s, &c, n);
        let r = analyze_shrinkage(&inp, &s, &c, &comp);
        assert!(r.shrinkage_force_n > 0.0);
        assert!(r.shrinkage_moment_nmm > 0.0);
        assert!(combined_component(&r, s.y_top, false) < 0.0);
        assert!(combined_component(&r, 0.0, false) > 0.0);
        assert!(combined_component(&r, c.slab_bottom, true) > 0.0);
        // Compatibility: σ_c = (σ_s + Es*eps_cs) / n at the interface
        let sig_s_at_iface = combined_component(&r, s.y_top, false);
        let sig_c_at_iface = combined_component(&r, s.y_top, true);
        assert!((sig_c_at_iface - (sig_s_at_iface + inp.es * r.eps_cs) / n).abs() < 1e-8);
    }
}
