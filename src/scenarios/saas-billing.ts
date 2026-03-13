/*
 * 💳 SaaS Billing
 *
 * A SaaS company's billing backend. Companies subscribe to plans (Free through
 * Enterprise), receive monthly or yearly invoices, and make payments. Over time
 * customers upgrade or downgrade plans, and some churn. The dataset captures
 * the full lifecycle: sign-up → trial → active subscription → invoicing →
 * payment (or non-payment) → plan changes → eventual cancellation.
 *
 * ## Schema
 *
 * PLANS — The product catalog. Five tiers from Free to Enterprise, each with
 *   monthly and yearly pricing, user limits, and storage quotas.
 *   id, name (UNIQUE), price_monthly, price_yearly, max_users, storage_gb, is_active
 *
 * CUSTOMERS — The companies using the product. Each has a primary billing
 *   email, a country, and an industry vertical.
 *   id, company_name, email, country, industry, created_at
 *
 * SUBSCRIPTIONS — The link between a customer and a plan. A customer may have
 *   multiple subscriptions over time (one active at most). Tracks billing
 *   cycle, start/end dates, and status.
 *   id, customer_id FK→customers, plan_id FK→plans, billing_cycle ('monthly'|'yearly'),
 *   started_at, ended_at (nullable), status ('active'|'cancelled'|'past_due'|'trialing')
 *
 * INVOICES — Generated per billing period for each subscription. Tracks
 *   amount, currency, issue/due dates, payment date, and status.
 *   id, subscription_id FK→subscriptions, amount, currency (default 'USD'),
 *   issued_at, due_at, paid_at (nullable), status ('draft'|'sent'|'paid'|'overdue'|'void')
 *
 * PAYMENTS — Actual money received against an invoice. An invoice may have
 *   zero or one payment. Tracks method used.
 *   id, invoice_id FK→invoices, amount, method ('credit_card'|'bank_transfer'|'paypal'),
 *   paid_at
 *
 * PLAN_CHANGES — An audit log of upgrades and downgrades. Records which
 *   subscription changed, the old and new plan, when, and an optional reason.
 *   id, subscription_id FK→subscriptions, from_plan_id FK→plans,
 *   to_plan_id FK→plans, changed_at, reason (nullable)
 *
 * ## Relations
 *
 *   plans ←── subscriptions ──→ customers
 *                  ↑
 *              invoices ←── payments
 *                  ↑
 *           plan_changes ──→ plans (from & to)
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class SaaSBillingScenario extends Scenario {
  readonly name = "saas-billing";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Schema ──────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      price_monthly REAL NOT NULL,
      price_yearly REAL NOT NULL,
      max_users INTEGER NOT NULL,
      storage_gb INTEGER NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    )`);

    sqlite.db.run(`CREATE TABLE customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      country TEXT NOT NULL,
      industry TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      plan_id INTEGER NOT NULL REFERENCES plans(id),
      billing_cycle TEXT NOT NULL CHECK(billing_cycle IN ('monthly','yearly')),
      started_at TEXT NOT NULL,
      ended_at TEXT,
      status TEXT NOT NULL CHECK(status IN ('active','cancelled','past_due','trialing'))
    )`);

    sqlite.db.run(`CREATE TABLE invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subscription_id INTEGER NOT NULL REFERENCES subscriptions(id),
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      issued_at TEXT NOT NULL,
      due_at TEXT NOT NULL,
      paid_at TEXT,
      status TEXT NOT NULL CHECK(status IN ('draft','sent','paid','overdue','void'))
    )`);

    sqlite.db.run(`CREATE TABLE payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL REFERENCES invoices(id),
      amount REAL NOT NULL,
      method TEXT NOT NULL CHECK(method IN ('credit_card','bank_transfer','paypal')),
      paid_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE plan_changes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subscription_id INTEGER NOT NULL REFERENCES subscriptions(id),
      from_plan_id INTEGER NOT NULL REFERENCES plans(id),
      to_plan_id INTEGER NOT NULL REFERENCES plans(id),
      changed_at TEXT NOT NULL,
      reason TEXT
    )`);

    // ── Seed plans (5) ─────────────────────────────────────────────────

    const planData = [
      { name: "Free", priceMonthly: 0, priceYearly: 0, maxUsers: 1, storageGb: 1 },
      { name: "Starter", priceMonthly: 19, priceYearly: 190, maxUsers: 5, storageGb: 10 },
      { name: "Pro", priceMonthly: 49, priceYearly: 490, maxUsers: 20, storageGb: 50 },
      { name: "Business", priceMonthly: 99, priceYearly: 990, maxUsers: 50, storageGb: 200 },
      { name: "Enterprise", priceMonthly: 249, priceYearly: 2490, maxUsers: 500, storageGb: 1000 },
    ];

    const insertPlan = sqlite.db.prepare(
      "INSERT INTO plans (name, price_monthly, price_yearly, max_users, storage_gb, is_active) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (const p of planData) {
      insertPlan.run(p.name, p.priceMonthly, p.priceYearly, p.maxUsers, p.storageGb, 1);
    }

    // ── Seed customers (60) ────────────────────────────────────────────

    const industries = [
      "Technology", "Healthcare", "Finance", "Education", "Retail",
      "Manufacturing", "Media", "Real Estate", "Consulting", "Logistics",
    ];

    const insertCustomer = sqlite.db.prepare(
      "INSERT INTO customers (company_name, email, country, industry, created_at) VALUES (?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 60; i++) {
      const companyName = faker.company.name();
      insertCustomer.run(
        companyName,
        faker.internet.email({ firstName: companyName.split(" ")[0], lastName: "billing" }).toLowerCase(),
        faker.location.country(),
        faker.helpers.arrayElement(industries),
        faker.date.between({ from: "2022-01-01", to: "2025-01-01" }).toISOString()
      );
    }

    // ── Seed subscriptions (80) ────────────────────────────────────────

    const subStatuses = ["active", "cancelled", "past_due", "trialing"] as const;
    const billingCycles = ["monthly", "yearly"] as const;

    const insertSubscription = sqlite.db.prepare(
      "INSERT INTO subscriptions (customer_id, plan_id, billing_cycle, started_at, ended_at, status) VALUES (?, ?, ?, ?, ?, ?)"
    );

    // Store subscription metadata for invoice generation
    const subscriptionMeta: Array<{
      id: number;
      planId: number;
      billingCycle: "monthly" | "yearly";
      startedAt: Date;
      endedAt: Date | null;
      status: string;
    }> = [];

    for (let i = 0; i < 80; i++) {
      const status = faker.helpers.weightedArrayElement([
        { value: "active", weight: 40 },
        { value: "cancelled", weight: 20 },
        { value: "past_due", weight: 10 },
        { value: "trialing", weight: 10 },
      ]);
      const billingCycle = faker.helpers.arrayElement(billingCycles);
      const startedAt = faker.date.between({ from: "2022-06-01", to: "2025-03-01" });
      let endedAt: Date | null = null;
      if (status === "cancelled") {
        endedAt = faker.date.between({ from: startedAt, to: "2025-06-01" });
      }
      const planId = faker.helpers.weightedArrayElement([
        { value: 1, weight: 10 },  // Free
        { value: 2, weight: 25 },  // Starter
        { value: 3, weight: 30 },  // Pro
        { value: 4, weight: 20 },  // Business
        { value: 5, weight: 15 },  // Enterprise
      ]);

      insertSubscription.run(
        faker.number.int({ min: 1, max: 60 }),
        planId,
        billingCycle,
        startedAt.toISOString(),
        endedAt ? endedAt.toISOString() : null,
        status
      );

      subscriptionMeta.push({
        id: i + 1,
        planId,
        billingCycle,
        startedAt,
        endedAt,
        status,
      });
    }

    // ── Seed invoices (400) ────────────────────────────────────────────

    const invoiceStatuses = ["draft", "sent", "paid", "overdue", "void"] as const;

    const insertInvoice = sqlite.db.prepare(
      "INSERT INTO invoices (subscription_id, amount, currency, issued_at, due_at, paid_at, status) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    const invoiceMeta: Array<{
      id: number;
      amount: number;
      status: string;
      issuedAt: Date;
    }> = [];

    for (let i = 0; i < 400; i++) {
      const sub = faker.helpers.arrayElement(subscriptionMeta);
      const plan = planData[sub.planId - 1]!;
      const amount = sub.billingCycle === "monthly" ? plan.priceMonthly : plan.priceYearly;

      // Issue date is between subscription start and now (or end date)
      const upperBound = sub.endedAt || new Date("2025-06-01");
      const issuedAt = faker.date.between({ from: sub.startedAt, to: upperBound });

      // Due date is 30 days after issue
      const dueAt = new Date(issuedAt.getTime() + 30 * 24 * 60 * 60 * 1000);

      const status = faker.helpers.weightedArrayElement([
        { value: "paid", weight: 55 },
        { value: "sent", weight: 10 },
        { value: "overdue", weight: 15 },
        { value: "draft", weight: 10 },
        { value: "void", weight: 10 },
      ]);

      let paidAt: string | null = null;
      if (status === "paid") {
        paidAt = faker.date.between({ from: issuedAt, to: dueAt }).toISOString();
      }

      insertInvoice.run(
        sub.id,
        amount,
        "USD",
        issuedAt.toISOString(),
        dueAt.toISOString(),
        paidAt,
        status
      );

      invoiceMeta.push({
        id: i + 1,
        amount,
        status,
        issuedAt,
      });
    }

    // ── Seed payments (350) ────────────────────────────────────────────

    const paymentMethods = ["credit_card", "bank_transfer", "paypal"] as const;

    const insertPayment = sqlite.db.prepare(
      "INSERT INTO payments (invoice_id, amount, method, paid_at) VALUES (?, ?, ?, ?)"
    );

    // Collect paid invoices to assign payments to
    const paidInvoices = invoiceMeta.filter((inv) => inv.status === "paid");

    for (let i = 0; i < 350; i++) {
      // Primarily create payments for paid invoices, but cycle through if needed
      const invoice = (paidInvoices.length > 0
        ? paidInvoices[i % paidInvoices.length]
        : invoiceMeta[i % invoiceMeta.length])!;

      const method = faker.helpers.weightedArrayElement([
        { value: "credit_card", weight: 60 },
        { value: "bank_transfer", weight: 25 },
        { value: "paypal", weight: 15 },
      ]);

      const paidAt = faker.date.between({
        from: invoice.issuedAt,
        to: new Date(invoice.issuedAt.getTime() + 45 * 24 * 60 * 60 * 1000),
      });

      insertPayment.run(
        invoice.id,
        invoice.amount,
        method,
        paidAt.toISOString()
      );
    }

    // ── Seed plan_changes (40) ─────────────────────────────────────────

    const changeReasons = [
      "Needed more users",
      "Budget reduction",
      "Team grew",
      "Switching to annual",
      "Feature requirements",
      "Cost optimization",
      "Scaling up",
      "Downsizing team",
      "Trial ended",
      null,
      null,
    ];

    const insertPlanChange = sqlite.db.prepare(
      "INSERT INTO plan_changes (subscription_id, from_plan_id, to_plan_id, changed_at, reason) VALUES (?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 40; i++) {
      const sub = faker.helpers.arrayElement(subscriptionMeta);
      const fromPlanId = sub.planId;

      // Pick a different plan for the target
      let toPlanId: number;
      do {
        toPlanId = faker.number.int({ min: 1, max: 5 });
      } while (toPlanId === fromPlanId);

      const changedAt = faker.date.between({
        from: sub.startedAt,
        to: sub.endedAt || new Date("2025-06-01"),
      });

      insertPlanChange.run(
        sub.id,
        fromPlanId,
        toPlanId,
        changedAt.toISOString(),
        faker.helpers.arrayElement(changeReasons)
      );
    }
  }
}

export default SaaSBillingScenario;
