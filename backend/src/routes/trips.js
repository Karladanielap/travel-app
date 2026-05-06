import express from "express";
import { prisma } from "../config/prisma.js";
import { generatePackingList } from "../services/packingService.js";
import { getWeatherSnapshot, buildPackingAlerts } from "../services/weatherService.js";

const router = express.Router();

function formatTripResponse(trip) {
  return trip;
}

async function findTripOr404(tripId, res) {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      itinerary: { orderBy: { date: "asc" } },
      outfits: { orderBy: { day: "asc" } },
      notes: { orderBy: { createdAt: "desc" } }
    }
  });

  if (!trip) {
    res.status(404).json({ error: "Trip not found" });
    return null;
  }

  return trip;
}

router.post("/", async (req, res) => {
  const {
    name,
    destination,
    startDate,
    endDate,
    tripType = "city",
    travelerCount = 1,
    kidsCount = 0,
    travelerProfile = "single"
  } = req.body;

  if (!name || !destination || !startDate || !endDate) {
    return res.status(400).json({ error: "name, destination, startDate, endDate are required" });
  }

  try {
    const trip = await prisma.trip.create({
      data: {
        name,
        destination,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        tripType,
        travelerCount: Number(travelerCount) || 1,
        kidsCount: Number(kidsCount) || 0,
        travelerProfile
      },
      include: { itinerary: true, outfits: true, notes: true }
    });

    return res.status(201).json(formatTripResponse(trip));
  } catch (err) {
    const message = typeof err?.message === "string" ? err.message : "";
    const migrationHint = message.includes("no such table") || message.includes("column") || message.includes("does not exist");
    return res.status(500).json({
      error: migrationHint
        ? "Unable to create trip: database schema is outdated. Run Prisma migrate and restart backend."
        : "Unable to create trip"
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    return res.json(formatTripResponse(trip));
  } catch {
    return res.status(500).json({ error: "Unable to load trip" });
  }
});

router.post("/:id/itinerary-items", async (req, res) => {
  const { title, date, location } = req.body;
  if (!title || !date) return res.status(400).json({ error: "title and date are required" });
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return res.status(400).json({ error: "Invalid itinerary date/time format" });

  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const item = await prisma.itineraryItem.create({
      data: { tripId: trip.id, title, date: parsedDate, location: location || null }
    });

    return res.status(201).json(item);
  } catch {
    return res.status(500).json({ error: "Unable to add itinerary item" });
  }
});

router.patch("/:id/itinerary-items/:itemId", async (req, res) => {
  const { title, date, location } = req.body;
  if (!title || !date) return res.status(400).json({ error: "title and date are required" });
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return res.status(400).json({ error: "Invalid itinerary date/time format" });

  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const existing = await prisma.itineraryItem.findFirst({
      where: { id: req.params.itemId, tripId: trip.id }
    });
    if (!existing) return res.status(404).json({ error: "Itinerary item not found" });

    const updated = await prisma.itineraryItem.update({
      where: { id: req.params.itemId },
      data: {
        title,
        date: parsedDate,
        location: location || null
      }
    });

    return res.json(updated);
  } catch {
    return res.status(500).json({ error: "Unable to update itinerary item" });
  }
});

router.delete("/:id/itinerary-items/:itemId", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const existing = await prisma.itineraryItem.findFirst({
      where: { id: req.params.itemId, tripId: trip.id }
    });
    if (!existing) return res.status(404).json({ error: "Itinerary item not found" });

    await prisma.itineraryItem.delete({ where: { id: req.params.itemId } });
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: "Unable to remove itinerary item" });
  }
});

router.post("/:id/packing-list/generate", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const days = Math.max(1, Math.ceil((new Date(trip.endDate) - new Date(trip.startDate)) / 86400000) + 1);
    const weather = getWeatherSnapshot(trip.destination);
    const items = generatePackingList({
      tripType: trip.tripType,
      days,
      rainChance: weather.rainChance,
      travelerCount: trip.travelerCount,
      kidsCount: trip.kidsCount,
      travelerProfile: trip.travelerProfile
    });

    const packingList = await prisma.packingList.upsert({
      where: { tripId: trip.id },
      update: {
        items: {
          deleteMany: {},
          create: items.map((item) => ({ category: item.category, name: item.name, packed: false }))
        }
      },
      create: {
        tripId: trip.id,
        items: { create: items.map((item) => ({ category: item.category, name: item.name, packed: false })) }
      },
      include: { items: { orderBy: [{ category: "asc" }, { name: "asc" }] } }
    });

    return res.status(201).json({ tripId: trip.id, items: packingList.items });
  } catch {
    return res.status(500).json({ error: "Unable to generate packing list" });
  }
});

router.get("/:id/packing-list", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const packingList = await prisma.packingList.findUnique({
      where: { tripId: trip.id },
      include: { items: { orderBy: [{ category: "asc" }, { name: "asc" }] } }
    });

    if (!packingList) return res.status(404).json({ error: "Packing list not generated" });
    return res.json({ tripId: trip.id, items: packingList.items });
  } catch {
    return res.status(500).json({ error: "Unable to load packing list" });
  }
});

router.post("/:id/packing-list/items", async (req, res) => {
  const { name, category = "Custom" } = req.body;
  if (!name) return res.status(400).json({ error: "name is required" });

  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const packingList = await prisma.packingList.findUnique({ where: { tripId: trip.id } });
    if (!packingList) return res.status(404).json({ error: "Packing list not generated" });

    const item = await prisma.packingItem.create({
      data: { packingListId: packingList.id, category, name, packed: false }
    });

    return res.status(201).json(item);
  } catch {
    return res.status(500).json({ error: "Unable to add packing item" });
  }
});

router.delete("/:id/packing-list/items/:itemId", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const packingList = await prisma.packingList.findUnique({ where: { tripId: trip.id } });
    if (!packingList) return res.status(404).json({ error: "Packing list not generated" });

    const existingItem = await prisma.packingItem.findFirst({ where: { id: req.params.itemId, packingListId: packingList.id } });
    if (!existingItem) return res.status(404).json({ error: "Packing item not found" });

    await prisma.packingItem.delete({ where: { id: req.params.itemId } });
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: "Unable to remove packing item" });
  }
});

router.patch("/:id/packing-list/items/:itemId", async (req, res) => {
  if (typeof req.body.packed !== "boolean") return res.status(400).json({ error: "packed must be a boolean" });

  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const packingList = await prisma.packingList.findUnique({ where: { tripId: trip.id } });
    if (!packingList) return res.status(404).json({ error: "Packing list not generated" });

    const existingItem = await prisma.packingItem.findFirst({ where: { id: req.params.itemId, packingListId: packingList.id } });
    if (!existingItem) return res.status(404).json({ error: "Packing item not found" });

    const updated = await prisma.packingItem.update({ where: { id: req.params.itemId }, data: { packed: req.body.packed } });
    return res.json(updated);
  } catch {
    return res.status(500).json({ error: "Unable to update packing item" });
  }
});

router.get("/:id/weather", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const weather = getWeatherSnapshot(trip.destination);
    const alerts = buildPackingAlerts(weather);
    return res.json({ weather, alerts });
  } catch {
    return res.status(500).json({ error: "Unable to load weather" });
  }
});

router.post("/:id/outfits", async (req, res) => {
  const { day, occasion, styleSummary, clothingItems, accessories, photoUrl, syncToPacking } = req.body;
  if (!day || !styleSummary || !clothingItems) {
    return res.status(400).json({ error: "day, styleSummary, clothingItems are required" });
  }

  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const outfit = await prisma.outfit.create({
      data: {
        tripId: trip.id,
        day: new Date(day),
        occasion: occasion || null,
        styleSummary,
        clothingItems,
        accessories: accessories || null,
        photoUrl: photoUrl || null
      }
    });

    if (syncToPacking) {
      const packingList = await prisma.packingList.findUnique({ where: { tripId: trip.id } });
      if (packingList) {
        const parts = `${clothingItems},${accessories || ""}`.split(",").map((x) => x.trim()).filter(Boolean);
        for (const part of parts) {
          await prisma.packingItem.create({
            data: { packingListId: packingList.id, category: "Outfits", name: part, packed: false }
          });
        }
      }
    }

    return res.status(201).json(outfit);
  } catch {
    return res.status(500).json({ error: "Unable to save outfit" });
  }
});

router.get("/:id/outfits", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const outfits = await prisma.outfit.findMany({ where: { tripId: trip.id }, orderBy: { day: "asc" } });
    return res.json(outfits);
  } catch {
    return res.status(500).json({ error: "Unable to load outfits" });
  }
});

router.patch("/:id/outfits/:outfitId", async (req, res) => {
  const { day, occasion, styleSummary, clothingItems, accessories, photoUrl } = req.body;
  if (!day || !styleSummary || !clothingItems) {
    return res.status(400).json({ error: "day, styleSummary, clothingItems are required" });
  }

  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const existing = await prisma.outfit.findFirst({
      where: { id: req.params.outfitId, tripId: trip.id }
    });
    if (!existing) return res.status(404).json({ error: "Outfit not found" });

    const updated = await prisma.outfit.update({
      where: { id: req.params.outfitId },
      data: {
        day: new Date(day),
        occasion: occasion || null,
        styleSummary,
        clothingItems,
        accessories: accessories || null,
        photoUrl: photoUrl || null
      }
    });

    return res.json(updated);
  } catch {
    return res.status(500).json({ error: "Unable to update outfit" });
  }
});

router.delete("/:id/outfits/:outfitId", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const existing = await prisma.outfit.findFirst({
      where: { id: req.params.outfitId, tripId: trip.id }
    });
    if (!existing) return res.status(404).json({ error: "Outfit not found" });

    await prisma.outfit.delete({ where: { id: req.params.outfitId } });
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: "Unable to delete outfit" });
  }
});

router.post("/:id/notes", async (req, res) => {
  const { title, body, remindAt } = req.body;
  if (!title || !body) return res.status(400).json({ error: "title and body are required" });

  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const note = await prisma.note.create({
      data: {
        tripId: trip.id,
        title,
        body,
        remindAt: remindAt ? new Date(remindAt) : null
      }
    });

    return res.status(201).json(note);
  } catch {
    return res.status(500).json({ error: "Unable to save note" });
  }
});

router.get("/:id/notes", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const notes = await prisma.note.findMany({ where: { tripId: trip.id }, orderBy: { createdAt: "desc" } });
    return res.json(notes);
  } catch {
    return res.status(500).json({ error: "Unable to load notes" });
  }
});

router.delete("/:id/notes/:noteId", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;

    const note = await prisma.note.findFirst({ where: { id: req.params.noteId, tripId: trip.id } });
    if (!note) return res.status(404).json({ error: "Note not found" });

    await prisma.note.delete({ where: { id: note.id } });
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: "Unable to delete note" });
  }
});

router.post("/:id/flights", async (req, res) => {
  const { airline, flightNumber, departureAt, arrivalAt, status, confirmation } = req.body;
  if (!airline || !flightNumber || !departureAt || !arrivalAt) {
    return res.status(400).json({ error: "airline, flightNumber, departureAt, arrivalAt are required" });
  }
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const flight = await prisma.flight.create({
      data: {
        tripId: trip.id,
        airline,
        flightNumber,
        departureAt: new Date(departureAt),
        arrivalAt: new Date(arrivalAt),
        status: status || "planned",
        confirmation: confirmation || null
      }
    });
    return res.status(201).json(flight);
  } catch {
    return res.status(500).json({ error: "Unable to save flight" });
  }
});

router.get("/:id/flights", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const flights = await prisma.flight.findMany({ where: { tripId: trip.id }, orderBy: { departureAt: "asc" } });
    return res.json(flights);
  } catch {
    return res.status(500).json({ error: "Unable to load flights" });
  }
});

router.delete("/:id/flights/:flightId", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const flight = await prisma.flight.findFirst({ where: { id: req.params.flightId, tripId: trip.id } });
    if (!flight) return res.status(404).json({ error: "Flight not found" });
    await prisma.flight.delete({ where: { id: flight.id } });
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: "Unable to delete flight" });
  }
});

router.post("/:id/tickets", async (req, res) => {
  const { placeName, ticketDate, status, bookingUrl, notes } = req.body;
  if (!placeName) return res.status(400).json({ error: "placeName is required" });
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const ticket = await prisma.ticket.create({
      data: {
        tripId: trip.id,
        placeName,
        ticketDate: ticketDate ? new Date(ticketDate) : null,
        status: status || "planned",
        bookingUrl: bookingUrl || null,
        notes: notes || null
      }
    });
    return res.status(201).json(ticket);
  } catch {
    return res.status(500).json({ error: "Unable to save ticket" });
  }
});

router.get("/:id/tickets", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const tickets = await prisma.ticket.findMany({ where: { tripId: trip.id }, orderBy: { createdAt: "desc" } });
    return res.json(tickets);
  } catch {
    return res.status(500).json({ error: "Unable to load tickets" });
  }
});

router.delete("/:id/tickets/:ticketId", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const ticket = await prisma.ticket.findFirst({ where: { id: req.params.ticketId, tripId: trip.id } });
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    await prisma.ticket.delete({ where: { id: ticket.id } });
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: "Unable to delete ticket" });
  }
});

router.post("/:id/route-stops", async (req, res) => {
  const { dayDate, title, location, orderIndex, travelMode } = req.body;
  if (!dayDate || !title || !location) return res.status(400).json({ error: "dayDate, title, location are required" });
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const stop = await prisma.routeStop.create({
      data: {
        tripId: trip.id,
        dayDate: new Date(dayDate),
        title,
        location,
        orderIndex: Number(orderIndex) || 0,
        travelMode: travelMode || null
      }
    });
    return res.status(201).json(stop);
  } catch {
    return res.status(500).json({ error: "Unable to save route stop" });
  }
});

router.get("/:id/route-stops", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const stops = await prisma.routeStop.findMany({ where: { tripId: trip.id }, orderBy: [{ dayDate: "asc" }, { orderIndex: "asc" }] });
    return res.json(stops);
  } catch {
    return res.status(500).json({ error: "Unable to load route stops" });
  }
});

router.delete("/:id/route-stops/:stopId", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const stop = await prisma.routeStop.findFirst({ where: { id: req.params.stopId, tripId: trip.id } });
    if (!stop) return res.status(404).json({ error: "Route stop not found" });
    await prisma.routeStop.delete({ where: { id: stop.id } });
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: "Unable to delete route stop" });
  }
});

router.post("/:id/cruise-plans", async (req, res) => {
  const { provider, shipName, reservationId, sailDate, notes } = req.body;
  if (!provider) return res.status(400).json({ error: "provider is required" });
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const cruise = await prisma.cruisePlan.create({
      data: {
        tripId: trip.id,
        provider,
        shipName: shipName || null,
        reservationId: reservationId || null,
        sailDate: sailDate ? new Date(sailDate) : null,
        notes: notes || null
      }
    });
    return res.status(201).json(cruise);
  } catch {
    return res.status(500).json({ error: "Unable to save cruise plan" });
  }
});

router.get("/:id/cruise-plans", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const cruises = await prisma.cruisePlan.findMany({ where: { tripId: trip.id }, orderBy: { createdAt: "desc" } });
    return res.json(cruises);
  } catch {
    return res.status(500).json({ error: "Unable to load cruise plans" });
  }
});

router.delete("/:id/cruise-plans/:cruiseId", async (req, res) => {
  try {
    const trip = await findTripOr404(req.params.id, res);
    if (!trip) return;
    const cruise = await prisma.cruisePlan.findFirst({ where: { id: req.params.cruiseId, tripId: trip.id } });
    if (!cruise) return res.status(404).json({ error: "Cruise plan not found" });
    await prisma.cruisePlan.delete({ where: { id: cruise.id } });
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: "Unable to delete cruise plan" });
  }
});

export default router;
