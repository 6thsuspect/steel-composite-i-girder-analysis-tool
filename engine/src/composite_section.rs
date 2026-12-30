//! Transformed composite section (steel + concrete) and material lookup at a point.

use crate::concrete_section::ConcreteSection;
use crate::model::Input;
use crate::section_properties::{properties_from_rects, Rect, SectionProperties};
use crate::steel_section::SteelSection;

#[derive(Clone, Debug)]
pub struct CompositeSection {
    pub rects: Vec<Rect>,
    pub props: SectionProperties,
    pub y_min: f64,
    pub y_max: f64,
    pub z_steel_top: f64,
    pub z_steel_bottom: f64,
    pub z_concrete_top: f64,
    pub z_concrete_bottom: f64,
    pub n: f64,
}

pub fn build_composite_section(_input: &Input, steel: &SteelSection, conc: &ConcreteSection, n: f64) -> CompositeSection {
    let mut rects = steel.rects.clone();
    rects.extend(conc.rects.iter().cloned());
    let props = properties_from_rects(&rects);
    let y_na = props.y_bar;
    let d = |y: f64| (y - y_na).abs();
    CompositeSection {
        rects,
        z_steel_top: if d(steel.y_top) > 0.0 { props.ixx / d(steel.y_top) } else { 0.0 },
        z_steel_bottom: if d(steel.y_bottom) > 0.0 { props.ixx / d(steel.y_bottom) } else { 0.0 },
        z_concrete_top: if d(conc.slab_top) > 0.0 { props.ixx / d(conc.slab_top) } else { 0.0 },
        z_concrete_bottom: if d(conc.slab_bottom) > 0.0 { props.ixx / d(conc.slab_bottom) } else { 0.0 },
        y_min: steel.y_bottom.min(conc.slab_bottom),
        y_max: conc.slab_top.max(steel.y_top),
        props,
        n,
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Material {
    Steel,
    Concrete,
    Void,
}

impl Material {
    pub fn as_str(&self) -> &'static str {
        match self {
            Material::Steel => "steel",
            Material::Concrete => "concrete",
            Material::Void => "void",
        }
    }
}

/// Determine which material occupies (x, y). Axes: x from web CL, y from bottom flange soffit.
pub fn material_at(steel: &SteelSection, conc: &ConcreteSection, x: f64, y: f64) -> Material {
    for r in &steel.rects {
        if (x - r.x).abs() <= r.b / 2.0 + 1e-7 && (y - r.y).abs() <= r.h / 2.0 + 1e-7 {
            return Material::Steel;
        }
    }
    for r in &conc.rects {
        if (x - r.x).abs() <= r.b / 2.0 + 1e-7 && (y - r.y).abs() <= r.h / 2.0 + 1e-7 {
            return Material::Concrete;
        }
    }
    Material::Void
}

/// Es / E_material at a point (1 for steel, n for concrete).
pub fn modular_factor_at(steel: &SteelSection, conc: &ConcreteSection, x: f64, y: f64, n: f64) -> f64 {
    match material_at(steel, conc, x, y) {
        Material::Steel => 1.0,
        Material::Concrete => n,
        Material::Void => n, // theoretical transformed-stress extrapolation; caller flags void
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::concrete_section::build_concrete_section;
    use crate::steel_section::build_steel_section;

    #[test]
    fn material_lookup_and_void() {
        let inp = Input::default();
        let s = build_steel_section(&inp);
        let c = build_concrete_section(&inp, s.y_top, 7.3);
        assert_eq!(material_at(&s, &c, 0.0, 10.0), Material::Steel);
        assert_eq!(material_at(&s, &c, 200.0, 10.0), Material::Void);
        assert_eq!(material_at(&s, &c, 0.0, 1150.0), Material::Concrete);
        assert_eq!(material_at(&s, &c, 1500.0, 1150.0), Material::Void);
    }

    #[test]
    fn composite_neutral_axis_between_steel_and_slab() {
        let inp = Input::default();
        let n = inp.effective_modular_ratio();
        let s = build_steel_section(&inp);
        let c = build_concrete_section(&inp, s.y_top, n);
        let comp = build_composite_section(&inp, &s, &c, n);
        assert!(comp.props.y_bar > s.props.y_bar);
        assert!(comp.props.y_bar < c.slab_bottom);
    }
}
