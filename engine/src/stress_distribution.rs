//! Point stress evaluation and sampled stress distribution across the section depth.

use crate::bending_stress::{active_bending_modulus_factor, active_bending_properties, axial_stress_in_material, bending_stress_at_y};
use crate::composite_section::{build_composite_section, material_at, modular_factor_at, CompositeSection, Material};
use crate::concrete_section::build_concrete_section;
use crate::json::Json;
use crate::model::Input;
use crate::shrinkage_analysis::{analyze_shrinkage, combined_component as shrinkage_at, ShrinkageResult};
use crate::steel_section::build_steel_section;

#[derive(Clone, Debug)]
pub struct PointStress {
    pub x: f64,
    pub y: f64,
    pub material: Material,
    pub in_section: bool,
    pub distance_from_na: f64,
    pub bending: f64,
    pub shrinkage: f64,
    pub axial: f64,
    pub total: f64,
    pub condition: &'static str,
}

pub fn evaluate_point(
    input: &Input,
    steel: &crate::steel_section::SteelSection,
    conc: &crate::concrete_section::ConcreteSection,
    comp: &CompositeSection,
    shrink: &ShrinkageResult,
    x: f64,
    y: f64,
) -> PointStress {
    let material = material_at(steel, conc, x, y);
    let is_concrete = material == Material::Concrete;
    let props = active_bending_properties(input, steel, comp);
    let m_factor = modular_factor_at(steel, conc, x, y, comp.n);

    let in_section = material != Material::Void;
    let (bending, axial, shrinkage) = if !in_section {
        (0.0, 0.0, 0.0)
    } else {
        let bending = if input.include_bending {
            let m_b = if input.steel_only_bending && !is_concrete { 1.0 } else { m_factor };
            if input.steel_only_bending && is_concrete {
                0.0
            } else {
                bending_stress_at_y(y, props, m_b, input.net_moment_nmm())
            }
        } else {
            0.0
        };
        let axial = if input.include_axial {
            axial_stress_in_material(input.axial_force * 1000.0, &comp.props, m_factor)
        } else {
            0.0
        };
        let shrinkage = if input.include_shrinkage {
            shrinkage_at(shrink, y, is_concrete)
        } else {
            0.0
        };
        (bending, axial, shrinkage)
    };
    let total = bending + shrinkage + axial;
    PointStress {
        x,
        y,
        material,
        in_section,
        distance_from_na: y - comp.props.y_bar,
        bending,
        shrinkage,
        axial,
        total,
        condition: if !in_section {
            "Outside section"
        } else if total > 1e-6 {
            "Tension"
        } else if total < -1e-6 {
            "Compression"
        } else {
            "Zero"
        },
    }
}

/// Sampled stress profile: top-to-bottom rows for plotting stress diagrams.
pub fn stress_profile(
    input: &Input,
    steel: &crate::steel_section::SteelSection,
    conc: &crate::concrete_section::ConcreteSection,
    comp: &CompositeSection,
    shrink: &ShrinkageResult,
    samples: usize,
) -> Vec<PointStress> {
    let y_min = steel.y_bottom;
    let y_max = conc.slab_top.max(steel.y_top);
    let n = samples.max(2);
    let mut out = Vec::with_capacity(n);
    // Use x = web CL for steel and slab centre for concrete so samples lie inside material bands.
    let x_probe_steel = 0.0;
    let x_probe_conc = input.slab_offset_x;
    for i in 0..n {
        let y = y_max - (y_max - y_min) * (i as f64) / ((n - 1) as f64);
        let x = if y > steel.y_top { x_probe_conc } else { x_probe_steel };
        out.push(evaluate_point(input, steel, conc, comp, shrink, x, y));
    }
    out
}

/// Zero-stress location within the steel section for the combined loading, if any.
/// Linear within each material region; returns y where total steel stress crosses zero.
pub fn combined_zero_stress_y_steel(
    input: &Input,
    comp: &CompositeSection,
    shrink: &ShrinkageResult,
) -> Option<f64> {
    let steel = build_steel_section(input);
    let props = active_bending_properties(input, &steel, comp);
    let m_b = active_bending_modulus_factor(input, comp.n, false);
    let bend_slope = if input.include_bending {
        -input.net_moment_nmm() / props.ixx / m_b
    } else {
        0.0
    };
    let shrink_slope = if input.include_shrinkage {
        -shrink.shrinkage_moment_nmm / shrink.ixx_transformed
    } else {
        0.0
    };
    let slope = bend_slope + shrink_slope;
    if slope.abs() < 1e-12 {
        return None;
    }
    let bend_const = if input.include_bending {
        input.net_moment_nmm() * props.y_bar / props.ixx / m_b
    } else {
        0.0
    };
    let ax = if input.include_axial { input.axial_force * 1000.0 / comp.props.area } else { 0.0 };
    let sh_ax = if input.include_shrinkage { shrink.axial_stress_steel } else { 0.0 };
    let sh_const = if input.include_shrinkage { shrink.shrinkage_moment_nmm * shrink.neutral_axis / shrink.ixx_transformed } else { 0.0 };
    let y = -(bend_const + ax + sh_ax + sh_const) / slope;
    if y >= 0.0 && y <= comp.y_max { Some(y) } else { None }
}

pub fn full_analysis(input: &Input) -> Json {
    let issues = crate::validation::validate(input);
    let errors: Vec<&crate::model::ValidationIssue> = issues.iter().filter(|i| i.severity == "error").collect();
    if !errors.is_empty() {
        return Json::obj(vec![
            ("valid", Json::Bool(false)),
            ("issues", Json::Arr(issues.iter().map(|i| i.to_json()).collect())),
        ]);
    }
    let n = input.effective_modular_ratio();
    let steel = build_steel_section(input);
    let conc = build_concrete_section(input, steel.y_top, n);
    let comp = build_composite_section(input, &steel, &conc, n);
    let shrink = analyze_shrinkage(input, &steel, &conc, &comp);
    let active_props = active_bending_properties(input, &steel, &comp);

    let fibres = crate::bending_stress::critical_fibre_stresses(input, &steel, &conc, &comp, |is_conc, y| {
        if input.include_shrinkage { shrinkage_at(&shrink, y, is_conc) } else { 0.0 }
    });

    let point = evaluate_point(input, &steel, &conc, &comp, &shrink, input.point_x, input.point_y);
    let slider = evaluate_point(input, &steel, &conc, &comp, &shrink, input.slab_offset_x, input.slider_y);
    let profile = stress_profile(input, &steel, &conc, &comp, &shrink, 121);

    let max_steel_stress = fibres.iter()
        .filter(|f| f.material == "steel")
        .map(|f| f.combined.abs())
        .fold(0.0_f64, f64::max);

    Json::obj(vec![
        ("valid", Json::Bool(true)),
        ("issues", Json::Arr(issues.iter().map(|i| i.to_json()).collect())),
        ("sign_convention", Json::obj(vec![
            ("tension", Json::Str("positive (+MPa)".into())),
            ("compression", Json::Str("negative (-MPa)".into())),
            ("sagging_moment", Json::Str("positive; compresses top fibre".into())),
            ("shrinkage_strain", Json::Str("positive magnitude of concrete free contraction".into())),
            ("coordinates", Json::Str("x from web centreline, y from bottom of bottom flange, mm".into())),
        ])),
        ("geometry", Json::obj(vec![
            ("steel_top_y", Json::num(steel.y_top)),
            ("steel_bottom_y", Json::num(steel.y_bottom)),
            ("web_bottom_y", Json::num(steel.y_web_bot)),
            ("web_top_y", Json::num(steel.y_web_top)),
            ("haunch_bottom_y", Json::num(conc.haunch_bottom)),
            ("haunch_top_y", Json::num(conc.haunch_top)),
            ("haunch_active", Json::Bool(conc.haunch_active)),
            ("slab_gap_y", Json::num(input.slab_gap_y)),
            ("slab_bottom_y", Json::num(conc.slab_bottom)),
            ("slab_top_y", Json::num(conc.slab_top)),
            ("total_depth", Json::num(comp.y_max - comp.y_min)),
        ])),
        ("steel_section", Json::obj(vec![
            ("area", Json::num(steel.steel_area)),
            ("centroid_x", Json::num(steel.props.x_bar)),
            ("centroid_y", Json::num(steel.props.y_bar)),
            ("ixx", Json::num(steel.props.ixx)),
            ("iyy", Json::num(steel.props.iyy)),
            ("z_top", Json::num(steel.props.z_top)),
            ("z_bot", Json::num(steel.props.z_bot)),
            ("total_depth", Json::num(steel.total_depth)),
        ])),
        ("concrete_section", Json::obj(vec![
            ("slab_area", Json::num(input.beff * input.tc)),
            ("haunch_area", Json::num(if conc.haunch_active { input.bh * input.th } else { 0.0 })),
            ("gross_area", Json::num(conc.gross_area)),
            ("transformed_area", Json::num(conc.transformed_area)),
            ("centroid_x", Json::num(conc.centroid_x)),
            ("centroid_y", Json::num(conc.centroid_y)),
            ("ixx_gross", Json::num(conc.rects.iter().map(|r| r.b * r.h.powi(3) / 12.0 + r.b * r.h * (r.y - conc.centroid_y).powi(2)).sum::<f64>())),
            ("slab_bottom_y", Json::num(conc.slab_bottom)),
            ("slab_top_y", Json::num(conc.slab_top)),
        ])),
        ("composite_section", Json::obj(vec![
            ("modular_ratio", Json::num(n)),
            ("transformed_area", Json::num(comp.props.area)),
            ("gross_area", Json::num(comp.props.gross_area)),
            ("neutral_axis_x", Json::num(comp.props.x_bar)),
            ("neutral_axis_y", Json::num(comp.props.y_bar)),
            ("ixx", Json::num(comp.props.ixx)),
            ("iyy", Json::num(comp.props.iyy)),
            ("ixy", Json::num(comp.props.ixy)),
            ("z_top_concrete", Json::num(comp.z_concrete_top)),
            ("z_bottom_concrete", Json::num(comp.z_concrete_bottom)),
            ("z_top_steel", Json::num(comp.z_steel_top)),
            ("z_bottom_steel", Json::num(comp.z_steel_bottom)),
            ("distance_na_to_concrete_top", Json::num(conc.slab_top - comp.props.y_bar)),
            ("distance_na_to_concrete_bottom", Json::num(conc.slab_bottom - comp.props.y_bar)),
            ("distance_na_to_steel_top", Json::num(steel.y_top - comp.props.y_bar)),
            ("distance_na_to_steel_bottom", Json::num(comp.props.y_bar - steel.y_bottom)),
            ("active_bending_area", Json::num(active_props.area)),
            ("active_bending_ixx", Json::num(active_props.ixx)),
            ("active_bending_y_bar", Json::num(active_props.y_bar)),
        ])),
        ("loading", Json::obj(vec![
            ("m_sag_knm", Json::num(input.m_sag)),
            ("m_hog_knm", Json::num(input.m_hog)),
            ("m_extra_knm", Json::num(input.m_extra)),
            ("net_moment_knm", Json::num(input.net_moment_knm())),
            ("net_moment_nmm", Json::num(input.net_moment_nmm())),
            ("axial_force_kn", Json::num(input.axial_force)),
        ])),
        ("shrinkage", Json::obj(vec![
            ("eps_cs_microstrain", Json::num(shrink.eps_cs_microstrain)),
            ("eps_cs_decimal", Json::num(shrink.eps_cs)),
            ("degree_of_restraint", Json::num(shrink.degree_of_restraint)),
            ("steel_area", Json::num(shrink.steel_area)),
            ("concrete_area", Json::num(shrink.concrete_area)),
            ("transformed_concrete_area", Json::num(shrink.transformed_concrete_area)),
            ("transformed_area", Json::num(shrink.transformed_area)),
            ("neutral_axis", Json::num(shrink.neutral_axis)),
            ("concrete_transformed_centroid", Json::num(shrink.concrete_transformed_centroid)),
            ("ixx_transformed", Json::num(shrink.ixx_transformed)),
            ("force_kn", Json::num(shrink.shrinkage_force_n / 1000.0)),
            ("moment_knm", Json::num(shrink.shrinkage_moment_nmm / 1.0e6)),
            ("strain_at_na", Json::num(shrink.strain_at_na)),
            ("curvature_per_mm", Json::num(shrink.curvature_per_mm)),
            ("axial_stress_steel", Json::num(shrink.axial_stress_steel)),
            ("axial_stress_concrete", Json::num(shrink.axial_stress_concrete)),
            ("zero_stress_y_steel", shrink.zero_stress_y_steel.map(Json::num).unwrap_or(Json::Null)),
        ])),
        ("fibres", Json::Arr(fibres.iter().map(|f| Json::obj(vec![
            ("name", Json::Str(f.name.clone())),
            ("material", Json::Str(f.material.clone())),
            ("y", Json::num(f.y)),
            ("distance_from_na", Json::num(f.distance_from_na)),
            ("bending", Json::num(f.bending)),
            ("axial", Json::num(f.axial)),
            ("shrinkage", Json::num(f.shrinkage)),
            ("combined", Json::num(f.combined)),
            ("condition", Json::Str(f.condition.clone())),
        ])).collect())),
        ("selected_point", point_to_json(&point)),
        ("slider_point", point_to_json(&slider)),
        ("profile", Json::Arr(profile.iter().map(|p| Json::obj(vec![
            ("x", Json::num(p.x)),
            ("y", Json::num(p.y)),
            ("material", Json::Str(p.material.as_str().into())),
            ("total", Json::num(p.total)),
            ("bending", Json::num(p.bending)),
            ("shrinkage", Json::num(p.shrinkage)),
            ("axial", Json::num(p.axial)),
        ])).collect())),
        ("summary", Json::obj(vec![
            ("max_abs_steel_stress_mpa", Json::num(max_steel_stress)),
            ("yield_utilization", Json::num(if input.fy > 0.0 { max_steel_stress / input.fy } else { 0.0 })),
            ("combined_zero_stress_y_steel", combined_zero_stress_y_steel(input, &comp, &shrink).map(Json::num).unwrap_or(Json::Null)),
        ])),
    ])
}

fn point_to_json(p: &PointStress) -> Json {
    Json::obj(vec![
        ("x", Json::num(p.x)),
        ("y", Json::num(p.y)),
        ("material", Json::Str(p.material.as_str().into())),
        ("in_section", Json::Bool(p.in_section)),
        ("distance_from_na", Json::num(p.distance_from_na)),
        ("bending", Json::num(p.bending)),
        ("shrinkage", Json::num(p.shrinkage)),
        ("axial", Json::num(p.axial)),
        ("total", Json::num(p.total)),
        ("condition", Json::Str(p.condition.into())),
    ])
}
