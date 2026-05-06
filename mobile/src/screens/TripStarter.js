import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  addItineraryItem,
  addPackingItem,
  checkBackendHealth,
  createCruisePlan,
  createFlight,
  createNote,
  createOutfit,
  createRouteStop,
  createTicket,
  createTrip,
  deleteCruisePlan,
  deleteFlight,
  deleteOutfit,
  deleteNote,
  deleteRouteStop,
  deleteTicket,
  generatePackingList,
  getCruisePlans,
  getFlights,
  getNotes,
  getOutfits,
  getRouteStops,
  getTickets,
  getWeather,
  removePackingItem,
  removeItineraryItem,
  togglePackingItem,
  updateOutfit,
  updateItineraryItem
} from "../services/api";

const TRIP_TYPES = ["city", "beach", "hiking", "cruise", "business"];
const TRAVELER_PROFILES = ["single", "couple", "family", "friends"];
const TABS = ["overview", "checklist", "itinerary", "outfits", "notes", "flights", "tickets", "route", "cruise", "photos"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const COLORS = {
  turquoise: "#34B7C9",
  brightBlue: "#5AA9E6",
  skyBlue: "#A9C8E8",
  mist: "#EEF3F8",
  white: "#FFFFFF",
  ink: "#274968",
  mutedInk: "#5F7891",
  line: "#D9E3EE"
};

function nextDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function toYmd(date) {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseYmd(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDateTime(dateString) {
  const dt = new Date(dateString);
  if (Number.isNaN(dt.getTime())) return dateString;
  return dt.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function CalendarModal({ visible, selectedDate, onSelect, onClose }) {
  const today = new Date();
  const [cursor, setCursor] = useState(() => parseYmd(selectedDate || toYmd(today)));

  useEffect(() => {
    if (selectedDate) setCursor(parseYmd(selectedDate));
  }, [selectedDate, visible]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1);
  const firstWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const minDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.calendarHeader}>
            <Pressable onPress={() => setCursor(new Date(year, month - 1, 1))} style={styles.monthNavBtn}><Text style={styles.monthNavText}>{"<"}</Text></Pressable>
            <Text style={styles.modalTitle}>{MONTHS[month]} {year}</Text>
            <Pressable onPress={() => setCursor(new Date(year, month + 1, 1))} style={styles.monthNavBtn}><Text style={styles.monthNavText}>{">"}</Text></Pressable>
          </View>
          <View style={styles.weekHeader}>{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => <Text key={w} style={styles.weekHeaderText}>{w}</Text>)}</View>
          <View style={styles.calendarGrid}>
            {weeks.map((week, wi) => (
              <View key={`w-${wi}`} style={styles.weekRow}>
                {week.map((day, di) => {
                  if (!day) return <View key={`e-${wi}-${di}`} style={styles.dayCell} />;
                  const candidate = new Date(year, month, day);
                  const disabled = candidate < minDate;
                  const ymd = toYmd(candidate);
                  const selected = ymd === selectedDate;
                  return (
                    <Pressable key={ymd} disabled={disabled} onPress={() => onSelect(ymd)} style={[styles.dayCell, selected ? styles.dayCellSelected : null, disabled ? styles.dayCellDisabled : null]}>
                      <Text style={[styles.dayText, selected ? styles.dayTextSelected : null, disabled ? styles.dayTextDisabled : null]}>{day}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
          <Pressable style={styles.modalClose} onPress={onClose}><Text style={styles.modalCloseText}>Close</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

function SelectionModal({ title, options, visible, onClose, onSelect }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{title}</Text>
          {options.map((option) => (
            <Pressable key={option} style={styles.modalOption} onPress={() => onSelect(option)}><Text style={styles.modalOptionText}>{option}</Text></Pressable>
          ))}
          <Pressable style={styles.modalClose} onPress={onClose}><Text style={styles.modalCloseText}>Close</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

export default function TripStarter() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [backendOk, setBackendOk] = useState(true);

  const [tab, setTab] = useState("overview");
  const [datePickerTarget, setDatePickerTarget] = useState("");
  const [tripTypeModalOpen, setTripTypeModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const [trip, setTrip] = useState(null);
  const [packing, setPacking] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [outfits, setOutfits] = useState([]);
  const [notes, setNotes] = useState([]);
  const [flights, setFlights] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [routeStops, setRouteStops] = useState([]);
  const [cruisePlans, setCruisePlans] = useState([]);

  const [tripForm, setTripForm] = useState({ name: "My Summer Trip", destination: "Barcelona", startDate: nextDate(14), endDate: nextDate(20), tripType: "city", travelerCount: "1", kidsCount: "0", travelerProfile: "single" });
  const [itineraryForm, setItineraryForm] = useState({ title: "Morning activity", date: nextDate(15), time: "09:30", location: "City center" });
  const [editingItineraryId, setEditingItineraryId] = useState("");
  const [customItemByCategory, setCustomItemByCategory] = useState({});

  const [outfitForm, setOutfitForm] = useState({ day: nextDate(15), occasion: "Dinner", styleSummary: "Red dress with nude heels", clothingItems: "red dress, nude high heels", accessories: "gold necklace", photoUrl: "", syncToPacking: true });
  const [editingOutfitId, setEditingOutfitId] = useState("");
  const [noteForm, setNoteForm] = useState({ title: "Reminder", body: "Bring printed tickets", remindAt: nextDate(13) });
  const [flightForm, setFlightForm] = useState({ airline: "Delta", flightNumber: "DL123", departureAt: `${nextDate(14)}T09:00`, arrivalAt: `${nextDate(14)}T13:00`, status: "planned", confirmation: "" });
  const [ticketForm, setTicketForm] = useState({ placeName: "Sagrada Familia", ticketDate: nextDate(16), status: "planned", bookingUrl: "", notes: "" });
  const [routeForm, setRouteForm] = useState({ dayDate: nextDate(16), title: "Hotel -> Museum", location: "Barcelona Center", orderIndex: "1", travelMode: "walk" });
  const [cruiseForm, setCruiseForm] = useState({ provider: "Royal Caribbean", shipName: "", reservationId: "", sailDate: nextDate(20), notes: "" });

  useEffect(() => {
    checkBackendHealth().then(() => setBackendOk(true)).catch(() => {
      setBackendOk(false);
      setError("Backend connection failed. Start backend with: npm run dev:backend");
    });
  }, []);

  const groupedPacking = useMemo(() => packing.reduce((acc, item) => {
    const key = item.category || "Other";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {}), [packing]);

  const packedCount = useMemo(() => packing.filter((x) => x.packed).length, [packing]);

  async function refreshTripLinkedData(tripId) {
    const [outfitsData, notesData, flightsData, ticketsData, routeData, cruiseData] = await Promise.all([
      getOutfits(tripId),
      getNotes(tripId),
      getFlights(tripId),
      getTickets(tripId),
      getRouteStops(tripId),
      getCruisePlans(tripId)
    ]);
    setOutfits(outfitsData || []);
    setNotes(notesData || []);
    setFlights(flightsData || []);
    setTickets(ticketsData || []);
    setRouteStops(routeData || []);
    setCruisePlans(cruiseData || []);
  }

  async function createTripPlan() {
    setLoading(true);
    setError("");
    try {
      const createdTrip = await createTrip({ ...tripForm, travelerCount: Number(tripForm.travelerCount) || 1, kidsCount: Number(tripForm.kidsCount) || 0 });
      setTrip(createdTrip);
      const packingList = await generatePackingList(createdTrip.id);
      setPacking(packingList.items || []);
      const weather = await getWeather(createdTrip.id);
      setAlerts(weather.alerts || []);
      await refreshTripLinkedData(createdTrip.id);
      setTab("checklist");
    } catch (err) {
      setError(err.message || "Unable to create trip");
    } finally {
      setLoading(false);
    }
  }

  async function addItinerary() {
    if (!trip) return setError("Create a trip first.");
    if (!/^\d{2}:\d{2}$/.test(itineraryForm.time)) return setError("Time must be HH:MM.");

    setLoading(true);
    setError("");
    try {
      const dateTime = `${itineraryForm.date}T${itineraryForm.time}:00`;
      if (Number.isNaN(new Date(dateTime).getTime())) throw new Error("Invalid itinerary date/time");
      const item = await addItineraryItem(trip.id, { title: itineraryForm.title, date: dateTime, location: itineraryForm.location });
      setTrip((prev) => ({ ...prev, itinerary: [...(prev?.itinerary || []), item].sort((a, b) => new Date(a.date) - new Date(b.date)) }));
    } catch (err) {
      setError(err.message || "Unable to add itinerary item");
    } finally {
      setLoading(false);
    }
  }

  async function saveItineraryEdit(itemId) {
    if (!trip) return;
    if (!/^\d{2}:\d{2}$/.test(itineraryForm.time)) return setError("Time must be HH:MM.");

    setLoading(true);
    setError("");
    try {
      const dateTime = `${itineraryForm.date}T${itineraryForm.time}:00`;
      const updated = await updateItineraryItem(trip.id, itemId, {
        title: itineraryForm.title,
        date: dateTime,
        location: itineraryForm.location
      });
      setTrip((prev) => ({
        ...prev,
        itinerary: (prev?.itinerary || [])
          .map((entry) => (entry.id === itemId ? updated : entry))
          .sort((a, b) => new Date(a.date) - new Date(b.date))
      }));
      setEditingItineraryId("");
      setItineraryForm({ title: "Morning activity", date: nextDate(15), time: "09:30", location: "City center" });
    } catch (err) {
      setError(err.message || "Unable to update itinerary item");
    } finally {
      setLoading(false);
    }
  }

  async function deleteItinerary(itemId) {
    if (!trip) return;
    const previous = trip.itinerary || [];
    setTrip((prev) => ({ ...prev, itinerary: previous.filter((entry) => entry.id !== itemId) }));
    try {
      await removeItineraryItem(trip.id, itemId);
    } catch (err) {
      setTrip((prev) => ({ ...prev, itinerary: previous }));
      setError(err.message || "Unable to remove itinerary item");
    }
  }

  function startEditItinerary(item) {
    const dt = new Date(item.date);
    const hh = `${dt.getHours()}`.padStart(2, "0");
    const mm = `${dt.getMinutes()}`.padStart(2, "0");
    setEditingItineraryId(item.id);
    setItineraryForm({
      title: item.title || "",
      date: toYmd(dt),
      time: `${hh}:${mm}`,
      location: item.location || ""
    });
  }

  async function addOutfitPlan() {
    if (!trip) return setError("Create a trip first.");
    setLoading(true);
    setError("");
    try {
      const outfit = await createOutfit(trip.id, outfitForm);
      setOutfits((prev) => [...prev, outfit].sort((a, b) => new Date(a.day) - new Date(b.day)));
      if (outfitForm.syncToPacking) {
        const refreshed = await generatePackingList(trip.id);
        const outfitParts = `${outfitForm.clothingItems},${outfitForm.accessories}`.split(",").map((x) => x.trim()).filter(Boolean);
        const merged = [...(refreshed.items || [])];
        for (const part of outfitParts) {
          merged.push({ id: `local_${Math.random()}`, category: "Outfits", name: part, packed: false });
        }
        setPacking(merged);
      }
    } catch (err) {
      setError(err.message || "Unable to add outfit");
    } finally {
      setLoading(false);
    }
  }

  async function saveOutfitEdit() {
    if (!trip || !editingOutfitId) return;
    setLoading(true);
    setError("");
    try {
      const updated = await updateOutfit(trip.id, editingOutfitId, {
        day: outfitForm.day,
        occasion: outfitForm.occasion,
        styleSummary: outfitForm.styleSummary,
        clothingItems: outfitForm.clothingItems,
        accessories: outfitForm.accessories,
        photoUrl: outfitForm.photoUrl
      });
      setOutfits((prev) => prev.map((o) => (o.id === editingOutfitId ? updated : o)).sort((a, b) => new Date(a.day) - new Date(b.day)));
      setEditingOutfitId("");
      setOutfitForm({ day: nextDate(15), occasion: "Dinner", styleSummary: "Red dress with nude heels", clothingItems: "red dress, nude high heels", accessories: "gold necklace", photoUrl: "", syncToPacking: true });
    } catch (err) {
      setError(err.message || "Unable to update outfit");
    } finally {
      setLoading(false);
    }
  }

  function startEditOutfit(outfit) {
    setEditingOutfitId(outfit.id);
    setOutfitForm({
      day: toYmd(new Date(outfit.day)),
      occasion: outfit.occasion || "",
      styleSummary: outfit.styleSummary || "",
      clothingItems: outfit.clothingItems || "",
      accessories: outfit.accessories || "",
      photoUrl: outfit.photoUrl || "",
      syncToPacking: false
    });
  }

  async function removeOutfitById(outfitId) {
    if (!trip) return;
    const previous = outfits;
    setOutfits((prev) => prev.filter((o) => o.id !== outfitId));
    try {
      await deleteOutfit(trip.id, outfitId);
    } catch (err) {
      setOutfits(previous);
      setError(err.message || "Unable to delete outfit");
    }
  }

  async function addNote() {
    if (!trip) return setError("Create a trip first.");
    setLoading(true);
    setError("");
    try {
      const remindAtIso = noteForm.remindAt ? `${noteForm.remindAt}T09:00:00` : null;
      const note = await createNote(trip.id, { title: noteForm.title, body: noteForm.body, remindAt: remindAtIso });
      setNotes((prev) => [note, ...prev]);
      setNoteForm((prev) => ({ ...prev, title: "", body: "" }));
    } catch (err) {
      setError(err.message || "Unable to add note");
    } finally {
      setLoading(false);
    }
  }

  async function removeNoteById(noteId) {
    if (!trip) return;
    const prev = notes;
    setNotes((cur) => cur.filter((n) => n.id !== noteId));
    try {
      await deleteNote(trip.id, noteId);
    } catch (err) {
      setNotes(prev);
      setError(err.message || "Unable to delete note");
    }
  }

  async function addFlight() {
    if (!trip) return setError("Create a trip first.");
    try {
      const flight = await createFlight(trip.id, {
        ...flightForm,
        departureAt: new Date(flightForm.departureAt).toISOString(),
        arrivalAt: new Date(flightForm.arrivalAt).toISOString()
      });
      setFlights((prev) => [...prev, flight].sort((a, b) => new Date(a.departureAt) - new Date(b.departureAt)));
    } catch (err) {
      setError(err.message || "Unable to add flight");
    }
  }

  async function removeFlightById(flightId) {
    if (!trip) return;
    const prev = flights;
    setFlights((cur) => cur.filter((f) => f.id !== flightId));
    try {
      await deleteFlight(trip.id, flightId);
    } catch (err) {
      setFlights(prev);
      setError(err.message || "Unable to delete flight");
    }
  }

  async function addTicket() {
    if (!trip) return setError("Create a trip first.");
    try {
      const ticket = await createTicket(trip.id, {
        ...ticketForm,
        ticketDate: ticketForm.ticketDate ? `${ticketForm.ticketDate}T09:00:00` : null
      });
      setTickets((prev) => [ticket, ...prev]);
    } catch (err) {
      setError(err.message || "Unable to add ticket");
    }
  }

  async function removeTicketById(ticketId) {
    if (!trip) return;
    const prev = tickets;
    setTickets((cur) => cur.filter((t) => t.id !== ticketId));
    try {
      await deleteTicket(trip.id, ticketId);
    } catch (err) {
      setTickets(prev);
      setError(err.message || "Unable to delete ticket");
    }
  }

  async function addRouteStopItem() {
    if (!trip) return setError("Create a trip first.");
    try {
      const stop = await createRouteStop(trip.id, {
        ...routeForm,
        dayDate: `${routeForm.dayDate}T09:00:00`,
        orderIndex: Number(routeForm.orderIndex) || 0
      });
      setRouteStops((prev) => [...prev, stop].sort((a, b) => new Date(a.dayDate) - new Date(b.dayDate) || a.orderIndex - b.orderIndex));
    } catch (err) {
      setError(err.message || "Unable to add route stop");
    }
  }

  async function removeRouteStopById(stopId) {
    if (!trip) return;
    const prev = routeStops;
    setRouteStops((cur) => cur.filter((s) => s.id !== stopId));
    try {
      await deleteRouteStop(trip.id, stopId);
    } catch (err) {
      setRouteStops(prev);
      setError(err.message || "Unable to delete route stop");
    }
  }

  async function addCruisePlanItem() {
    if (!trip) return setError("Create a trip first.");
    try {
      const cruise = await createCruisePlan(trip.id, {
        ...cruiseForm,
        sailDate: cruiseForm.sailDate ? `${cruiseForm.sailDate}T09:00:00` : null
      });
      setCruisePlans((prev) => [cruise, ...prev]);
    } catch (err) {
      setError(err.message || "Unable to add cruise plan");
    }
  }

  async function removeCruisePlanById(cruiseId) {
    if (!trip) return;
    const prev = cruisePlans;
    setCruisePlans((cur) => cur.filter((c) => c.id !== cruiseId));
    try {
      await deleteCruisePlan(trip.id, cruiseId);
    } catch (err) {
      setCruisePlans(prev);
      setError(err.message || "Unable to delete cruise plan");
    }
  }

  async function onTogglePack(item) {
    if (!trip) return;
    const next = !item.packed;
    setPacking((prev) => prev.map((x) => (x.id === item.id ? { ...x, packed: next } : x)));
    try {
      await togglePackingItem(trip.id, item.id, next);
    } catch (err) {
      setError(err.message || "Unable to update item");
    }
  }

  async function onRemovePack(item) {
    if (!trip) return;
    const prev = packing;
    setPacking((cur) => cur.filter((x) => x.id !== item.id));
    try {
      await removePackingItem(trip.id, item.id);
    } catch (err) {
      setPacking(prev);
      setError(err.message || "Unable to remove item");
    }
  }

  async function addCustomItem(category) {
    if (!trip) return setError("Create a trip first.");
    const value = (customItemByCategory[category] || "").trim();
    if (!value) return;
    try {
      const item = await addPackingItem(trip.id, { name: value, category });
      setPacking((prev) => [...prev, item]);
      setCustomItemByCategory((prev) => ({ ...prev, [category]: "" }));
    } catch (err) {
      setError(err.message || "Unable to add custom item");
    }
  }

  function onDateSelect(date) {
    if (datePickerTarget === "tripStart") setTripForm((p) => ({ ...p, startDate: date }));
    if (datePickerTarget === "tripEnd") setTripForm((p) => ({ ...p, endDate: date }));
    if (datePickerTarget === "itineraryDate") setItineraryForm((p) => ({ ...p, date }));
    if (datePickerTarget === "outfitDate") setOutfitForm((p) => ({ ...p, day: date }));
    if (datePickerTarget === "noteDate") setNoteForm((p) => ({ ...p, remindAt: date }));
    if (datePickerTarget === "ticketDate") setTicketForm((p) => ({ ...p, ticketDate: date }));
    if (datePickerTarget === "routeDate") setRouteForm((p) => ({ ...p, dayDate: date }));
    if (datePickerTarget === "cruiseDate") setCruiseForm((p) => ({ ...p, sailDate: date }));
    setDatePickerTarget("");
  }

  const selectedDateForModal =
    datePickerTarget === "tripStart" ? tripForm.startDate :
    datePickerTarget === "tripEnd" ? tripForm.endDate :
    datePickerTarget === "itineraryDate" ? itineraryForm.date :
    datePickerTarget === "outfitDate" ? outfitForm.day :
    datePickerTarget === "ticketDate" ? ticketForm.ticketDate :
    datePickerTarget === "routeDate" ? routeForm.dayDate :
    datePickerTarget === "cruiseDate" ? cruiseForm.sailDate :
    noteForm.remindAt;

  return (
    <View style={styles.root}>
      <View style={styles.hero}><Text style={styles.heroTitle}>Voyage Planner</Text><Text style={styles.heroSubtitle}>Smart travel planning with checklists, outfits, notes and itineraries.</Text></View>
      <View style={styles.tabRow}>{TABS.map((tabId) => <Pressable key={tabId} style={[styles.tabButton, tab === tabId ? styles.tabButtonActive : null]} onPress={() => setTab(tabId)}><Text style={[styles.tabButtonText, tab === tabId ? styles.tabButtonTextActive : null]}>{tabId}</Text></Pressable>)}</View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
        {!backendOk ? <Text style={styles.error}>Backend offline: run `npm run dev:backend`.</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading ? <ActivityIndicator color="#1b3a57" /> : null}

        {tab === "overview" ? (
          <>
            <Text style={styles.sectionTitle}>Trip Setup</Text>
            <Text style={styles.label}>Trip Name</Text><TextInput style={styles.input} value={tripForm.name} onChangeText={(v) => setTripForm((p) => ({ ...p, name: v }))} />
            <Text style={styles.label}>Destination</Text><TextInput style={styles.input} value={tripForm.destination} onChangeText={(v) => setTripForm((p) => ({ ...p, destination: v }))} />
            <Text style={styles.label}>Start Date</Text><Pressable style={styles.inputButton} onPress={() => setDatePickerTarget("tripStart")}><Text style={styles.inputButtonText}>{tripForm.startDate}</Text></Pressable>
            <Text style={styles.label}>End Date</Text><Pressable style={styles.inputButton} onPress={() => setDatePickerTarget("tripEnd")}><Text style={styles.inputButtonText}>{tripForm.endDate}</Text></Pressable>
            <Text style={styles.label}>Trip Type</Text><Pressable style={styles.inputButton} onPress={() => setTripTypeModalOpen(true)}><Text style={styles.inputButtonText}>{tripForm.tripType}</Text></Pressable>
            <Text style={styles.label}>Traveler Profile</Text><Pressable style={styles.inputButton} onPress={() => setProfileModalOpen(true)}><Text style={styles.inputButtonText}>{tripForm.travelerProfile}</Text></Pressable>
            <Text style={styles.label}>How many people?</Text><TextInput style={styles.input} keyboardType="numeric" value={tripForm.travelerCount} onChangeText={(v) => setTripForm((p) => ({ ...p, travelerCount: v.replace(/[^0-9]/g, "") }))} />
            <Text style={styles.label}>Kids count</Text><TextInput style={styles.input} keyboardType="numeric" value={tripForm.kidsCount} onChangeText={(v) => setTripForm((p) => ({ ...p, kidsCount: v.replace(/[^0-9]/g, "") }))} />
            <Pressable style={styles.primaryButton} onPress={createTripPlan}><Text style={styles.primaryButtonText}>Generate Full Plan</Text></Pressable>
          </>
        ) : null}

        {tab === "checklist" ? (
          <>
            <Text style={styles.sectionTitle}>Packing Checklist ({packedCount}/{packing.length})</Text>
            {Object.keys(groupedPacking).length === 0 ? <Text style={styles.muted}>Create a trip first.</Text> : null}
            {Object.entries(groupedPacking).map(([category, items]) => (
              <View key={category} style={styles.categoryCard}>
                <Text style={styles.categoryTitle}>{category}</Text>
                {items.map((item) => (
                  <View key={item.id} style={styles.checkRow}>
                    <Pressable onPress={() => onTogglePack(item)} style={styles.checkToggleArea}><Text style={[styles.checkText, item.packed ? styles.checkTextDone : null]}>{item.packed ? "[x]" : "[ ]"} {item.name}</Text></Pressable>
                    <Pressable onPress={() => onRemovePack(item)} style={styles.removeButton}><Text style={styles.removeButtonText}>Remove</Text></Pressable>
                  </View>
                ))}
                <TextInput style={styles.addItemInput} placeholder={`Add item to ${category}`} value={customItemByCategory[category] || ""} onChangeText={(v) => setCustomItemByCategory((p) => ({ ...p, [category]: v }))} />
                <Pressable style={styles.smallButton} onPress={() => addCustomItem(category)}><Text style={styles.smallButtonText}>Add Item</Text></Pressable>
              </View>
            ))}
            {alerts.length > 0 ? <Text style={styles.sectionTitle}>Weather Alerts</Text> : null}
            {alerts.map((alert) => <Text key={alert} style={styles.alertItem}>- {alert}</Text>)}
          </>
        ) : null}

        {tab === "itinerary" ? (
          <>
            <Text style={styles.sectionTitle}>Itinerary Timeline</Text>
            {!trip ? <Text style={styles.muted}>Create trip first.</Text> : null}
            {trip ? (
              <>
                <Text style={styles.label}>Activity</Text><TextInput style={styles.input} value={itineraryForm.title} onChangeText={(v) => setItineraryForm((p) => ({ ...p, title: v }))} />
                <Text style={styles.label}>Date</Text><Pressable style={styles.inputButton} onPress={() => setDatePickerTarget("itineraryDate")}><Text style={styles.inputButtonText}>{itineraryForm.date}</Text></Pressable>
                <Text style={styles.label}>Time (HH:MM)</Text><TextInput style={styles.input} value={itineraryForm.time} onChangeText={(v) => setItineraryForm((p) => ({ ...p, time: v }))} />
                <Text style={styles.label}>Location</Text><TextInput style={styles.input} value={itineraryForm.location} onChangeText={(v) => setItineraryForm((p) => ({ ...p, location: v }))} />
                {editingItineraryId ? (
                  <View style={styles.inlineActionsRow}>
                    <Pressable style={styles.itineraryActionButton} onPress={() => saveItineraryEdit(editingItineraryId)}><Text style={styles.itineraryActionButtonText}>Save Edit</Text></Pressable>
                    <Pressable style={styles.itineraryActionButton} onPress={() => { setEditingItineraryId(""); setItineraryForm({ title: "Morning activity", date: nextDate(15), time: "09:30", location: "City center" }); }}><Text style={styles.itineraryActionButtonText}>Cancel</Text></Pressable>
                  </View>
                ) : (
                  <Pressable style={styles.primaryButton} onPress={addItinerary}><Text style={styles.primaryButtonText}>Add Event</Text></Pressable>
                )}
              </>
            ) : null}
            {(trip?.itinerary || []).map((item) => (
              <View key={item.id} style={styles.timelineCard}>
                <Text style={styles.timelineTitle}>{item.title}</Text>
                <Text style={styles.timelineMeta}>{formatDateTime(item.date)}</Text>
                <Text style={styles.timelineMeta}>{item.location || "No location"}</Text>
                <View style={styles.inlineActionsRow}>
                  <Pressable style={styles.itineraryActionButton} onPress={() => startEditItinerary(item)}><Text style={styles.itineraryActionButtonText}>Edit</Text></Pressable>
                  <Pressable style={styles.itineraryActionButton} onPress={() => deleteItinerary(item.id)}><Text style={styles.itineraryActionButtonText}>Remove</Text></Pressable>
                </View>
              </View>
            ))}
          </>
        ) : null}

        {tab === "outfits" ? (
          <>
            <Text style={styles.sectionTitle}>Outfit Planner</Text>
            {!trip ? <Text style={styles.muted}>Create trip first.</Text> : null}
            {trip ? (
              <>
                <Text style={styles.label}>Occasion</Text><TextInput style={styles.input} value={outfitForm.occasion} onChangeText={(v) => setOutfitForm((p) => ({ ...p, occasion: v }))} placeholder="Dinner, museum, cruise night" />
                <Text style={styles.label}>Date</Text><Pressable style={styles.inputButton} onPress={() => setDatePickerTarget("outfitDate")}><Text style={styles.inputButtonText}>{outfitForm.day}</Text></Pressable>
                <Text style={styles.label}>Style Summary</Text><TextInput style={styles.input} value={outfitForm.styleSummary} onChangeText={(v) => setOutfitForm((p) => ({ ...p, styleSummary: v }))} placeholder="Red dress with nude heels" />
                <Text style={styles.label}>Clothing Items (comma separated)</Text><TextInput style={styles.input} value={outfitForm.clothingItems} onChangeText={(v) => setOutfitForm((p) => ({ ...p, clothingItems: v }))} />
                <Text style={styles.label}>Accessories</Text><TextInput style={styles.input} value={outfitForm.accessories} onChangeText={(v) => setOutfitForm((p) => ({ ...p, accessories: v }))} placeholder="Gold necklace" />
                <Text style={styles.label}>Photo URL (for now)</Text><TextInput style={styles.input} value={outfitForm.photoUrl} onChangeText={(v) => setOutfitForm((p) => ({ ...p, photoUrl: v }))} placeholder="https://..." />
                <Pressable style={styles.inlineToggle} onPress={() => setOutfitForm((p) => ({ ...p, syncToPacking: !p.syncToPacking }))}><Text style={styles.checkText}>{outfitForm.syncToPacking ? "[x]" : "[ ]"} Sync outfit pieces to packing list</Text></Pressable>
                {editingOutfitId ? (
                  <View style={styles.inlineActionsRow}>
                    <Pressable style={styles.itineraryActionButton} onPress={saveOutfitEdit}><Text style={styles.itineraryActionButtonText}>Save Edit</Text></Pressable>
                    <Pressable style={styles.itineraryActionButton} onPress={() => { setEditingOutfitId(""); setOutfitForm({ day: nextDate(15), occasion: "Dinner", styleSummary: "Red dress with nude heels", clothingItems: "red dress, nude high heels", accessories: "gold necklace", photoUrl: "", syncToPacking: true }); }}><Text style={styles.itineraryActionButtonText}>Cancel</Text></Pressable>
                  </View>
                ) : (
                  <Pressable style={styles.primaryButton} onPress={addOutfitPlan}><Text style={styles.primaryButtonText}>Save Outfit</Text></Pressable>
                )}
              </>
            ) : null}

            {outfits.map((o) => (
              <View key={o.id} style={styles.timelineCard}>
                <Text style={styles.timelineTitle}>{o.occasion || "Outfit"} - {new Date(o.day).toDateString()}</Text>
                <Text style={styles.timelineMeta}>{o.styleSummary}</Text>
                <Text style={styles.timelineMeta}>Clothes: {o.clothingItems}</Text>
                {o.accessories ? <Text style={styles.timelineMeta}>Accessories: {o.accessories}</Text> : null}
                {o.photoUrl ? (
                  <View style={styles.outfitPhotoWrap}>
                    <Image
                      source={{ uri: o.photoUrl }}
                      style={styles.outfitPhoto}
                      resizeMode="contain"
                    />
                    <Text style={styles.linkText}>{o.photoUrl}</Text>
                  </View>
                ) : null}
                <View style={styles.inlineActionsRow}>
                  <Pressable style={styles.itineraryActionButton} onPress={() => startEditOutfit(o)}><Text style={styles.itineraryActionButtonText}>Edit</Text></Pressable>
                  <Pressable style={styles.itineraryActionButton} onPress={() => removeOutfitById(o.id)}><Text style={styles.itineraryActionButtonText}>Delete</Text></Pressable>
                </View>
              </View>
            ))}
          </>
        ) : null}

        {tab === "notes" ? (
          <>
            <Text style={styles.sectionTitle}>Notes & Reminders</Text>
            {!trip ? <Text style={styles.muted}>Create trip first.</Text> : null}
            {trip ? (
              <>
                <Text style={styles.label}>Title</Text><TextInput style={styles.input} value={noteForm.title} onChangeText={(v) => setNoteForm((p) => ({ ...p, title: v }))} />
                <Text style={styles.label}>Note</Text><TextInput style={[styles.input, { minHeight: 90 }]} multiline value={noteForm.body} onChangeText={(v) => setNoteForm((p) => ({ ...p, body: v }))} />
                <Text style={styles.label}>Reminder Date</Text><Pressable style={styles.inputButton} onPress={() => setDatePickerTarget("noteDate")}><Text style={styles.inputButtonText}>{noteForm.remindAt}</Text></Pressable>
                <Pressable style={styles.primaryButton} onPress={addNote}><Text style={styles.primaryButtonText}>Add Note</Text></Pressable>
              </>
            ) : null}
            {notes.map((n) => (
              <View key={n.id} style={styles.timelineCard}>
                <Text style={styles.timelineTitle}>{n.title}</Text>
                <Text style={styles.timelineMeta}>{n.body}</Text>
                {n.remindAt ? <Text style={styles.timelineMeta}>Remind: {new Date(n.remindAt).toDateString()}</Text> : null}
                <Pressable onPress={() => removeNoteById(n.id)} style={styles.removeButton}><Text style={styles.removeButtonText}>Delete Note</Text></Pressable>
              </View>
            ))}
          </>
        ) : null}

        {tab === "flights" ? (
          <>
            <Text style={styles.sectionTitle}>Flights</Text>
            {!trip ? <Text style={styles.muted}>Create trip first.</Text> : null}
            {trip ? (
              <>
                <Text style={styles.label}>Airline</Text><TextInput style={styles.input} value={flightForm.airline} onChangeText={(v) => setFlightForm((p) => ({ ...p, airline: v }))} />
                <Text style={styles.label}>Flight Number</Text><TextInput style={styles.input} value={flightForm.flightNumber} onChangeText={(v) => setFlightForm((p) => ({ ...p, flightNumber: v }))} />
                <Text style={styles.label}>Departure (YYYY-MM-DDTHH:MM)</Text><TextInput style={styles.input} value={flightForm.departureAt} onChangeText={(v) => setFlightForm((p) => ({ ...p, departureAt: v }))} />
                <Text style={styles.label}>Arrival (YYYY-MM-DDTHH:MM)</Text><TextInput style={styles.input} value={flightForm.arrivalAt} onChangeText={(v) => setFlightForm((p) => ({ ...p, arrivalAt: v }))} />
                <Text style={styles.label}>Status</Text><TextInput style={styles.input} value={flightForm.status} onChangeText={(v) => setFlightForm((p) => ({ ...p, status: v }))} />
                <Text style={styles.label}>Confirmation</Text><TextInput style={styles.input} value={flightForm.confirmation} onChangeText={(v) => setFlightForm((p) => ({ ...p, confirmation: v }))} />
                <Pressable style={styles.primaryButton} onPress={addFlight}><Text style={styles.primaryButtonText}>Add Flight</Text></Pressable>
              </>
            ) : null}
            {flights.map((f) => (
              <View key={f.id} style={styles.timelineCard}>
                <Text style={styles.timelineTitle}>{f.airline} {f.flightNumber}</Text>
                <Text style={styles.timelineMeta}>Depart: {formatDateTime(f.departureAt)}</Text>
                <Text style={styles.timelineMeta}>Arrive: {formatDateTime(f.arrivalAt)}</Text>
                <Text style={styles.timelineMeta}>Status: {f.status}</Text>
                {f.confirmation ? <Text style={styles.timelineMeta}>Confirmation: {f.confirmation}</Text> : null}
                <Pressable onPress={() => removeFlightById(f.id)} style={styles.removeButton}><Text style={styles.removeButtonText}>Delete Flight</Text></Pressable>
              </View>
            ))}
          </>
        ) : null}

        {tab === "tickets" ? (
          <>
            <Text style={styles.sectionTitle}>Tickets</Text>
            {!trip ? <Text style={styles.muted}>Create trip first.</Text> : null}
            {trip ? (
              <>
                <Text style={styles.label}>Attraction / Place</Text><TextInput style={styles.input} value={ticketForm.placeName} onChangeText={(v) => setTicketForm((p) => ({ ...p, placeName: v }))} />
                <Text style={styles.label}>Date</Text><Pressable style={styles.inputButton} onPress={() => setDatePickerTarget("ticketDate")}><Text style={styles.inputButtonText}>{ticketForm.ticketDate}</Text></Pressable>
                <Text style={styles.label}>Status</Text><TextInput style={styles.input} value={ticketForm.status} onChangeText={(v) => setTicketForm((p) => ({ ...p, status: v }))} />
                <Text style={styles.label}>Booking URL</Text><TextInput style={styles.input} value={ticketForm.bookingUrl} onChangeText={(v) => setTicketForm((p) => ({ ...p, bookingUrl: v }))} />
                <Text style={styles.label}>Notes</Text><TextInput style={styles.input} value={ticketForm.notes} onChangeText={(v) => setTicketForm((p) => ({ ...p, notes: v }))} />
                <Pressable style={styles.primaryButton} onPress={addTicket}><Text style={styles.primaryButtonText}>Add Ticket</Text></Pressable>
              </>
            ) : null}
            {tickets.map((t) => (
              <View key={t.id} style={styles.timelineCard}>
                <Text style={styles.timelineTitle}>{t.placeName}</Text>
                {t.ticketDate ? <Text style={styles.timelineMeta}>Date: {new Date(t.ticketDate).toDateString()}</Text> : null}
                <Text style={styles.timelineMeta}>Status: {t.status}</Text>
                {t.bookingUrl ? <Text style={styles.linkText}>{t.bookingUrl}</Text> : null}
                {t.notes ? <Text style={styles.timelineMeta}>{t.notes}</Text> : null}
                <Pressable onPress={() => removeTicketById(t.id)} style={styles.removeButton}><Text style={styles.removeButtonText}>Delete Ticket</Text></Pressable>
              </View>
            ))}
          </>
        ) : null}

        {tab === "route" ? (
          <>
            <Text style={styles.sectionTitle}>Route Planner</Text>
            {!trip ? <Text style={styles.muted}>Create trip first.</Text> : null}
            {trip ? (
              <>
                <Text style={styles.label}>Day</Text><Pressable style={styles.inputButton} onPress={() => setDatePickerTarget("routeDate")}><Text style={styles.inputButtonText}>{routeForm.dayDate}</Text></Pressable>
                <Text style={styles.label}>Stop Title</Text><TextInput style={styles.input} value={routeForm.title} onChangeText={(v) => setRouteForm((p) => ({ ...p, title: v }))} />
                <Text style={styles.label}>Location</Text><TextInput style={styles.input} value={routeForm.location} onChangeText={(v) => setRouteForm((p) => ({ ...p, location: v }))} />
                <Text style={styles.label}>Order</Text><TextInput style={styles.input} keyboardType="numeric" value={routeForm.orderIndex} onChangeText={(v) => setRouteForm((p) => ({ ...p, orderIndex: v.replace(/[^0-9]/g, "") }))} />
                <Text style={styles.label}>Travel Mode</Text><TextInput style={styles.input} value={routeForm.travelMode} onChangeText={(v) => setRouteForm((p) => ({ ...p, travelMode: v }))} />
                <Pressable style={styles.primaryButton} onPress={addRouteStopItem}><Text style={styles.primaryButtonText}>Add Route Stop</Text></Pressable>
              </>
            ) : null}
            {routeStops.map((s) => (
              <View key={s.id} style={styles.timelineCard}>
                <Text style={styles.timelineTitle}>{new Date(s.dayDate).toDateString()} - #{s.orderIndex}</Text>
                <Text style={styles.timelineMeta}>{s.title}</Text>
                <Text style={styles.timelineMeta}>{s.location}</Text>
                {s.travelMode ? <Text style={styles.timelineMeta}>Mode: {s.travelMode}</Text> : null}
                <Pressable onPress={() => removeRouteStopById(s.id)} style={styles.removeButton}><Text style={styles.removeButtonText}>Delete Stop</Text></Pressable>
              </View>
            ))}
          </>
        ) : null}

        {tab === "cruise" ? (
          <>
            <Text style={styles.sectionTitle}>Cruise</Text>
            {!trip ? <Text style={styles.muted}>Create trip first.</Text> : null}
            {trip ? (
              <>
                <Text style={styles.label}>Provider</Text><TextInput style={styles.input} value={cruiseForm.provider} onChangeText={(v) => setCruiseForm((p) => ({ ...p, provider: v }))} />
                <Text style={styles.label}>Ship Name</Text><TextInput style={styles.input} value={cruiseForm.shipName} onChangeText={(v) => setCruiseForm((p) => ({ ...p, shipName: v }))} />
                <Text style={styles.label}>Reservation ID</Text><TextInput style={styles.input} value={cruiseForm.reservationId} onChangeText={(v) => setCruiseForm((p) => ({ ...p, reservationId: v }))} />
                <Text style={styles.label}>Sail Date</Text><Pressable style={styles.inputButton} onPress={() => setDatePickerTarget("cruiseDate")}><Text style={styles.inputButtonText}>{cruiseForm.sailDate}</Text></Pressable>
                <Text style={styles.label}>Notes</Text><TextInput style={styles.input} value={cruiseForm.notes} onChangeText={(v) => setCruiseForm((p) => ({ ...p, notes: v }))} />
                <Pressable style={styles.primaryButton} onPress={addCruisePlanItem}><Text style={styles.primaryButtonText}>Add Cruise Plan</Text></Pressable>
              </>
            ) : null}
            {cruisePlans.map((c) => (
              <View key={c.id} style={styles.timelineCard}>
                <Text style={styles.timelineTitle}>{c.provider}</Text>
                {c.shipName ? <Text style={styles.timelineMeta}>Ship: {c.shipName}</Text> : null}
                {c.reservationId ? <Text style={styles.timelineMeta}>Reservation: {c.reservationId}</Text> : null}
                {c.sailDate ? <Text style={styles.timelineMeta}>Sail: {new Date(c.sailDate).toDateString()}</Text> : null}
                {c.notes ? <Text style={styles.timelineMeta}>{c.notes}</Text> : null}
                <Pressable onPress={() => removeCruisePlanById(c.id)} style={styles.removeButton}><Text style={styles.removeButtonText}>Delete Cruise</Text></Pressable>
              </View>
            ))}
          </>
        ) : null}

        {tab === "photos" ? (
          <>
            <Text style={styles.sectionTitle}>Photo Organizer (Future)</Text>
            <View style={styles.categoryCard}>
              <Text style={styles.timelineMeta}>Upcoming: automatic grouping by day/location, favorites, and shareable albums.</Text>
              <Text style={styles.timelineMeta}>Next step: connect device photo picker and trip-based folders.</Text>
            </View>
          </>
        ) : null}
      </ScrollView>

      <SelectionModal title="Select Trip Type" options={TRIP_TYPES} visible={tripTypeModalOpen} onClose={() => setTripTypeModalOpen(false)} onSelect={(v) => { setTripForm((p) => ({ ...p, tripType: v })); setTripTypeModalOpen(false); }} />
      <SelectionModal title="Select Traveler Profile" options={TRAVELER_PROFILES} visible={profileModalOpen} onClose={() => setProfileModalOpen(false)} onSelect={(v) => { setTripForm((p) => ({ ...p, travelerProfile: v })); setProfileModalOpen(false); }} />
      <CalendarModal visible={Boolean(datePickerTarget)} selectedDate={selectedDateForModal} onSelect={onDateSelect} onClose={() => setDatePickerTarget("")} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.mist, borderRadius: 20, overflow: "hidden" },
  hero: { backgroundColor: COLORS.white, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  heroTitle: { color: COLORS.ink, fontSize: 26, fontWeight: "700", letterSpacing: 0.2 },
  heroSubtitle: { color: COLORS.mutedInk, marginTop: 4, fontSize: 13 },
  tabRow: { flexDirection: "row", flexWrap: "wrap", backgroundColor: COLORS.white, paddingHorizontal: 10, paddingVertical: 8, gap: 8, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  tabButton: { borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12, alignItems: "center", backgroundColor: "#F4F8FC", borderWidth: 1, borderColor: COLORS.line },
  tabButtonActive: { backgroundColor: "#E7F6F8", borderColor: "#BEE6EC" },
  tabButtonText: { textTransform: "capitalize", color: COLORS.mutedInk, fontWeight: "600", fontSize: 12 },
  tabButtonTextActive: { color: COLORS.ink },
  content: { flex: 1 },
  contentInner: { padding: 14, gap: 10, paddingBottom: 40 },
  sectionTitle: { color: COLORS.ink, fontSize: 17, fontWeight: "700", marginTop: 8 },
  label: { color: COLORS.mutedInk, fontWeight: "600", marginTop: 4, fontSize: 12 },
  input: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderWidth: 1, borderRadius: 10, padding: 10, color: COLORS.ink },
  inputButton: { backgroundColor: COLORS.white, borderColor: COLORS.line, borderWidth: 1, borderRadius: 10, padding: 12 },
  inputButtonText: { color: COLORS.ink, fontWeight: "500" },
  primaryButton: { marginTop: 8, backgroundColor: COLORS.ink, borderRadius: 10, paddingVertical: 11, alignItems: "center" },
  primaryButtonText: { color: COLORS.white, fontWeight: "600" },
  categoryCard: { backgroundColor: COLORS.white, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: COLORS.line, marginTop: 6 },
  categoryTitle: { color: COLORS.ink, fontSize: 15, fontWeight: "700", marginBottom: 6 },
  checkRow: { paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 8 },
  checkToggleArea: { flex: 1 },
  checkText: { color: COLORS.ink, fontSize: 14 },
  checkTextDone: { color: "#9ca3af", textDecorationLine: "line-through" },
  addItemInput: { marginTop: 6, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 8, padding: 8 },
  smallButton: { marginTop: 6, backgroundColor: "#F2F7FC", borderWidth: 1, borderColor: COLORS.line, paddingVertical: 8, borderRadius: 8, alignItems: "center" },
  smallButtonText: { color: COLORS.ink, fontWeight: "600" },
  inlineActionsRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  itineraryActionButton: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F2F7FC",
    borderWidth: 1,
    borderColor: COLORS.line
  },
  itineraryActionButtonText: {
    color: COLORS.ink,
    fontWeight: "600",
    fontSize: 13
  },
  removeButton: { backgroundColor: "#FFF7F7", borderWidth: 1, borderColor: "#F5D1D1", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  removeButtonText: { color: "#BC4A4A", fontWeight: "600", fontSize: 12 },
  timelineCard: { backgroundColor: COLORS.white, borderRadius: 12, padding: 12, borderColor: COLORS.line, borderWidth: 1, marginTop: 6 },
  timelineTitle: { color: COLORS.ink, fontWeight: "700" },
  timelineMeta: { color: COLORS.mutedInk, marginTop: 2 },
  linkText: { color: COLORS.brightBlue, marginTop: 2, fontSize: 12 },
  outfitPhotoWrap: { marginTop: 8, gap: 4 },
  outfitPhoto: { width: "100%", height: 220, borderRadius: 10, backgroundColor: "#F2F7FC" },
  alertItem: { color: COLORS.mutedInk },
  muted: { color: COLORS.mutedInk },
  error: { color: "#b91c1c", fontWeight: "700" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: COLORS.white, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, maxHeight: "80%" },
  modalTitle: { fontSize: 18, fontWeight: "700", color: COLORS.ink, marginBottom: 8, textTransform: "capitalize" },
  modalOption: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  modalOptionText: { textTransform: "capitalize", color: COLORS.ink, fontWeight: "600" },
  modalClose: { alignSelf: "center", marginTop: 10 },
  modalCloseText: { color: COLORS.brightBlue, fontWeight: "700" },
  calendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  monthNavBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: "#F2F7FC", borderWidth: 1, borderColor: COLORS.line },
  monthNavText: { fontWeight: "700", color: COLORS.ink },
  weekHeader: { flexDirection: "row", marginBottom: 6 },
  weekHeaderText: { flex: 1, textAlign: "center", color: COLORS.mutedInk, fontWeight: "600", fontSize: 12 },
  calendarGrid: { gap: 4 },
  weekRow: { flexDirection: "row", gap: 4 },
  dayCell: { flex: 1, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  dayCellSelected: { backgroundColor: COLORS.turquoise },
  dayCellDisabled: { opacity: 0.35 },
  dayText: { color: COLORS.ink, fontWeight: "600" },
  dayTextSelected: { color: "#fff" },
  dayTextDisabled: { color: "#94a3b8" },
  inlineToggle: { marginTop: 8 }
});
