/*
 * 📚 Library — Bibliothèque municipale
 *
 * On modélise une bibliothèque municipale. Des auteurs écrivent des livres.
 * La bibliothèque possède un ou plusieurs exemplaires de chaque livre.
 * Des membres (abonnés) s'inscrivent et empruntent des livres.
 * Chaque emprunt a une date de prêt, une date de retour prévue (due_date),
 * et éventuellement une date de retour effective — si return_date est NULL,
 * le livre n'a pas encore été rendu.
 *
 *
 * ## Relations
 *
 *   auteur ──< livre ──< emprunt >── membre
 *
 * - Un auteur écrit plusieurs livres, un livre a un seul auteur.
 * - Un livre peut être emprunté plusieurs fois (par différents membres, ou le même).
 * - Un membre peut avoir plusieurs emprunts en cours ou passés.
 * - Un emprunt lie UN livre à UN membre à une date donnée.
 *
 *
 * ## Données disponibles
 *
 * authors
 *   id, first_name, last_name, birth_year, nationality
 *
 * books
 *   id, title, author_id → authors, genre, isbn
 *   published_year, copies_total, copies_available
 *   → copies_available peut être 0 (tout est prêté)
 *
 * members
 *   id, first_name, last_name, email, membership_date
 *   is_active (1 = actif, 0 = désactivé)
 *
 * loans
 *   id, book_id → books, member_id → members
 *   loan_date, due_date, return_date
 *   → return_date est NULL quand le livre n'est pas encore rendu
 *   → si return_date > due_date, le retour est en retard
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class LibraryScenario extends Scenario {
  readonly name = "library";
  protected adapter!: DatabaseAdapter;

  setup(): void {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    sqlite.db.run(`
      CREATE TABLE authors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        birth_year INTEGER,
        nationality TEXT
      )
    `);

    sqlite.db.run(`
      CREATE TABLE books (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        author_id INTEGER NOT NULL,
        genre TEXT NOT NULL,
        isbn TEXT UNIQUE NOT NULL,
        published_year INTEGER NOT NULL,
        copies_total INTEGER NOT NULL DEFAULT 1,
        copies_available INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (author_id) REFERENCES authors(id)
      )
    `);

    sqlite.db.run(`
      CREATE TABLE members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        membership_date TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1
      )
    `);

    sqlite.db.run(`
      CREATE TABLE loans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        book_id INTEGER NOT NULL,
        member_id INTEGER NOT NULL,
        loan_date TEXT NOT NULL,
        due_date TEXT NOT NULL,
        return_date TEXT,
        FOREIGN KEY (book_id) REFERENCES books(id),
        FOREIGN KEY (member_id) REFERENCES members(id)
      )
    `);

    // Seed authors
    const genres = [
      "Fiction",
      "Science Fiction",
      "Fantasy",
      "Mystery",
      "Romance",
      "History",
      "Biography",
      "Science",
      "Philosophy",
      "Poetry",
    ];
    const nationalities = [
      "French",
      "American",
      "British",
      "German",
      "Japanese",
      "Colombian",
      "Russian",
      "Italian",
      "Canadian",
      "Australian",
    ];

    const insertAuthor = sqlite.db.prepare(
      `INSERT INTO authors (first_name, last_name, birth_year, nationality) VALUES (?, ?, ?, ?)`
    );
    const authorCount = 30;
    for (let i = 0; i < authorCount; i++) {
      insertAuthor.run(
        faker.person.firstName(),
        faker.person.lastName(),
        faker.number.int({ min: 1920, max: 1995 }),
        faker.helpers.arrayElement(nationalities)
      );
    }

    // Seed books
    const insertBook = sqlite.db.prepare(
      `INSERT INTO books (title, author_id, genre, isbn, published_year, copies_total, copies_available) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const bookCount = 120;
    for (let i = 0; i < bookCount; i++) {
      const copies = faker.number.int({ min: 1, max: 5 });
      insertBook.run(
        faker.lorem.words({ min: 2, max: 5 }).replace(/^\w/, (c) => c.toUpperCase()),
        faker.number.int({ min: 1, max: authorCount }),
        faker.helpers.arrayElement(genres),
        faker.string.nanoid(13),
        faker.number.int({ min: 1950, max: 2024 }),
        copies,
        faker.number.int({ min: 0, max: copies })
      );
    }

    // Seed members
    const insertMember = sqlite.db.prepare(
      `INSERT INTO members (first_name, last_name, email, membership_date, is_active) VALUES (?, ?, ?, ?, ?)`
    );
    const memberCount = 60;
    for (let i = 0; i < memberCount; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertMember.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        faker.date
          .between({ from: "2018-01-01", to: "2024-06-01" })
          .toISOString()
          .split("T")[0]!,
        faker.datatype.boolean({ probability: 0.85 }) ? 1 : 0
      );
    }

    // Seed loans
    const insertLoan = sqlite.db.prepare(
      `INSERT INTO loans (book_id, member_id, loan_date, due_date, return_date) VALUES (?, ?, ?, ?, ?)`
    );
    const loanCount = 250;
    for (let i = 0; i < loanCount; i++) {
      const loanDate = faker.date.between({
        from: "2022-01-01",
        to: "2025-05-01",
      });
      const dueDate = new Date(loanDate);
      dueDate.setDate(dueDate.getDate() + 21); // 3-week loan period

      let returnDate: string | null = null;
      const hasReturned = faker.datatype.boolean({ probability: 0.75 });
      if (hasReturned) {
        const returned = new Date(loanDate);
        // Some return on time, some late
        returned.setDate(
          returned.getDate() + faker.number.int({ min: 1, max: 35 })
        );
        returnDate = returned.toISOString().split("T")[0]!;
      }

      insertLoan.run(
        faker.number.int({ min: 1, max: bookCount }),
        faker.number.int({ min: 1, max: memberCount }),
        loanDate.toISOString().split("T")[0]!,
        dueDate.toISOString().split("T")[0]!,
        returnDate
      );
    }
  }

}

export default LibraryScenario;
