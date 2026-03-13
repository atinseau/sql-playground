/*
 * 🛒 E-Commerce
 *
 * Une boutique en ligne classique. Des clients passent des commandes qui
 * contiennent un ou plusieurs produits. Chaque produit appartient à une
 * catégorie. On stocke la quantité et le prix unitaire au moment de l'achat
 * (le prix peut changer ensuite dans le catalogue sans affecter l'historique).
 *
 * ## Les données
 *
 * CATEGORIES — Le catalogue est organisé par rayon (Electronics, Clothing, Books…).
 *   id, name, description
 *
 * PRODUCTS — Chaque produit a un prix catalogue, un stock, et appartient à
 *   exactement une catégorie.
 *   id, name, description, price, stock, category_id → categories
 *
 * CUSTOMERS — Les clients de la boutique, avec leur ville et pays.
 *   id, first_name, last_name, email, city, country, created_at
 *
 * ORDERS — Une commande est passée par un client. Elle a un statut qui évolue :
 *   pending → shipped → delivered (ou cancelled).
 *   id, customer_id → customers, status, created_at
 *
 * ORDER_ITEMS — Les lignes de commande. C'est ici qu'on trouve le détail :
 *   quel produit, combien d'unités, et à quel prix il a été vendu.
 *   Une commande a 1 à N lignes. Un produit peut apparaître dans N commandes.
 *   id, order_id → orders, product_id → products, quantity, unit_price
 *
 * ## Relations clés
 *
 *   categories ←── products
 *   customers  ←── orders ←── order_items ──→ products
 *
 * Pour calculer le total d'une commande, il faut sommer (quantity × unit_price)
 * de ses order_items. Pour le chiffre d'affaires d'un client, il faut joindre
 * customers → orders → order_items. Pour les ventes par catégorie, il faut
 * traverser order_items → products → categories.
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class EcommerceScenario extends Scenario {
  readonly name = "ecommerce";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    sqlite.db.run(`CREATE TABLE categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT
    )`);

    sqlite.db.run(`CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      category_id INTEGER NOT NULL REFERENCES categories(id)
    )`);

    sqlite.db.run(`CREATE TABLE customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      city TEXT,
      country TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      status TEXT NOT NULL CHECK(status IN ('pending','shipped','delivered','cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      product_id INTEGER NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL
    )`);

    // Seed categories
    const categoryNames = [
      "Electronics",
      "Clothing",
      "Books",
      "Home & Garden",
      "Sports",
      "Toys",
      "Food & Beverages",
      "Health & Beauty",
    ];
    const insertCategory = sqlite.db.prepare(
      "INSERT INTO categories (name, description) VALUES (?, ?)"
    );
    for (const name of categoryNames) {
      insertCategory.run(name, faker.commerce.department() + " — " + faker.lorem.sentence());
    }

    // Seed products
    const insertProduct = sqlite.db.prepare(
      "INSERT INTO products (name, description, price, stock, category_id) VALUES (?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 50; i++) {
      insertProduct.run(
        faker.commerce.productName(),
        faker.commerce.productDescription(),
        parseFloat(faker.commerce.price({ min: 5, max: 500 })),
        faker.number.int({ min: 0, max: 200 }),
        faker.number.int({ min: 1, max: categoryNames.length })
      );
    }

    // Seed customers
    const insertCustomer = sqlite.db.prepare(
      "INSERT INTO customers (first_name, last_name, email, city, country, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 40; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertCustomer.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        faker.location.city(),
        faker.location.country(),
        faker.date.between({ from: "2023-01-01", to: "2025-01-01" }).toISOString()
      );
    }

    // Seed orders
    const statuses = ["pending", "shipped", "delivered", "cancelled"] as const;
    const insertOrder = sqlite.db.prepare(
      "INSERT INTO orders (customer_id, status, created_at) VALUES (?, ?, ?)"
    );
    for (let i = 0; i < 120; i++) {
      insertOrder.run(
        faker.number.int({ min: 1, max: 40 }),
        faker.helpers.arrayElement(statuses),
        faker.date.between({ from: "2023-06-01", to: "2025-06-01" }).toISOString()
      );
    }

    // Seed order_items
    const insertItem = sqlite.db.prepare(
      "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)"
    );
    for (let orderId = 1; orderId <= 120; orderId++) {
      const itemCount = faker.number.int({ min: 1, max: 5 });
      for (let j = 0; j < itemCount; j++) {
        const productId = faker.number.int({ min: 1, max: 50 });
        insertItem.run(
          orderId,
          productId,
          faker.number.int({ min: 1, max: 10 }),
          parseFloat(faker.commerce.price({ min: 5, max: 500 }))
        );
      }
    }
  }

}

export default EcommerceScenario;
