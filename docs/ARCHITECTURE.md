# Suggested Architecture

## Stack (Current Scaffold)
- Frontend: React Native (Expo)
- Backend: Node.js + Express
- Database: SQLite (local dev) + Prisma ORM
- Production-ready DB path: PostgreSQL + Prisma ORM

## Services
- `trip-service`: trips, itinerary, outfits
- `packing-service`: checklist logic and packing suggestions
- `weather-service`: forecast sync + weather-triggered alerts
- `discovery-service`: POIs and route assistance (planned)
- `transport-service`: flights and fare monitoring (planned)
- `integration-service`: cruise and partner integrations (planned)

## Initial API Surface (Implemented)
- `POST /trips`
- `GET /trips/:id`
- `POST /trips/:id/itinerary-items`
- `POST /trips/:id/packing-list/generate`
- `GET /trips/:id/packing-list`
- `PATCH /trips/:id/packing-list/items/:itemId`
- `GET /trips/:id/weather`
- `POST /trips/:id/outfits`

## Prisma Models (Implemented)
- `Trip`
- `ItineraryItem`
- `PackingList`
- `PackingItem`
- `Outfit`

## Notification Rules (Current Examples)
- If precipitation probability > 60% on any trip day -> umbrella alert
- If min temp < 10 C -> warm-layer alert
- If max temp > 32 C -> heat/sun protection alert
