/*
 * 🚇 City Transport
 *
 * A city public-transport network comprising bus, metro, and tram lines.
 * Each line serves an ordered sequence of stops. Schedules define when a
 * line is supposed to pass through a given stop in a given direction on
 * a given day type. Passages record the actual observed time, the delay
 * in minutes, and the date. Incidents (delays, breakdowns, accidents,
 * strikes, and maintenance events) are logged per line with severity and
 * optional resolution timestamps.
 *
 * ## Schema
 *
 * LINES — The transport lines operated by the city. Each line has a unique
 *   name, a transport type (bus, metro, or tram), a display color, and a
 *   precomputed total number of stops it serves.
 *   id, name (UNIQUE), type, color, total_stops
 *
 * STOPS — Physical stops/stations in the network. Each stop has a human-
 *   readable name, GPS coordinates, and a fare zone number.
 *   id, name, latitude, longitude, zone
 *
 * LINE_STOPS — Many-to-many join between lines and the stops they serve,
 *   with an ordinal position along the line. The composite primary key
 *   ensures a stop appears at most once per line.
 *   line_id → lines, stop_id → stops, position
 *   PRIMARY KEY (line_id, stop_id)
 *
 * SCHEDULES — Planned timetable entries. Each row says "line L is supposed
 *   to pass stop S in direction D at time T on day-type DT." Times are
 *   stored as HH:MM strings.
 *   id, line_id → lines, stop_id → stops, direction, scheduled_time, day_type
 *
 * PASSAGES — Observed passages corresponding to schedule entries. Records
 *   the actual time the vehicle passed, the delay in whole minutes (negative
 *   means early), and the calendar date.
 *   id, schedule_id → schedules, actual_time, delay_minutes, passage_date
 *
 * INCIDENTS — Disruption events affecting a line. Each incident has a type,
 *   a free-text description, start and optional resolution timestamps, and
 *   a severity level.
 *   id, line_id → lines, type, description, started_at, resolved_at (nullable),
 *   severity
 *
 * ## Relations
 *
 *   lines ←── line_stops ──→ stops
 *   lines ←── schedules ──→ stops
 *   schedules ←── passages
 *   lines ←── incidents
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class CityTransportScenario extends Scenario {
  readonly name = "city-transport";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Tables ──────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK(type IN ('bus','metro','tram')),
      color TEXT NOT NULL,
      total_stops INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE stops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      zone INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE line_stops (
      line_id INTEGER NOT NULL REFERENCES lines(id),
      stop_id INTEGER NOT NULL REFERENCES stops(id),
      position INTEGER NOT NULL,
      PRIMARY KEY (line_id, stop_id)
    )`);

    sqlite.db.run(`CREATE TABLE schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      line_id INTEGER NOT NULL REFERENCES lines(id),
      stop_id INTEGER NOT NULL REFERENCES stops(id),
      direction TEXT NOT NULL CHECK(direction IN ('outbound','inbound')),
      scheduled_time TEXT NOT NULL,
      day_type TEXT NOT NULL CHECK(day_type IN ('weekday','saturday','sunday'))
    )`);

    sqlite.db.run(`CREATE TABLE passages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      schedule_id INTEGER NOT NULL REFERENCES schedules(id),
      actual_time TEXT NOT NULL,
      delay_minutes INTEGER NOT NULL,
      passage_date TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      line_id INTEGER NOT NULL REFERENCES lines(id),
      type TEXT NOT NULL CHECK(type IN ('delay','breakdown','accident','strike','maintenance')),
      description TEXT NOT NULL,
      started_at TEXT NOT NULL,
      resolved_at TEXT,
      severity TEXT NOT NULL CHECK(severity IN ('low','medium','high'))
    )`);

    // ── Seed lines (12) ────────────────────────────────────────────────

    const lineDefinitions: { name: string; type: "bus" | "metro" | "tram"; color: string }[] = [
      { name: "M1", type: "metro", color: "#E3342F" },
      { name: "M2", type: "metro", color: "#3490DC" },
      { name: "M3", type: "metro", color: "#38C172" },
      { name: "T1", type: "tram", color: "#F6993F" },
      { name: "T2", type: "tram", color: "#9561E2" },
      { name: "B10", type: "bus", color: "#FFED4A" },
      { name: "B21", type: "bus", color: "#4DC0B5" },
      { name: "B33", type: "bus", color: "#F66D9B" },
      { name: "B44", type: "bus", color: "#6CB2EB" },
      { name: "B55", type: "bus", color: "#E3342F" },
      { name: "B62", type: "bus", color: "#8795A1" },
      { name: "B78", type: "bus", color: "#97CC04" },
    ];

    // We'll update total_stops after seeding line_stops
    const insertLine = sqlite.db.prepare(
      "INSERT INTO lines (name, type, color, total_stops) VALUES (?, ?, ?, 0)"
    );

    for (const line of lineDefinitions) {
      insertLine.run(line.name, line.type, line.color);
    }

    // ── Seed stops (50) ────────────────────────────────────────────────

    const stopNames = [
      "Central Station", "City Hall", "Market Square", "University",
      "Hospital", "Airport", "Stadium", "Old Town", "River Bridge",
      "North Gate", "South Terminal", "East Park", "West Plaza",
      "Museum District", "Opera House", "Botanical Garden", "Tech Campus",
      "Convention Center", "Harbour", "Lake View", "Hill Top",
      "Valley Road", "Sunrise Boulevard", "Sunset Avenue", "Elm Street",
      "Oak Park", "Pine Grove", "Maple Lane", "Cedar Heights",
      "Birch Court", "Industrial Zone", "Commerce District", "Arts Quarter",
      "Science Park", "Sports Complex", "Residential North", "Residential South",
      "Shopping Mall", "Cinema Square", "Library Corner", "Cathedral",
      "Fountain Plaza", "Clock Tower", "Grand Avenue", "Liberty Park",
      "Harbour View", "Lighthouse Point", "Ferry Terminal", "Rail Yard",
      "Depot Central",
    ];

    // City center roughly at 48.85 lat, 2.35 lon (Paris-like coordinates)
    const insertStop = sqlite.db.prepare(
      "INSERT INTO stops (name, latitude, longitude, zone) VALUES (?, ?, ?, ?)"
    );

    for (let i = 0; i < 50; i++) {
      const lat = parseFloat((48.82 + faker.number.float({ min: 0, max: 0.08, fractionDigits: 6 })).toFixed(6));
      const lon = parseFloat((2.28 + faker.number.float({ min: 0, max: 0.12, fractionDigits: 6 })).toFixed(6));
      // Zone 1 for central stops, up to zone 4 for outer stops
      const distFromCenter = Math.sqrt((lat - 48.86) ** 2 + (lon - 2.34) ** 2);
      const zone = distFromCenter < 0.015 ? 1 : distFromCenter < 0.03 ? 2 : distFromCenter < 0.045 ? 3 : 4;
      insertStop.run(stopNames[i]!, lat, lon, zone);
    }

    // ── Seed line_stops (120) ──────────────────────────────────────────

    const insertLineStop = sqlite.db.prepare(
      "INSERT INTO line_stops (line_id, stop_id, position) VALUES (?, ?, ?)"
    );

    // Track which (line_id, stop_id) pairs are used to avoid PK conflicts
    const usedLineStops = new Set<string>();
    // Track stops per line so we can update total_stops later
    const stopsPerLine: Map<number, number[]> = new Map();

    // Distribute ~10 stops per line on average (120 total / 12 lines)
    const stopsPerLineTarget = [12, 11, 13, 10, 9, 10, 10, 8, 10, 9, 10, 8];
    let totalLineStops = 0;

    for (let lineId = 1; lineId <= 12; lineId++) {
      const target = stopsPerLineTarget[lineId - 1]!;
      const availableStops = faker.helpers.shuffle(
        Array.from({ length: 50 }, (_, i) => i + 1)
      );
      const selectedStops: number[] = [];

      for (const stopId of availableStops) {
        if (selectedStops.length >= target) break;
        const key = `${lineId}-${stopId}`;
        if (!usedLineStops.has(key)) {
          usedLineStops.add(key);
          selectedStops.push(stopId);
        }
      }

      // Sort selected stops to give a logical position ordering
      selectedStops.sort((a, b) => a - b);

      for (let pos = 0; pos < selectedStops.length; pos++) {
        insertLineStop.run(lineId, selectedStops[pos]!, pos + 1);
        totalLineStops++;
      }

      stopsPerLine.set(lineId, selectedStops);
    }

    // Update total_stops for each line
    const updateTotalStops = sqlite.db.prepare("UPDATE lines SET total_stops = ? WHERE id = ?");
    for (const [lineId, stops] of stopsPerLine) {
      updateTotalStops.run(stops.length, lineId);
    }

    // ── Seed schedules (500) ───────────────────────────────────────────

    const directions = ["outbound", "inbound"] as const;
    const dayTypes = ["weekday", "saturday", "sunday"] as const;

    const insertSchedule = sqlite.db.prepare(
      "INSERT INTO schedules (line_id, stop_id, direction, scheduled_time, day_type) VALUES (?, ?, ?, ?, ?)"
    );

    // Generate schedules spread across lines/stops/directions/day types
    for (let i = 0; i < 500; i++) {
      const lineId = faker.number.int({ min: 1, max: 12 });
      const lineStops = stopsPerLine.get(lineId)!;
      const stopId = faker.helpers.arrayElement(lineStops);
      const direction = faker.helpers.arrayElement(directions);

      // Generate a realistic scheduled time between 05:00 and 23:59
      const hour = faker.number.int({ min: 5, max: 23 });
      const minute = faker.helpers.arrayElement([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
      const scheduledTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

      // Weight towards weekday since there are more weekday schedules
      const dayType = faker.helpers.weightedArrayElement([
        { value: "weekday" as const, weight: 0.6 },
        { value: "saturday" as const, weight: 0.25 },
        { value: "sunday" as const, weight: 0.15 },
      ]);

      insertSchedule.run(lineId, stopId, direction, scheduledTime, dayType);
    }

    // ── Seed passages (2000) ───────────────────────────────────────────

    const insertPassage = sqlite.db.prepare(
      "INSERT INTO passages (schedule_id, actual_time, delay_minutes, passage_date) VALUES (?, ?, ?, ?)"
    );

    for (let i = 0; i < 2000; i++) {
      const scheduleId = faker.number.int({ min: 1, max: 500 });

      // Retrieve the scheduled time to compute a realistic actual time
      const schedule = sqlite.db.prepare("SELECT scheduled_time FROM schedules WHERE id = ?").get(scheduleId) as { scheduled_time: string } | undefined;

      let scheduledTime = schedule?.scheduled_time ?? "08:00";
      const [hStr, mStr] = scheduledTime.split(":");
      let scheduledHour = parseInt(hStr!, 10);
      let scheduledMinute = parseInt(mStr!, 10);

      // Delay: mostly small, sometimes large. Negative = early.
      // Weighted towards small positive delays
      const delayMinutes = faker.helpers.weightedArrayElement([
        { value: faker.number.int({ min: -3, max: -1 }), weight: 0.1 },   // early
        { value: 0, weight: 0.25 },                                         // on time
        { value: faker.number.int({ min: 1, max: 3 }), weight: 0.3 },     // slightly late
        { value: faker.number.int({ min: 4, max: 8 }), weight: 0.2 },     // moderately late
        { value: faker.number.int({ min: 9, max: 20 }), weight: 0.1 },    // very late
        { value: faker.number.int({ min: 21, max: 45 }), weight: 0.05 },  // severely late
      ]);

      // Compute actual time
      let actualMinute = scheduledMinute + delayMinutes;
      let actualHour = scheduledHour;
      if (actualMinute >= 60) {
        actualHour += Math.floor(actualMinute / 60);
        actualMinute = actualMinute % 60;
      } else if (actualMinute < 0) {
        actualHour -= 1;
        actualMinute += 60;
      }
      // Clamp to valid range
      actualHour = Math.max(0, Math.min(23, actualHour));
      actualMinute = Math.max(0, Math.min(59, actualMinute));
      const actualTime = `${String(actualHour).padStart(2, "0")}:${String(actualMinute).padStart(2, "0")}`;

      // Passage dates spread over the last 3 months
      const passageDate = faker.date
        .between({ from: "2024-09-01", to: "2024-11-30" })
        .toISOString()
        .split("T")[0]!;

      insertPassage.run(scheduleId, actualTime, delayMinutes, passageDate);
    }

    // ── Seed incidents (60) ────────────────────────────────────────────

    const incidentTypes = ["delay", "breakdown", "accident", "strike", "maintenance"] as const;
    const severities = ["low", "medium", "high"] as const;

    const incidentDescriptions: Record<typeof incidentTypes[number], string[]> = {
      delay: [
        "Signal failure causing delays on the line",
        "Heavy traffic congestion affecting schedule",
        "Passenger emergency causing temporary hold",
        "Door malfunction at station, trains held",
        "Weather-related speed restrictions in effect",
        "Overcrowding at peak hours causing delays",
      ],
      breakdown: [
        "Vehicle engine failure, replacement dispatched",
        "Electrical fault on rolling stock",
        "Brake system malfunction, vehicle withdrawn",
        "Air conditioning failure during heatwave",
        "Pantograph damage on overhead line contact",
      ],
      accident: [
        "Collision with private vehicle at intersection",
        "Pedestrian incident near stop, service diverted",
        "Minor derailment at depot, no injuries",
        "Vehicle slid on wet tracks, precautionary stop",
      ],
      strike: [
        "Partial driver strike, reduced service",
        "24-hour general transport strike",
        "Wildcat strike by maintenance workers",
        "Work-to-rule action reducing frequency",
      ],
      maintenance: [
        "Scheduled track renewal works overnight",
        "Platform renovation, stop temporarily closed",
        "Overhead wire replacement in progress",
        "Signal upgrade works, single-track operation",
        "Deep cleaning and disinfection of vehicles",
        "Rail grinding operations between stations",
      ],
    };

    const insertIncident = sqlite.db.prepare(
      "INSERT INTO incidents (line_id, type, description, started_at, resolved_at, severity) VALUES (?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 60; i++) {
      const lineId = faker.number.int({ min: 1, max: 12 });
      const incidentType = faker.helpers.weightedArrayElement([
        { value: "delay" as const, weight: 0.35 },
        { value: "breakdown" as const, weight: 0.2 },
        { value: "accident" as const, weight: 0.1 },
        { value: "strike" as const, weight: 0.1 },
        { value: "maintenance" as const, weight: 0.25 },
      ]);

      const description = faker.helpers.arrayElement(incidentDescriptions[incidentType]);

      const severity = faker.helpers.weightedArrayElement([
        { value: "low" as const, weight: 0.3 },
        { value: "medium" as const, weight: 0.45 },
        { value: "high" as const, weight: 0.25 },
      ]);

      const startedAt = faker.date
        .between({ from: "2024-09-01", to: "2024-11-30" })
        .toISOString()
        .replace("T", " ")
        .slice(0, 19);

      // ~80% of incidents are resolved, ~20% still open
      let resolvedAt: string | null = null;
      if (faker.number.float({ min: 0, max: 1 }) < 0.8) {
        const startDate = new Date(startedAt);
        // Resolution between 30 minutes and 3 days later
        const resolutionMs = faker.number.int({ min: 30 * 60 * 1000, max: 3 * 24 * 60 * 60 * 1000 });
        const resolvedDate = new Date(startDate.getTime() + resolutionMs);
        resolvedAt = resolvedDate.toISOString().replace("T", " ").slice(0, 19);
      }

      insertIncident.run(lineId, incidentType, description, startedAt, resolvedAt, severity);
    }
  }
}

export default CityTransportScenario;
