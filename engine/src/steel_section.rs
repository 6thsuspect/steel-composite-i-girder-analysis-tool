//! Built-up steel I-section geometry and critical fibres.

use crate::model::Input;
use crate::section_properties::{properties_from_rects, Rect, SectionProperties};

#[derive(Clone, Debug)]
pub struct SteelSection {
    pub rects: Vec<Rect>,
    pub props: SectionProperties,
    pub y_bottom: f64,
    pub y_web_bot: f64,
    pub y_web_top: f64,
    pub y_top: f64,
    pub total_depth: f64,
    pub steel_area: f64,
}

pub fn build_steel_section(input: &Input) -> SteelSection {
    let y_web_bot = input.tbf;
    let y_web_top = input.tbf + input.hw;
    let y_top = y_web_top + input.ttf;

    let rects = vec![
        Rect { name: "bottom_flange", x: 0.0, y: input.tbf / 2.0, b: input.bbf, h: input.tbf, modular_ratio: 1.0 },
        Rect { name: "web", x: 0.0, y: y_web_bot + input.hw / 2.0, b: input.tw, h: input.hw, modular_ratio: 1.0 },
        Rect { name: "top_flange", x: 0.0, y: y_web_top + input.ttf / 2.0, b: input.btf, h: input.ttf, modular_ratio: 1.0 },
    ];
    let props = properties_from_rects(&rects);

    SteelSection {
        rects,
        props,
        y_bottom: 0.0,
        y_web_bot,
        y_web_top,
        y_top,
        total_depth: y_top,
        steel_area: input.bbf * input.tbf + input.tw * input.hw + input.btf * input.ttf,
    }
}

/// Critical steel fibres in ascending y order with labels used by results and reports.
pub fn critical_steel_fibres(steel: &SteelSection) -> Vec<(&'static str, f64)> {
    vec![
        ("bottom_surface_of_bottom_flange", steel.y_bottom),
        ("top_surface_of_bottom_flange", steel.y_web_bot),
        ("bottom_surface_of_web", steel.y_web_bot),
        ("top_surface_of_web", steel.y_web_top),
        ("bottom_surface_of_top_flange", steel.y_web_top),
        ("top_surface_of_top_flange", steel.y_top),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn steel_section_area_and_centroid_hand_check() {
        let mut inp = Input::default();
        inp.btf = 300.0; inp.ttf = 20.0; inp.hw = 1000.0; inp.tw = 12.0; inp.bbf = 300.0; inp.tbf = 25.0;
        let s = build_steel_section(&inp);
        let a = 300.0 * 25.0 + 12.0 * 1000.0 + 300.0 * 20.0;
        assert!((s.steel_area - a).abs() < 1e-9);
        let ybar = (7500.0 * 12.5 + 12000.0 * 525.0 + 6000.0 * 1035.0) / a;
        assert!((s.props.y_bar - ybar).abs() < 1e-9);
        assert!((s.y_top - 1045.0).abs() < 1e-9);
    }
}
