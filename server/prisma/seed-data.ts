/**
 * Fake XYZ College students for the demo. Names are invented; roll numbers follow the
 * common "<year><dept><number>" pattern. Generated deterministically so every seed matches.
 */

export const COLLEGE_EMAIL_DOMAIN = 'xyzcollege.edu.in';
export const DEMO_STUDENT_PASSWORD = 'student123';

const DEPARTMENTS = [
  { code: 'CS', name: 'Computer Science and Engineering' },
  { code: 'EC', name: 'Electronics and Communication Engineering' },
  { code: 'ME', name: 'Mechanical Engineering' },
  { code: 'CE', name: 'Civil Engineering' },
] as const;

const FIRST_NAMES = [
  'Aarav',
  'Ananya',
  'Vihaan',
  'Diya',
  'Arjun',
  'Ishita',
  'Kabir',
  'Meera',
  'Rohan',
  'Saanvi',
  'Aditya',
  'Kavya',
  'Reyansh',
  'Priya',
  'Dhruv',
  'Nisha',
  'Yash',
  'Riya',
  'Karan',
  'Tanvi',
  'Siddharth',
  'Pooja',
  'Aryan',
  'Sneha',
  'Nikhil',
  'Aditi',
  'Rahul',
  'Shreya',
  'Varun',
  'Neha',
  'Harsh',
  'Anjali',
  'Manav',
  'Simran',
  'Aman',
  'Divya',
  'Kunal',
  'Isha',
  'Pranav',
  'Lavanya',
];

const SURNAMES = [
  'Sharma',
  'Verma',
  'Iyer',
  'Reddy',
  'Nair',
  'Gupta',
  'Patel',
  'Singh',
  'Mehta',
  'Rao',
  'Joshi',
  'Kulkarni',
  'Das',
  'Menon',
  'Chopra',
  'Banerjee',
  'Pillai',
  'Saxena',
  'Bhat',
  'Khan',
];

export const STUDENTS_PER_DEPARTMENT = 20;

export interface DirectoryStudent {
  rollNumber: string;
  name: string;
  email: string;
  department: string;
  /** False for the students kept back so sign-up can be shown live. */
  hasAccount: boolean;
}

export function buildDirectory(): DirectoryStudent[] {
  const students: DirectoryStudent[] = [];
  DEPARTMENTS.forEach((dept, d) => {
    for (let n = 1; n <= STUDENTS_PER_DEPARTMENT; n++) {
      const i = students.length;
      const rollNumber = `22${dept.code}${String(n).padStart(3, '0')}`;
      students.push({
        rollNumber,
        // Step through the lists at different rates so all 80 full names differ.
        name: `${FIRST_NAMES[i % FIRST_NAMES.length]} ${SURNAMES[(i + d * 7) % SURNAMES.length]}`,
        email: `${rollNumber.toLowerCase()}@${COLLEGE_EMAIL_DOMAIN}`,
        department: dept.name,
        // Every 8th student (10 of 80) has no account yet.
        hasAccount: i % 8 !== 7,
      });
    }
  });
  return students;
}

/**
 * HP Laser 108w (4ZB80A), from HP and retailer specs: 20 ppm A4 B&W, 150-sheet input tray,
 * manual duplex only, no colour. The 8 s paper reload is the demo's agreed estimate.
 */
export const VIRTUAL_PRINTER = {
  name: 'Shop printer',
  model: 'HP Laser 108w',
  bwPpm: 20,
  colourPpm: null,
  colourSupported: false,
  duplexSupported: false,
  handlingOverheadSeconds: 0,
  paperCapacitySheets: 150,
  paperRemainingSheets: 150,
  paperReloadSeconds: 8,
};

/** Placeholder demo rates (README §9), in paise. */
export const PRICING_V1 = {
  version: 1,
  basis: 'PER_SIDE',
  bwRatePaise: 200,
  colourRatePaise: 1000,
  minimumChargePaise: 200,
  isActive: true,
} as const;
