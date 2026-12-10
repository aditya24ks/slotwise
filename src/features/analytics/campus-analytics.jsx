// src/features/analytics/campus-analytics.jsx
// Topic: Unit IV & V - Debounced Fetch (useEffect), useOptimistic, useRef CSV & Validation (CO4, CO5)
// Merged StudentLookupPanel + SectionAnalyticsWorkspace for live student/section analytics.
"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { searchStudentsApi } from "@/api";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  Search,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { markAttendanceAction, uploadBulkMarksAction } from "./actions";

const ATTENDANCE_OPTIONS = [
  { status: "PRESENT", short: "P" },
  { status: "ABSENT", short: "A" },
  { status: "LATE", short: "L" },
  { status: "DUTY_LEAVE", short: "DL" },
];

// Simple hand-written CSV parser + client validation before sending marks to Server Action
function parseMarksCsv(csvText, maxMarks) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const rows = [];
  const errors = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0 && line.toLowerCase().includes("regno")) continue;

    const parts = line.split(",").map((p) => p.trim());
    if (parts.length < 2) {
      errors.push(`Line ${i + 1}: expected "regNo,marksObtained".`);
      continue;
    }

    const regNo = parts[0];
    const marks = Number(parts[1]);
    if (!regNo || Number.isNaN(marks) || marks < 0 || marks > maxMarks) {
      errors.push(`Line ${i + 1}: invalid regNo or marks outside 0–${maxMarks}.`);
      continue;
    }

    rows.push({ regNo, marksObtained: marks });
  }

  return { rows, errors };
}

// 1. Debounced Student Lookup Directory (Search API + AbortController cleanup)
export function StudentLookupPanel({ initialStudents, isStudentView }) {
  const [query, setQuery] = useState("");
  const [students, setStudents] = useState(initialStudents);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isStudentView) return;
    const trimmed = query.trim();
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const { ok, data } = await searchStudentsApi(trimmed, controller.signal);
        if (!ok) {
          setError(data.message || "Could not search students.");
          return;
        }
        setStudents(data.students || []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError("Network error while searching students.");
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isStudentView]);

  return (
    <div className="grid gap-6">
      {!isStudentView && (
        <section className="schedule-panel" aria-labelledby="student-search-heading">
          <p className="eyebrow">INSTANT DIRECTORY · 4,363 STUDENTS</p>
          <h2 id="student-search-heading" className="text-lg font-semibold">
            Search by Registration No, Name, or Section
          </h2>
          <div className="mt-3 grid gap-2 sm:max-w-lg">
            <label htmlFor="student-search-input" className="sr-only">
              Search student by registration number, name, or section
            </label>
            <div className="relative">
              <Input
                id="student-search-input"
                type="search"
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (val.trim() === "") {
                    setStudents(initialStudents);
                    setError(null);
                  }
                }}
                placeholder="Try 12404352, K24CB, or student name..."
                className="pl-10"
              />
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                aria-hidden="true"
              />
            </div>
            <p className="text-xs text-text-secondary" role="status">
              {loading
                ? "Searching student records..."
                : query.trim()
                ? `Showing ${students.length} matching result(s).`
                : "Showing Top 25 students by overall batch rank. Type to filter all 4,363 records."}
            </p>
          </div>
          {error && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {error}
            </p>
          )}
        </section>
      )}

      <section className="schedule-panel" aria-labelledby="student-results-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="student-results-heading" className="text-lg font-semibold">
            {isStudentView ? "Your Linked Academic Record" : "Student Results"}
          </h2>
          <span className="small-tag">{students.length} shown</span>
        </div>

        {students.length === 0 ? (
          <p className="mt-4 text-sm text-text-secondary">
            No student matched your query. Try a registration number like <code>12404352</code> or section code <code>K24CB</code>.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {students.map((st) => (
              <Link
                key={st.id}
                href={`/dashboard/students/${encodeURIComponent(st.regNo)}`}
                className="group flex flex-col justify-between rounded-control border border-border-subtle bg-surface-subtle p-4 transition-colors hover:border-primary hover:bg-canvas"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <strong className="text-base text-text-primary group-hover:underline">
                        {st.name}
                      </strong>
                      <p className="text-xs text-text-secondary">
                        RegNo: <strong>{st.regNo}</strong> · Section{" "}
                        <strong>{st.sectionCode}</strong>
                      </p>
                    </div>
                    <span className="rounded-full bg-primary-tint px-2.5 py-0.5 text-[11px] font-semibold text-info">
                      #{st.overallRank || "—"}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5 text-xs">
                  <span>
                    CGPA: <strong>{st.cgpa.toFixed(2)}</strong> · Sec #{st.sectionRank || "—"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-success">
                    <UserCheck size={12} aria-hidden="true" />
                    {st.academicStatus.replace("_", " ")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// 2. Section Performance Workspace (Optimistic Attendance, Uncontrolled File Ref CSV Upload, DENSE_RANK)
export function SectionAnalyticsWorkspace({
  section,
  targetDate,
  activeCourseId,
  canModifyActiveCourse,
  courses,
  assessments,
  students,
  lackingQueue,
  cgpaBuckets,
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [attendanceMsg, setAttendanceMsg] = useState(null);

  const [optimisticStudents, setOptimisticAttendance] = useOptimistic(
    students,
    (state, update) =>
      state.map((st) =>
        st.studentId === update.studentId ? { ...st, todayStatus: update.status } : st
      )
  );

  const fileInputRef = useRef(null);
  const sectionAssessments = assessments.filter(
    (a) => !activeCourseId || a.courseId === activeCourseId
  );
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(
    sectionAssessments[0]?.id || assessments[0]?.id || ""
  );
  const [csvText, setCsvText] = useState("");
  const [csvPending, setCsvPending] = useState(false);
  const [csvStatus, setCsvStatus] = useState(null);

  const maxBucket = Math.max(1, ...cgpaBuckets.map((b) => b.count));

  function updateContextParams(nextCourseId, nextDate) {
    router.push(
      `/dashboard/sections/${encodeURIComponent(section.code)}?courseId=${encodeURIComponent(nextCourseId)}&date=${encodeURIComponent(nextDate)}`
    );
  }

  function handleMarkAttendance(studentId, status) {
    if (!canModifyActiveCourse || !activeCourseId) return;
    setAttendanceMsg(null);
    startTransition(async () => {
      setOptimisticAttendance({ studentId, status });
      const res = await markAttendanceAction({
        studentId,
        sectionCode: section.code,
        courseId: activeCourseId,
        date: targetDate,
        status,
      });
      setAttendanceMsg({ ok: res.ok, text: res.message });
      if (res.ok) router.refresh();
    });
  }

  async function handleFileSelected() {
    const file = fileInputRef.current?.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setCsvStatus(null);
  }

  function prefillSampleCsv() {
    const sampleRows = students
      .slice(0, 5)
      .map((s) => `${s.regNo},24`)
      .join("\n");
    setCsvText(`regNo,marksObtained\n${sampleRows}`);
    setCsvStatus(null);
  }

  async function handleBulkMarksSubmit() {
    if (csvPending || !selectedAssessmentId) return;
    const chosenAssessment = assessments.find((a) => a.id === selectedAssessmentId);
    const maxMarks = chosenAssessment?.maxMarks || 100;
    const { rows, errors } = parseMarksCsv(csvText, maxMarks);

    if (errors.length > 0) {
      setCsvStatus({ ok: false, text: errors[0] });
      return;
    }
    if (rows.length === 0) {
      setCsvStatus({
        ok: false,
        text: "Provide at least one `regNo,marksObtained` row via CSV file or editor.",
      });
      return;
    }

    setCsvPending(true);
    setCsvStatus(null);
    try {
      const res = await uploadBulkMarksAction({
        assessmentId: selectedAssessmentId,
        sectionCode: section.code,
        rows,
      });
      setCsvStatus({ ok: res.ok, text: res.message });
      if (res.ok) router.refresh();
    } finally {
      setCsvPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <div className="dashboard-stats">
        <section className="stat-card">
          <span className="stat-icon lavender">
            <Users size={20} aria-hidden="true" />
          </span>
          <p>Enrolled students</p>
          <div>
            <strong>{section.studentCount}</strong>
            <span className="stat-chip">Section {section.code}</span>
          </div>
          <small>
            Avg CGPA: {section.avgCgpa?.toFixed(2) || "—"} · Home Block{" "}
            {section.homeBuildingCode || "CSE"}
          </small>
        </section>

        <section className="stat-card">
          <span className="stat-icon peach">
            <AlertTriangle size={20} aria-hidden="true" />
          </span>
          <p>Students lacking behind</p>
          <div>
            <strong>{lackingQueue.length}</strong>
            <span className="stat-chip">
              {lackingQueue.filter((s) => s.lackingSignals.severity === "CRITICAL").length} critical
            </span>
          </div>
          <small>Attendance &lt; 75% or CA-1→CA-2 drop ≥ 18%</small>
        </section>

        <section className="stat-card">
          <span className="stat-icon lime">
            <BarChart3 size={20} aria-hidden="true" />
          </span>
          <p>Course &amp; Date filter</p>
          <div className="grid w-full gap-2">
            <select
              aria-label="Filter by course"
              className="input text-xs"
              value={activeCourseId}
              onChange={(e) => updateContextParams(e.target.value, targetDate)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name} {c.teacherTaughtByMe ? "" : "(Read-only)"}
                </option>
              ))}
            </select>
            <Input
              aria-label="Attendance date"
              type="date"
              className="text-xs"
              value={targetDate}
              onChange={(e) => {
                if (e.target.value) updateContextParams(activeCourseId, e.target.value);
              }}
            />
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="schedule-panel" aria-labelledby="lacking-queue-heading">
          <p className="eyebrow">EARLY INTERVENTION QUEUE</p>
          <h2 id="lacking-queue-heading" className="text-lg font-semibold">
            Students Lacking Behind ({lackingQueue.length})
          </h2>
          {lackingQueue.length === 0 ? (
            <p className="mt-3 text-sm text-text-secondary">
              Every student in Section {section.code} meets attendance and assessment velocity thresholds.
            </p>
          ) : (
            <ul className="mt-4 grid max-h-80 gap-2 overflow-y-auto pr-1">
              {lackingQueue.map((st) => (
                <li
                  key={st.studentId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface-subtle p-3 text-xs"
                >
                  <div>
                    <Link
                      href={`/dashboard/students/${encodeURIComponent(st.regNo)}`}
                      className="font-semibold text-text-primary hover:underline"
                    >
                      {st.name} ({st.regNo})
                    </Link>
                    <p className="mt-0.5 text-text-secondary">
                      {st.lackingSignals.reasons.join(" · ")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      st.lackingSignals.severity === "CRITICAL"
                        ? "bg-danger-tint text-danger"
                        : "bg-warning-tint text-warning"
                    }`}
                  >
                    {st.lackingSignals.severity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="schedule-panel" aria-labelledby="cgpa-dist-heading">
          <p className="eyebrow">COHORT PERFORMANCE DISTRIBUTION</p>
          <h2 id="cgpa-dist-heading" className="text-lg font-semibold">
            CGPA Bands · Section {section.code}
          </h2>
          <div
            className="mt-4 grid gap-3"
            role="img"
            aria-label={`CGPA distribution for section ${section.code}`}
            aria-describedby="cgpa-table-sr"
          >
            {cgpaBuckets.map((b, i) => (
              <div key={b.label} className="grid gap-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium">{b.label} CGPA</span>
                  <strong>{b.count} students</strong>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className={`h-full rounded-full ${
                      i === 0 ? "bg-lime" : i === 1 ? "bg-lavender" : i === 2 ? "bg-primary" : "bg-danger"
                    }`}
                    style={{
                      width: b.count > 0 ? `${Math.max(5, (b.count / maxBucket) * 100)}%` : "0%",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p id="cgpa-table-sr" className="sr-only">
            {cgpaBuckets.map((b) => `${b.label}: ${b.count} students`).join("; ")}
          </p>
        </section>
      </div>

      <section className="schedule-panel" aria-labelledby="bulk-csv-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">BULK MARKS UPLOAD (USEREF + CLIENT VALIDATION)</p>
            <h2 id="bulk-csv-heading" className="text-lg font-semibold">
              Upload Assessment Marks via CSV
            </h2>
          </div>
          <Button variant="secondary" onClick={prefillSampleCsv}>
            <FileSpreadsheet size={15} aria-hidden="true" />
            Load sample 5 rows
          </Button>
        </div>

        {!canModifyActiveCourse ? (
          <p className="mt-3 text-sm text-text-secondary">
            Read-only mode: you can only upload marks for sections and courses assigned to you.
          </p>
        ) : (
          <div className="mt-4 grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="bulk-assessment-select" className="mb-1.5 block text-sm font-medium">
                  Target assessment
                </label>
                <select
                  id="bulk-assessment-select"
                  className="input"
                  value={selectedAssessmentId}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                >
                  {(sectionAssessments.length > 0 ? sectionAssessments : assessments).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.courseCode} · {a.title} (Max {a.maxMarks})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bulk-csv-file" className="mb-1.5 block text-sm font-medium">
                  Choose CSV file (<code>regNo,marksObtained</code>)
                </label>
                <input
                  ref={fileInputRef}
                  id="bulk-csv-file"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileSelected}
                  className="input py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="bulk-csv-textarea" className="mb-1.5 block text-sm font-medium">
                CSV Preview / Paste Rows
              </label>
              <textarea
                id="bulk-csv-textarea"
                rows={4}
                className="input min-h-24 font-mono text-xs"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={"regNo,marksObtained\n12404352,26.5"}
              />
            </div>

            {csvStatus && (
              <div
                role="status"
                className={`flex items-center gap-2 rounded-control border p-3 text-sm ${
                  csvStatus.ok
                    ? "border-success bg-success-tint text-success"
                    : "border-danger bg-danger-tint text-danger"
                }`}
              >
                {csvStatus.ok ? (
                  <CheckCircle2 size={16} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={16} aria-hidden="true" />
                )}
                <span>{csvStatus.text}</span>
              </div>
            )}

            <div className="flex justify-end">
              <Button onClick={handleBulkMarksSubmit} disabled={csvPending || !selectedAssessmentId}>
                <Upload size={15} aria-hidden="true" />
                {csvPending ? "Validating & saving marks..." : "Commit CSV Marks"}
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className="schedule-panel" aria-labelledby="section-leaderboard-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">POSTGRESQL DENSE_RANK() + USEOPTIMISTIC ATTENDANCE</p>
            <h2 id="section-leaderboard-heading" className="text-lg font-semibold">
              Section {section.code} Student Analytics ({optimisticStudents.length})
            </h2>
          </div>
          {attendanceMsg && (
            <span
              role="status"
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                attendanceMsg.ok
                  ? "bg-success-tint text-success"
                  : "bg-danger-tint text-danger"
              }`}
            >
              {attendanceMsg.text}
            </span>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border-subtle text-text-secondary">
                <th className="py-2 pr-3 font-semibold">Rank</th>
                <th className="py-2 pr-3 font-semibold">Student</th>
                <th className="py-2 pr-3 font-semibold">CGPA</th>
                <th className="py-2 pr-3 font-semibold">Avg %</th>
                <th className="py-2 pr-3 font-semibold">CA-1→CA-2</th>
                <th className="py-2 pr-3 font-semibold">Attendance</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 pr-3 font-semibold">Mark ({targetDate})</th>
              </tr>
            </thead>
            <tbody>
              {optimisticStudents.map((st) => (
                <tr key={st.studentId} className="border-b border-border-subtle/60">
                  <td className="py-2.5 pr-3 font-semibold">#{st.denseRank}</td>
                  <td className="py-2.5 pr-3">
                    <Link
                      href={`/dashboard/students/${encodeURIComponent(st.regNo)}`}
                      className="font-medium text-text-primary hover:underline"
                    >
                      {st.name}
                    </Link>
                    <span className="block text-[11px] text-text-secondary">{st.regNo}</span>
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{st.cgpa.toFixed(2)}</td>
                  <td className="py-2.5 pr-3">
                    {st.avgScorePct !== null ? `${st.avgScorePct.toFixed(1)}%` : "—"}
                  </td>
                  <td className="py-2.5 pr-3">
                    {st.ca1Pct !== null && st.ca2Pct !== null ? (
                      <span
                        className={
                          st.ca1Pct - st.ca2Pct >= 18 ? "font-semibold text-danger" : ""
                        }
                      >
                        {st.ca1Pct.toFixed(0)}% → {st.ca2Pct.toFixed(0)}%
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={
                        st.attendancePct < 75 ? "font-semibold text-danger" : "text-success"
                      }
                    >
                      {st.attendancePct.toFixed(1)}% ({st.presentSessions}/{st.totalSessions})
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        st.lackingSignals.severity === "CRITICAL"
                          ? "bg-danger-tint text-danger"
                          : st.lackingSignals.severity === "WATCH"
                          ? "bg-warning-tint text-warning"
                          : "bg-success-tint text-success"
                      }`}
                    >
                      {st.lackingSignals.severity}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-1">
                      {ATTENDANCE_OPTIONS.map((btn) => {
                        const active = st.todayStatus === btn.status;
                        return (
                          <button
                            key={btn.status}
                            type="button"
                            disabled={!canModifyActiveCourse || isPending}
                            onClick={() => handleMarkAttendance(st.studentId, btn.status)}
                            aria-pressed={active}
                            title={`Mark ${st.name} ${btn.status}`}
                            className={`h-7 w-7 rounded border text-[11px] font-semibold transition-colors ${
                              active
                                ? btn.status === "ABSENT"
                                  ? "border-danger bg-danger text-white"
                                  : "border-primary bg-primary text-on-primary"
                                : "border-border-control bg-canvas text-text-primary hover:bg-surface-hover"
                            }`}
                          >
                            {btn.short}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
