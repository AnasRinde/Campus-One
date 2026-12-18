/**
 * Official DBATU (Dr. Babasaheb Ambedkar Technological University)
 * Absolute Grading System & SGPA / 75% Attendance Calculations.
 */

export interface DbatuGradeDefinition {
  grade: string;
  gradePoint: number;
  marksRange: string;
  description: string;
}

// Verified against DBATU official CBCS / Absolute Grading System guidelines (dbatu.ac.in)
export const DBATU_GRADE_SCALE: readonly DbatuGradeDefinition[] = [
  { grade: "EX", gradePoint: 10.0, marksRange: "91 - 100", description: "Outstanding" },
  { grade: "AA", gradePoint: 9.0, marksRange: "86 - 90", description: "Excellent" },
  { grade: "AB", gradePoint: 8.5, marksRange: "81 - 85", description: "Very Good" },
  { grade: "BB", gradePoint: 8.0, marksRange: "76 - 80", description: "Good" },
  { grade: "BC", gradePoint: 7.5, marksRange: "71 - 75", description: "Above Average" },
  { grade: "CC", gradePoint: 7.0, marksRange: "66 - 70", description: "Fair / Average" },
  { grade: "CD", gradePoint: 6.5, marksRange: "61 - 65", description: "Below Average" },
  { grade: "DD", gradePoint: 6.0, marksRange: "56 - 60", description: "Marginal" },
  { grade: "DE", gradePoint: 5.5, marksRange: "51 - 55", description: "Pass" },
  { grade: "EE", gradePoint: 5.0, marksRange: "40 - 50", description: "Minimum Passing Grade" },
  { grade: "FF", gradePoint: 0.0, marksRange: "Below 40", description: "Fail" },
] as const;

export const DBATU_GRADE_POINTS: Record<string, number> = Object.fromEntries(
  DBATU_GRADE_SCALE.map((item) => [item.grade, item.gradePoint])
);

export interface SgpaCourseInput {
  subjectName: string;
  credits: number;
  grade: string;
}

export interface SgpaResult {
  sgpa: number | null;
  totalCredits: number;
  totalCreditPoints: number;
  validCoursesCount: number;
  hasFailGrade: boolean;
  error: string | null;
}

/**
 * Computes SGPA = sum(c_i * g_i) / sum(c_i), rounded to 2 decimal places.
 */
export function calculateDbatuSgpa(courses: SgpaCourseInput[]): SgpaResult {
  if (!Array.isArray(courses) || courses.length === 0) {
    return {
      sgpa: null,
      totalCredits: 0,
      totalCreditPoints: 0,
      validCoursesCount: 0,
      hasFailGrade: false,
      error: "Add at least one subject to calculate SGPA.",
    };
  }

  let totalCredits = 0;
  let totalCreditPoints = 0;
  let validCoursesCount = 0;
  let hasFailGrade = false;

  for (const course of courses) {
    const credits = Number(course.credits);
    const gradeKey = String(course.grade || "").trim().toUpperCase();

    if (!gradeKey && (!Number.isFinite(credits) || credits <= 0)) {
      continue;
    }

    if (!Number.isFinite(credits) || credits <= 0) {
      return {
        sgpa: null,
        totalCredits: 0,
        totalCreditPoints: 0,
        validCoursesCount: 0,
        hasFailGrade: false,
        error: `Enter valid positive credits for "${course.subjectName || "subject"}".`,
      };
    }

    if (!(gradeKey in DBATU_GRADE_POINTS)) {
      return {
        sgpa: null,
        totalCredits: 0,
        totalCreditPoints: 0,
        validCoursesCount: 0,
        hasFailGrade: false,
        error: `Select a valid DBATU grade for "${course.subjectName || "subject"}".`,
      };
    }

    const gradePoint = DBATU_GRADE_POINTS[gradeKey];
    if (gradeKey === "FF") {
      hasFailGrade = true;
    }

    totalCredits += credits;
    totalCreditPoints += credits * gradePoint;
    validCoursesCount += 1;
  }

  if (validCoursesCount === 0 || totalCredits <= 0) {
    return {
      sgpa: null,
      totalCredits: 0,
      totalCreditPoints: 0,
      validCoursesCount: 0,
      hasFailGrade: false,
      error: "Enter subject credits and grades to calculate SGPA.",
    };
  }

  const rawSgpa = totalCreditPoints / totalCredits;
  const sgpa = Math.round((rawSgpa + Number.EPSILON) * 100) / 100;

  return {
    sgpa,
    totalCredits: Math.round((totalCredits + Number.EPSILON) * 100) / 100,
    totalCreditPoints: Math.round((totalCreditPoints + Number.EPSILON) * 100) / 100,
    validCoursesCount,
    hasFailGrade,
    error: null,
  };
}

export interface AttendanceResult {
  percentage: number | null;
  meetsRequirement: boolean;
  lecturesToAttend: number;
  lecturesCanMiss: number;
  error: string | null;
}

/**
 * Calculates attendance status against the 75% threshold.
 * - If below 75%: smallest integer x >= 0 such that (attended + x) / (conducted + x) >= 0.75
 *   => x = ceil(3 * conducted - 4 * attended)
 * - If >= 75%: largest integer y >= 0 such that attended / (conducted + y) >= 0.75
 *   => y = floor((4 * attended - 3 * conducted) / 3)
 */
export function calculateAttendance(
  totalConductedInput: number,
  totalAttendedInput: number
): AttendanceResult {
  if (!Number.isFinite(totalConductedInput) || !Number.isFinite(totalAttendedInput)) {
    return {
      percentage: null,
      meetsRequirement: false,
      lecturesToAttend: 0,
      lecturesCanMiss: 0,
      error: "Enter valid numbers for lectures conducted and attended.",
    };
  }

  const conducted = Math.floor(totalConductedInput);
  const attended = Math.floor(totalAttendedInput);

  if (conducted < 0 || attended < 0) {
    return {
      percentage: null,
      meetsRequirement: false,
      lecturesToAttend: 0,
      lecturesCanMiss: 0,
      error: "Lecture counts cannot be negative.",
    };
  }

  if (conducted === 0) {
    return {
      percentage: null,
      meetsRequirement: false,
      lecturesToAttend: 0,
      lecturesCanMiss: 0,
      error: "Total lectures conducted must be greater than 0.",
    };
  }

  if (attended > conducted) {
    return {
      percentage: null,
      meetsRequirement: false,
      lecturesToAttend: 0,
      lecturesCanMiss: 0,
      error: "Lectures attended cannot exceed total lectures conducted.",
    };
  }

  const rawPercentage = (attended / conducted) * 100;
  const percentage = Math.round((rawPercentage + Number.EPSILON) * 100) / 100;

  // Use exact integer cross-multiplication (4 * attended >= 3 * conducted) to avoid float edge bugs
  const meetsRequirement = 4 * attended >= 3 * conducted;

  if (!meetsRequirement) {
    const lecturesToAttend = Math.max(0, 3 * conducted - 4 * attended);
    return {
      percentage,
      meetsRequirement: false,
      lecturesToAttend,
      lecturesCanMiss: 0,
      error: null,
    };
  }

  const lecturesCanMiss = Math.max(0, Math.floor((4 * attended - 3 * conducted) / 3));
  return {
    percentage,
    meetsRequirement: true,
    lecturesToAttend: 0,
    lecturesCanMiss,
    error: null,
  };
}
