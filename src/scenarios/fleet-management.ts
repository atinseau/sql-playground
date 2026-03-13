/*
 * 🚛 Fleet Management
 *
 * A fleet management system for a logistics company that operates a mixed
 * fleet of sedans, vans, trucks, and SUVs. Drivers are assigned to vehicles
 * for trips between locations. Every fuel fill-up is logged with liters,
 * cost, and odometer reading. Maintenance events — from routine oil changes
 * to emergency repairs — are scheduled and tracked per vehicle.
 *
 * ## Schema
 *
 * VEHICLES — The fleet roster. Each vehicle has a unique plate number, make,
 *   model, manufacturing year, type classification, cumulative mileage, and
 *   a current operational status.
 *   id, plate_number (UNIQUE), make, model, year, vehicle_type, mileage, status
 *
 * DRIVERS — Company drivers. Each driver has a unique license number, contact
 *   phone, hire date, and an employment status.
 *   id, first_name, last_name, license_number (UNIQUE), phone, hire_date, status
 *
 * TRIPS — Individual trips made by a driver in a vehicle. A trip has start
 *   and end locations, timestamps, an optional distance (NULL until completed),
 *   and a lifecycle status.
 *   id, vehicle_id → vehicles, driver_id → drivers, start_location,
 *   end_location, start_time, end_time (nullable), distance_km (nullable), status
 *
 * FUEL_LOGS — Every fuel fill-up event. Tracks the vehicle, the driver who
 *   filled up, volume in liters, price per liter, computed total cost, the
 *   odometer reading at the time, and a timestamp.
 *   id, vehicle_id → vehicles, driver_id → drivers, liters, price_per_liter,
 *   total_cost, odometer_reading, filled_at
 *
 * MAINTENANCE — Scheduled and completed maintenance work on vehicles.
 *   Each record has a type (oil change, tire rotation, brake service,
 *   inspection, repair, or other), a free-text description, cost, scheduled
 *   date, optional completion date, and a status.
 *   id, vehicle_id → vehicles, type, description, cost, scheduled_at,
 *   completed_at (nullable), status
 *
 * ## Relations
 *
 *   vehicles ←── trips ──→ drivers
 *   vehicles ←── fuel_logs ──→ drivers
 *   vehicles ←── maintenance
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class FleetManagementScenario extends Scenario {
  readonly name = "fleet-management";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Tables ──────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plate_number TEXT NOT NULL UNIQUE,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      year INTEGER NOT NULL,
      vehicle_type TEXT NOT NULL CHECK(vehicle_type IN ('sedan','van','truck','suv')),
      mileage INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('available','in_use','maintenance','retired'))
    )`);

    sqlite.db.run(`CREATE TABLE drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      license_number TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      hire_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active','on_leave','terminated'))
    )`);

    sqlite.db.run(`CREATE TABLE trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
      driver_id INTEGER NOT NULL REFERENCES drivers(id),
      start_location TEXT NOT NULL,
      end_location TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      distance_km REAL,
      status TEXT NOT NULL CHECK(status IN ('planned','in_progress','completed','cancelled'))
    )`);

    sqlite.db.run(`CREATE TABLE fuel_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
      driver_id INTEGER NOT NULL REFERENCES drivers(id),
      liters REAL NOT NULL,
      price_per_liter REAL NOT NULL,
      total_cost REAL NOT NULL,
      odometer_reading INTEGER NOT NULL,
      filled_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE maintenance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
      type TEXT NOT NULL CHECK(type IN ('oil_change','tire_rotation','brake_service','inspection','repair','other')),
      description TEXT NOT NULL,
      cost REAL NOT NULL,
      scheduled_at TEXT NOT NULL,
      completed_at TEXT,
      status TEXT NOT NULL CHECK(status IN ('scheduled','in_progress','completed'))
    )`);

    // ── Seed vehicles (30) ─────────────────────────────────────────────

    const vehicleMakes: { [K in "sedan" | "van" | "truck" | "suv"]: string[] } = {
      sedan: ["Toyota Camry", "Honda Accord", "Ford Fusion", "Hyundai Sonata", "Nissan Altima"],
      van: ["Mercedes Sprinter", "Ford Transit", "Ram ProMaster", "Nissan NV200", "Chevrolet Express"],
      truck: ["Ford F-150", "Chevrolet Silverado", "Ram 1500", "Toyota Tundra", "GMC Sierra"],
      suv: ["Toyota RAV4", "Ford Explorer", "Chevrolet Tahoe", "Jeep Grand Cherokee", "Honda CR-V"],
    };
    const vehicleTypes = ["sedan", "van", "truck", "suv"] as const;
    const vehicleStatuses = ["available", "in_use", "maintenance", "retired"] as const;

    const insertVehicle = sqlite.db.prepare(
      "INSERT INTO vehicles (plate_number, make, model, year, vehicle_type, mileage, status) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    const usedPlates = new Set<string>();
    for (let i = 0; i < 30; i++) {
      let plate: string;
      do {
        plate =
          faker.string.alpha({ length: 3, casing: "upper" }) +
          "-" +
          faker.string.numeric(4);
      } while (usedPlates.has(plate));
      usedPlates.add(plate);

      const vType = faker.helpers.arrayElement(vehicleTypes);
      const candidates = vehicleMakes[vType];
      const fullName = faker.helpers.arrayElement(candidates);
      const spaceIdx = fullName.indexOf(" ");
      const make = fullName.slice(0, spaceIdx);
      const model = fullName.slice(spaceIdx + 1);

      // Mostly available/in_use, some in maintenance/retired
      const statusWeights = { available: 0.4, in_use: 0.35, maintenance: 0.15, retired: 0.1 };
      const status = faker.helpers.weightedArrayElement(
        vehicleStatuses.map((s) => ({ value: s, weight: statusWeights[s] }))
      );

      insertVehicle.run(
        plate,
        make,
        model,
        faker.number.int({ min: 2016, max: 2024 }),
        vType,
        faker.number.int({ min: 5000, max: 250000 }),
        status
      );
    }

    // ── Seed drivers (20) ──────────────────────────────────────────────

    const driverStatuses = ["active", "on_leave", "terminated"] as const;

    const insertDriver = sqlite.db.prepare(
      "INSERT INTO drivers (first_name, last_name, license_number, phone, hire_date, status) VALUES (?, ?, ?, ?, ?, ?)"
    );

    const usedLicenses = new Set<string>();
    for (let i = 0; i < 20; i++) {
      let license: string;
      do {
        license = faker.string.alpha({ length: 2, casing: "upper" }) + faker.string.numeric(8);
      } while (usedLicenses.has(license));
      usedLicenses.add(license);

      const statusWeights = { active: 0.7, on_leave: 0.2, terminated: 0.1 };
      const status = faker.helpers.weightedArrayElement(
        driverStatuses.map((s) => ({ value: s, weight: statusWeights[s] }))
      );

      const hireDate = faker.date.between({ from: "2018-01-01", to: "2024-06-01" }).toISOString().split("T")[0]!;
      insertDriver.run(
        faker.person.firstName(),
        faker.person.lastName(),
        license,
        faker.phone.number(),
        hireDate,
        status
      );
    }

    // ── Seed trips (300) ───────────────────────────────────────────────

    const tripStatuses = ["planned", "in_progress", "completed", "cancelled"] as const;
    const cities = [
      "Downtown Depot", "Airport Terminal", "North Warehouse", "South Distribution",
      "East Hub", "West Yard", "Central Office", "Port Authority",
      "Industrial Park", "Tech Campus", "Medical Center", "Convention Center",
      "Retail Plaza", "University District", "Suburban Station",
    ];

    const insertTrip = sqlite.db.prepare(
      "INSERT INTO trips (vehicle_id, driver_id, start_location, end_location, start_time, end_time, distance_km, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 300; i++) {
      const statusWeights = { planned: 0.1, in_progress: 0.05, completed: 0.75, cancelled: 0.1 };
      const status = faker.helpers.weightedArrayElement(
        tripStatuses.map((s) => ({ value: s, weight: statusWeights[s] }))
      );

      const startLoc = faker.helpers.arrayElement(cities);
      let endLoc: string;
      do {
        endLoc = faker.helpers.arrayElement(cities);
      } while (endLoc === startLoc);

      const startTime = faker.date.between({ from: "2024-01-01", to: "2025-06-01" });

      let endTime: string | null = null;
      let distanceKm: number | null = null;

      if (status === "completed") {
        const durationMs = faker.number.int({ min: 30 * 60 * 1000, max: 8 * 60 * 60 * 1000 });
        endTime = new Date(startTime.getTime() + durationMs).toISOString();
        distanceKm = parseFloat(faker.number.float({ min: 5, max: 600 }).toFixed(1));
      } else if (status === "in_progress") {
        // Still ongoing — no end time or distance
      }

      insertTrip.run(
        faker.number.int({ min: 1, max: 30 }),
        faker.number.int({ min: 1, max: 20 }),
        startLoc,
        endLoc,
        startTime.toISOString(),
        endTime,
        distanceKm,
        status
      );
    }

    // ── Seed fuel_logs (200) ───────────────────────────────────────────

    const insertFuelLog = sqlite.db.prepare(
      "INSERT INTO fuel_logs (vehicle_id, driver_id, liters, price_per_liter, total_cost, odometer_reading, filled_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 200; i++) {
      const liters = parseFloat(faker.number.float({ min: 15, max: 120 }).toFixed(2));
      const pricePerLiter = parseFloat(faker.number.float({ min: 1.2, max: 2.5 }).toFixed(2));
      const totalCost = parseFloat((liters * pricePerLiter).toFixed(2));

      insertFuelLog.run(
        faker.number.int({ min: 1, max: 30 }),
        faker.number.int({ min: 1, max: 20 }),
        liters,
        pricePerLiter,
        totalCost,
        faker.number.int({ min: 10000, max: 250000 }),
        faker.date.between({ from: "2024-01-01", to: "2025-06-01" }).toISOString()
      );
    }

    // ── Seed maintenance (80) ──────────────────────────────────────────

    const maintenanceTypes = [
      "oil_change",
      "tire_rotation",
      "brake_service",
      "inspection",
      "repair",
      "other",
    ] as const;

    const maintenanceDescriptions: { [K in typeof maintenanceTypes[number]]: string[] } = {
      oil_change: ["Synthetic oil change and filter replacement", "Routine 5000-km oil service", "Full synthetic oil flush"],
      tire_rotation: ["Four-tire rotation and balance", "Tire rotation with alignment check", "Seasonal tire swap and rotation"],
      brake_service: ["Front brake pad replacement", "Rear brake pad and rotor service", "Full brake system inspection and fluid flush"],
      inspection: ["Annual safety inspection", "DOT compliance inspection", "Pre-trip multi-point inspection"],
      repair: ["AC compressor replacement", "Transmission fluid leak repair", "Alternator replacement", "Suspension strut repair", "Exhaust system patch"],
      other: ["Full interior and exterior detailing", "Windshield replacement", "Battery replacement", "Headlight bulb replacement"],
    };

    type MaintenanceType = typeof maintenanceTypes[number];
    const maintenanceStatuses = ["scheduled", "in_progress", "completed"] as const;

    const insertMaintenance = sqlite.db.prepare(
      "INSERT INTO maintenance (vehicle_id, type, description, cost, scheduled_at, completed_at, status) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 80; i++) {
      const mType = faker.helpers.arrayElement(maintenanceTypes);
      const descriptions = maintenanceDescriptions[mType];
      const description = faker.helpers.arrayElement(descriptions);

      const statusWeights = { scheduled: 0.25, in_progress: 0.1, completed: 0.65 };
      const status = faker.helpers.weightedArrayElement(
        maintenanceStatuses.map((s) => ({ value: s, weight: statusWeights[s] }))
      );

      const scheduledAt = faker.date.between({ from: "2024-01-01", to: "2025-08-01" });

      let completedAt: string | null = null;
      if (status === "completed") {
        const delayMs = faker.number.int({ min: 0, max: 7 * 24 * 60 * 60 * 1000 });
        completedAt = new Date(scheduledAt.getTime() + delayMs).toISOString().split("T")[0]!;
      }

      // Cost ranges vary by type
      const costRanges: { [K in MaintenanceType]: { min: number; max: number } } = {
        oil_change: { min: 40, max: 120 },
        tire_rotation: { min: 30, max: 80 },
        brake_service: { min: 150, max: 600 },
        inspection: { min: 50, max: 200 },
        repair: { min: 100, max: 2500 },
        other: { min: 20, max: 500 },
      };
      const range = costRanges[mType];
      const cost = parseFloat(faker.number.float({ min: range.min, max: range.max }).toFixed(2));

      const scheduledDate = scheduledAt.toISOString().split("T")[0]!;
      insertMaintenance.run(
        faker.number.int({ min: 1, max: 30 }),
        mType,
        description,
        cost,
        scheduledDate,
        completedAt,
        status
      );
    }
  }
}

export default FleetManagementScenario;
