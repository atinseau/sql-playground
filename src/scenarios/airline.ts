/*
 * ✈️ Airline
 *
 * A realistic airline operations dataset covering airports, aircraft, flights,
 * passengers, and bookings. Flights connect 15 real-world international airports
 * with a fleet of 20 aircraft. Passengers book seats across economy, business,
 * and first class. Some flights experience delays, cancellations, or are still
 * in progress — making this a rich dataset for operational analysis.
 *
 * ## Schema
 *
 * AIRPORTS — 15 major international airports with their IATA codes.
 *   id, code (TEXT UNIQUE), name, city, country
 *
 * AIRCRAFT — The airline fleet. Each plane has a unique registration, a model
 *   type, a seat capacity, and belongs to an airline brand.
 *   id, registration (TEXT UNIQUE), model, capacity (INTEGER), airline (TEXT)
 *
 * FLIGHTS — Scheduled flights between two airports on a specific aircraft.
 *   Each flight has scheduled and actual departure/arrival times. The actual
 *   times may be NULL (not yet departed/arrived) or later than scheduled
 *   (delays). Status tracks the flight lifecycle.
 *   id, flight_number (TEXT), aircraft_id FK→aircraft,
 *   departure_airport_id FK→airports, arrival_airport_id FK→airports,
 *   scheduled_departure, scheduled_arrival,
 *   actual_departure (nullable), actual_arrival (nullable),
 *   status CHECK('scheduled','boarding','departed','arrived','cancelled','delayed')
 *
 * PASSENGERS — Travelers with unique email and passport number.
 *   id, first_name, last_name, email (TEXT UNIQUE),
 *   passport_number (TEXT UNIQUE), nationality
 *
 * BOOKINGS — A passenger's reservation on a specific flight. Includes seat
 *   assignment (may be NULL if not yet assigned), travel class, price paid,
 *   booking timestamp, and booking status.
 *   id, passenger_id FK→passengers, flight_id FK→flights,
 *   seat (TEXT nullable), class CHECK('economy','business','first'),
 *   price (REAL), booked_at, status CHECK('confirmed','cancelled','checked_in','boarded')
 *
 * ## Relations
 *
 *   airports ←── flights (departure_airport_id, arrival_airport_id)
 *   aircraft ←── flights
 *   passengers ←── bookings ──→ flights
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

// ---------------------------------------------------------------------------
// Real-world airport data
// ---------------------------------------------------------------------------

const AIRPORT_DATA: { code: string; name: string; city: string; country: string }[] = [
  { code: "JFK", name: "John F. Kennedy International Airport", city: "New York", country: "United States" },
  { code: "LAX", name: "Los Angeles International Airport", city: "Los Angeles", country: "United States" },
  { code: "CDG", name: "Charles de Gaulle Airport", city: "Paris", country: "France" },
  { code: "LHR", name: "Heathrow Airport", city: "London", country: "United Kingdom" },
  { code: "NRT", name: "Narita International Airport", city: "Tokyo", country: "Japan" },
  { code: "DXB", name: "Dubai International Airport", city: "Dubai", country: "United Arab Emirates" },
  { code: "SIN", name: "Singapore Changi Airport", city: "Singapore", country: "Singapore" },
  { code: "FRA", name: "Frankfurt Airport", city: "Frankfurt", country: "Germany" },
  { code: "ICN", name: "Incheon International Airport", city: "Seoul", country: "South Korea" },
  { code: "SYD", name: "Sydney Kingsford Smith Airport", city: "Sydney", country: "Australia" },
  { code: "GRU", name: "São Paulo–Guarulhos International Airport", city: "São Paulo", country: "Brazil" },
  { code: "YYZ", name: "Toronto Pearson International Airport", city: "Toronto", country: "Canada" },
  { code: "AMS", name: "Amsterdam Schiphol Airport", city: "Amsterdam", country: "Netherlands" },
  { code: "HKG", name: "Hong Kong International Airport", city: "Hong Kong", country: "China" },
  { code: "IST", name: "Istanbul Airport", city: "Istanbul", country: "Turkey" },
];

// ---------------------------------------------------------------------------
// Aircraft models with realistic capacities
// ---------------------------------------------------------------------------

const AIRCRAFT_MODELS: { model: string; capacity: number }[] = [
  { model: "Boeing 737-800", capacity: 189 },
  { model: "Boeing 777-300ER", capacity: 396 },
  { model: "Boeing 787-9", capacity: 290 },
  { model: "Airbus A320neo", capacity: 194 },
  { model: "Airbus A330-300", capacity: 300 },
  { model: "Airbus A350-900", capacity: 325 },
  { model: "Airbus A380-800", capacity: 555 },
  { model: "Boeing 767-300ER", capacity: 269 },
];

const AIRLINES = [
  "SkyWave Airlines",
  "Atlas Global Airways",
  "Horizon Pacific",
  "NorthStar Aviation",
  "Meridian Air",
];

class AirlineScenario extends Scenario {
  readonly name = "airline";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ------------------------------------------------------------------
    // CREATE TABLES
    // ------------------------------------------------------------------

    sqlite.db.run(`CREATE TABLE airports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      country TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE aircraft (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration TEXT NOT NULL UNIQUE,
      model TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      airline TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE flights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      flight_number TEXT NOT NULL,
      aircraft_id INTEGER NOT NULL REFERENCES aircraft(id),
      departure_airport_id INTEGER NOT NULL REFERENCES airports(id),
      arrival_airport_id INTEGER NOT NULL REFERENCES airports(id),
      scheduled_departure TEXT NOT NULL,
      scheduled_arrival TEXT NOT NULL,
      actual_departure TEXT,
      actual_arrival TEXT,
      status TEXT NOT NULL CHECK(status IN ('scheduled','boarding','departed','arrived','cancelled','delayed'))
    )`);

    sqlite.db.run(`CREATE TABLE passengers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passport_number TEXT NOT NULL UNIQUE,
      nationality TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      passenger_id INTEGER NOT NULL REFERENCES passengers(id),
      flight_id INTEGER NOT NULL REFERENCES flights(id),
      seat TEXT,
      class TEXT NOT NULL CHECK(class IN ('economy','business','first')),
      price REAL NOT NULL,
      booked_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('confirmed','cancelled','checked_in','boarded'))
    )`);

    // ------------------------------------------------------------------
    // SEED AIRPORTS — 15 real airports
    // ------------------------------------------------------------------

    const insertAirport = sqlite.db.prepare(
      "INSERT INTO airports (code, name, city, country) VALUES (?, ?, ?, ?)"
    );
    for (const ap of AIRPORT_DATA) {
      insertAirport.run(ap.code, ap.name, ap.city, ap.country);
    }

    // ------------------------------------------------------------------
    // SEED AIRCRAFT — 20 planes
    // ------------------------------------------------------------------

    const insertAircraft = sqlite.db.prepare(
      "INSERT INTO aircraft (registration, model, capacity, airline) VALUES (?, ?, ?, ?)"
    );
    const usedRegistrations = new Set<string>();
    for (let i = 0; i < 20; i++) {
      let reg: string;
      do {
        const prefix = faker.helpers.arrayElement(["N", "G", "F", "D", "JA", "A6", "9V", "HL", "VH", "C"]);
        const suffix = faker.string.alphanumeric({ length: 4, casing: "upper" });
        reg = `${prefix}-${suffix}`;
      } while (usedRegistrations.has(reg));
      usedRegistrations.add(reg);

      const modelInfo = faker.helpers.arrayElement(AIRCRAFT_MODELS);
      insertAircraft.run(
        reg,
        modelInfo.model,
        modelInfo.capacity,
        faker.helpers.arrayElement(AIRLINES)
      );
    }

    // ------------------------------------------------------------------
    // SEED FLIGHTS — 100 flights over a 30-day window
    // Status distribution: ~60% arrived, ~15% scheduled, ~10% departed,
    // ~5% boarding, ~5% delayed, ~5% cancelled.
    // Delayed/arrived flights get actual times; cancelled flights do not.
    // ------------------------------------------------------------------

    const insertFlight = sqlite.db.prepare(
      `INSERT INTO flights (flight_number, aircraft_id, departure_airport_id, arrival_airport_id,
        scheduled_departure, scheduled_arrival, actual_departure, actual_arrival, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Pre-fetch aircraft capacities for later use in bookings
    const aircraftRows = sqlite.db.prepare("SELECT id, capacity FROM aircraft").all() as {
      id: number;
      capacity: number;
    }[];
    const aircraftCapacity = new Map<number, number>();
    for (const row of aircraftRows) {
      aircraftCapacity.set(row.id, row.capacity);
    }

    const flightStatuses: string[] = [];
    // Build a weighted status pool
    const statusPool: string[] = [
      ...Array(60).fill("arrived"),
      ...Array(15).fill("scheduled"),
      ...Array(10).fill("departed"),
      ...Array(5).fill("boarding"),
      ...Array(5).fill("delayed"),
      ...Array(5).fill("cancelled"),
    ];

    const flightAircraftIds: number[] = [];

    for (let i = 0; i < 100; i++) {
      // Generate a flight number like "SW1234"
      const airlinePrefix = faker.helpers.arrayElement(["SW", "AG", "HP", "NS", "MA"]);
      const flightNum = `${airlinePrefix}${faker.number.int({ min: 100, max: 9999 })}`;

      const aircraftId = faker.number.int({ min: 1, max: 20 });
      flightAircraftIds.push(aircraftId);

      // Pick two different airports
      let depId = faker.number.int({ min: 1, max: 15 });
      let arrId: number;
      do {
        arrId = faker.number.int({ min: 1, max: 15 });
      } while (arrId === depId);

      // Scheduled departure: random time in a 30-day window
      const scheduledDep = faker.date.between({
        from: "2025-01-01T06:00:00",
        to: "2025-01-30T22:00:00",
      });

      // Flight duration: 1 to 14 hours depending on "distance" (simulated)
      const durationHours = faker.number.float({ min: 1, max: 14, fractionDigits: 1 });
      const scheduledArr = new Date(scheduledDep.getTime() + durationHours * 60 * 60 * 1000);

      const status = faker.helpers.arrayElement(statusPool);
      flightStatuses.push(status);

      let actualDep: string | null = null;
      let actualArr: string | null = null;

      if (status === "arrived") {
        // Most arrive on time or with small delays; some have significant delays
        const delayMinutes = faker.helpers.weightedArrayElement([
          { value: 0, weight: 40 },
          { value: faker.number.int({ min: 5, max: 30 }), weight: 30 },
          { value: faker.number.int({ min: 31, max: 90 }), weight: 15 },
          { value: faker.number.int({ min: 91, max: 240 }), weight: 10 },
          { value: faker.number.int({ min: 241, max: 480 }), weight: 5 },
        ]);
        const actualDepDate = new Date(scheduledDep.getTime() + delayMinutes * 60 * 1000);
        const actualArrDate = new Date(scheduledArr.getTime() + delayMinutes * 60 * 1000);
        actualDep = actualDepDate.toISOString().replace("T", " ").slice(0, 19);
        actualArr = actualArrDate.toISOString().replace("T", " ").slice(0, 19);
      } else if (status === "departed" || status === "delayed") {
        // Departed but not yet arrived
        const delayMinutes = status === "delayed"
          ? faker.number.int({ min: 60, max: 300 })
          : faker.number.int({ min: 0, max: 20 });
        const actualDepDate = new Date(scheduledDep.getTime() + delayMinutes * 60 * 1000);
        actualDep = actualDepDate.toISOString().replace("T", " ").slice(0, 19);
        // actual_arrival stays NULL — still in the air
      }
      // 'scheduled', 'boarding', 'cancelled' → both actual times are NULL

      const schedDepStr = scheduledDep.toISOString().replace("T", " ").slice(0, 19);
      const schedArrStr = scheduledArr.toISOString().replace("T", " ").slice(0, 19);

      insertFlight.run(
        flightNum,
        aircraftId,
        depId,
        arrId,
        schedDepStr,
        schedArrStr,
        actualDep,
        actualArr,
        status
      );
    }

    // ------------------------------------------------------------------
    // SEED PASSENGERS — 200 passengers
    // ------------------------------------------------------------------

    const insertPassenger = sqlite.db.prepare(
      "INSERT INTO passengers (first_name, last_name, email, passport_number, nationality) VALUES (?, ?, ?, ?, ?)"
    );
    const usedEmails = new Set<string>();
    const usedPassports = new Set<string>();

    for (let i = 0; i < 200; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();

      // Ensure unique email
      let email: string;
      do {
        email = faker.internet.email({ firstName, lastName }).toLowerCase();
      } while (usedEmails.has(email));
      usedEmails.add(email);

      // Ensure unique passport number
      let passport: string;
      do {
        passport = faker.string.alphanumeric({ length: 9, casing: "upper" });
      } while (usedPassports.has(passport));
      usedPassports.add(passport);

      const nationality = faker.location.country();
      insertPassenger.run(firstName, lastName, email, passport, nationality);
    }

    // ------------------------------------------------------------------
    // SEED BOOKINGS — 500 bookings
    // Booking status correlates with flight status:
    //   arrived flights → mostly 'boarded'
    //   scheduled/boarding → mostly 'confirmed' or 'checked_in'
    //   cancelled flights → mix of 'cancelled' and 'confirmed'
    // Seat assignments: assigned for checked_in/boarded, sometimes NULL for confirmed
    // ------------------------------------------------------------------

    const insertBooking = sqlite.db.prepare(
      `INSERT INTO bookings (passenger_id, flight_id, seat, class, price, booked_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    const travelClasses = ["economy", "business", "first"] as const;
    const classWeights = [
      { value: "economy" as const, weight: 70 },
      { value: "business" as const, weight: 22 },
      { value: "first" as const, weight: 8 },
    ];

    // Price ranges by class
    const priceRanges: Record<string, { min: number; max: number }> = {
      economy: { min: 150, max: 800 },
      business: { min: 800, max: 3500 },
      first: { min: 3000, max: 12000 },
    };

    // Seat row/letter generation
    const seatLetters = ["A", "B", "C", "D", "E", "F"];

    for (let i = 0; i < 500; i++) {
      const passengerId = faker.number.int({ min: 1, max: 200 });
      const flightId = faker.number.int({ min: 1, max: 100 });
      const flightStatus = flightStatuses[flightId - 1]!;

      const travelClass = faker.helpers.weightedArrayElement(classWeights);
      const range = priceRanges[travelClass]!;
      const price = Math.round(faker.number.float({ min: range.min, max: range.max, fractionDigits: 2 }) * 100) / 100;

      // Determine booking status based on flight status
      let bookingStatus: string;
      if (flightStatus === "arrived") {
        bookingStatus = faker.helpers.weightedArrayElement([
          { value: "boarded", weight: 80 },
          { value: "cancelled", weight: 10 },
          { value: "checked_in", weight: 10 },
        ]);
      } else if (flightStatus === "cancelled") {
        bookingStatus = faker.helpers.weightedArrayElement([
          { value: "cancelled", weight: 60 },
          { value: "confirmed", weight: 40 },
        ]);
      } else if (flightStatus === "boarding") {
        bookingStatus = faker.helpers.weightedArrayElement([
          { value: "boarded", weight: 40 },
          { value: "checked_in", weight: 40 },
          { value: "confirmed", weight: 15 },
          { value: "cancelled", weight: 5 },
        ]);
      } else if (flightStatus === "departed") {
        bookingStatus = faker.helpers.weightedArrayElement([
          { value: "boarded", weight: 85 },
          { value: "cancelled", weight: 10 },
          { value: "checked_in", weight: 5 },
        ]);
      } else {
        // scheduled or delayed
        bookingStatus = faker.helpers.weightedArrayElement([
          { value: "confirmed", weight: 60 },
          { value: "checked_in", weight: 20 },
          { value: "cancelled", weight: 20 },
        ]);
      }

      // Seat assignment: assigned for boarded/checked_in, sometimes for confirmed
      let seat: string | null = null;
      if (bookingStatus === "boarded" || bookingStatus === "checked_in") {
        const row = faker.number.int({ min: 1, max: 45 });
        seat = `${row}${faker.helpers.arrayElement(seatLetters)}`;
      } else if (bookingStatus === "confirmed" && faker.number.float({ min: 0, max: 1 }) > 0.6) {
        const row = faker.number.int({ min: 1, max: 45 });
        seat = `${row}${faker.helpers.arrayElement(seatLetters)}`;
      }

      // Booking was made 1–90 days before the scheduled departure
      const flightDepRow = sqlite.db.prepare(
        "SELECT scheduled_departure FROM flights WHERE id = ?"
      ).get(flightId) as { scheduled_departure: string } | null;

      let bookedAt: string;
      if (flightDepRow) {
        const depDate = new Date(flightDepRow.scheduled_departure);
        const daysBeforeFlight = faker.number.int({ min: 1, max: 90 });
        const bookDate = new Date(depDate.getTime() - daysBeforeFlight * 24 * 60 * 60 * 1000);
        bookedAt = bookDate.toISOString().replace("T", " ").slice(0, 19);
      } else {
        bookedAt = faker.date.between({ from: "2024-10-01", to: "2025-01-01" })
          .toISOString().replace("T", " ").slice(0, 19);
      }

      insertBooking.run(passengerId, flightId, seat, travelClass, price, bookedAt, bookingStatus);
    }
  }
}

export default AirlineScenario;
