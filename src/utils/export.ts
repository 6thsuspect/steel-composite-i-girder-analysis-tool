import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { FIBRE_LABELS, type AnalysisResult, type InputState } from '../types';
import { fmt } from './format';

function reportRows(input: InputState, r: AnalysisResult): [string, string, string][] {
  const s = r.steel_section;
  const c = r.concrete_section;
  const p = r.composite_section;
  const sh = r.shrinkage;
  return [
    ['— 1. INPUT SECTIONAL PROPERTIES —', '', ''],
    ['Top flange width Btf', fmt(input.btf, 1), 'mm'],
    ['Top flange thickness Ttf', fmt(input.ttf, 1), 'mm'],
    ['Web depth Hw', fmt(input.hw, 1), 'mm'],
    ['Web thickness Tw', fmt(input.tw, 1), 'mm'],
    ['Bottom flange width Bbf', fmt(input.bbf, 1), 'mm'],
    ['Bottom flange thickness Tbf', fmt(input.tbf, 1), 'mm'],
    ['Effective slab width Beff', fmt(input.beff, 1), 'mm'],
    ['Concrete slab thickness Tc', fmt(input.tc, 1), 'mm'],
    ['Haunch thickness Th', input.haunch_enabled ? fmt(input.th, 1) : 'disabled', 'mm'],
    ['Haunch width Bh', fmt(input.bh, 1), 'mm'],
    ['Slab horizontal offset', fmt(input.slab_offset_x, 1), 'mm'],
    ['Slab vertical distance (gap)', fmt(input.slab_gap_y, 1), 'mm'],

    ['— 2. MATERIAL PROPERTIES —', '', ''],
    ['Concrete grade', input.concrete_grade, ''],
    ['Steel modulus Es', fmt(input.es, 0), 'MPa'],
    ["Steel Poisson's ratio", fmt(input.nu, 3), ''],
    ['Steel yield strength Fy', fmt(input.fy, 0), 'MPa'],
    ['Concrete modulus Ec', fmt(input.ec, 0), 'MPa'],
    ['Modular ratio n = Es/Ec', fmt(p.modular_ratio, 4), ''],

    ['— 3. APPLIED LOADING —', '', ''],
    ['Sagging moment M+', fmt(input.m_sag, 2), 'kN.m'],
    ['Hogging moment M-', fmt(input.m_hog, 2), 'kN.m'],
    ['Additional moment dM', fmt(input.m_extra, 2), 'kN.m'],
    ['Net moment M', fmt(r.loading.net_moment_knm, 2), 'kN.m'],
    ['Axial force P (tension +)', fmt(input.axial_force, 2), 'kN'],

    ['— 4. STEEL-ONLY SECTION PROPERTIES —', '', ''],
    ['Steel area As', fmt(s.area, 1), 'mm2'],
    ['Steel centroid ys', fmt(s.centroid_y, 2), 'mm'],
    ['Steel Ixx', fmt(s.ixx / 1e6, 3), '1e6 mm4'],
    ['Steel Iyy', fmt(s.iyy / 1e6, 3), '1e6 mm4'],
    ['Steel Ztop', fmt(s.z_top / 1e3, 2), '1e3 mm3'],
    ['Steel Zbot', fmt(s.z_bot / 1e3, 2), '1e3 mm3'],

    ['— 5. TRANSFORMED SECTION CALCULATIONS —', '', ''],
    ['Concrete gross area Ac', fmt(c.gross_area, 1), 'mm2'],
    ['Transformed concrete area Ac/n', fmt(c.transformed_area, 1), 'mm2'],
    ['Composite transformed area Atr', fmt(p.transformed_area, 1), 'mm2'],
    ['Concrete centroid yc', fmt(c.centroid_y, 2), 'mm'],

    ['— 6. NEUTRAL AXIS —', '', ''],
    ['y_NA = Sum(Ai/ni * yi) / Atr', fmt(p.neutral_axis_y, 3), 'mm'],
    ['x_NA', fmt(p.neutral_axis_x, 3), 'mm'],

    ['— 7. SECOND MOMENT OF AREA —', '', ''],
    ['Composite Ixx (transformed)', fmt(p.ixx / 1e6, 3), '1e6 mm4'],
    ['Composite Iyy (transformed)', fmt(p.iyy / 1e6, 3), '1e6 mm4'],
    ['Composite Ixy', fmt(p.ixy / 1e6, 3), '1e6 mm4'],

    ['— 8. SECTION MODULUS & FIBRE DISTANCES —', '', ''],
    ['Z concrete top', fmt(p.z_top_concrete / 1e3, 2), '1e3 mm3'],
    ['Z concrete bottom', fmt(p.z_bottom_concrete / 1e3, 2), '1e3 mm3'],
    ['Z steel top', fmt(p.z_top_steel / 1e3, 2), '1e3 mm3'],
    ['Z steel bottom', fmt(p.z_bottom_steel / 1e3, 2), '1e3 mm3'],
    ['Distance NA to concrete top', fmt(p.distance_na_to_concrete_top, 2), 'mm'],
    ['Distance NA to concrete bottom', fmt(p.distance_na_to_concrete_bottom, 2), 'mm'],
    ['Distance NA to steel top', fmt(p.distance_na_to_steel_top, 2), 'mm'],
    ['Distance NA to steel bottom', fmt(p.distance_na_to_steel_bottom, 2), 'mm'],

    ['— 10. DIFFERENTIAL SHRINKAGE —', '', ''],
    ['Effective shrinkage strain', fmt(sh.eps_cs_microstrain, 2), 'microstrain'],
    ['Decimal strain', fmt(sh.eps_cs_decimal, 8), ''],
    ['Degree of restraint', fmt(sh.degree_of_restraint, 3), ''],
    ['Equivalent shrinkage force P = Ec*eps*Ac', fmt(sh.force_kn, 3), 'kN'],
    ['Equivalent shrinkage moment M = P*(yc,tr-yNA)', fmt(sh.moment_knm, 3), 'kN.m'],
    ['Axial shrinkage stress in steel', fmt(sh.axial_stress_steel, 4), 'MPa'],
    ['Axial shrinkage stress in concrete', fmt(sh.axial_stress_concrete, 4), 'MPa'],

    ['— 14. FINAL STRESS SUMMARY —', '', ''],
    ['Maximum absolute steel stress', fmt(r.summary.max_abs_steel_stress_mpa, 3), 'MPa'],
    ['Yield utilization', fmt(r.summary.yield_utilization * 100, 2), '%'],
    ['Selected point total stress', fmt(r.selected_point.total, 3), 'MPa'],
    ['Sign convention', 'Tension +, Compression -', ''],
  ];
}

export function exportExcel(input: InputState, r: AnalysisResult): void {
  const wb = XLSX.utils.book_new();
  const main = XLSX.utils.aoa_to_sheet([
    ['Steel Composite I-Girder Stress Analysis & Shrinkage Calculator', '', ''],
    ['Parameter', 'Value', 'Unit'],
    ...reportRows(input, r),
  ]);
  main['!cols'] = [{ wch: 48 }, { wch: 24 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, main, 'Calculation Report');

  const fibres = XLSX.utils.aoa_to_sheet([
    ['Fibre', 'Material', 'y (mm)', 'd from NA (mm)', 'Bending (MPa)', 'Shrinkage (MPa)', 'Axial (MPa)', 'Combined (MPa)', 'Condition'],
    ...r.fibres.map((f) => [
      FIBRE_LABELS[f.name] ?? f.name, f.material, f.y, f.distance_from_na,
      f.bending, f.shrinkage, f.axial, f.combined, f.condition,
    ]),
  ]);
  fibres['!cols'] = [{ wch: 36 }, { wch: 10 }, { wch: 10 }, { wch: 16 }, { wch: 16 }, { wch: 17 }, { wch: 14 }, { wch: 16 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, fibres, 'Fibre Stresses');

  const profile = XLSX.utils.aoa_to_sheet([
    ['x (mm)', 'y (mm)', 'Material', 'Bending (MPa)', 'Shrinkage (MPa)', 'Axial (MPa)', 'Total (MPa)'],
    ...r.profile.map((p) => [p.x, p.y, p.material, p.bending, p.shrinkage, p.axial, p.total]),
  ]);
  XLSX.utils.book_append_sheet(wb, profile, 'Stress Distribution');

  XLSX.writeFile(wb, 'Composite_Girder_Calculation_Report.xlsx');
}

export function exportPdf(input: InputState, r: AnalysisResult): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 14;
  const pageW = 210;
  const pageH = 297;
  let y = 18;

  const checkPage = (need: number) => {
    if (y + need > pageH - 16) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Steel Composite I-Girder', margin, y);
  y += 6;
  doc.text('Stress Analysis & Shrinkage Calculation Report', margin, y);
  y += 5;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text('Rust/WASM elastic transformed-section engine  |  Developed by Arvind Singh Rawat', margin, y);
  doc.setTextColor(0);
  y += 8;

  doc.setFontSize(9);
  for (const [label, value, unit] of reportRows(input, r)) {
    checkPage(7);
    if (label.startsWith('—')) {
      y += 2;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 64, 175);
      doc.text(label, margin, y);
      doc.setTextColor(0);
      doc.setFont('helvetica', 'normal');
      y += 5;
    } else {
      doc.text(label, margin, y);
      doc.text(`${value} ${unit}`, pageW - margin, y, { align: 'right' });
      y += 4.6;
    }
  }

  checkPage(70);
  y += 3;
  doc.setFont('helvetica', 'bold');
  doc.text('CRITICAL FIBRE STRESSES (MPa)', margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  for (const f of r.fibres) {
    checkPage(6);
    doc.text((FIBRE_LABELS[f.name] ?? f.name).slice(0, 42), margin, y);
    doc.text(`${f.bending.toFixed(2)}  ${f.shrinkage.toFixed(2)}  ${f.axial.toFixed(2)}  ${f.combined.toFixed(2)}  ${f.condition}`,
      pageW - margin, y, { align: 'right' });
    y += 4.3;
  }
  y += 4;
  doc.setFontSize(7);
  doc.text('Columns: Bending | Shrinkage | Axial | Combined | Condition.  Tension (+), Compression (-).', margin, y);

  doc.save('Composite_Girder_Calculation_Report.pdf');
}

export function printReport(): void {
  window.print();
}
