/*
 * 📖 Bookstore
 *
 * A full-featured independent bookstore. Publishers release books written by
 * authors. Customers browse the catalogue, place orders (each containing one or
 * more books), leave reviews, and maintain personal wishlists.
 *
 * ## Schema
 *
 * PUBLISHERS — The publishing houses that produce the books.
 *   id, name, country, founded_year
 *
 * AUTHORS — The people who write the books.
 *   id, first_name, last_name, nationality, birth_year
 *
 * BOOKS — The catalogue. Every book has exactly one author and one publisher.
 *   The ISBN is unique. Price and stock can change over time.
 *   id, title, author_id FK→authors, publisher_id FK→publishers, genre,
 *   isbn TEXT UNIQUE, price REAL, pages INTEGER, published_date, stock INTEGER DEFAULT 0
 *
 * CUSTOMERS — Registered shoppers.
 *   id, first_name, last_name, email TEXT UNIQUE, city, country, joined_at
 *
 * ORDERS — A purchase made by a customer. Status flows through
 *   pending → shipped → delivered (or returned).
 *   id, customer_id FK→customers, ordered_at, status CHECK('pending','shipped','delivered','returned')
 *
 * ORDER_ITEMS — Line items within an order. Captures the quantity and the
 *   unit price at the time of purchase (so later catalogue price changes don't
 *   rewrite history).
 *   id, order_id FK→orders, book_id FK→books, quantity INTEGER, unit_price REAL
 *
 * REVIEWS — Star ratings (1–5) with an optional text comment. One review per
 *   customer per book is enforced at the application level.
 *   id, book_id FK→books, customer_id FK→customers, rating INTEGER CHECK(1–5),
 *   comment TEXT nullable, reviewed_at
 *
 * WISHLISTS — Books a customer wants to buy later. The (customer_id, book_id)
 *   pair is unique so you can't wishlist the same book twice.
 *   id, customer_id FK→customers, book_id FK→books, added_at,
 *   UNIQUE(customer_id, book_id)
 *
 * ## Relations
 *
 *   publishers ←── books ──→ authors
 *   customers  ←── orders ←── order_items ──→ books
 *   customers  ←── reviews ──→ books
 *   customers  ←── wishlists ──→ books
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class BookstoreScenario extends Scenario {
  readonly name = "bookstore";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Tables ──────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE publishers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      founded_year INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE authors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      nationality TEXT NOT NULL,
      birth_year INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author_id INTEGER NOT NULL REFERENCES authors(id),
      publisher_id INTEGER NOT NULL REFERENCES publishers(id),
      genre TEXT NOT NULL,
      isbn TEXT NOT NULL UNIQUE,
      price REAL NOT NULL,
      pages INTEGER NOT NULL,
      published_date TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0
    )`);

    sqlite.db.run(`CREATE TABLE customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL,
      country TEXT NOT NULL,
      joined_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      ordered_at TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL CHECK(status IN ('pending','shipped','delivered','returned'))
    )`);

    sqlite.db.run(`CREATE TABLE order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      book_id INTEGER NOT NULL REFERENCES books(id),
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES books(id),
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT,
      reviewed_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE wishlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      book_id INTEGER NOT NULL REFERENCES books(id),
      added_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(customer_id, book_id)
    )`);

    // ── Seed data ──────────────────────────────────────────────────────

    const NUM_PUBLISHERS = 15;
    const NUM_AUTHORS = 40;
    const NUM_BOOKS = 100;
    const NUM_CUSTOMERS = 80;
    const NUM_ORDERS = 200;
    const NUM_REVIEWS = 300;
    const NUM_WISHLISTS = 200;

    const genres = [
      "Fiction",
      "Non-Fiction",
      "Science Fiction",
      "Fantasy",
      "Mystery",
      "Thriller",
      "Romance",
      "Biography",
      "History",
      "Self-Help",
      "Horror",
      "Poetry",
    ];

    // Publishers
    const insertPublisher = sqlite.db.prepare(
      "INSERT INTO publishers (name, country, founded_year) VALUES (?, ?, ?)"
    );
    for (let i = 0; i < NUM_PUBLISHERS; i++) {
      insertPublisher.run(
        faker.company.name() + " Publishing",
        faker.location.country(),
        faker.number.int({ min: 1850, max: 2020 })
      );
    }

    // Authors
    const insertAuthor = sqlite.db.prepare(
      "INSERT INTO authors (first_name, last_name, nationality, birth_year) VALUES (?, ?, ?, ?)"
    );
    for (let i = 0; i < NUM_AUTHORS; i++) {
      insertAuthor.run(
        faker.person.firstName(),
        faker.person.lastName(),
        faker.location.country(),
        faker.number.int({ min: 1940, max: 2000 })
      );
    }

    // Books
    const insertBook = sqlite.db.prepare(
      "INSERT INTO books (title, author_id, publisher_id, genre, isbn, price, pages, published_date, stock) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    const usedIsbns = new Set<string>();
    for (let i = 0; i < NUM_BOOKS; i++) {
      let isbn: string;
      do {
        isbn = faker.commerce.isbn();
      } while (usedIsbns.has(isbn));
      usedIsbns.add(isbn);

      insertBook.run(
        faker.lorem.words({ min: 1, max: 5 }).replace(/^\w/, (c) => c.toUpperCase()),
        faker.number.int({ min: 1, max: NUM_AUTHORS }),
        faker.number.int({ min: 1, max: NUM_PUBLISHERS }),
        faker.helpers.arrayElement(genres),
        isbn,
        parseFloat(faker.commerce.price({ min: 5, max: 60 })),
        faker.number.int({ min: 80, max: 900 }),
        faker.date.between({ from: "2000-01-01", to: "2025-01-01" }).toISOString().split("T")[0]!,
        faker.number.int({ min: 0, max: 150 })
      );
    }

    // Customers
    const insertCustomer = sqlite.db.prepare(
      "INSERT INTO customers (first_name, last_name, email, city, country, joined_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    const usedEmails = new Set<string>();
    for (let i = 0; i < NUM_CUSTOMERS; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      let email: string;
      do {
        email = faker.internet.email({ firstName, lastName }).toLowerCase();
      } while (usedEmails.has(email));
      usedEmails.add(email);

      insertCustomer.run(
        firstName,
        lastName,
        email,
        faker.location.city(),
        faker.location.country(),
        faker.date.between({ from: "2022-01-01", to: "2025-01-01" }).toISOString()
      );
    }

    // Orders
    const statuses = ["pending", "shipped", "delivered", "returned"] as const;
    const insertOrder = sqlite.db.prepare(
      "INSERT INTO orders (customer_id, ordered_at, status) VALUES (?, ?, ?)"
    );
    for (let i = 0; i < NUM_ORDERS; i++) {
      insertOrder.run(
        faker.number.int({ min: 1, max: NUM_CUSTOMERS }),
        faker.date.between({ from: "2023-01-01", to: "2025-06-01" }).toISOString(),
        faker.helpers.arrayElement(statuses)
      );
    }

    // Order items (~500 total: 2–3 items per order on average)
    const insertOrderItem = sqlite.db.prepare(
      "INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES (?, ?, ?, ?)"
    );
    for (let orderId = 1; orderId <= NUM_ORDERS; orderId++) {
      const itemCount = faker.number.int({ min: 1, max: 5 });
      for (let j = 0; j < itemCount; j++) {
        insertOrderItem.run(
          orderId,
          faker.number.int({ min: 1, max: NUM_BOOKS }),
          faker.number.int({ min: 1, max: 4 }),
          parseFloat(faker.commerce.price({ min: 5, max: 60 }))
        );
      }
    }

    // Reviews
    const insertReview = sqlite.db.prepare(
      "INSERT INTO reviews (book_id, customer_id, rating, comment, reviewed_at) VALUES (?, ?, ?, ?, ?)"
    );
    const reviewPairs = new Set<string>();
    let reviewCount = 0;
    while (reviewCount < NUM_REVIEWS) {
      const bookId = faker.number.int({ min: 1, max: NUM_BOOKS });
      const customerId = faker.number.int({ min: 1, max: NUM_CUSTOMERS });
      const pairKey = `${customerId}-${bookId}`;
      if (reviewPairs.has(pairKey)) continue;
      reviewPairs.add(pairKey);

      insertReview.run(
        bookId,
        customerId,
        faker.number.int({ min: 1, max: 5 }),
        faker.helpers.maybe(() => faker.lorem.sentences({ min: 1, max: 3 }), { probability: 0.7 }) ?? null,
        faker.date.between({ from: "2023-06-01", to: "2025-06-01" }).toISOString()
      );
      reviewCount++;
    }

    // Wishlists
    const insertWishlist = sqlite.db.prepare(
      "INSERT INTO wishlists (customer_id, book_id, added_at) VALUES (?, ?, ?)"
    );
    const wishlistPairs = new Set<string>();
    let wishlistCount = 0;
    while (wishlistCount < NUM_WISHLISTS) {
      const customerId = faker.number.int({ min: 1, max: NUM_CUSTOMERS });
      const bookId = faker.number.int({ min: 1, max: NUM_BOOKS });
      const pairKey = `${customerId}-${bookId}`;
      if (wishlistPairs.has(pairKey)) continue;
      wishlistPairs.add(pairKey);

      insertWishlist.run(
        customerId,
        bookId,
        faker.date.between({ from: "2023-01-01", to: "2025-06-01" }).toISOString()
      );
      wishlistCount++;
    }
  }
}

export default BookstoreScenario;
