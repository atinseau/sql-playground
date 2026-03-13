/*
 * 🏭 Warehouse & Inventory
 *
 * A multi-warehouse inventory management system. Companies operate several
 * warehouses across different cities. Each warehouse is divided into locations
 * (aisle / shelf / bin) where products are stored. Suppliers provide products
 * through purchase orders, and every stock change — whether inbound from a
 * supplier, outbound for a customer shipment, an inter-warehouse transfer, or
 * a manual adjustment — is recorded as a stock movement.
 *
 * ## Schema
 *
 * WAREHOUSES — Physical warehouse facilities, each with a name, city, and
 *   maximum storage capacity expressed in abstract units.
 *   id, name, city, capacity_units
 *
 * SUPPLIERS — Companies that provide products. Each supplier has a contact
 *   email, country of origin, and a rating (0.0–5.0).
 *   id, name, contact_email, country, rating
 *
 * PRODUCTS — The catalogue of goods stored in the warehouses. Each product
 *   has a unique SKU, a category, a unit price, and a weight in kilograms.
 *   id, sku (UNIQUE), name, category, unit_price, weight_kg
 *
 * LOCATIONS — Specific storage slots inside a warehouse, identified by
 *   aisle, shelf, and bin. The combination (warehouse_id, aisle, shelf, bin)
 *   is unique.
 *   id, warehouse_id → warehouses, aisle, shelf, bin
 *
 * INVENTORY — Current stock levels. Each row links a product to a location
 *   with a quantity and a timestamp of the last update. A product can exist
 *   in multiple locations across multiple warehouses.
 *   id, product_id → products, location_id → locations, quantity, last_updated
 *
 * STOCK_MOVEMENTS — An append-only ledger of every stock change. The type
 *   indicates direction: inbound (goods received), outbound (goods shipped),
 *   transfer (moved between warehouses), or adjustment (corrections/counts).
 *   An optional reference field can hold a PO number, shipment ID, etc.
 *   id, product_id → products, warehouse_id → warehouses, type, quantity,
 *   reference (nullable), created_at
 *
 * PURCHASE_ORDERS — Orders placed with suppliers for restocking a warehouse.
 *   A PO goes through a lifecycle: draft → ordered → shipped → received
 *   (or cancelled at any point). received_at is NULL until the goods arrive.
 *   id, supplier_id → suppliers, warehouse_id → warehouses, status,
 *   ordered_at, received_at (nullable), total_amount
 *
 * ## Relations
 *
 *   warehouses ←── locations ←── inventory ──→ products
 *   warehouses ←── stock_movements ──→ products
 *   warehouses ←── purchase_orders ──→ suppliers
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class WarehouseScenario extends Scenario {
  readonly name = "warehouse";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Tables ──────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE warehouses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      capacity_units INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      country TEXT NOT NULL,
      rating REAL NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit_price REAL NOT NULL,
      weight_kg REAL NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      aisle TEXT NOT NULL,
      shelf TEXT NOT NULL,
      bin TEXT NOT NULL,
      UNIQUE(warehouse_id, aisle, shelf, bin)
    )`);

    sqlite.db.run(`CREATE TABLE inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      location_id INTEGER NOT NULL REFERENCES locations(id),
      quantity INTEGER NOT NULL,
      last_updated TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      type TEXT NOT NULL CHECK(type IN ('inbound','outbound','transfer','adjustment')),
      quantity INTEGER NOT NULL,
      reference TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE purchase_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
      warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
      status TEXT NOT NULL CHECK(status IN ('draft','ordered','shipped','received','cancelled')),
      ordered_at TEXT NOT NULL,
      received_at TEXT,
      total_amount REAL NOT NULL
    )`);

    // ── Seed warehouses (4) ────────────────────────────────────────────

    const insertWarehouse = sqlite.db.prepare(
      "INSERT INTO warehouses (name, city, capacity_units) VALUES (?, ?, ?)"
    );
    const warehouseNames = ["Alpha Hub", "Beta Depot", "Gamma Center", "Delta Yard"];
    for (const whName of warehouseNames) {
      insertWarehouse.run(
        whName,
        faker.location.city(),
        faker.number.int({ min: 5000, max: 20000 })
      );
    }

    // ── Seed suppliers (10) ────────────────────────────────────────────

    const insertSupplier = sqlite.db.prepare(
      "INSERT INTO suppliers (name, contact_email, country, rating) VALUES (?, ?, ?, ?)"
    );
    for (let i = 0; i < 10; i++) {
      insertSupplier.run(
        faker.company.name(),
        faker.internet.email().toLowerCase(),
        faker.location.country(),
        parseFloat((faker.number.float({ min: 1.0, max: 5.0 })).toFixed(1))
      );
    }

    // ── Seed products (50) ─────────────────────────────────────────────

    const categories = [
      "Electronics",
      "Hardware",
      "Packaging",
      "Chemicals",
      "Textiles",
      "Food & Beverage",
      "Automotive Parts",
      "Office Supplies",
    ];

    const insertProduct = sqlite.db.prepare(
      "INSERT INTO products (sku, name, category, unit_price, weight_kg) VALUES (?, ?, ?, ?, ?)"
    );
    const usedSkus = new Set<string>();
    for (let i = 0; i < 50; i++) {
      let sku: string;
      do {
        sku = faker.string.alphanumeric({ length: 3, casing: "upper" }) + "-" + faker.string.numeric(5);
      } while (usedSkus.has(sku));
      usedSkus.add(sku);

      insertProduct.run(
        sku,
        faker.commerce.productName(),
        faker.helpers.arrayElement(categories),
        parseFloat(faker.commerce.price({ min: 2, max: 800 })),
        parseFloat((faker.number.float({ min: 0.1, max: 50.0 })).toFixed(2))
      );
    }

    // ── Seed locations (80) ────────────────────────────────────────────

    const insertLocation = sqlite.db.prepare(
      "INSERT INTO locations (warehouse_id, aisle, shelf, bin) VALUES (?, ?, ?, ?)"
    );

    const locationKeys = new Set<string>();
    let locationCount = 0;
    while (locationCount < 80) {
      const warehouseId = faker.number.int({ min: 1, max: 4 });
      const aisle = faker.helpers.arrayElement(["A", "B", "C", "D", "E"]);
      const shelf = faker.helpers.arrayElement(["1", "2", "3", "4", "5"]);
      const bin = faker.helpers.arrayElement(["01", "02", "03", "04", "05", "06"]);
      const key = `${warehouseId}-${aisle}-${shelf}-${bin}`;

      if (locationKeys.has(key)) continue;
      locationKeys.add(key);

      insertLocation.run(warehouseId, aisle, shelf, bin);
      locationCount++;
    }

    // ── Seed inventory (150) ───────────────────────────────────────────

    const insertInventory = sqlite.db.prepare(
      "INSERT INTO inventory (product_id, location_id, quantity, last_updated) VALUES (?, ?, ?, ?)"
    );

    const inventoryKeys = new Set<string>();
    let inventoryCount = 0;
    while (inventoryCount < 150) {
      const productId = faker.number.int({ min: 1, max: 50 });
      const locationId = faker.number.int({ min: 1, max: 80 });
      const key = `${productId}-${locationId}`;

      if (inventoryKeys.has(key)) continue;
      inventoryKeys.add(key);

      insertInventory.run(
        productId,
        locationId,
        faker.number.int({ min: 0, max: 500 }),
        faker.date.between({ from: "2024-01-01", to: "2025-06-01" }).toISOString()
      );
      inventoryCount++;
    }

    // ── Seed stock_movements (400) ─────────────────────────────────────

    const movementTypes = ["inbound", "outbound", "transfer", "adjustment"] as const;
    const insertMovement = sqlite.db.prepare(
      "INSERT INTO stock_movements (product_id, warehouse_id, type, quantity, reference, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 400; i++) {
      const type = faker.helpers.arrayElement(movementTypes);
      const reference = faker.datatype.boolean(0.6)
        ? faker.string.alphanumeric({ length: 8, casing: "upper" })
        : null;

      insertMovement.run(
        faker.number.int({ min: 1, max: 50 }),
        faker.number.int({ min: 1, max: 4 }),
        type,
        faker.number.int({ min: 1, max: 200 }),
        reference,
        faker.date.between({ from: "2024-01-01", to: "2025-06-01" }).toISOString()
      );
    }

    // ── Seed purchase_orders (60) ──────────────────────────────────────

    const poStatuses = ["draft", "ordered", "shipped", "received", "cancelled"] as const;
    const insertPO = sqlite.db.prepare(
      "INSERT INTO purchase_orders (supplier_id, warehouse_id, status, ordered_at, received_at, total_amount) VALUES (?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 60; i++) {
      const status = faker.helpers.arrayElement(poStatuses);
      const orderedAt = faker.date.between({ from: "2024-01-01", to: "2025-05-01" });
      const receivedAt = status === "received"
        ? faker.date.between({ from: orderedAt, to: "2025-06-01" }).toISOString()
        : null;

      insertPO.run(
        faker.number.int({ min: 1, max: 10 }),
        faker.number.int({ min: 1, max: 4 }),
        status,
        orderedAt.toISOString(),
        receivedAt,
        parseFloat(faker.commerce.price({ min: 500, max: 50000 }))
      );
    }
  }
}

export default WarehouseScenario;
