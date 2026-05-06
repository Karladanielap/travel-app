const API_BASE =
  process.env.EXPO_PUBLIC_API_BASE ||
  "http://localhost:4000";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error(`Unable to reach backend at ${API_BASE}. Make sure backend is running.`);
  }

  if (response.status === 204) return { ok: true };

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || "Request failed");
  }
  return body;
}

export function checkBackendHealth() {
  return request("/health");
}

export function createTrip(payload) {
  return request("/trips", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function addItineraryItem(tripId, payload) {
  return request(`/trips/${tripId}/itinerary-items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function updateItineraryItem(tripId, itemId, payload) {
  return request(`/trips/${tripId}/itinerary-items/${itemId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function removeItineraryItem(tripId, itemId) {
  return request(`/trips/${tripId}/itinerary-items/${itemId}`, {
    method: "DELETE"
  });
}

export function generatePackingList(tripId) {
  return request(`/trips/${tripId}/packing-list/generate`, { method: "POST" });
}

export function addPackingItem(tripId, payload) {
  return request(`/trips/${tripId}/packing-list/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function togglePackingItem(tripId, itemId, packed) {
  return request(`/trips/${tripId}/packing-list/items/${itemId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packed })
  });
}

export function removePackingItem(tripId, itemId) {
  return request(`/trips/${tripId}/packing-list/items/${itemId}`, {
    method: "DELETE"
  });
}

export function getWeather(tripId) {
  return request(`/trips/${tripId}/weather`);
}

export function createOutfit(tripId, payload) {
  return request(`/trips/${tripId}/outfits`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function getOutfits(tripId) {
  return request(`/trips/${tripId}/outfits`);
}

export function updateOutfit(tripId, outfitId, payload) {
  return request(`/trips/${tripId}/outfits/${outfitId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function deleteOutfit(tripId, outfitId) {
  return request(`/trips/${tripId}/outfits/${outfitId}`, {
    method: "DELETE"
  });
}

export function createNote(tripId, payload) {
  return request(`/trips/${tripId}/notes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function getNotes(tripId) {
  return request(`/trips/${tripId}/notes`);
}

export function deleteNote(tripId, noteId) {
  return request(`/trips/${tripId}/notes/${noteId}`, { method: "DELETE" });
}

export function createFlight(tripId, payload) {
  return request(`/trips/${tripId}/flights`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function getFlights(tripId) {
  return request(`/trips/${tripId}/flights`);
}

export function deleteFlight(tripId, flightId) {
  return request(`/trips/${tripId}/flights/${flightId}`, { method: "DELETE" });
}

export function createTicket(tripId, payload) {
  return request(`/trips/${tripId}/tickets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function getTickets(tripId) {
  return request(`/trips/${tripId}/tickets`);
}

export function deleteTicket(tripId, ticketId) {
  return request(`/trips/${tripId}/tickets/${ticketId}`, { method: "DELETE" });
}

export function createRouteStop(tripId, payload) {
  return request(`/trips/${tripId}/route-stops`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function getRouteStops(tripId) {
  return request(`/trips/${tripId}/route-stops`);
}

export function deleteRouteStop(tripId, stopId) {
  return request(`/trips/${tripId}/route-stops/${stopId}`, { method: "DELETE" });
}

export function createCruisePlan(tripId, payload) {
  return request(`/trips/${tripId}/cruise-plans`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

export function getCruisePlans(tripId) {
  return request(`/trips/${tripId}/cruise-plans`);
}

export function deleteCruisePlan(tripId, cruiseId) {
  return request(`/trips/${tripId}/cruise-plans/${cruiseId}`, { method: "DELETE" });
}
