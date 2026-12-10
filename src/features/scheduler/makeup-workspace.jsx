// src/features/scheduler/makeup-workspace.jsx
// Topic: Unit IV & V - Custom Hooks (useFetch), Derived State, Form Validation & Refs (CO4, CO5)
// Uses our reusable useFetch() hook for free slot discovery and api.js for mutations.
"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchFreeMakeupSlotsApi, submitMakeupActionApi } from "@/api";
import { useFetch } from "@/useFetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  DoorOpen,
  RefreshCw,
} from "lucide-react";

export function MakeupWorkspace({
  isOps,
  todayStr,
  defaultFutureDate,
  facultyList,
  selectedFacultyId,
  pastClasses,
  scheduledMakeups,
}) {
  const router = useRouter();
  const step2Ref = useRef(null);

  const initialMissed =
    pastClasses.find((c) => !c.alreadyMadeUp) || pastClasses[0] || null;
  const [selectedMissedId, setSelectedMissedId] = useState(initialMissed?.id || "");
  const [targetDate, setTargetDate] = useState(defaultFutureDate);
  const [reason, setReason] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const selectedMissed =
    pastClasses.find((c) => c.id === selectedMissedId) ||
    pastClasses.find((c) => !c.alreadyMadeUp) ||
    pastClasses[0] ||
    null;
  const resolvedMissedId = selectedMissed?.id || "";

  const slotLoader = useCallback(
    (signal) => fetchFreeMakeupSlotsApi(resolvedMissedId, targetDate, signal),
    [resolvedMissedId, targetDate]
  );

  const {
    data: slotsPayload,
    loading: loadingSlots,
    error: slotError,
    reload: refreshSlots,
  } = useFetch(slotLoader, Boolean(resolvedMissedId && !selectedMissed?.alreadyMadeUp));

  const slotOptions = slotsPayload?.slots || [];
  const [pickedSlotId, setSelectedSlotId] = useState("");
  const [pickedRoomId, setSelectedRoomId] = useState("");

  const firstOpenSlot = slotOptions.find(
    (s) => s.mutuallyFree && s.recommendedRooms.length > 0
  );
  const selectedSlotId =
    slotOptions.some((s) => s.timeSlotId === pickedSlotId && s.mutuallyFree)
      ? pickedSlotId
      : firstOpenSlot?.timeSlotId || "";

  const activeSlotOption =
    slotOptions.find((s) => s.timeSlotId === selectedSlotId) || null;
  const selectedRoomId =
    activeSlotOption?.recommendedRooms.some((r) => r.roomId === pickedRoomId)
      ? pickedRoomId
      : activeSlotOption?.recommendedRooms[0]?.roomId || "";

  function selectForMakeup(sessionId) {
    setSelectedMissedId(sessionId);
    setFeedback(null);
    step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    step2Ref.current?.focus({ preventScroll: true });
  }

  async function handleMarkMissed(sessionId) {
    setPendingAction(`miss:${sessionId}`);
    setFeedback(null);
    try {
      const { ok, data } = await submitMakeupActionApi({
        action: "mark_missed",
        sessionId,
      });
      if (!ok) {
        setFeedback({ kind: "error", text: data.message || "Could not mark class as missed." });
        return;
      }
      setFeedback({ kind: "success", text: data.message });
      setSelectedMissedId(sessionId);
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "Network error marking class as missed." });
    } finally {
      setPendingAction(null);
    }
  }

  async function handleScheduleMakeup(e) {
    e.preventDefault();
    if (!resolvedMissedId || !selectedSlotId || !selectedRoomId) {
      setFeedback({
        kind: "error",
        text: "Pick a missed class, mutually free future slot, and available room first.",
      });
      return;
    }
    if (targetDate < todayStr) {
      setFeedback({
        kind: "error",
        text: "Target make-up date cannot be in the past.",
      });
      return;
    }

    setPendingAction("schedule");
    setFeedback(null);
    try {
      const { ok, data } = await submitMakeupActionApi({
        action: "schedule_makeup",
        missedSessionId: resolvedMissedId,
        date: targetDate,
        timeSlotId: selectedSlotId,
        roomId: selectedRoomId,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      if (!ok) {
        setFeedback({
          kind: "error",
          text: data.message || "Could not schedule future make-up class.",
        });
        return;
      }
      setFeedback({
        kind: "success",
        text: `${data.message}${data.notifiedStudents > 0 ? ` (${data.notifiedStudents} students notified)` : ""}`,
      });
      setReason("");
      router.refresh();
    } catch {
      setFeedback({ kind: "error", text: "Network error scheduling make-up class." });
    } finally {
      setPendingAction(null);
    }
  }

  const missedCount = pastClasses.filter(
    (c) => c.explicitlyMarkedMissed || c.status === "CANCELLED"
  ).length;
  const pendingMakeupCount = pastClasses.filter(
    (c) => !c.alreadyMadeUp && (c.explicitlyMarkedMissed || c.status === "CANCELLED")
  ).length;

  return (
    <div className="grid gap-6">
      <div className="dashboard-stats">
        <section className="stat-card">
          <p className="eyebrow">PAST CLASSES (21D)</p>
          <p className="stat-value">{pastClasses.length}</p>
          <p className="text-xs text-text-secondary">
            {missedCount} marked missed / cancelled
          </p>
        </section>
        <section className="stat-card">
          <p className="eyebrow">PENDING MAKE-UPS</p>
          <p className="stat-value">{pendingMakeupCount}</p>
          <p className="text-xs text-text-secondary">Awaiting future replacement slot</p>
        </section>
        <section className="stat-card">
          <p className="eyebrow">SCHEDULED MAKE-UPS</p>
          <p className="stat-value">{scheduledMakeups.length}</p>
          <p className="text-xs text-text-secondary">Zero-clash future sessions committed</p>
        </section>
      </div>

      {isOps && facultyList.length > 0 && (
        <section className="schedule-panel flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">FACULTY FILTER</p>
            <p className="text-sm font-medium">Inspecting past/missed classes for:</p>
          </div>
          <select
            aria-label="Filter faculty member"
            value={selectedFacultyId || ""}
            onChange={(e) => {
              const fid = e.target.value;
              router.push(
                fid ? `/dashboard/makeup?facultyId=${encodeURIComponent(fid)}` : "/dashboard/makeup"
              );
            }}
            className="h-10 rounded-control border border-border-control bg-canvas px-3 text-sm"
          >
            {facultyList.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} {f.employeeCode ? `(${f.employeeCode})` : ""}
              </option>
            ))}
          </select>
        </section>
      )}

      {(feedback || slotError) && (
        <div
          role={feedback?.kind === "error" || slotError ? "alert" : "status"}
          className={`rounded-control border p-4 text-sm ${
            feedback?.kind === "success"
              ? "border-success bg-success-tint text-success"
              : "border-danger bg-danger-tint text-danger"
          }`}
        >
          <div className="flex items-start gap-2 font-semibold">
            {feedback?.kind === "success" ? (
              <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback?.text || slotError}</span>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
        <section className="schedule-panel" aria-labelledby="past-missed-heading">
          <div>
            <p className="eyebrow">STEP 1 · PICK PAST OR MISSED CLASS</p>
            <h2 id="past-missed-heading" className="text-lg font-semibold">
              Recent Past &amp; Missed Sessions
            </h2>
          </div>

          {pastClasses.length === 0 ? (
            <p className="mt-4 text-sm text-text-secondary">
              No past or cancelled classes found in the last 21 days for this faculty account.
            </p>
          ) : (
            <div className="mt-4 grid max-h-[540px] gap-3 overflow-y-auto pr-1">
              {pastClasses.map((item) => {
                const selected = item.id === resolvedMissedId;
                const missed = item.explicitlyMarkedMissed || item.status === "CANCELLED";
                return (
                  <div
                    key={item.id}
                    className={`rounded-control border p-3.5 transition-colors ${
                      selected
                        ? "border-primary bg-surface-subtle"
                        : "border-border-subtle bg-canvas"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-text-primary">
                          {item.courseCode} · {item.courseName}{" "}
                          <span className="text-xs font-normal text-text-secondary">
                            ({item.isLab ? "LAB" : "LECTURE"})
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-text-secondary">
                          {item.date} · {item.slotLabel} · Section{" "}
                          <strong className="text-text-primary">{item.sectionCode}</strong> · Room{" "}
                          {item.roomNumber}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.alreadyMadeUp
                            ? "bg-success-tint text-success"
                            : missed
                            ? "bg-danger-tint text-danger"
                            : "bg-surface-subtle text-text-secondary"
                        }`}
                      >
                        {item.alreadyMadeUp
                          ? "Make-up Scheduled ✓"
                          : missed
                          ? "Missed / Cancelled"
                          : "Past Class"}
                      </span>
                    </div>

                    {item.alreadyMadeUp && item.makeupInfo ? (
                      <p className="mt-2 text-xs text-success">
                        Scheduled on {item.makeupInfo}
                      </p>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {!missed && (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={pendingAction !== null}
                            onClick={() => handleMarkMissed(item.id)}
                          >
                            {pendingAction === `miss:${item.id}` ? "Marking..." : "Mark Missed"}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant={selected ? "secondary" : "primary"}
                          disabled={pendingAction !== null}
                          onClick={() => selectForMakeup(item.id)}
                        >
                          <CalendarPlus size={14} aria-hidden="true" />
                          {selected ? "Jump to Schedule Form ↓" : "Schedule Make-up →"}
                        </Button>
                        {selected && (
                          <span className="inline-flex items-center rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-semibold text-charcoal">
                            Active in Step 2 (
                            {loadingSlots
                              ? "loading..."
                              : `${slotOptions.filter((s) => s.mutuallyFree).length} free slots`}
                            )
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section
          ref={step2Ref}
          tabIndex={-1}
          className="schedule-panel focus:outline-none focus:ring-2 focus:ring-primary/40 lg:sticky lg:top-6 lg:self-start"
          aria-labelledby="schedule-future-heading"
        >
          <p className="eyebrow">STEP 2 · PICK FUTURE DATE, FREE SLOT &amp; ROOM</p>
          <h2 id="schedule-future-heading" className="text-lg font-semibold">
            Schedule Future Make-up Class
          </h2>

          {!selectedMissed ? (
            <p className="mt-4 text-sm text-text-secondary">
              Select a past or missed class on the left to inspect mutually free future time slots and empty rooms.
            </p>
          ) : selectedMissed.alreadyMadeUp ? (
            <div className="mt-4 rounded-control border border-success bg-success-tint p-4 text-sm text-success">
              This session already has a scheduled future make-up ({selectedMissed.makeupInfo}). Pick another past/missed session on the left.
            </div>
          ) : (
            <form onSubmit={handleScheduleMakeup} className="mt-4 grid gap-4">
              <div className="rounded-control border border-border-subtle bg-surface-subtle p-3 text-xs">
                <p className="font-semibold text-text-primary">
                  Making up: {selectedMissed.courseCode} · Section{" "}
                  {selectedMissed.sectionCode} ({selectedMissed.sectionStrength} students)
                </p>
                <p className="mt-0.5 text-text-secondary">
                  Original session: {selectedMissed.date} ({selectedMissed.slotLabel}) ·{" "}
                  {selectedMissed.teacherName}
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[180px] flex-1">
                  <label htmlFor="makeup-target-date" className="mb-1 block text-xs font-medium">
                    Target Future Date (today or later)
                  </label>
                  <Input
                    id="makeup-target-date"
                    type="date"
                    min={todayStr}
                    value={targetDate}
                    onChange={(e) => {
                      if (e.target.value) setTargetDate(e.target.value);
                    }}
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loadingSlots}
                  onClick={refreshSlots}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  Refresh Free Slots
                </Button>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium">
                  Time Slots on {targetDate} (Section &amp; Faculty Zero-Clash Check)
                </p>
                {loadingSlots ? (
                  <p className="text-xs text-text-secondary">
                    Checking free slots and nearby rooms...
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {slotOptions.map((slot) => {
                      const active = selectedSlotId === slot.timeSlotId;
                      const usable =
                        slot.mutuallyFree && slot.recommendedRooms.length > 0;
                      return (
                        <button
                          key={slot.timeSlotId}
                          type="button"
                          disabled={!usable}
                          onClick={() => {
                            setSelectedSlotId(slot.timeSlotId);
                            setSelectedRoomId(slot.recommendedRooms[0]?.roomId || "");
                          }}
                          aria-pressed={active}
                          className={`rounded-control border p-2.5 text-left text-xs transition-colors ${
                            active
                              ? "border-primary bg-primary text-on-primary"
                              : usable
                              ? "border-border-control bg-canvas text-text-primary hover:bg-surface-hover"
                              : "cursor-not-allowed border-border-subtle bg-surface-subtle/70 text-text-secondary opacity-70"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-semibold">
                            <span className="inline-flex items-center gap-1">
                              <Clock3 size={12} aria-hidden="true" />
                              S{slot.slotNumber} · {slot.label}
                            </span>
                            {usable && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                                  active
                                    ? "bg-lime text-charcoal"
                                    : "bg-success-tint text-success"
                                }`}
                              >
                                {slot.recommendedRooms.length} free
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px]">
                            {usable
                              ? "Both faculty & section free"
                              : slot.conflictReason || "No suitable free rooms"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {activeSlotOption && (
                <div>
                  <label htmlFor="makeup-room-select" className="mb-1 block text-xs font-medium">
                    Choose Free Compliant Room (Reserved *05/*08 buffers excluded)
                  </label>
                  <select
                    id="makeup-room-select"
                    value={selectedRoomId}
                    onChange={(e) => setSelectedRoomId(e.target.value)}
                    className="h-10 w-full rounded-control border border-border-control bg-canvas px-3 text-xs"
                  >
                    {activeSlotOption.recommendedRooms.map((rm) => (
                      <option key={rm.roomId} value={rm.roomId}>
                        Room {rm.roomNumber} · Block {rm.buildingCode} Floor {rm.floor} ·{" "}
                        {rm.roomKind.replace("_", " ")} (Cap {rm.capacity},{" "}
                        {rm.walkingMinutes} min walk)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="makeup-reason" className="mb-1 block text-xs font-medium">
                  Make-up Note for Students (optional)
                </label>
                <Input
                  id="makeup-reason"
                  type="text"
                  placeholder="e.g. Covering missed lecture unit 3"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={
                  pendingAction !== null ||
                  !selectedSlotId ||
                  !selectedRoomId ||
                  loadingSlots
                }
              >
                <CalendarCheck2 size={15} aria-hidden="true" />
                {pendingAction === "schedule"
                  ? "Scheduling future make-up..."
                  : "Confirm & Schedule Make-up Class"}
              </Button>
            </form>
          )}
        </section>
      </div>

      <section className="schedule-panel" aria-labelledby="scheduled-makeups-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">COMMITTED MAKE-UP SESSIONS</p>
            <h2 id="scheduled-makeups-heading" className="text-lg font-semibold">
              Scheduled Make-up Classes ({scheduledMakeups.length})
            </h2>
          </div>
          <Link href="/timetable" className="button button-secondary">
            <DoorOpen size={15} aria-hidden="true" />
            View on Weekly Timetable
          </Link>
        </div>

        {scheduledMakeups.length === 0 ? (
          <p className="mt-3 text-xs text-text-secondary">
            No future make-up classes scheduled yet. Select any past or missed class above to schedule one.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-subtle text-text-secondary">
                  <th className="py-2 pr-3 font-semibold">Future Date &amp; Slot</th>
                  <th className="py-2 pr-3 font-semibold">Section</th>
                  <th className="py-2 pr-3 font-semibold">Course</th>
                  <th className="py-2 pr-3 font-semibold">Faculty</th>
                  <th className="py-2 pr-3 font-semibold">Room</th>
                  <th className="py-2 font-semibold">Reason / Reference</th>
                </tr>
              </thead>
              <tbody>
                {scheduledMakeups.map((m) => (
                  <tr key={m.id} className="border-b border-border-subtle/70">
                    <td className="py-2 pr-3 font-semibold">
                      {m.date} · {m.slotLabel}
                    </td>
                    <td className="py-2 pr-3">{m.sectionCode}</td>
                    <td className="py-2 pr-3">
                      <strong>{m.courseCode}</strong> · {m.courseName}
                    </td>
                    <td className="py-2 pr-3">{m.teacherName}</td>
                    <td className="py-2 pr-3 font-mono">{m.roomNumber}</td>
                    <td className="py-2 text-text-secondary">{m.reasoning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
