// Verified CURAJ programs & exact semester counts per department (all 37 official departments).
// Master's (M.Sc., M.A., M.Tech., M.Arch., MBA, M.Com., M.Pharm., MSW) = 4 semesters (2 yrs)
// B.Tech., B.Pharm., ITEP B.Sc. B.Ed. = 8 semesters (4 yrs)
// B.Voc., M.Sc. B.Ed. (3-yr post-B.Sc.) = 6 semesters (3 yrs)
// Integrated M.Sc. (5-yr) = 10 semesters (5 yrs)

export interface ProgramMeta {
  name: string;
  semesters: number;
}

export const CURAJ_DEPARTMENT_PROGRAMS: Record<string, ProgramMeta[]> = {
  // School of Architecture
  Architecture: [
    { name: 'M.Arch. (Sustainable Architecture)', semesters: 4 },
  ],

  // School of Chemical Sciences and Pharmacy
  Chemistry: [
    { name: 'Integrated M.Sc. Chemistry', semesters: 10 },
    { name: 'M.Sc. Chemistry', semesters: 4 },
    { name: 'Integrated M.Sc. B.Ed (3-year)', semesters: 6 },
  ],
  Pharmacy: [
    { name: 'B.Pharm.', semesters: 8 },
    { name: 'M.Pharm. (Pharmaceutics)', semesters: 4 },
    { name: 'M.Pharm. (Pharmaceutical Chemistry)', semesters: 4 },
    { name: 'M.Pharm. (Pharmacology)', semesters: 4 },
  ],

  // School of Commerce and Management
  Commerce: [
    { name: 'M.Com.', semesters: 4 },
  ],
  'Hotel and Tourism Management': [
    { name: 'B.Voc. (Hospitality & Tourism)', semesters: 6 },
    { name: 'M.A. / M.Sc. (Tourism Management)', semesters: 4 },
  ],
  Management: [
    { name: 'BBA', semesters: 6 },
    { name: 'MBA', semesters: 4 },
  ],

  // School of Engineering and Technology
  'Biomedical Engineering': [
    { name: 'B.Tech BME', semesters: 8 },
    { name: 'M.Tech BME', semesters: 4 },
  ],
  'Computer Science and Engineering': [
    { name: 'B.Tech (CSE)', semesters: 8 },
    { name: 'M.Tech CSE (Information Security)', semesters: 4 },
  ],
  'Electronics and Communication Engineering': [
    { name: 'B.Tech (ECE)', semesters: 8 },
    { name: 'M.Tech ECE', semesters: 4 },
  ],
  'Vocational Studies and Skill Development': [
    { name: 'B.Voc. (Interior Design)', semesters: 6 },
    { name: 'B.Voc. (Robotics & Automation)', semesters: 6 },
  ],

  // School of Earth Sciences
  'Atmospheric Science': [
    { name: 'M.Sc. Atmospheric Science', semesters: 4 },
  ],
  'Environmental Science': [
    { name: 'Integrated M.Sc. Environmental Science', semesters: 10 },
    { name: 'M.Sc. Environmental Science', semesters: 4 },
  ],

  // School of Life Sciences
  Biochemistry: [
    { name: 'Integrated M.Sc. (Biochemistry)', semesters: 10 },
    { name: 'M.Sc. Biochemistry (2-year)', semesters: 4 },
  ],
  Biotechnology: [
    { name: 'Integrated M.Sc. Biotechnology', semesters: 10 },
    { name: 'M.Sc. Biotechnology', semesters: 4 },
  ],
  Microbiology: [
    { name: 'Integrated M.Sc. Microbiology', semesters: 10 },
    { name: 'M.Sc. Microbiology', semesters: 4 },
  ],

  // School of Humanities and Languages
  English: [
    { name: 'M.A. English', semesters: 4 },
  ],
  Hindi: [
    { name: 'MA Hindi', semesters: 4 },
  ],
  Linguistics: [
    { name: 'B.A. (Hons.) Linguistics', semesters: 6 },
    { name: 'M.A. Linguistics', semesters: 4 },
  ],

  // School of Mathematics, Statistics and Computational Sciences
  'Computer Science': [
    { name: 'Integrated M.Sc. Computer Science', semesters: 10 },
    { name: 'M.Sc. Computer Science', semesters: 4 },
    { name: 'M.Tech. (Cyber Physical Systems)', semesters: 4 },
  ],
  'Data Science & Analytics': [
    { name: 'M.Sc. Data Science & Analytics', semesters: 4 },
  ],
  Mathematics: [
    { name: 'Integrated M.Sc. Mathematics', semesters: 10 },
    { name: 'M.Sc. Mathematics', semesters: 4 },
    { name: 'M.Sc. B.Ed. Mathematics', semesters: 6 },
  ],
  Statistics: [
    { name: 'Integrated M.Sc./M.Sc. Statistics', semesters: 10 },
    { name: 'M.Sc. Statistics (2-year)', semesters: 4 },
  ],

  // School of Social Sciences
  'Culture & Media Studies': [
    { name: 'M.A. Culture & Media Studies', semesters: 4 },
  ],
  Economics: [
    { name: 'Integrated M.Sc. Economics', semesters: 10 },
    { name: 'M.Sc. Economics', semesters: 4 },
    { name: 'M.Sc. B.Ed. Economics', semesters: 6 },
  ],
  'Public Policy, Law and Governance': [
    { name: 'M.A. Public Policy, Law & Governance', semesters: 4 },
  ],
  'Social Work': [
    { name: 'MSW (Master of Social Work)', semesters: 4 },
  ],
  'Society - Technology Interface': [
    { name: 'M.A. / M.Sc. Society - Technology Interface', semesters: 4 },
  ],

  // School of Sports Sciences, Yoga and Education
  Education: [
    { name: 'B.Sc. B.Ed. (ITEP)', semesters: 8 },
    { name: 'M.A. Education', semesters: 4 },
  ],
  'Sports Bio-Sciences': [
    { name: 'M.Sc. Sports Bio-Sciences', semesters: 4 },
  ],
  'Sports Biomechanics': [
    { name: 'M.Sc. Sports Biomechanics', semesters: 4 },
  ],
  'Sports Psychology': [
    { name: 'M.Sc. Sports Psychology', semesters: 4 },
  ],
  Yoga: [
    { name: 'M.Sc. / M.A. Yoga', semesters: 4 },
  ],

  // School of Physical Sciences
  Physics: [
    { name: 'Int. M.Sc. Physics (5-Year)', semesters: 10 },
    { name: 'M.Sc. Physics (2-year)', semesters: 4 },
    { name: 'M.Sc. B.Ed. (Innovative) Physics', semesters: 6 },
  ],

  // Interdisciplinary School of Health Sciences
  'Health Sciences': [
    { name: 'M.Sc. Health Sciences', semesters: 4 },
  ],

  // School of Performing Arts
  'Theatre and Performing Arts': [
    { name: 'M.A. Theatre and Performing Arts', semesters: 4 },
  ],

  // School of Indian Knowledge System
  Archaeology: [
    { name: 'M.A. Archaeology', semesters: 4 },
  ],
  Sanskrit: [
    { name: 'M.A. Sanskrit', semesters: 4 },
  ],
};

export function getDepartmentPrograms(department: string): ProgramMeta[] {
  return CURAJ_DEPARTMENT_PROGRAMS[department] ?? [];
}

export function getProgramSemesterList(department: string, programName: string): string[] {
  const prog = getDepartmentPrograms(department).find((p) => p.name === programName);
  if (!prog) return [];
  return Array.from({ length: prog.semesters }, (_, i) => String(i + 1));
}
