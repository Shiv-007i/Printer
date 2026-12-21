/**
 * Fake XYZ College students for the demo. Names are invented; roll numbers follow the
 * common "<year><dept><number>" pattern. Generated deterministically so every seed matches.
 */

export const COLLEGE_EMAIL_DOMAIN = 'xyzcollege.edu.in';
export const DEMO_STUDENT_PASSWORD = 'student123';

/** Shop staff for the operator site (fake people). */
export const DEMO_OPERATOR_PASSWORD = 'operator123';
export const SHOP_OPERATORS = [
  { name: 'Ramesh Kumar', email: `operator1@${COLLEGE_EMAIL_DOMAIN}` },
  { name: 'Sunita Verma', email: `operator2@${COLLEGE_EMAIL_DOMAIN}` },
] as const;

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
 * The shop's three virtual printers, all A4 black & white. Figures from the makers' and
 * retailers' spec sheets (docs/decisions.md). Trays are kept small on purpose (real sizes: 150,
 * 250, 150) so a demo order runs out of paper and shows the 8 s reload, the demo's agreed estimate;
 * first-page-out time isn't modelled. Double-sided isn't offered yet, even on the Brother.
 */
export const SHOP_PRINTERS = [
  {
    code: 'hp-laser-108w',
    name: 'Printer 1',
    model: 'HP Laser 108w',
    bwPpm: 20,
    colourPpm: null,
    colourSupported: false,
    duplexSupported: false, // manual duplex only
    handlingOverheadSeconds: 0,
    paperCapacitySheets: 20,
    paperRemainingSheets: 20,
    paperReloadSeconds: 8,
  },
  {
    code: 'brother-hl-l2440dw',
    name: 'Printer 2',
    model: 'Brother HL-L2440DW',
    bwPpm: 30,
    colourPpm: null,
    colourSupported: false,
    duplexSupported: true, // automatic duplex, not used by the demo yet
    handlingOverheadSeconds: 0,
    paperCapacitySheets: 25,
    paperRemainingSheets: 25,
    paperReloadSeconds: 8,
  },
  {
    code: 'canon-lbp6030w',
    name: 'Printer 3',
    model: 'Canon imageCLASS LBP6030W',
    bwPpm: 19,
    colourPpm: null,
    colourSupported: false,
    duplexSupported: false,
    handlingOverheadSeconds: 0,
    paperCapacitySheets: 15,
    paperRemainingSheets: 15,
    paperReloadSeconds: 8,
  },
] as const;

/** Placeholder demo rates (README §9), in paise. */
export const PRICING_V1 = {
  version: 1,
  basis: 'PER_SIDE',
  bwRatePaise: 200,
  colourRatePaise: 1000,
  minimumChargePaise: 200,
  isActive: true,
} as const;
