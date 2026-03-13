/*
 * 🏠 Real Estate
 *
 * A real estate agency managing property listings, client relationships, and
 * sales. Agents list properties on behalf of sellers, organize visits for
 * prospective buyers, collect offers, and finalize contracts. Each contract
 * records the final sale price and the agent's commission.
 *
 * ## Schema
 *
 * AGENTS — The agency's real estate agents.
 *   id, first_name, last_name, email, phone, hire_date, commission_rate (REAL, e.g. 0.03 = 3%)
 *
 * CLIENTS — Buyers, sellers, or both. Every person interacting with the agency.
 *   id, first_name, last_name, email, phone, client_type ('buyer','seller','both'), registered_at
 *
 * PROPERTIES — Listings managed by agents on behalf of seller clients.
 *   id, address, city, zip_code, property_type ('apartment','house','condo','land'),
 *   bedrooms, bathrooms, area_sqm, price (listing price), listed_at,
 *   status ('available','under_offer','sold','withdrawn'),
 *   seller_id → clients, agent_id → agents
 *
 * VISITS — Scheduled property viewings. A buyer client visits a property
 *   accompanied by the listing agent. Optional feedback after the visit.
 *   id, property_id → properties, client_id → clients, agent_id → agents,
 *   visit_date, feedback (nullable)
 *
 * OFFERS — Formal purchase offers made by buyer clients on a property.
 *   id, property_id → properties, client_id → clients, amount,
 *   status ('pending','accepted','rejected','expired'),
 *   offered_at, responded_at (nullable)
 *
 * CONTRACTS — Finalized sales linking buyer, seller, property, and agent.
 *   id, property_id → properties, buyer_id → clients, seller_id → clients,
 *   agent_id → agents, sale_price, commission, signed_at
 *
 * ## Relations
 *
 *   agents ←── properties ──→ clients (seller)
 *                  ↑
 *       visits ────┤──→ clients (buyer) ──→ agents
 *       offers ────┘──→ clients (buyer)
 *       contracts ─────→ clients (buyer + seller), agents
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class RealEstateScenario extends Scenario {
  readonly name = "real-estate";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Tables ────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE agents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      hire_date TEXT NOT NULL,
      commission_rate REAL NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      client_type TEXT NOT NULL CHECK(client_type IN ('buyer','seller','both')),
      registered_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      zip_code TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK(property_type IN ('apartment','house','condo','land')),
      bedrooms INTEGER NOT NULL,
      bathrooms INTEGER NOT NULL,
      area_sqm REAL NOT NULL,
      price REAL NOT NULL,
      listed_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('available','under_offer','sold','withdrawn')),
      seller_id INTEGER NOT NULL REFERENCES clients(id),
      agent_id INTEGER NOT NULL REFERENCES agents(id)
    )`);

    sqlite.db.run(`CREATE TABLE visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id),
      client_id INTEGER NOT NULL REFERENCES clients(id),
      agent_id INTEGER NOT NULL REFERENCES agents(id),
      visit_date TEXT NOT NULL,
      feedback TEXT
    )`);

    sqlite.db.run(`CREATE TABLE offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id),
      client_id INTEGER NOT NULL REFERENCES clients(id),
      amount REAL NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','accepted','rejected','expired')),
      offered_at TEXT NOT NULL,
      responded_at TEXT
    )`);

    sqlite.db.run(`CREATE TABLE contracts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL REFERENCES properties(id),
      buyer_id INTEGER NOT NULL REFERENCES clients(id),
      seller_id INTEGER NOT NULL REFERENCES clients(id),
      agent_id INTEGER NOT NULL REFERENCES agents(id),
      sale_price REAL NOT NULL,
      commission REAL NOT NULL,
      signed_at TEXT NOT NULL
    )`);

    // ── Seed agents (15) ─────────────────────────────────────────────

    const AGENT_COUNT = 15;
    const insertAgent = sqlite.db.prepare(
      "INSERT INTO agents (first_name, last_name, email, phone, hire_date, commission_rate) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < AGENT_COUNT; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertAgent.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        faker.phone.number(),
        faker.date.between({ from: "2018-01-01", to: "2024-06-01" }).toISOString().slice(0, 10),
        faker.number.float({ min: 0.02, max: 0.06, fractionDigits: 3 })
      );
    }

    // ── Seed clients (80) ────────────────────────────────────────────

    const CLIENT_COUNT = 80;
    const clientTypes = ["buyer", "seller", "both"] as const;
    const insertClient = sqlite.db.prepare(
      "INSERT INTO clients (first_name, last_name, email, phone, client_type, registered_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < CLIENT_COUNT; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertClient.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        faker.phone.number(),
        faker.helpers.arrayElement(clientTypes),
        faker.date.between({ from: "2022-01-01", to: "2025-01-01" }).toISOString()
      );
    }

    // ── Seed properties (60) ─────────────────────────────────────────

    const PROPERTY_COUNT = 60;
    const propertyTypes = ["apartment", "house", "condo", "land"] as const;
    const propertyStatuses = ["available", "under_offer", "sold", "withdrawn"] as const;
    const cities = [
      "Paris", "Lyon", "Marseille", "Bordeaux", "Toulouse",
      "Nantes", "Strasbourg", "Lille", "Nice", "Montpellier",
    ];

    // Collect seller-eligible client IDs (client_type = 'seller' or 'both')
    const sellerClients = sqlite.db
      .prepare("SELECT id FROM clients WHERE client_type IN ('seller','both')")
      .all() as { id: number }[];
    const sellerIds = sellerClients.map((r) => r.id);

    const insertProperty = sqlite.db.prepare(
      `INSERT INTO properties
        (address, city, zip_code, property_type, bedrooms, bathrooms, area_sqm, price, listed_at, status, seller_id, agent_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (let i = 0; i < PROPERTY_COUNT; i++) {
      const propType = faker.helpers.arrayElement(propertyTypes);
      const bedrooms = propType === "land" ? 0 : faker.number.int({ min: 1, max: 6 });
      const bathrooms = propType === "land" ? 0 : faker.number.int({ min: 1, max: Math.max(1, bedrooms - 1) });
      const area = propType === "land"
        ? faker.number.int({ min: 200, max: 5000 })
        : faker.number.int({ min: 20, max: 300 });
      const pricePerSqm = propType === "land"
        ? faker.number.int({ min: 50, max: 400 })
        : faker.number.int({ min: 2000, max: 8000 });

      insertProperty.run(
        faker.location.streetAddress(),
        faker.helpers.arrayElement(cities),
        faker.location.zipCode("#####"),
        propType,
        bedrooms,
        bathrooms,
        area,
        area * pricePerSqm,
        faker.date.between({ from: "2023-01-01", to: "2025-03-01" }).toISOString().slice(0, 10),
        faker.helpers.arrayElement(propertyStatuses),
        faker.helpers.arrayElement(sellerIds),
        faker.number.int({ min: 1, max: AGENT_COUNT })
      );
    }

    // ── Seed visits (200) ────────────────────────────────────────────

    const VISIT_COUNT = 200;
    const buyerClients = sqlite.db
      .prepare("SELECT id FROM clients WHERE client_type IN ('buyer','both')")
      .all() as { id: number }[];
    const buyerIds = buyerClients.map((r) => r.id);

    const feedbackOptions = [
      "Loved the natural light.",
      "Too small for our needs.",
      "Great location but needs renovation.",
      "Perfect layout, considering an offer.",
      "Price seems too high for the area.",
      "Nice neighbourhood, quiet street.",
      "Kitchen needs a full remodel.",
      "Beautiful view from the balcony.",
      "Parking situation is problematic.",
      "Will schedule a second visit.",
      null,
      null,
      null,
    ];

    const insertVisit = sqlite.db.prepare(
      "INSERT INTO visits (property_id, client_id, agent_id, visit_date, feedback) VALUES (?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < VISIT_COUNT; i++) {
      const propertyId = faker.number.int({ min: 1, max: PROPERTY_COUNT });
      // Look up the listing agent for this property
      const property = sqlite.db
        .prepare("SELECT agent_id FROM properties WHERE id = ?")
        .get(propertyId) as { agent_id: number };

      insertVisit.run(
        propertyId,
        faker.helpers.arrayElement(buyerIds),
        property.agent_id,
        faker.date.between({ from: "2023-03-01", to: "2025-06-01" }).toISOString().slice(0, 10),
        faker.helpers.arrayElement(feedbackOptions)
      );
    }

    // ── Seed offers (90) ─────────────────────────────────────────────

    const OFFER_COUNT = 90;
    const offerStatuses = ["pending", "accepted", "rejected", "expired"] as const;

    const insertOffer = sqlite.db.prepare(
      "INSERT INTO offers (property_id, client_id, amount, status, offered_at, responded_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < OFFER_COUNT; i++) {
      const propertyId = faker.number.int({ min: 1, max: PROPERTY_COUNT });
      const property = sqlite.db
        .prepare("SELECT price FROM properties WHERE id = ?")
        .get(propertyId) as { price: number };

      // Offer between 85% and 105% of listing price
      const discountFactor = faker.number.float({ min: 0.85, max: 1.05, fractionDigits: 3 });
      const amount = Math.round(property.price * discountFactor);

      const status = faker.helpers.arrayElement(offerStatuses);
      const offeredAt = faker.date.between({ from: "2023-06-01", to: "2025-06-01" });
      const respondedAt = status === "pending"
        ? null
        : faker.date.between({ from: offeredAt, to: new Date(offeredAt.getTime() + 14 * 86400000) }).toISOString();

      insertOffer.run(
        propertyId,
        faker.helpers.arrayElement(buyerIds),
        amount,
        status,
        offeredAt.toISOString(),
        respondedAt
      );
    }

    // ── Seed contracts (30) ──────────────────────────────────────────

    const CONTRACT_COUNT = 30;

    // Pick 30 distinct sold or under_offer properties for contracts
    const soldProperties = sqlite.db
      .prepare(
        `SELECT id, price, seller_id, agent_id FROM properties
         WHERE status IN ('sold','under_offer') LIMIT ?`
      )
      .all(CONTRACT_COUNT) as { id: number; price: number; seller_id: number; agent_id: number }[];

    const insertContract = sqlite.db.prepare(
      `INSERT INTO contracts
        (property_id, buyer_id, seller_id, agent_id, sale_price, commission, signed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    // Get agent commission rates for lookup
    const agentRates = sqlite.db
      .prepare("SELECT id, commission_rate FROM agents")
      .all() as { id: number; commission_rate: number }[];
    const rateMap = new Map(agentRates.map((a) => [a.id, a.commission_rate]));

    for (let i = 0; i < CONTRACT_COUNT; i++) {
      // If we have actual sold properties use them, otherwise generate for random properties
      const prop = soldProperties[i] ?? {
        id: faker.number.int({ min: 1, max: PROPERTY_COUNT }),
        price: faker.number.int({ min: 100000, max: 1500000 }),
        seller_id: faker.helpers.arrayElement(sellerIds),
        agent_id: faker.number.int({ min: 1, max: AGENT_COUNT }),
      };

      // Sale price: between 90% and 100% of listing price
      const salePrice = Math.round(prop.price * faker.number.float({ min: 0.90, max: 1.0, fractionDigits: 3 }));
      const commissionRate = rateMap.get(prop.agent_id) ?? 0.03;
      const commission = Math.round(salePrice * commissionRate * 100) / 100;

      insertContract.run(
        prop.id,
        faker.helpers.arrayElement(buyerIds),
        prop.seller_id,
        prop.agent_id,
        salePrice,
        commission,
        faker.date.between({ from: "2023-09-01", to: "2025-06-01" }).toISOString().slice(0, 10)
      );
    }
  }
}

export default RealEstateScenario;
