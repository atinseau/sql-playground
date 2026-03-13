/*
 * 🛡️ Insurance
 *
 * An insurance company managing policies, claims, and reimbursements. Agents
 * sell policies to customers. Each policy covers a specific domain (auto, home,
 * health, or life) and has a monthly premium plus a total coverage amount.
 * When an incident occurs the customer files a claim against a policy, and once
 * approved the company issues one or more reimbursements.
 *
 * ## Schema
 *
 * AGENTS — The sales force. Each agent belongs to a branch office.
 *   id, first_name, last_name, email, branch, hire_date
 *
 * CUSTOMERS — Policyholders, with basic demographic info.
 *   id, first_name, last_name, email, date_of_birth, city, registered_at
 *
 * POLICIES — The core product. A customer purchases a policy through an agent.
 *   Each policy has a type, a monthly premium, a coverage ceiling, a validity
 *   window (start_date → end_date), and a status that can evolve over time.
 *   id, customer_id → customers, agent_id → agents,
 *   policy_type CHECK('auto','home','health','life'),
 *   premium_monthly REAL, coverage_amount REAL,
 *   start_date, end_date, status CHECK('active','expired','cancelled')
 *
 * CLAIMS — When something goes wrong the customer files a claim. It references
 *   the policy, records the incident and filing dates, a free-text description,
 *   the estimated damage amount, and a processing status.
 *   id, policy_id → policies, incident_date, filed_date, description,
 *   estimated_amount REAL, status CHECK('pending','approved','rejected','paid')
 *
 * REIMBURSEMENTS — Money paid out on approved/paid claims. A claim may have
 *   multiple partial reimbursements. Each records the amount, payment date,
 *   and payment method.
 *   id, claim_id → claims, amount REAL, paid_date,
 *   method CHECK('bank_transfer','check','direct')
 *
 * ## Relations
 *
 *   agents ←── policies ──→ customers
 *                 ↑
 *              claims ←── reimbursements
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class InsuranceScenario extends Scenario {
  readonly name = "insurance";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Tables ──────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE agents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      branch TEXT NOT NULL,
      hire_date TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      date_of_birth TEXT NOT NULL,
      city TEXT NOT NULL,
      registered_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE policies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      agent_id INTEGER NOT NULL REFERENCES agents(id),
      policy_type TEXT NOT NULL CHECK(policy_type IN ('auto','home','health','life')),
      premium_monthly REAL NOT NULL,
      coverage_amount REAL NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active','expired','cancelled'))
    )`);

    sqlite.db.run(`CREATE TABLE claims (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      policy_id INTEGER NOT NULL REFERENCES policies(id),
      incident_date TEXT NOT NULL,
      filed_date TEXT NOT NULL,
      description TEXT NOT NULL,
      estimated_amount REAL NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','paid'))
    )`);

    sqlite.db.run(`CREATE TABLE reimbursements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      claim_id INTEGER NOT NULL REFERENCES claims(id),
      amount REAL NOT NULL,
      paid_date TEXT NOT NULL,
      method TEXT NOT NULL CHECK(method IN ('bank_transfer','check','direct'))
    )`);

    // ── Seed agents (12) ────────────────────────────────────────────────

    const branches = ["New York", "Chicago", "Los Angeles", "Houston", "Phoenix", "Dallas"];
    const insertAgent = sqlite.db.prepare(
      "INSERT INTO agents (first_name, last_name, email, branch, hire_date) VALUES (?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 12; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertAgent.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        faker.helpers.arrayElement(branches),
        faker.date.between({ from: "2018-01-01", to: "2024-01-01" }).toISOString().split("T")[0]!
      );
    }

    // ── Seed customers (80) ─────────────────────────────────────────────

    const insertCustomer = sqlite.db.prepare(
      "INSERT INTO customers (first_name, last_name, email, date_of_birth, city, registered_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 80; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertCustomer.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        faker.date.between({ from: "1955-01-01", to: "2002-12-31" }).toISOString().split("T")[0]!,
        faker.location.city(),
        faker.date.between({ from: "2020-01-01", to: "2025-01-01" }).toISOString()
      );
    }

    // ── Seed policies (150) ─────────────────────────────────────────────

    const policyTypes = ["auto", "home", "health", "life"] as const;
    const policyStatuses = ["active", "expired", "cancelled"] as const;

    // Rough premium ranges by type (monthly)
    const premiumRanges: Record<string, { min: number; max: number }> = {
      auto: { min: 50, max: 250 },
      home: { min: 80, max: 400 },
      health: { min: 150, max: 600 },
      life: { min: 30, max: 200 },
    };

    // Coverage multipliers (coverage ≈ premium × factor)
    const coverageMultipliers: Record<string, { min: number; max: number }> = {
      auto: { min: 200, max: 500 },
      home: { min: 300, max: 800 },
      health: { min: 100, max: 400 },
      life: { min: 500, max: 1500 },
    };

    const insertPolicy = sqlite.db.prepare(
      `INSERT INTO policies (customer_id, agent_id, policy_type, premium_monthly, coverage_amount, start_date, end_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (let i = 0; i < 150; i++) {
      const policyType = faker.helpers.arrayElement(policyTypes);
      const premium = parseFloat(
        faker.number.float({ min: premiumRanges[policyType]!.min, max: premiumRanges[policyType]!.max, fractionDigits: 2 }).toFixed(2)
      );
      const coverage = parseFloat(
        (premium * faker.number.int({ min: coverageMultipliers[policyType]!.min, max: coverageMultipliers[policyType]!.max })).toFixed(2)
      );

      const startDate = faker.date.between({ from: "2021-01-01", to: "2025-01-01" });
      // Policies last 1–3 years
      const durationYears = faker.number.int({ min: 1, max: 3 });
      const endDate = new Date(startDate!);
      endDate.setFullYear(endDate.getFullYear() + durationYears);

      // Determine status based on end date relative to "now"
      let status: string;
      const now = new Date();
      if (faker.number.float({ min: 0, max: 1 }) < 0.1) {
        status = "cancelled";
      } else if (endDate < now) {
        status = "expired";
      } else {
        status = "active";
      }

      insertPolicy.run(
        faker.number.int({ min: 1, max: 80 }),
        faker.number.int({ min: 1, max: 12 }),
        policyType,
        premium,
        coverage,
        startDate.toISOString().split("T")[0]!,
        endDate.toISOString().split("T")[0]!,
        status
      );
    }

    // ── Seed claims (200) ───────────────────────────────────────────────

    const claimStatuses = ["pending", "approved", "rejected", "paid"] as const;
    const claimDescriptions = [
      "Rear-end collision at intersection",
      "Water damage from burst pipe",
      "Routine health checkup and lab work",
      "Roof damage from hailstorm",
      "Fender bender in parking lot",
      "Emergency room visit after fall",
      "Theft of personal belongings from vehicle",
      "Fire damage to kitchen appliances",
      "Dental surgery and follow-up care",
      "Windshield cracked by road debris",
      "Flooding in basement after heavy rain",
      "Hospitalization for surgery",
      "Tree fell on garage during storm",
      "Minor accident — side mirror replaced",
      "Prescription medication reimbursement",
      "Vandalism to front porch and door",
      "Physical therapy sessions",
      "Car stolen from driveway",
      "Smoke damage throughout first floor",
      "Specialist consultation and MRI scan",
    ];

    const insertClaim = sqlite.db.prepare(
      `INSERT INTO claims (policy_id, incident_date, filed_date, description, estimated_amount, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    for (let i = 0; i < 200; i++) {
      const incidentDate = faker.date.between({ from: "2022-01-01", to: "2025-05-01" });
      // Filed 0–14 days after the incident
      const filedDate = new Date(incidentDate);
      filedDate.setDate(filedDate.getDate() + faker.number.int({ min: 0, max: 14 }));

      insertClaim.run(
        faker.number.int({ min: 1, max: 150 }),
        incidentDate.toISOString().split("T")[0]!,
        filedDate.toISOString().split("T")[0]!,
        faker.helpers.arrayElement(claimDescriptions),
        parseFloat(faker.number.float({ min: 200, max: 25000, fractionDigits: 2 }).toFixed(2)),
        faker.helpers.arrayElement(claimStatuses)
      );
    }

    // ── Seed reimbursements (120) ───────────────────────────────────────

    // Only approved or paid claims should have reimbursements. We'll pick
    // claim IDs that are likely approved/paid (statuses are random, so some
    // may not match perfectly — that's fine for a practice dataset; students
    // can discover the inconsistency and write queries to find it).

    const paymentMethods = ["bank_transfer", "check", "direct"] as const;
    const insertReimbursement = sqlite.db.prepare(
      `INSERT INTO reimbursements (claim_id, amount, paid_date, method)
       VALUES (?, ?, ?, ?)`
    );

    // Spread reimbursements across a range of claim IDs
    for (let i = 0; i < 120; i++) {
      const claimId = faker.number.int({ min: 1, max: 200 });
      const paidDate = faker.date.between({ from: "2022-03-01", to: "2025-06-01" });

      insertReimbursement.run(
        claimId,
        parseFloat(faker.number.float({ min: 100, max: 15000, fractionDigits: 2 }).toFixed(2)),
        paidDate.toISOString().split("T")[0]!,
        faker.helpers.arrayElement(paymentMethods)
      );
    }
  }
}

export default InsuranceScenario;
