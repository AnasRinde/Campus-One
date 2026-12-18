"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2, RotateCcw, CheckCircle2, AlertTriangle } from "lucide-react";
import {
  DBATU_GRADE_SCALE,
  calculateDbatuSgpa,
  calculateAttendance,
} from "@/lib/dbatu";
import type { SubjectItem } from "@/lib/types";

interface CourseRow {
  id: string;
  subjectName: string;
  credits: string;
  grade: string;
}

interface MiniToolsClientProps {
  subjects: SubjectItem[];
}

function buildInitialRows(subjects: SubjectItem[]): CourseRow[] {
  if (subjects.length > 0) {
    return subjects.slice(0, 6).map((s, idx) => ({
      id: `row-${idx}-${s.id}`,
      subjectName: `${s.short_code} — ${s.name}`,
      credits:
        s.default_credits !== null && s.default_credits !== undefined
          ? String(s.default_credits)
          : "",
      grade: "",
    }));
  }
  return [
    { id: "row-1", subjectName: "", credits: "", grade: "" },
    { id: "row-2", subjectName: "", credits: "", grade: "" },
    { id: "row-3", subjectName: "", credits: "", grade: "" },
  ];
}

export default function MiniToolsClient({ subjects }: MiniToolsClientProps) {
  const [rows, setRows] = useState<CourseRow[]>(() =>
    buildInitialRows(subjects)
  );
  const [showScale, setShowScale] = useState(false);

  // Attendance Calculator state
  const [conductedInput, setConductedInput] = useState<string>("");
  const [attendedInput, setAttendedInput] = useState<string>("");

  const sgpaResult = useMemo(() => {
    const activeRows = rows.filter(
      (r) => r.credits.trim() !== "" || r.grade.trim() !== ""
    );
    if (activeRows.length === 0) {
      return null;
    }
    return calculateDbatuSgpa(
      activeRows.map((r) => ({
        subjectName: r.subjectName || "Subject",
        credits: r.credits.trim() === "" ? 0 : Number(r.credits),
        grade: r.grade,
      }))
    );
  }, [rows]);

  const attendanceResult = useMemo(() => {
    if (conductedInput.trim() === "" && attendedInput.trim() === "") {
      return null;
    }
    return calculateAttendance(
      Number(conductedInput),
      attendedInput.trim() === "" ? 0 : Number(attendedInput)
    );
  }, [conductedInput, attendedInput]);

  function updateRow(id: string, field: keyof CourseRow, value: string) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  }

  function addRow() {
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${prev.length}`,
        subjectName: "",
        credits: "",
        grade: "",
      },
    ]);
  }

  function removeRow(id: string) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  }

  function resetSgpa() {
    setRows(buildInitialRows(subjects));
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Mini Tools
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Official DBATU SGPA calculator and 75% attendance calculator. Works instantly in your browser without saving records.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* A. DBATU SGPA Calculator */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                DBATU SGPA Calculator
              </h2>
              <p className="text-xs text-slate-500">
                Formula: SGPA = &Sigma;(C<sub>i</sub> &times; G<sub>i</sub>) / &Sigma;C<sub>i</sub> (10-point DBATU scale)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowScale((prev) => !prev)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {showScale ? "Hide Grade Table" : "DBATU Grade Table"}
              </button>
              <button
                type="button"
                onClick={resetSgpa}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {showScale && (
            <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 pr-3">Grade</th>
                    <th className="py-1.5 pr-3">Grade Point</th>
                    <th className="py-1.5 pr-3">Marks (%)</th>
                    <th className="py-1.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {DBATU_GRADE_SCALE.map((g) => (
                    <tr key={g.grade}>
                      <td className="py-1 pr-3 font-semibold text-slate-900">
                        {g.grade}
                      </td>
                      <td className="py-1 pr-3 text-slate-700">
                        {g.gradePoint.toFixed(1)}
                      </td>
                      <td className="py-1 pr-3 text-slate-600">{g.marksRange}</td>
                      <td className="py-1 text-slate-600">{g.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 space-y-2.5">
            <div className="hidden grid-cols-12 gap-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 sm:grid">
              <div className="col-span-6">Subject</div>
              <div className="col-span-2">Credits</div>
              <div className="col-span-3">Grade</div>
              <div className="col-span-1 text-right"></div>
            </div>

            {rows.map((row, idx) => (
              <div
                key={row.id}
                className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-2.5 sm:grid-cols-12 sm:items-center sm:border-0 sm:bg-transparent sm:p-0"
              >
                <div className="sm:col-span-6">
                  <input
                    type="text"
                    aria-label={`Subject ${idx + 1} name`}
                    list="campusone-subject-options"
                    value={row.subjectName}
                    onChange={(e) =>
                      updateRow(row.id, "subjectName", e.target.value)
                    }
                    placeholder={`Subject ${idx + 1} name`}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <input
                    type="number"
                    aria-label={`Subject ${idx + 1} credits`}
                    min="0.5"
                    step="0.5"
                    value={row.credits}
                    onChange={(e) => updateRow(row.id, "credits", e.target.value)}
                    placeholder="Credits"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-blue-800 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <select
                    aria-label={`Subject ${idx + 1} grade`}
                    value={row.grade}
                    onChange={(e) => updateRow(row.id, "grade", e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-blue-800 focus:outline-none"
                  >
                    <option value="">Select Grade</option>
                    {DBATU_GRADE_SCALE.map((g) => (
                      <option key={g.grade} value={g.grade}>
                        {g.grade} ({g.gradePoint})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => removeRow(row.id)}
                    aria-label="Remove subject row"
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            <datalist id="campusone-subject-options">
              {subjects.map((s) => (
                <option key={s.id} value={`${s.short_code} — ${s.name}`} />
              ))}
            </datalist>
          </div>

          <button
            type="button"
            onClick={addRow}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Subject Row</span>
          </button>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            {!sgpaResult ? (
              <p className="text-sm text-slate-600">
                Enter subject credits from your DBATU syllabus and select your grades to calculate SGPA.
              </p>
            ) : sgpaResult.error ? (
              <p className="text-sm font-medium text-amber-800">
                {sgpaResult.error}
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Calculated DBATU SGPA
                  </p>
                  <p className="mt-1 text-3xl font-bold text-[#1e3a8a]">
                    {sgpaResult.sgpa?.toFixed(2)}
                  </p>
                  {sgpaResult.hasFailGrade && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      Includes FF (0.0) grade — re-examination required per DBATU rules.
                    </p>
                  )}
                </div>
                <div className="text-right text-xs text-slate-600">
                  <p>
                    Subjects counted:{" "}
                    <span className="font-semibold text-slate-900">
                      {sgpaResult.validCoursesCount}
                    </span>
                  </p>
                  <p>
                    Total Credits:{" "}
                    <span className="font-semibold text-slate-900">
                      {sgpaResult.totalCredits}
                    </span>
                  </p>
                  <p>
                    Credit Points:{" "}
                    <span className="font-semibold text-slate-900">
                      {sgpaResult.totalCreditPoints}
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* B. Attendance Calculator */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Attendance Calculator
              </h2>
              <p className="text-xs text-slate-500">
                Minimum required attendance: 75%
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setConductedInput("");
                setAttendedInput("");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="lectures-conducted"
                className="block text-sm font-medium text-slate-700"
              >
                Total Lectures Conducted
              </label>
              <input
                id="lectures-conducted"
                type="number"
                min={0}
                step={1}
                value={conductedInput}
                onChange={(e) => setConductedInput(e.target.value)}
                placeholder="e.g. 40"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lectures-attended"
                className="block text-sm font-medium text-slate-700"
              >
                Total Lectures Attended
              </label>
              <input
                id="lectures-attended"
                type="number"
                min={0}
                step={1}
                value={attendedInput}
                onChange={(e) => setAttendedInput(e.target.value)}
                placeholder="e.g. 28"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            {!attendanceResult ? (
              <p className="text-sm text-slate-600">
                Enter lectures conducted and attended to check your 75% attendance status.
              </p>
            ) : attendanceResult.error ? (
              <p className="text-sm font-medium text-red-700">
                {attendanceResult.error}
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Current Attendance
                    </p>
                    <p className="mt-0.5 text-3xl font-bold text-slate-900">
                      {attendanceResult.percentage?.toFixed(2)}%
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      attendanceResult.meetsRequirement
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {attendanceResult.meetsRequirement ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Meets 75%
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4" />
                        Below 75%
                      </>
                    )}
                  </span>
                </div>

                <div className="border-t border-slate-200 pt-3 text-sm text-slate-700">
                  {attendanceResult.meetsRequirement ? (
                    <p>
                      You can miss{" "}
                      <span className="font-semibold text-slate-900">
                        {attendanceResult.lecturesCanMiss}
                      </span>{" "}
                      {attendanceResult.lecturesCanMiss === 1
                        ? "lecture"
                        : "lectures"}{" "}
                      while still maintaining at least 75% attendance.
                    </p>
                  ) : (
                    <p>
                      You must attend{" "}
                      <span className="font-semibold text-slate-900">
                        {attendanceResult.lecturesToAttend}
                      </span>{" "}
                      consecutive{" "}
                      {attendanceResult.lecturesToAttend === 1
                        ? "lecture"
                        : "lectures"}{" "}
                      to reach 75% attendance.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
