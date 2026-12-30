//! Concrete slab and optional concrete haunch geometry.

use crate::model::Input;
use crate::section_properties::{Rect, SectionProperties};
use crate::section_properties::properties_from_rects;

#[derive(Clone, Debug)]
pub struct ConcreteSection {
    pub rects: Vec<Rect>,
    pub props: SectionProperties,
    pub gross_area: f64,          // slab + haunch physical area (mm^2)
    pub transformed_area: f64,    // (slab + haunch) / n (mm^2)
    pub centroid_x: f64,
    pub centroid_y: f64,
    pub transformed_y: f64,       // transformed centroid of concrete (used in shrinkage equilibrium)
    pub slab_bottom: f64,
    pub slab_top: f64,
    pub haunch_bottom: f64,
    pub haunch_top: f64,
    pub haunch_active: bool,
}

pub fn build_concrete_section(input: &Input, steel_top: f64, n: f64) -> ConcreteSection {
    let haunch_active = input.haunch_enabled && input.th > 0.0;
    let haunch_bottom = steel_top;
    let haunch_top = steel_top + if haunch_active { input.th } else { 0.0 };
    let slab_bottom = haunch_top + input.slab_gap_y;
    let slab_top = slab_bottom + input.tc;

    let mut rects = Vec::new();
    if haunch_active {
        rects.push(Rect {
            name: "haunch",
            x: input.slab_offset_x,
            y: haunch_bottom + input.th / 2.0,
            b: input.bh,
            h: input.th,
            modular_ratio: n,
        });
    }
    rects.push(Rect {
        name: "slab",
        x: input.slab_offset_x,
        y: slab_bottom + input.tc / 2.0,
        b: input.beff,
        h: input.tc,
        modular_ratio: n,
    });

    let props = properties_from_rects(&rects);
    let gross_area = rects.iter().map(|r| r.gross_area()).sum();
    ConcreteSection {
        rects,
        gross_area,
        transformed_area: props.area,
        centroid_x: props.x_bar,
        centroid_y: props.y_bar,
        transformed_y: props.y_bar,
        slab_bottom,
        slab_top,
        haunch_bottom,
        haunch_top,
        haunch_active,
        props,
    }
}

/// Critical concrete fibres (top and bottom of slab) in ascending y order.
pub fn critical_concrete_fibres(conc: &ConcreteSection) -> Vec<(&'static str, f64)> {
    vec![
        ("bottom_surface_of_concrete_slab", conc.slab_bottom),
        ("top_surface_of_concrete_slab", conc.slab_top),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slab_and_haunch_area() {
        let mut inp = Input::default();
        inp.beff = 2000.0; inp.tc = 150.0; inp.th = 40.0; inp.bh = 360.0;
        let c = build_concrete_section(&inp, 1045.0, 7.303);
        assert!((c.gross_area - (2000.0 * 150.0 + 360.0 * 40.0)).abs() < 1e-6);
        assert!((c.slab_bottom - 1085.0).abs() < 1e-9);
        assert!((c.slab_top - 1235.0).abs() < 1e-9);
        assert!((c.transformed_area - c.gross_area / 7.303).abs() < 1e-6);
    }
}
