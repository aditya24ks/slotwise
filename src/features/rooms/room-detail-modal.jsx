// src/features/rooms/room-detail-modal.jsx
// Topic: Unit IV & V - Modal Event Cleanup, Client Validation & REST Mutations (CO4, CO5)
// Merged RoomModalDialog + RoomAllocationForm using allocateRoomApi() from src/api.js.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { allocateRoomApi } from "@/api";
import { AlertTriangle, CheckCircle2, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Modal drawer used by Next.js intercepting route /(.)[roomNumber]
export function RoomModalDialog({ roomNumber, fullPageHref, children }) {
  const router = useRouter();

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        router.back();
      }
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [router]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) router.back();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-panel bg-canvas p-6 shadow-2xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
          <div>
            <p className="eyebrow">QUICK ROOM DRAWER</p>
            <h1 id="room-modal-title" className="text-xl font-semibold">
              Room {roomNumber}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <a href={fullPageHref} className="button button-secondary">
              Open full page
            </a>
            <Button
              variant="secondary"
              aria-label="Close room modal"
              onClick={() => router.back()}
            >
              <X size={16} aria-hidden="true" />
              Close
            </Button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

// Form to inspect 8-slot daily availability and move or schedule a class in this room
export function RoomAllocationForm({
  date,
  initialSlotId,
  canModifyRooms,
  userRole,
  room,
  slots,
  schedulableSessions,
  sections,
  courses,
}) {
  const router = useRouter();
  const defaultFreeSlot =
    slots.find((s) => s.isFree)?.timeSlotId || slots[0]?.timeSlotId || "";

  const [selectedSlotId, setSelectedSlotId] = useState(
    (initialSlotId && slots.some((s) => s.timeSlotId === initialSlotId)
      ? initialSlotId
      : defaultFreeSlot) || ""
  );
  const [mode, setMode] = useState(
    schedulableSessions.length > 0 ? "move_session" : "book_extra"
  );
  const [classSessionId, setClassSessionId] = useState(
    schedulableSessions[0]?.id || ""
  );
  const [sectionId, setSectionId] = useState(sections[0]?.id || "");
  const [courseId, setCourseId] = useState(courses[0]?.id || "");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [resultMessage, setResultMessage] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [alternatives, setAlternatives] = useState([]);

  const selectedSession =
    schedulableSessions.find((s) => s.id === classSessionId) || null;
  const selectedSection = sections.find((s) => s.id === sectionId) || null;
  const seatNeed =
    mode === "move_session"
      ? selectedSession?.sectionSize || 0
      : selectedSection?.studentCount || selectedSection?.strength || 0;
  const overCapacity = seatNeed > room.capacity;

  async function handleSubmit(e) {
    e.preventDefault();
    if (pending) return;

    // Client-side validation before sending request
    if (!selectedSlotId) {
      setErrorMessage("Please pick a time slot above before submitting.");
      return;
    }
    if (mode === "move_session" && !classSessionId) {
      setErrorMessage("Please select an active class to relocate.");
      return;
    }
    if (mode === "book_extra" && (!sectionId || !courseId)) {
      setErrorMessage("Please select both a section and a subject.");
      return;
    }

    setPending(true);
    setResultMessage(null);
    setErrorMessage(null);
    setAlternatives([]);

    try {
      const payload =
        mode === "move_session"
          ? {
              mode,
              date,
              timeSlotId: selectedSlotId,
              roomId: room.id,
              classSessionId,
              reason: reason.trim() || undefined,
            }
          : {
              mode,
              date,
              timeSlotId: selectedSlotId,
              roomId: room.id,
              sectionId,
              courseId,
              reason: reason.trim() || undefined,
            };

      const { ok, data } = await allocateRoomApi(payload);

      if (!ok) {
        setErrorMessage(data.message || "Unable to allocate this room.");
        if (Array.isArray(data.alternatives)) {
          setAlternatives(data.alternatives);
        }
      } else {
        setResultMessage(data.message || "Room scheduled successfully.");
        setReason("");
        router.refresh();
      }
    } catch {
      setErrorMessage("Network error while scheduling this room. Please retry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-5">
      <div className="rounded-panel border border-border-subtle bg-surface-subtle p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">
              BLOCK {room.buildingCode} · FLOOR {room.floor} · {room.campusZone}
            </p>
            <h2 className="mt-1 text-xl font-semibold">
              Room {room.roomNumber} ({room.roomKind.replace("_", " ")})
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {room.buildingName} · Seating capacity: <strong>{room.capacity}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {room.hasProjector && <span className="small-tag">Projector</span>}
            {room.hasSmartBoard && <span className="small-tag">SmartBoard</span>}
            {room.hasAC && <span className="small-tag">AC</span>}
            {room.isAccessible && <span className="small-tag">Accessible</span>}
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold">Hourly schedule on {date} (Asia/Kolkata)</h3>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {slots.map((slot) => {
            const selected = selectedSlotId === slot.timeSlotId;
            return (
              <button
                key={slot.timeSlotId}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedSlotId(slot.timeSlotId)}
                className={`rounded-control border p-3 text-left text-xs transition-colors ${
                  selected
                    ? "border-primary bg-primary text-on-primary"
                    : slot.isFree
                    ? "border-border-subtle bg-canvas text-text-primary hover:bg-surface-hover"
                    : "border-border-subtle bg-surface-subtle text-text-secondary hover:bg-surface-hover"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {slot.slotNumber ? `Slot ${slot.slotNumber} · ` : ""}
                    {slot.label}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      selected
                        ? "bg-lime text-charcoal"
                        : slot.isFree
                        ? "bg-success-tint text-success"
                        : "bg-warning-tint text-warning"
                    }`}
                  >
                    {slot.isFree ? "Free" : "Occupied"}
                  </span>
                </div>
                {slot.session ? (
                  <p className={`mt-1 ${selected ? "text-white/85" : "text-text-secondary"}`}>
                    {slot.session.sectionCode} · {slot.session.courseCode} ·{" "}
                    {slot.session.teacherName}
                  </p>
                ) : (
                  <p className={`mt-1 ${selected ? "text-white/80" : "text-text-muted"}`}>
                    Empty slot — available for booking
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {!canModifyRooms ? (
        <div className="rounded-panel border border-border-subtle bg-surface-subtle p-4 text-sm text-text-secondary">
          Signed in as <strong>{userRole}</strong>. Students can inspect room availability, while only faculty and coordinators can book or relocate classes.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-4 rounded-panel border border-border-subtle bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold">Allocate or relocate class</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={mode === "move_session"}
                onClick={() => setMode("move_session")}
                className={`min-h-10 rounded-control border px-3 py-1.5 text-xs font-medium ${
                  mode === "move_session"
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-control bg-canvas text-text-primary"
                }`}
              >
                Move existing class
              </button>
              <button
                type="button"
                aria-pressed={mode === "book_extra"}
                onClick={() => setMode("book_extra")}
                className={`min-h-10 rounded-control border px-3 py-1.5 text-xs font-medium ${
                  mode === "book_extra"
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border-control bg-canvas text-text-primary"
                }`}
              >
                Schedule extra class
              </button>
            </div>
          </div>

          {mode === "move_session" ? (
            <div>
              <label htmlFor="move-session-select" className="mb-2 block text-sm font-medium">
                {userRole === "FACULTY" ? "Your upcoming classes" : "Active department classes"}
              </label>
              {schedulableSessions.length === 0 ? (
                <p className="text-sm text-text-secondary">
                  No upcoming active sessions found. Switch to &ldquo;Schedule extra class&rdquo; to book an ad-hoc session.
                </p>
              ) : (
                <select
                  id="move-session-select"
                  className="input"
                  value={classSessionId}
                  onChange={(e) => setClassSessionId(e.target.value)}
                >
                  {schedulableSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.date} · {s.timeSlotLabel} · {s.sectionCode} ({s.sectionSize} students) · {s.courseCode} · Room {s.currentRoomNumber} · {s.teacherName}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="book-section-select" className="mb-2 block text-sm font-medium">
                  Section
                </label>
                <select
                  id="book-section-select"
                  className="input"
                  value={sectionId}
                  onChange={(e) => setSectionId(e.target.value)}
                >
                  {sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.code} ({sec.studentCount || sec.strength} students)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="book-course-select" className="mb-2 block text-sm font-medium">
                  Subject
                </label>
                <select
                  id="book-course-select"
                  className="input"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="alloc-reason" className="mb-2 block text-sm font-medium">
              Note / reason (optional)
            </label>
            <Input
              id="alloc-reason"
              type="text"
              maxLength={240}
              value={reason}
              placeholder="e.g., Projector required for lab demo / makeup lecture"
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          {overCapacity && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-control border border-warning bg-warning-tint p-3 text-xs text-warning"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                Section size ({seatNeed}) exceeds Room {room.roomNumber} capacity ({room.capacity}). The server will reject over-capacity bookings.
              </span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="grid gap-3 rounded-control border border-danger bg-danger-tint p-3 text-sm text-danger"
            >
              <p className="font-medium">{errorMessage}</p>
              {alternatives.length > 0 && (
                <div className="rounded-control border border-border-subtle bg-canvas p-3 text-text-primary">
                  <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    Top 3 nearest empty rooms with sufficient capacity
                  </p>
                  <ul className="mt-2 grid gap-2">
                    {alternatives.map((alt) => (
                      <li
                        key={alt.roomId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface-subtle px-3 py-2 text-xs"
                      >
                        <span>
                          <strong>{alt.roomNumber}</strong> · Block {alt.buildingCode}, Floor {alt.floor} · {alt.capacity} seats ·{" "}
                          <span className="inline-flex items-center gap-1 text-text-secondary">
                            <MapPin size={12} aria-hidden="true" />
                            {alt.sameFloor
                              ? "Same floor"
                              : alt.sameBuilding
                              ? "Same block"
                              : `${alt.walkingMinutes} min walk`}
                          </span>
                        </span>
                        <Link
                          href={`/dashboard/rooms/${encodeURIComponent(alt.roomNumber)}?date=${encodeURIComponent(date)}&slot=${encodeURIComponent(selectedSlotId)}`}
                          className="inline-link font-semibold"
                        >
                          Switch to {alt.roomNumber}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {resultMessage && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-control border border-success bg-success-tint p-3 text-sm text-success"
            >
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>{resultMessage}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button
              type="submit"
              disabled={
                pending ||
                !selectedSlotId ||
                (mode === "move_session" && schedulableSessions.length === 0)
              }
            >
              {pending
                ? "Checking zero-clash constraints..."
                : mode === "move_session"
                ? `Relocate class to ${room.roomNumber}`
                : `Book ${room.roomNumber}`}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
