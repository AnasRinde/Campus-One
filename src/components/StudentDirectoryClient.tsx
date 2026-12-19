"use client";

import { useState } from "react";
import { Users, Search } from "lucide-react";
import type { StudentDirectoryEntry } from "@/lib/types";

interface StudentDirectoryClientProps {
  students: StudentDirectoryEntry[];
}

export default function StudentDirectoryClient({
  students,
}: StudentDirectoryClientProps) {
  const [query, setQuery] = useState("");

  const filtered = students.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.full_name.toLowerCase().includes(q) ||
      (s.roll_number || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 card-surface hero-banner rounded-2xl p-6 shadow-xs sm:flex-row sm:items-center sm:p-8">
        <div>
          <h1 className="text-gradient text-2xl font-extrabold tracking-tight">
            Student Information & Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Registered DBATU Second-Year Information Technology students ({students.length} total).
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or roll number..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="overflow-hidden card-surface rounded-xl shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-indigo-100 bg-gradient-to-r from-indigo-50 via-violet-50 to-pink-50 text-xs font-bold uppercase tracking-wider text-indigo-700">
                  <th className="px-5 py-3">Student Name</th>
                  <th className="px-5 py-3">Roll Number</th>
                  <th className="px-5 py-3">Department</th>
                  <th className="px-5 py-3">Academic Year</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((student) => (
                  <tr key={student.id} className="transition-colors duration-200 hover:bg-indigo-50/60">
                    <td className="px-5 py-3.5 font-medium text-slate-900">
                      {student.full_name}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {student.roll_number || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {student.department}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {student.academic_year}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            {students.length === 0
              ? "No students registered yet"
              : "No matching students found"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {students.length === 0
              ? "Registered student profiles added by the Super Admin will appear here."
              : "Try searching with a different name or roll number."}
          </p>
        </div>
      )}
    </div>
  );
}
