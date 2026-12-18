import test from "node:test";
import assert from "node:assert/strict";
import {
  DBATU_GRADE_POINTS,
  calculateDbatuSgpa,
  calculateAttendance,
} from "../src/lib/dbatu.ts";
import {
  canManageFacultyNotes,
  canManageQuestionPapers,
  getRoleHomePath,
} from "../src/lib/auth-helpers.ts";

test("DBATU grade points match official 10-point absolute grading scale", () => {
  assert.equal(DBATU_GRADE_POINTS.EX, 10.0);
  assert.equal(DBATU_GRADE_POINTS.AA, 9.0);
  assert.equal(DBATU_GRADE_POINTS.AB, 8.5);
  assert.equal(DBATU_GRADE_POINTS.BB, 8.0);
  assert.equal(DBATU_GRADE_POINTS.BC, 7.5);
  assert.equal(DBATU_GRADE_POINTS.CC, 7.0);
  assert.equal(DBATU_GRADE_POINTS.CD, 6.5);
  assert.equal(DBATU_GRADE_POINTS.DD, 6.0);
  assert.equal(DBATU_GRADE_POINTS.DE, 5.5);
  assert.equal(DBATU_GRADE_POINTS.EE, 5.0);
  assert.equal(DBATU_GRADE_POINTS.FF, 0.0);
});

test("calculateDbatuSgpa calculates weighted average rounded to 2 decimals", () => {
  const res = calculateDbatuSgpa([
    { subjectName: "Theory 1", credits: 4, grade: "AA" }, // 36
    { subjectName: "Theory 2", credits: 3, grade: "BB" }, // 24
    { subjectName: "Maths", credits: 4, grade: "BC" }, // 30
    { subjectName: "Lab 1", credits: 2, grade: "EX" }, // 20
    { subjectName: "Lab 2", credits: 2, grade: "CC" }, // 14
  ]);
  assert.equal(res.error, null);
  assert.equal(res.totalCredits, 15);
  assert.equal(res.totalCreditPoints, 124);
  assert.equal(res.sgpa, 8.27);
  assert.equal(res.hasFailGrade, false);
});

test("calculateDbatuSgpa flags FF grade and validates missing credits", () => {
  const withFail = calculateDbatuSgpa([
    { subjectName: "DSA", credits: 4, grade: "FF" },
    { subjectName: "OS", credits: 3, grade: "EX" },
  ]);
  assert.equal(withFail.error, null);
  assert.equal(withFail.hasFailGrade, true);
  assert.equal(withFail.sgpa, 4.29);

  const invalidCredits = calculateDbatuSgpa([
    { subjectName: "DSA", credits: 0, grade: "EX" },
  ]);
  assert.ok(invalidCredits.error);
  assert.equal(invalidCredits.sgpa, null);
});

test("calculateAttendance handles exact 75%, below 75%, and above 75%", () => {
  const exact = calculateAttendance(40, 30);
  assert.equal(exact.error, null);
  assert.equal(exact.percentage, 75);
  assert.equal(exact.meetsRequirement, true);
  assert.equal(exact.lecturesCanMiss, 0);
  assert.equal(exact.lecturesToAttend, 0);

  // 20/30 = 66.67% -> need (20+x)/(30+x) >= 0.75 => x = 10 => 30/40 = 75%
  const below = calculateAttendance(30, 20);
  assert.equal(below.meetsRequirement, false);
  assert.equal(below.lecturesToAttend, 10);
  assert.equal(below.lecturesCanMiss, 0);

  // 36/40 = 90% -> 36/(40+y) >= 0.75 => y = 8 => 36/48 = 75%
  const above = calculateAttendance(40, 36);
  assert.equal(above.meetsRequirement, true);
  assert.equal(above.lecturesCanMiss, 8);
  assert.equal(above.lecturesToAttend, 0);

  const invalid = calculateAttendance(10, 12);
  assert.ok(invalid.error);
});

test("role permission helpers enforce student, faculty, repo admin, and super admin boundaries", () => {
  assert.equal(getRoleHomePath("student"), "/student");
  assert.equal(getRoleHomePath("faculty"), "/faculty");
  assert.equal(getRoleHomePath("super_admin"), "/admin");

  assert.equal(canManageFacultyNotes({ role: "student" }), false);
  assert.equal(canManageFacultyNotes({ role: "faculty" }), true);
  assert.equal(canManageFacultyNotes({ role: "super_admin" }), true);

  assert.equal(
    canManageQuestionPapers({ role: "student", is_repo_admin: false }),
    false
  );
  assert.equal(
    canManageQuestionPapers({ role: "student", is_repo_admin: true }),
    true
  );
  assert.equal(
    canManageQuestionPapers({ role: "faculty", is_repo_admin: false }),
    false
  );
  assert.equal(
    canManageQuestionPapers({ role: "super_admin", is_repo_admin: false }),
    true
  );
});
