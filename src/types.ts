export type TabId =
  | 'composite'
  | 'shrinkage'
  | 'properties'
  | 'report'
  | 'settings';

export interface InputState {
  // Steel girder geometry (mm)
  btf: number;
  ttf: number;
  hw: number;
  tw: number;
  bbf: number;
  tbf: number;
  // Concrete slab & haunch (mm)
  beff: number;
  tc: number;
  th: number;
  bh: number;
  slab_offset_x: number;
  slab_gap_y: number;
  haunch_enabled: boolean;
  // Steel material
  es: number;
  nu: number;
  fy: number;
  steel_density: number;
  // Concrete material
  concrete_grade: string;
  ec: number;
  modular_ratio: number;
  auto_modular_ratio: boolean;
  concrete_density: number;
  // Loading
  m_sag: number;
  m_hog: number;
  m_extra: number;
  axial_force: number;
  // Shrinkage
  shrinkage_microstrain: number;
  degree_of_restraint: number;
  // Point / slider
  point_x: number;
  point_y: number;
  slider_y: number;
  // Combination switches
  include_bending: boolean;
  include_shrinkage: boolean;
  include_axial: boolean;
  steel_only_bending: boolean;
}

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface SteelSectionProps {
  area: number;
  centroid_x: number;
  centroid_y: number;
  ixx: number;
  iyy: number;
  z_top: number;
  z_bot: number;
  total_depth: number;
}

export interface ConcreteSectionProps {
  slab_area: number;
  haunch_area: number;
  gross_area: number;
  transformed_area: number;
  centroid_x: number;
  centroid_y: number;
  ixx_gross: number;
  slab_bottom_y: number;
  slab_top_y: number;
}

export interface CompositeSectionProps {
  modular_ratio: number;
  transformed_area: number;
  gross_area: number;
  neutral_axis_x: number;
  neutral_axis_y: number;
  ixx: number;
  iyy: number;
  ixy: number;
  z_top_concrete: number;
  z_bottom_concrete: number;
  z_top_steel: number;
  z_bottom_steel: number;
  distance_na_to_concrete_top: number;
  distance_na_to_concrete_bottom: number;
  distance_na_to_steel_top: number;
  distance_na_to_steel_bottom: number;
  active_bending_area: number;
  active_bending_ixx: number;
  active_bending_y_bar: number;
}

export interface FibreResult {
  name: string;
  material: 'steel' | 'concrete';
  y: number;
  distance_from_na: number;
  bending: number;
  axial: number;
  shrinkage: number;
  combined: number;
  condition: 'Tension' | 'Compression' | 'Zero';
}

export interface PointResult {
  x: number;
  y: number;
  material: 'steel' | 'concrete' | 'void';
  in_section: boolean;
  distance_from_na: number;
  bending: number;
  shrinkage: number;
  axial: number;
  total: number;
  condition: string;
}

export interface ProfilePoint {
  x: number;
  y: number;
  material: 'steel' | 'concrete' | 'void';
  total: number;
  bending: number;
  shrinkage: number;
  axial: number;
}

export interface ShrinkageResult {
  eps_cs_microstrain: number;
  eps_cs_decimal: number;
  degree_of_restraint: number;
  steel_area: number;
  concrete_area: number;
  transformed_concrete_area: number;
  transformed_area: number;
  neutral_axis: number;
  concrete_transformed_centroid: number;
  ixx_transformed: number;
  force_kn: number;
  moment_knm: number;
  strain_at_na: number;
  curvature_per_mm: number;
  axial_stress_steel: number;
  axial_stress_concrete: number;
  zero_stress_y_steel: number | null;
}

export interface GeometryResult {
  steel_top_y: number;
  steel_bottom_y: number;
  web_bottom_y: number;
  web_top_y: number;
  haunch_bottom_y: number;
  haunch_top_y: number;
  haunch_active: boolean;
  slab_gap_y: number;
  slab_bottom_y: number;
  slab_top_y: number;
  total_depth: number;
}

export interface AnalysisResult {
  valid: boolean;
  issues: ValidationIssue[];
  sign_convention: {
    tension: string;
    compression: string;
    sagging_moment: string;
    shrinkage_strain: string;
    coordinates: string;
  };
  geometry: GeometryResult;
  steel_section: SteelSectionProps;
  concrete_section: ConcreteSectionProps;
  composite_section: CompositeSectionProps;
  loading: {
    m_sag_knm: number;
    m_hog_knm: number;
    m_extra_knm: number;
    net_moment_knm: number;
    net_moment_nmm: number;
    axial_force_kn: number;
  };
  shrinkage: ShrinkageResult;
  fibres: FibreResult[];
  selected_point: PointResult;
  slider_point: PointResult;
  profile: ProfilePoint[];
  summary: {
    max_abs_steel_stress_mpa: number;
    yield_utilization: number;
    combined_zero_stress_y_steel: number | null;
  };
}

export interface FigureSettings {
  wheelZoom: boolean;
  pan: boolean;
  zoomButtons: boolean;
  autoFit: boolean;
  dimensionLabels: boolean;
  coordinateAxes: boolean;
  neutralAxis: boolean;
  centroids: boolean;
  stressDistribution: boolean;
  tooltips: boolean;
  backgroundColor: string;
  lineColor: string;
  dimensionTextSize: number;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  compressionColor: string;
  tensionColor: string;
  zeroColor: string;
  decimals: number;
  showGrid: boolean;
}

export const DEFAULT_FIGURE_SETTINGS: FigureSettings = {
  wheelZoom: true,
  pan: true,
  zoomButtons: true,
  autoFit: true,
  dimensionLabels: true,
  coordinateAxes: true,
  neutralAxis: true,
  centroids: true,
  stressDistribution: true,
  tooltips: true,
  backgroundColor: '#ffffff',
  lineColor: '#1e293b',
  dimensionTextSize: 11,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'light',
  compressionColor: '#dc2626',
  tensionColor: '#2563eb',
  zeroColor: '#64748b',
  decimals: 3,
  showGrid: true,
};

export const CONCRETE_GRADES: Record<string, number> = {
  M20: 5000 * Math.sqrt(20),
  M25: 5000 * Math.sqrt(25),
  M30: 5000 * Math.sqrt(30),
  M35: 5000 * Math.sqrt(35),
  M40: 5000 * Math.sqrt(40),
  M45: 5000 * Math.sqrt(45),
  M50: 5000 * Math.sqrt(50),
};

export const DEFAULT_INPUT: InputState = {
  btf: 300,
  ttf: 20,
  hw: 1000,
  tw: 12,
  bbf: 300,
  tbf: 25,
  beff: 2000,
  tc: 150,
  th: 40,
  bh: 360,
  slab_offset_x: 0,
  slab_gap_y: 0,
  haunch_enabled: true,
  es: 200000,
  nu: 0.3,
  fy: 250,
  steel_density: 7850,
  concrete_grade: 'M30',
  ec: CONCRETE_GRADES.M30,
  modular_ratio: 200000 / CONCRETE_GRADES.M30,
  auto_modular_ratio: true,
  concrete_density: 2500,
  m_sag: 1500,
  m_hog: 0,
  m_extra: 0,
  axial_force: 0,
  shrinkage_microstrain: 300,
  degree_of_restraint: 1,
  point_x: 0,
  point_y: 0,
  slider_y: 0,
  include_bending: true,
  include_shrinkage: true,
  include_axial: true,
  steel_only_bending: false,
};

export const FIBRE_LABELS: Record<string, string> = {
  bottom_surface_of_bottom_flange: 'Bottom surface of bottom flange',
  top_surface_of_bottom_flange: 'Top surface of bottom flange',
  bottom_surface_of_web: 'Bottom surface of web',
  top_surface_of_web: 'Top surface of web',
  bottom_surface_of_top_flange: 'Bottom surface of top flange',
  top_surface_of_top_flange: 'Top surface of top flange',
  bottom_surface_of_concrete_slab: 'Bottom surface of concrete slab',
  top_surface_of_concrete_slab: 'Top surface of concrete slab',
};

export const FIELD_LABELS: Record<string, string> = {
  btf: 'Top flange width (Btf)',
  ttf: 'Top flange thickness (Ttf)',
  hw: 'Web depth (Hw)',
  tw: 'Web thickness (Tw)',
  bbf: 'Bottom flange width (Bbf)',
  tbf: 'Bottom flange thickness (Tbf)',
  beff: 'Effective slab width (Beff)',
  tc: 'Concrete slab thickness (Tc)',
  th: 'Haunch thickness (Th)',
  bh: 'Haunch width (Bh)',
  slab_offset_x: 'Slab horizontal offset',
  slab_gap_y: 'Slab-to-steel vertical distance',
  es: "Steel Young's modulus (Es)",
  nu: "Poisson's ratio",
  fy: 'Steel yield strength (Fy)',
  steel_density: 'Steel density',
  ec: "Concrete Young's modulus (Ec)",
  modular_ratio: 'Modular ratio (n)',
  concrete_density: 'Concrete density',
  m_sag: 'Sagging moment',
  m_hog: 'Hogging moment',
  m_extra: 'Additional moment',
  axial_force: 'Axial force',
  shrinkage_microstrain: 'Shrinkage strain',
  degree_of_restraint: 'Degree of restraint',
  point_x: 'X coordinate',
  point_y: 'Y coordinate',
  slider_y: 'Slider Y coordinate',
};
