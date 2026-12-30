//! Generic transformed-section properties from rectangular component areas.

/// A rectangular material block. `modular_ratio` = Es / E_material:
/// 1.0 for steel, n = Es/Ec for concrete when transforming concrete to an equivalent steel area.
#[derive(Clone, Debug)]
pub struct Rect {
    pub name: &'static str,
    pub x: f64,             // centroid x (mm), measured from web centreline
    pub y: f64,             // centroid y (mm), measured from bottom of bottom flange
    pub b: f64,             // width in x (mm)
    pub h: f64,             // depth in y (mm)
    pub modular_ratio: f64, // Es / E_material
}

impl Rect {
    pub fn gross_area(&self) -> f64 { self.b * self.h }
    pub fn transformed_area(&self) -> f64 { self.b * self.h / self.modular_ratio }
    pub fn ixx_local(&self) -> f64 { self.b * self.h.powi(3) / 12.0 / self.modular_ratio }
    pub fn iyy_local(&self) -> f64 { self.h * self.b.powi(3) / 12.0 / self.modular_ratio }
    pub fn ixy_local(&self) -> f64 { 0.0 } // rectangles aligned with axes
}

#[derive(Clone, Debug, Default)]
pub struct SectionProperties {
    pub area: f64,          // transformed area (mm^2)
    pub gross_area: f64,    // sum of physical areas (mm^2)
    pub x_bar: f64,         // transformed centroid x (mm)
    pub y_bar: f64,         // transformed centroid y / neutral axis (mm)
    pub ixx: f64,           // second moment about transformed centroidal horizontal axis (mm^4)
    pub iyy: f64,           // second moment about transformed centroidal vertical axis (mm^4)
    pub ixy: f64,           // product of inertia (mm^4)
    pub z_top: f64,         // Ixx / (y_max - y_bar) (mm^3)
    pub z_bot: f64,         // Ixx / (y_bar - y_min) (mm^3)
    pub y_min: f64,         // lowest fibre (mm)
    pub y_max: f64,         // highest fibre (mm)
    pub x_min: f64,         // leftmost fibre (mm)
    pub x_max: f64,         // rightmost fibre (mm)
}

pub fn properties_from_rects(rects: &[Rect]) -> SectionProperties {
    let mut p = SectionProperties::default();
    let mut sum_a = 0.0;
    let mut sum_ax = 0.0;
    let mut sum_ay = 0.0;

    for r in rects {
        let at = r.transformed_area();
        sum_a += at;
        sum_ax += at * r.x;
        sum_ay += at * r.y;
        p.gross_area += r.gross_area();
        p.y_min = p.y_min.min(r.y - r.h / 2.0);
        p.y_max = p.y_max.max(r.y + r.h / 2.0);
        p.x_min = p.x_min.min(r.x - r.b / 2.0);
        p.x_max = p.x_max.max(r.x + r.b / 2.0);
    }
    if sum_a <= 0.0 {
        return p;
    }
    p.area = sum_a;
    p.x_bar = sum_ax / sum_a;
    p.y_bar = sum_ay / sum_a;

    for r in rects {
        let at = r.transformed_area();
        let dx = r.x - p.x_bar;
        let dy = r.y - p.y_bar;
        p.ixx += r.ixx_local() + at * dy * dy;
        p.iyy += r.iyy_local() + at * dx * dx;
        p.ixy += r.ixy_local() + at * dx * dy;
    }
    let d_top = p.y_max - p.y_bar;
    let d_bot = p.y_bar - p.y_min;
    p.z_top = if d_top > 0.0 { p.ixx / d_top } else { 0.0 };
    p.z_bot = if d_bot > 0.0 { p.ixx / d_bot } else { 0.0 };
    p
}

/// Transformed (equivalent steel) stress at a fibre for a unit curvature factor.
/// `m` is Es / E_material for the material at the fibre (1 for steel, n for concrete).
pub fn transformed_stress_at_y(moment_nmm: f64, y: f64, props: &SectionProperties, m: f64) -> f64 {
    if props.ixx <= 0.0 || m <= 0.0 {
        return 0.0;
    }
    moment_nmm * (props.y_bar - y) / props.ixx / m
}

/// Uniform axial stress in a material at a fibre given total axial force (N, tension positive).
pub fn axial_stress_in_material(axial_n: f64, props: &SectionProperties, m: f64) -> f64 {
    if props.area <= 0.0 || m <= 0.0 {
        return 0.0;
    }
    axial_n / props.area / m
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rectangle_properties() {
        let r = Rect { name: "r", x: 0.0, y: 100.0, b: 200.0, h: 50.0, modular_ratio: 1.0 };
        let p = properties_from_rects(&[r.clone()]);
        assert!((p.area - 10_000.0).abs() < 1e-6);
        assert!((p.y_bar - 100.0).abs() < 1e-9);
        let expected_ixx = 200.0 * 50.0_f64.powi(3) / 12.0;
        assert!((p.ixx - expected_ixx).abs() < 1e-3);
        assert!((p.z_top - expected_ixx / 25.0).abs() < 1e-3);
    }

    #[test]
    fn transformed_slab_reduces_area_by_modular_ratio() {
        let steel = Rect { name: "s", x: 0.0, y: 50.0, b: 100.0, h: 100.0, modular_ratio: 1.0 };
        let conc = Rect { name: "c", x: 0.0, y: 250.0, b: 1000.0, h: 100.0, modular_ratio: 10.0 };
        let p = properties_from_rects(&[steel, conc]);
        assert!((p.area - (10_000.0 + 10_000.0)).abs() < 1e-6);
        assert!((p.gross_area - 110_000.0).abs() < 1e-6);
        assert!((p.y_bar - 150.0).abs() < 1e-6);
    }
}
