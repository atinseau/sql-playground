/*
 * 🏋️ Fitness Tracker
 *
 * A personal fitness tracking platform where users log workouts, set goals,
 * and track body metrics over time. Forty users engage in a variety of
 * activities — from running and cycling to yoga and weightlifting — logging
 * 1 000 workouts spread across the last six months. Users set goals for
 * weekly or monthly targets and periodically record body measurements.
 *
 * ## Schema
 *
 * USERS — The 40 registered users on the platform.
 *   id, username (TEXT UNIQUE), email (TEXT UNIQUE), date_of_birth (TEXT),
 *   height_cm (INTEGER), weight_kg (REAL), joined_at (TEXT)
 *
 * ACTIVITY_TYPES — 15 predefined activity types, each categorised and with an
 *   estimated calorie-burn rate.
 *   id, name (TEXT UNIQUE), category CHECK('cardio','strength','flexibility','sports'),
 *   calories_per_minute (REAL)
 *
 * WORKOUTS — 1 000 individual workout sessions recorded by users over 6 months.
 *   id, user_id FK→users, activity_type_id FK→activity_types, started_at (TEXT),
 *   duration_minutes (INTEGER), calories_burned (INTEGER),
 *   distance_km (REAL nullable — only for distance-based activities),
 *   avg_heart_rate (INTEGER nullable), notes (TEXT nullable)
 *
 * GOALS — 120 user-defined fitness goals with date ranges and completion status.
 *   id, user_id FK→users,
 *   goal_type CHECK('weekly_workouts','weekly_calories','weekly_distance','monthly_workouts'),
 *   target_value (REAL), start_date (TEXT), end_date (TEXT),
 *   status CHECK('active','completed','failed','abandoned')
 *
 * BODY_METRICS — 400 periodic body-composition snapshots recorded by users.
 *   id, user_id FK→users, recorded_at (TEXT), weight_kg (REAL),
 *   body_fat_percent (REAL nullable), resting_heart_rate (INTEGER nullable)
 *
 * ## Relations
 *
 *   users ←── workouts ──→ activity_types
 *   users ←── goals
 *   users ←── body_metrics
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class FitnessTrackerScenario extends Scenario {
  readonly name = "fitness-tracker";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Create tables ──────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      date_of_birth TEXT NOT NULL,
      height_cm INTEGER NOT NULL,
      weight_kg REAL NOT NULL,
      joined_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE activity_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL CHECK(category IN ('cardio','strength','flexibility','sports')),
      calories_per_minute REAL NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE workouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      activity_type_id INTEGER NOT NULL REFERENCES activity_types(id),
      started_at TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      calories_burned INTEGER NOT NULL,
      distance_km REAL,
      avg_heart_rate INTEGER,
      notes TEXT
    )`);

    sqlite.db.run(`CREATE TABLE goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      goal_type TEXT NOT NULL CHECK(goal_type IN ('weekly_workouts','weekly_calories','weekly_distance','monthly_workouts')),
      target_value REAL NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active','completed','failed','abandoned'))
    )`);

    sqlite.db.run(`CREATE TABLE body_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      recorded_at TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      body_fat_percent REAL,
      resting_heart_rate INTEGER
    )`);

    // ── Seed activity types ────────────────────────────────────────

    const activities: { name: string; category: string; calories_per_minute: number }[] = [
      { name: "Running", category: "cardio", calories_per_minute: 11.5 },
      { name: "Cycling", category: "cardio", calories_per_minute: 9.0 },
      { name: "Swimming", category: "cardio", calories_per_minute: 10.0 },
      { name: "Walking", category: "cardio", calories_per_minute: 4.5 },
      { name: "Jump Rope", category: "cardio", calories_per_minute: 12.0 },
      { name: "Rowing", category: "cardio", calories_per_minute: 8.5 },
      { name: "Weightlifting", category: "strength", calories_per_minute: 6.0 },
      { name: "Bodyweight Training", category: "strength", calories_per_minute: 7.0 },
      { name: "Kettlebell", category: "strength", calories_per_minute: 9.0 },
      { name: "Yoga", category: "flexibility", calories_per_minute: 3.5 },
      { name: "Pilates", category: "flexibility", calories_per_minute: 4.0 },
      { name: "Stretching", category: "flexibility", calories_per_minute: 2.5 },
      { name: "Basketball", category: "sports", calories_per_minute: 8.0 },
      { name: "Tennis", category: "sports", calories_per_minute: 7.5 },
      { name: "Soccer", category: "sports", calories_per_minute: 9.5 },
    ];

    const insertActivity = sqlite.db.prepare(
      `INSERT INTO activity_types (name, category, calories_per_minute) VALUES (?, ?, ?)`
    );
    for (const a of activities) {
      insertActivity.run(a.name, a.category, a.calories_per_minute);
    }

    // Activities that have a meaningful distance component
    const distanceActivityNames = new Set([
      "Running", "Cycling", "Swimming", "Walking", "Rowing",
    ]);
    const distanceActivityIds = new Set<number>();
    for (const a of activities) {
      if (distanceActivityNames.has(a.name)) {
        const row = sqlite.db
          .query(`SELECT id FROM activity_types WHERE name = ?`)
          .get(a.name) as { id: number };
        distanceActivityIds.add(row.id);
      }
    }

    // ── Seed users ─────────────────────────────────────────────────

    const insertUser = sqlite.db.prepare(
      `INSERT INTO users (username, email, date_of_birth, height_cm, weight_kg, joined_at) VALUES (?, ?, ?, ?, ?, ?)`
    );

    const userCount = 40;
    const usedUsernames = new Set<string>();
    const usedEmails = new Set<string>();

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    for (let i = 0; i < userCount; i++) {
      let username: string;
      do {
        username = faker.internet.username().toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 20);
      } while (usedUsernames.has(username));
      usedUsernames.add(username);

      let email: string;
      do {
        email = faker.internet.email().toLowerCase();
      } while (usedEmails.has(email));
      usedEmails.add(email);

      const dob = faker.date.birthdate({ min: 18, max: 55, mode: "age" });
      const heightCm = faker.number.int({ min: 150, max: 200 });
      const weightKg = faker.number.float({ min: 50, max: 120, fractionDigits: 1 });
      const joinedAt = faker.date.between({
        from: new Date(sixMonthsAgo.getTime() - 180 * 24 * 60 * 60 * 1000),
        to: sixMonthsAgo,
      });

      insertUser.run(
        username,
        email,
        dob.toISOString().split("T")[0]!,
        heightCm,
        weightKg,
        joinedAt.toISOString().split("T")[0]!
      );
    }

    // ── Seed workouts ──────────────────────────────────────────────

    const insertWorkout = sqlite.db.prepare(
      `INSERT INTO workouts (user_id, activity_type_id, started_at, duration_minutes, calories_burned, distance_km, avg_heart_rate, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const workoutNotes = [
      "Felt great today!",
      "Tough session but pushed through.",
      "Easy recovery day.",
      "Personal best!",
      "Could have pushed harder.",
      "Great weather for outdoor training.",
      "Morning session before work.",
      "Lunch break workout.",
      "Evening wind-down.",
      "Training with a friend.",
      null,
      null,
      null,
      null,
      null,
    ];

    const now = new Date();
    const totalWorkouts = 1000;

    for (let i = 0; i < totalWorkouts; i++) {
      const userId = faker.number.int({ min: 1, max: userCount });
      const activityIdx = faker.number.int({ min: 0, max: activities.length - 1 });
      const activityId = activityIdx + 1;
      const activity = activities[activityIdx]!;

      // Spread over the last 6 months
      const startedAt = faker.date.between({ from: sixMonthsAgo, to: now });
      // Add a realistic time of day (6am – 9pm)
      startedAt.setHours(faker.number.int({ min: 6, max: 21 }));
      startedAt.setMinutes(faker.helpers.arrayElement([0, 15, 30, 45]));
      startedAt.setSeconds(0);

      let durationMinutes: number;
      switch (activity.category) {
        case "cardio":
          durationMinutes = faker.number.int({ min: 15, max: 90 });
          break;
        case "strength":
          durationMinutes = faker.number.int({ min: 30, max: 75 });
          break;
        case "flexibility":
          durationMinutes = faker.number.int({ min: 20, max: 60 });
          break;
        case "sports":
          durationMinutes = faker.number.int({ min: 30, max: 120 });
          break;
        default:
          durationMinutes = faker.number.int({ min: 20, max: 60 });
      }

      // Calories: base rate ± some variance
      const baseCal = activity.calories_per_minute * durationMinutes;
      const variance = faker.number.float({ min: 0.8, max: 1.2, fractionDigits: 2 });
      const caloriesBurned = Math.round(baseCal * variance);

      // Distance only for applicable activities
      let distanceKm: number | null = null;
      if (distanceActivityIds.has(activityId)) {
        // Rough speed estimates (km per minute) by activity
        const speedMap: Record<string, [number, number]> = {
          Running: [0.12, 0.20],    // ~7–12 km/h
          Cycling: [0.25, 0.50],    // ~15–30 km/h
          Swimming: [0.02, 0.05],   // ~1.2–3 km/h
          Walking: [0.07, 0.10],    // ~4–6 km/h
          Rowing: [0.10, 0.18],     // ~6–11 km/h
        };
        const [minSpeed, maxSpeed] = speedMap[activity.name] ?? [0.08, 0.15];
        const speed = faker.number.float({ min: minSpeed, max: maxSpeed, fractionDigits: 3 });
        distanceKm = Math.round(speed * durationMinutes * 100) / 100;
      }

      // Heart rate: cardio tends higher, flexibility lower
      let avgHeartRate: number | null = null;
      if (faker.number.float({ min: 0, max: 1 }) < 0.75) {
        switch (activity.category) {
          case "cardio":
            avgHeartRate = faker.number.int({ min: 130, max: 175 });
            break;
          case "strength":
            avgHeartRate = faker.number.int({ min: 100, max: 145 });
            break;
          case "flexibility":
            avgHeartRate = faker.number.int({ min: 80, max: 110 });
            break;
          case "sports":
            avgHeartRate = faker.number.int({ min: 120, max: 165 });
            break;
        }
      }

      const notes = faker.helpers.arrayElement(workoutNotes);

      insertWorkout.run(
        userId,
        activityId,
        startedAt.toISOString().replace("T", " ").slice(0, 19),
        durationMinutes,
        caloriesBurned,
        distanceKm,
        avgHeartRate,
        notes
      );
    }

    // ── Seed goals ─────────────────────────────────────────────────

    const insertGoal = sqlite.db.prepare(
      `INSERT INTO goals (user_id, goal_type, target_value, start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?)`
    );

    const goalTypes = [
      "weekly_workouts",
      "weekly_calories",
      "weekly_distance",
      "monthly_workouts",
    ] as const;

    const totalGoals = 120;
    for (let i = 0; i < totalGoals; i++) {
      const userId = faker.number.int({ min: 1, max: userCount });
      const goalType = faker.helpers.arrayElement(goalTypes);

      let targetValue: number;
      let durationDays: number;
      switch (goalType) {
        case "weekly_workouts":
          targetValue = faker.number.int({ min: 3, max: 7 });
          durationDays = 7;
          break;
        case "weekly_calories":
          targetValue = faker.number.int({ min: 1500, max: 5000 });
          durationDays = 7;
          break;
        case "weekly_distance":
          targetValue = faker.number.float({ min: 10, max: 60, fractionDigits: 1 });
          durationDays = 7;
          break;
        case "monthly_workouts":
          targetValue = faker.number.int({ min: 12, max: 28 });
          durationDays = 30;
          break;
      }

      const startDate = faker.date.between({ from: sixMonthsAgo, to: now });
      const endDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

      // Assign a realistic status based on whether the end date has passed
      let status: string;
      if (endDate > now) {
        status = faker.helpers.weightedArrayElement([
          { value: "active", weight: 8 },
          { value: "abandoned", weight: 2 },
        ]);
      } else {
        status = faker.helpers.weightedArrayElement([
          { value: "completed", weight: 4 },
          { value: "failed", weight: 4 },
          { value: "abandoned", weight: 2 },
        ]);
      }

      insertGoal.run(
        userId,
        goalType,
        targetValue,
        startDate.toISOString().split("T")[0]!,
        endDate.toISOString().split("T")[0]!,
        status
      );
    }

    // ── Seed body metrics ──────────────────────────────────────────

    const insertMetric = sqlite.db.prepare(
      `INSERT INTO body_metrics (user_id, recorded_at, weight_kg, body_fat_percent, resting_heart_rate) VALUES (?, ?, ?, ?, ?)`
    );

    const totalMetrics = 400;
    // Pre-fetch user weights so we can simulate realistic fluctuations
    const userWeights = sqlite.db
      .query(`SELECT id, weight_kg FROM users`)
      .all() as { id: number; weight_kg: number }[];

    const weightByUser = new Map<number, number>();
    for (const u of userWeights) {
      weightByUser.set(u.id, u.weight_kg);
    }

    // Track per-user recording dates to keep them in order
    const userMetricDates = new Map<number, Date>();

    for (let i = 0; i < totalMetrics; i++) {
      const userId = faker.number.int({ min: 1, max: userCount });
      const baseWeight = weightByUser.get(userId) ?? 75;

      // Pick a date, advancing from where we left off for this user
      let recordedAt: Date;
      const lastDate = userMetricDates.get(userId);
      if (lastDate) {
        // 3–14 days after the last recording
        const advanceDays = faker.number.int({ min: 3, max: 14 });
        recordedAt = new Date(lastDate.getTime() + advanceDays * 24 * 60 * 60 * 1000);
        if (recordedAt > now) {
          recordedAt = faker.date.between({ from: sixMonthsAgo, to: now });
        }
      } else {
        recordedAt = faker.date.between({ from: sixMonthsAgo, to: now });
      }
      userMetricDates.set(userId, recordedAt);

      // Weight fluctuates ±3 kg around the user's base weight
      const weight = Math.round(
        (baseWeight + faker.number.float({ min: -3, max: 3, fractionDigits: 1 })) * 10
      ) / 10;

      // Body fat: ~60% chance of recording
      let bodyFatPercent: number | null = null;
      if (faker.number.float({ min: 0, max: 1 }) < 0.6) {
        bodyFatPercent = faker.number.float({ min: 8, max: 35, fractionDigits: 1 });
      }

      // Resting heart rate: ~70% chance of recording
      let restingHr: number | null = null;
      if (faker.number.float({ min: 0, max: 1 }) < 0.7) {
        restingHr = faker.number.int({ min: 48, max: 85 });
      }

      insertMetric.run(
        userId,
        recordedAt.toISOString().replace("T", " ").slice(0, 19),
        weight,
        bodyFatPercent,
        restingHr
      );
    }
  }
}

export default FitnessTrackerScenario;
