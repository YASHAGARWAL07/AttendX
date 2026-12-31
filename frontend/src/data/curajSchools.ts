// Official list of all 14 academic schools and 37 departments at Central University of Rajasthan (CURAJ).
export interface CurajSchool {
  school: string;
  departments: string[];
}

export const CURAJ_SCHOOLS: CurajSchool[] = [
  {
    school: 'School of Architecture',
    departments: ['Architecture'],
  },
  {
    school: 'School of Chemical Sciences and Pharmacy',
    departments: ['Chemistry', 'Pharmacy'],
  },
  {
    school: 'School of Commerce and Management',
    departments: ['Commerce', 'Hotel and Tourism Management', 'Management'],
  },
  {
    school: 'School of Engineering and Technology',
    departments: [
      'Biomedical Engineering',
      'Computer Science and Engineering',
      'Electronics and Communication Engineering',
      'Vocational Studies and Skill Development',
    ],
  },
  {
    school: 'School of Earth Sciences',
    departments: ['Atmospheric Science', 'Environmental Science'],
  },
  {
    school: 'School of Life Sciences',
    departments: ['Biochemistry', 'Biotechnology', 'Microbiology'],
  },
  {
    school: 'School of Humanities and Languages',
    departments: ['English', 'Hindi', 'Linguistics'],
  },
  {
    school: 'School of Mathematics, Statistics and Computational Sciences',
    departments: ['Computer Science', 'Data Science & Analytics', 'Mathematics', 'Statistics'],
  },
  {
    school: 'School of Social Sciences',
    departments: [
      'Culture & Media Studies',
      'Economics',
      'Public Policy, Law and Governance',
      'Social Work',
      'Society - Technology Interface',
    ],
  },
  {
    school: 'School of Sports Sciences, Yoga and Education',
    departments: [
      'Education',
      'Sports Bio-Sciences',
      'Sports Biomechanics',
      'Sports Psychology',
      'Yoga',
    ],
  },
  {
    school: 'School of Physical Sciences',
    departments: ['Physics'],
  },
  {
    school: 'Interdisciplinary School of Health Sciences',
    departments: ['Health Sciences'],
  },
  {
    school: 'School of Performing Arts',
    departments: ['Theatre and Performing Arts'],
  },
  {
    school: 'School of Indian Knowledge System',
    departments: ['Archaeology', 'Sanskrit'],
  },
];

export const ALL_CURAJ_DEPARTMENTS = CURAJ_SCHOOLS.flatMap((s) => s.departments);
