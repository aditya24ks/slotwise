// src/api.js
// Topic: Unit V - Client Server Communication (CO5)
// Central fetch() wrapper for all CampusFlow REST endpoints.
// Keeping HTTP + error parsing in one file keeps UI components short and clean.

export async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    cache: "no-store",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.ok !== false, status: res.status, data };
}

export function fetchRoomsApi(filters, signal) {
  const qs = new URLSearchParams({ date: filters.date });
  if (filters.timeSlotId) qs.set("timeSlotId", filters.timeSlotId);
  if (filters.buildingId) qs.set("buildingId", filters.buildingId);
  if (filters.floor !== null) qs.set("floor", String(filters.floor));
  if (filters.roomKind) qs.set("roomKind", filters.roomKind);
  if (filters.onlyFree) qs.set("onlyFree", "true");
  return apiRequest(`/api/rooms?${qs.toString()}`, { signal });
}

export function allocateRoomApi(payload) {
  return apiRequest("/api/rooms/allocate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function aiRoomSearchApi(prompt, date) {
  return apiRequest("/api/ai/room-search", {
    method: "POST",
    body: JSON.stringify({ prompt, date }),
  });
}

export function searchStudentsApi(query, signal) {
  return apiRequest(`/api/students?q=${encodeURIComponent(query)}`, { signal });
}

export function triggerExamOverrideApi(payload) {
  return apiRequest("/api/scheduler/override-room", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function scanClashesApi(date) {
  return apiRequest("/api/scheduler/resolve-all-clashes", {
    method: "POST",
    body: JSON.stringify({ date }),
  });
}

export function fetchTimetableJsonApi() {
  return apiRequest("/api/scheduler/timetable-json");
}

export function publishTimetableJsonApi(body) {
  return apiRequest("/api/scheduler/timetable-json", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function fetchFreeMakeupSlotsApi(missedSessionId, date, signal) {
  const qs = new URLSearchParams({ missedSessionId, date });
  return apiRequest(`/api/makeup?${qs.toString()}`, { signal });
}

export function submitMakeupActionApi(payload) {
  return apiRequest("/api/makeup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
