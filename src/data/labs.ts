export const RESEARCH_LABS = [
  'Astronomy and Astrophysics',
  'Biotechnology and Life Sciences',
  'Chemical Analysis and Nanochemistry',
  'Computer Systems Lab',
  'Artificial Intelligence Lab',
  'Engineering',
  'Mobile and Web Application Development',
  'Neuroscience Lab',
  'Oceanography and Geophysical Systems',
  'Quantum Physics and Optics',
  'External Mentorship',
] as const;

export const LAB_DIRECTORS_BY_LAB: Record<string, string[]> = {
  'Astronomy and Astrophysics': ['Dr. William Linch', 'Jared Seyler'],
  'Biotechnology and Life Sciences': ['Dr. Jennifer James', 'Dr. Kathy Phillips'],
  'Chemical Analysis and Nanochemistry': ['Dr. Brian Kennedy'],
  'Computer Systems Lab': ['Dan Tra', 'Clint Behling'],
  'Artificial Intelligence Lab': ['Dan Tra', 'Clint Behling'],
  'Engineering': ['Jared Seyler', 'Clint Behling'],
  'Mobile and Web Application Development': ['Clint Behling'],
  'Neuroscience Lab': ['Dr. Laura Locklear', 'Dr. Peter Gabor'],
  'Oceanography and Geophysical Systems': ['Dr. Selma Yilmaz', 'Dr. Kathleen Morrow'],
  'Quantum Physics and Optics': ['Dr. William Linch'],
  'External Mentorship': [
    'Dr. Kathryn Cassels',
    'Dr. Shawn Stickler',
    'Mark Hannum',
    'Paul Kosek',
    'Greg Dorsey',
    'Dr. Dan Parilla',
  ],
};
