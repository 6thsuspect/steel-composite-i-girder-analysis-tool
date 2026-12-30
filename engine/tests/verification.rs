//! Independent hand-calculation verification of the Rust engine.

use composite_girder_engine::model::Input;
use composite_girder_engine::stress_distribution::full_analysis;
use composite_girder_engine::json::Json;

fn num(v: &Json) -> f64 {
    match v { Json::Num(x) => *x, _ => panic!("expected number") }
}

fn get<'a>(v: &'a Json, key: &str) -> &'a Json {
    match v {
        Json::Obj(pairs) => pairs.iter().find(|(k, _)| k == key).map(|(_, x)| x).unwrap_or_else(|| panic!("missing key {}", key)),
        _ => panic!("expected object"),
    }
}

fn hand_check_input() -> Input {
    let mut inp = Input::default();
    inp.btf = 300.0; inp.ttf = 20.0; inp.hw = 1000.0; inp.tw = 12.0; inp.bbf = 300.0; inp.tbf = 25.0;
    inp.haunch_enabled = false;
    inp.beff = 2000.0; inp.tc = 150.0;
    inp.slab_offset_x = 0.0;
    inp.es = 200_000.0;
    inp.ec = 20_000.0;
    inp.auto_modular_ratio = false;
    inp.modular_ratio = 10.0;
    inp.m_sag = 1000.0; inp.m_hog = 0.0; inp.m_extra = 0.0; inp.axial_force = 0.0;
    inp.shrinkage_microstrain = 300.0;
    inp.degree_of_restraint = 1.0;
    inp.include_bending = true; inp.include_shrinkage = true; inp.include_axial = true;
    inp.steel_only_bending = false;
    inp
}

#[test]
fn hand_calculation_composite_section_and_bending() {
    let inp = hand_check_input();
    let r = full_analysis(&inp);
    let cs = get(&r, "composite_section");

    // Independent hand calculation
    let a_bf = 300.0 * 25.0;       // 7500
    let a_w = 12.0 * 1000.0;       // 12000
    let a_tf = 300.0 * 20.0;       // 6000
    let a_s = a_bf + a_w + a_tf;   // 25500
    let y_s = (a_bf * 12.5 + a_w * 525.0 + a_tf * 1035.0) / a_s; // 494.26470588
    let n = 10.0;
    let a_c = 2000.0 * 150.0;      // 300000
    let a_c_tr = a_c / n;          // 30000
    let y_c = 1045.0 + 75.0;       // 1120
    let a_tr = a_s + a_c_tr;       // 55500
    let y_na: f64 = (a_s * y_s + a_c_tr * y_c) / a_tr; // 832.5

    let i_bf = 300.0 * 25.0_f64.powi(3) / 12.0 + a_bf * (12.5 - y_na).powi(2);
    let i_w = 12.0 * 1000.0_f64.powi(3) / 12.0 + a_w * (525.0 - y_na).powi(2);
    let i_tf = 300.0 * 20.0_f64.powi(3) / 12.0 + a_tf * (1035.0 - y_na).powi(2);
    let i_c_tr = (2000.0 * 150.0_f64.powi(3) / 12.0) / n + a_c_tr * (y_c - y_na).powi(2);
    let i_tr = i_bf + i_w + i_tf + i_c_tr;

    assert!((num(get(cs, "transformed_area")) - a_tr).abs() < 1e-6);
    assert!((num(get(cs, "neutral_axis_y")) - y_na).abs() < 1e-6);
    assert!((num(get(cs, "ixx")) - i_tr).abs() < 1e-3);
    assert!((num(get(get(&r, "steel_section"), "centroid_y")) - y_s).abs() < 1e-6);

    let m = 1000.0e6; // N.mm
    let sig_c_top = m * (y_na - 1195.0) / i_tr / n;
    let sig_s_bot = m * (y_na - 0.0) / i_tr;
    let fibres = match get(&r, "fibres") { Json::Arr(a) => a, _ => panic!() };
    let c_top = fibres.iter().find(|f| get(f, "name") == &Json::Str("top_surface_of_concrete_slab".into())).unwrap();
    let s_bot = fibres.iter().find(|f| get(f, "name") == &Json::Str("bottom_surface_of_bottom_flange".into())).unwrap();
    // Only bending (shrinkage disabled for pure bending verification)
    let mut pure = inp.clone();
    pure.include_shrinkage = false;
    let r_pure = full_analysis(&pure);
    let fibres_pure = match get(&r_pure, "fibres") { Json::Arr(a) => a, _ => panic!() };
    let c_top_pure = fibres_pure.iter().find(|f| get(f, "name") == &Json::Str("top_surface_of_concrete_slab".into())).unwrap();
    let s_bot_pure = fibres_pure.iter().find(|f| get(f, "name") == &Json::Str("bottom_surface_of_bottom_flange".into())).unwrap();
    assert!((num(get(c_top_pure, "bending")) - sig_c_top).abs() < 1e-8);
    assert!((num(get(s_bot_pure, "bending")) - sig_s_bot).abs() < 1e-8);
    // Shrinkage stress is present in combined analysis
    assert!(num(get(c_top, "shrinkage")).abs() > 0.0);
    assert!(num(get(s_bot, "shrinkage")).abs() > 0.0);
}

#[test]
fn hand_calculation_shrinkage_force_moment_and_stresses() {
    let inp = hand_check_input();
    let r = full_analysis(&inp);
    let sh = get(&r, "shrinkage");
    let eps = 300e-6;
    let p = inp.ec * eps * (2000.0 * 150.0); // 1.8e6 N
    let y_na = 832.5;
    let m = p * (1120.0 - y_na);             // 5.175e8 N.mm
    let ax_s = -p / 55_500.0;
    let ax_c = inp.ec * eps * 25_500.0 / 55_500.0;

    assert!((num(get(sh, "force_kn")) - p / 1000.0).abs() < 1e-6);
    assert!((num(get(sh, "moment_knm")) - m / 1e6).abs() < 1e-6);
    assert!((num(get(sh, "axial_stress_steel")) - ax_s).abs() < 1e-9);
    assert!((num(get(sh, "axial_stress_concrete")) - ax_c).abs() < 1e-9);
    // Compatibility at the steel/concrete interface
    let i_tr: f64 = num(get(get(&r, "composite_section"), "ixx"));
    let sig_s_top_steel = ax_s - m * (1045.0 - y_na) / i_tr;
    let sig_c_bot = ax_c - m * (1045.0 - y_na) / (i_tr * 10.0);
    assert!((sig_c_bot - (sig_s_top_steel + inp.es * eps) / 10.0).abs() < 1e-9);
}

#[test]
fn superposition_and_linearity() {
    let inp = hand_check_input();
    let r = full_analysis(&inp);
    let fibres = match get(&r, "fibres") { Json::Arr(a) => a, _ => panic!() };
    for f in fibres {
        assert!((num(get(f, "combined")) - (num(get(f, "bending")) + num(get(f, "shrinkage")) + num(get(f, "axial")))).abs() < 1e-9);
    }
    let mut doubled = inp.clone();
    doubled.m_sag *= 2.0;
    doubled.shrinkage_microstrain *= 2.0;
    doubled.axial_force = 100.0;
    let r2 = full_analysis(&doubled);
    let fibres2 = match get(&r2, "fibres") { Json::Arr(a) => a, _ => panic!() };
    for (f1, f2) in fibres.iter().zip(fibres2.iter()) {
        assert!((num(get(f2, "bending")) - 2.0 * num(get(f1, "bending"))).abs() < 1e-8);
        assert!((num(get(f2, "shrinkage")) - 2.0 * num(get(f1, "shrinkage"))).abs() < 1e-8);
        assert!(num(get(f2, "axial")) > 0.0);
    }
}

#[test]
fn asymmetric_slab_shifts_centroid_and_product_of_inertia() {
    let mut inp = hand_check_input();
    inp.slab_offset_x = 400.0;
    let r = full_analysis(&inp);
    let cs = get(&r, "composite_section");
    let x_bar = num(get(cs, "neutral_axis_x"));
    let expected = (2000.0 * 150.0 / 10.0 * 400.0) / (25_500.0 + 30_000.0);
    assert!((x_bar - expected).abs() < 1e-6);
    assert!(num(get(cs, "ixy")).abs() > 1.0);
    assert!(num(get(cs, "iyy")) > 0.0);
}

#[test]
fn arbitrary_point_stress_respects_material_and_void() {
    let inp = hand_check_input();
    let mut p = inp.clone();
    p.point_x = 0.0;
    p.point_y = 525.0; // inside web
    let r = full_analysis(&p);
    let sp = get(&r, "selected_point");
    assert_eq!(get(sp, "material"), &Json::Str("steel".into()));
    assert_eq!(get(sp, "in_section"), &Json::Bool(true));

    let mut p2 = inp.clone();
    p2.point_x = 100.0;
    p2.point_y = 525.0; // outside web
    let r2 = full_analysis(&p2);
    assert_eq!(get(get(&r2, "selected_point"), "in_section"), &Json::Bool(false));
    assert_eq!(num(get(get(&r2, "selected_point"), "total")), 0.0);

    let mut p3 = inp.clone();
    p3.point_x = 500.0;
    p3.point_y = 1120.0; // inside slab
    let r3 = full_analysis(&p3);
    assert_eq!(get(get(&r3, "selected_point"), "material"), &Json::Str("concrete".into()));
}
