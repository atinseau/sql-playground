/*
 * 🏦 Banking
 *
 * A retail banking dataset. Customers open accounts at various branches,
 * perform transactions (deposits, withdrawals, transfers), and accumulate
 * a transaction history over time. Each account tracks its current balance,
 * and every transaction records the balance snapshot after it was applied.
 *
 * ## Schema
 *
 * BRANCHES — Physical bank locations across different cities and states.
 *   id, name, city, state, opened_at
 *
 * CUSTOMERS — Bank customers with personal information.
 *   id, first_name, last_name, email, phone, date_of_birth, created_at
 *
 * ACCOUNTS — Bank accounts linked to a customer and a branch. Each account
 *   has a type (checking, savings, or business), a current balance, and an
 *   active/inactive flag.
 *   id, customer_id → customers, branch_id → branches,
 *   account_type CHECK('checking','savings','business'),
 *   balance, opened_at, is_active
 *
 * TRANSACTIONS — Individual monetary operations on an account. Each row
 *   records the type (deposit, withdrawal, transfer), the amount, the
 *   resulting balance after the operation, a description, and a timestamp.
 *   id, account_id → accounts,
 *   type CHECK('deposit','withdrawal','transfer'),
 *   amount, balance_after, description, created_at
 *
 * TRANSFERS — A dedicated table linking two accounts involved in a transfer.
 *   Each transfer corresponds to two transactions (one withdrawal from the
 *   sender, one deposit to the receiver).
 *   id, from_account_id → accounts, to_account_id → accounts,
 *   amount, created_at
 *
 * ## Relations
 *
 *   branches ←── accounts ──→ customers
 *                   ↑
 *              transactions
 *
 *   accounts ←── transfers (from) ──→ accounts (to)
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class BankingScenario extends Scenario {
  readonly name = "banking";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Create tables ──────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      opened_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      date_of_birth TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      account_type TEXT NOT NULL CHECK(account_type IN ('checking','savings','business')),
      balance REAL NOT NULL DEFAULT 0,
      opened_at TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    )`);

    sqlite.db.run(`CREATE TABLE transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id),
      type TEXT NOT NULL CHECK(type IN ('deposit','withdrawal','transfer')),
      amount REAL NOT NULL,
      balance_after REAL NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_account_id INTEGER NOT NULL REFERENCES accounts(id),
      to_account_id INTEGER NOT NULL REFERENCES accounts(id),
      amount REAL NOT NULL,
      created_at TEXT NOT NULL
    )`);

    // ── Seed branches (10) ─────────────────────────────────────────

    const insertBranch = sqlite.db.prepare(
      "INSERT INTO branches (name, city, state, opened_at) VALUES (?, ?, ?, ?)"
    );
    for (let i = 0; i < 10; i++) {
      const city = faker.location.city();
      insertBranch.run(
        `${city} ${faker.helpers.arrayElement(["Main", "Central", "Downtown", "Westside", "Eastside", "Northgate", "Southpark", "Riverside", "Lakewood", "Highland"])} Branch`,
        city,
        faker.location.state(),
        faker.date.between({ from: "2010-01-01", to: "2022-12-31" }).toISOString()
      );
    }

    // ── Seed customers (60) ────────────────────────────────────────

    const insertCustomer = sqlite.db.prepare(
      "INSERT INTO customers (first_name, last_name, email, phone, date_of_birth, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 60; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      const phone: string = faker.phone.number() ?? faker.string.numeric(10);
      const dob = faker.date.between({ from: "1955-01-01", to: "2002-12-31" }).toISOString().split("T")[0]!;
      insertCustomer.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        phone,
        dob,
        faker.date.between({ from: "2022-01-01", to: "2024-06-01" }).toISOString()
      );
    }

    // ── Seed accounts (~100) ───────────────────────────────────────
    // Some customers get multiple accounts.

    const accountTypes = ["checking", "savings", "business"] as const;
    const insertAccount = sqlite.db.prepare(
      "INSERT INTO accounts (customer_id, branch_id, account_type, balance, opened_at, is_active) VALUES (?, ?, ?, ?, ?, ?)"
    );

    const totalAccounts = 100;
    // Track balances in memory so we can build realistic transactions later
    const accountBalances: number[] = [];

    for (let i = 0; i < totalAccounts; i++) {
      const initialBalance = parseFloat(
        faker.finance.amount({ min: 100, max: 25000, dec: 2 })
      );
      accountBalances.push(initialBalance);
      insertAccount.run(
        faker.number.int({ min: 1, max: 60 }),
        faker.number.int({ min: 1, max: 10 }),
        faker.helpers.arrayElement(accountTypes),
        initialBalance,
        faker.date.between({ from: "2022-06-01", to: "2024-06-01" }).toISOString(),
        faker.helpers.weightedArrayElement([
          { value: 1, weight: 9 },
          { value: 0, weight: 1 },
        ])
      );
    }

    // ── Seed transactions (~600) and transfers (~80) ───────────────

    const insertTransaction = sqlite.db.prepare(
      "INSERT INTO transactions (account_id, type, amount, balance_after, description, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    const insertTransfer = sqlite.db.prepare(
      "INSERT INTO transfers (from_account_id, to_account_id, amount, created_at) VALUES (?, ?, ?, ?)"
    );

    const transactionTypes = ["deposit", "withdrawal", "transfer"] as const;
    const depositDescriptions = [
      "Payroll direct deposit",
      "Cash deposit",
      "Check deposit",
      "Refund",
      "Interest credit",
      "Mobile deposit",
      "Wire transfer received",
    ];
    const withdrawalDescriptions = [
      "ATM withdrawal",
      "Debit card purchase",
      "Bill payment",
      "Online purchase",
      "Check payment",
      "Wire transfer sent",
      "Utility payment",
      "Rent payment",
    ];

    // Generate ~520 non-transfer transactions
    const nonTransferCount = 520;
    for (let i = 0; i < nonTransferCount; i++) {
      const accountId = faker.number.int({ min: 1, max: totalAccounts });
      const type = faker.helpers.weightedArrayElement([
        { value: "deposit" as const, weight: 5 },
        { value: "withdrawal" as const, weight: 5 },
      ]);

      const amount = parseFloat(
        faker.finance.amount({ min: 10, max: 5000, dec: 2 })
      );

      if (type === "deposit") {
        accountBalances[accountId - 1]! += amount;
      } else {
        accountBalances[accountId - 1]! -= amount;
      }
      const balanceAfter = parseFloat(accountBalances[accountId - 1]!.toFixed(2));

      const description =
        type === "deposit"
          ? faker.helpers.arrayElement(depositDescriptions)
          : faker.helpers.arrayElement(withdrawalDescriptions);

      insertTransaction.run(
        accountId,
        type,
        amount,
        balanceAfter,
        description,
        faker.date.between({ from: "2023-01-01", to: "2025-06-01" }).toISOString()
      );
    }

    // Generate ~80 transfers (each creates 2 transactions)
    const transferCount = 80;
    for (let i = 0; i < transferCount; i++) {
      let fromAccountId = faker.number.int({ min: 1, max: totalAccounts });
      let toAccountId = faker.number.int({ min: 1, max: totalAccounts });
      // Ensure sender ≠ receiver
      while (toAccountId === fromAccountId) {
        toAccountId = faker.number.int({ min: 1, max: totalAccounts });
      }

      const amount = parseFloat(
        faker.finance.amount({ min: 50, max: 3000, dec: 2 })
      );
      const createdAt = faker.date
        .between({ from: "2023-01-01", to: "2025-06-01" })
        .toISOString();

      // Update in-memory balances
      accountBalances[fromAccountId - 1]! -= amount;
      accountBalances[toAccountId - 1]! += amount;

      const fromBalanceAfter = parseFloat(
        accountBalances[fromAccountId - 1]!.toFixed(2)
      );
      const toBalanceAfter = parseFloat(
        accountBalances[toAccountId - 1]!.toFixed(2)
      );

      // Withdrawal side
      insertTransaction.run(
        fromAccountId,
        "transfer",
        amount,
        fromBalanceAfter,
        `Transfer to account #${toAccountId}`,
        createdAt
      );

      // Deposit side
      insertTransaction.run(
        toAccountId,
        "transfer",
        amount,
        toBalanceAfter,
        `Transfer from account #${fromAccountId}`,
        createdAt
      );

      // Transfer record
      insertTransfer.run(fromAccountId, toAccountId, amount, createdAt);
    }

    // ── Update final account balances ──────────────────────────────

    const updateBalance = sqlite.db.prepare(
      "UPDATE accounts SET balance = ? WHERE id = ?"
    );
    for (let i = 0; i < totalAccounts; i++) {
      updateBalance.run(parseFloat(accountBalances[i]!.toFixed(2)), i + 1);
    }
  }
}

export default BankingScenario;
