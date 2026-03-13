/*
 * 🏢 Employees & Departments
 *
 * Une entreprise avec ~88 employés répartis dans 8 départements.
 *
 * Chaque département (Engineering, Marketing, Sales, …) a un nom et un budget annuel.
 *
 * Chaque employé appartient à UN département et a un salaire actuel. Il a aussi
 * un manager — qui est lui-même un employé. Les managers de département n'ont pas
 * de manager (manager_id est NULL). C'est une relation récursive : la table employees
 * pointe vers elle-même. Ça permet de reconstituer l'arborescence hiérarchique.
 *
 * L'historique de salaire trace chaque changement de rémunération d'un employé.
 * Chaque entrée a une date de début (effective_date) et une date de fin (end_date).
 * Quand end_date est NULL, c'est le salaire en cours. Ça permet de calculer des
 * évolutions, des augmentations moyennes, etc.
 *
 * ## Relations
 *
 *   departments 1──────N employees
 *                          │
 *                          ├── manager_id → employees.id  (self-join, NULL = top manager)
 *                          │
 *                          └──N salary_history
 *
 * ## Champs disponibles
 *
 * departments
 *   id, name, budget
 *
 * employees
 *   id, first_name, last_name, email, hire_date, salary,
 *   department_id (→ departments), manager_id (→ employees, nullable)
 *
 * salary_history
 *   id, employee_id (→ employees), salary, effective_date, end_date (nullable)
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class EmployeesScenario extends Scenario {
  readonly name = "employees";
  protected adapter!: DatabaseAdapter;

  setup(): void {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    sqlite.db.run(`
      CREATE TABLE departments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        budget REAL NOT NULL
      )
    `);

    sqlite.db.run(`
      CREATE TABLE employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        hire_date TEXT NOT NULL,
        salary REAL NOT NULL,
        department_id INTEGER NOT NULL,
        manager_id INTEGER,
        FOREIGN KEY (department_id) REFERENCES departments(id),
        FOREIGN KEY (manager_id) REFERENCES employees(id)
      )
    `);

    sqlite.db.run(`
      CREATE TABLE salary_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        salary REAL NOT NULL,
        effective_date TEXT NOT NULL,
        end_date TEXT,
        FOREIGN KEY (employee_id) REFERENCES employees(id)
      )
    `);

    // Seed departments
    const departmentNames = [
      "Engineering",
      "Marketing",
      "Sales",
      "Human Resources",
      "Finance",
      "Operations",
      "Legal",
      "Customer Support",
    ];

    const insertDept = sqlite.db.prepare(
      "INSERT INTO departments (name, budget) VALUES (?, ?)"
    );

    for (const name of departmentNames) {
      const budget = faker.number.int({ min: 100_000, max: 2_000_000 });
      insertDept.run(name, budget);
    }

    // Seed employees — first pass: managers (no manager_id)
    const insertEmployee = sqlite.db.prepare(
      "INSERT INTO employees (first_name, last_name, email, hire_date, salary, department_id, manager_id) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    const managerIds: number[] = [];

    // One manager per department
    for (let deptId = 1; deptId <= departmentNames.length; deptId++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      const email = faker.internet
        .email({ firstName, lastName })
        .toLowerCase();
      const hireDate = faker.date
        .past({ years: 10 })
        .toISOString()
        .split("T")[0]!;
      const salary = faker.number.int({ min: 80_000, max: 150_000 });

      insertEmployee.run(
        firstName,
        lastName,
        email,
        hireDate,
        salary,
        deptId,
        null
      );
      managerIds.push(deptId); // id matches insertion order
    }

    // Second pass: regular employees
    const totalEmployees = 80;
    for (let i = 0; i < totalEmployees; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      const email = faker.internet
        .email({ firstName, lastName, provider: "company.com" })
        .toLowerCase()
        + i; // ensure uniqueness
      const deptId = faker.number.int({ min: 1, max: departmentNames.length });
      const managerId = managerIds[deptId - 1]!;
      const hireDate = faker.date
        .past({ years: 5 })
        .toISOString()
        .split("T")[0]!;
      const salary = faker.number.int({ min: 35_000, max: 120_000 });

      insertEmployee.run(
        firstName,
        lastName,
        email,
        hireDate,
        salary,
        deptId,
        managerId
      );
    }

    // Seed salary history
    const insertSalaryHistory = sqlite.db.prepare(
      "INSERT INTO salary_history (employee_id, salary, effective_date, end_date) VALUES (?, ?, ?, ?)"
    );

    const allEmployees = sqlite.db
      .query("SELECT id, salary, hire_date FROM employees")
      .all() as { id: number; salary: number; hire_date: string }[];

    for (const emp of allEmployees) {
      // Create 1-3 historical salary records
      const historyCount = faker.number.int({ min: 1, max: 3 });
      let currentSalary = emp.salary;
      let endDate: string | null = null;

      for (let h = 0; h < historyCount; h++) {
        const previousSalary = Math.round(
          currentSalary * faker.number.float({ min: 0.75, max: 0.95 })
        );
        const effectiveDate = faker.date
          .past({ years: 3 })
          .toISOString()
          .split("T")[0]!;

        insertSalaryHistory.run(
          emp.id,
          previousSalary,
          effectiveDate,
          endDate
        );

        endDate = effectiveDate;
        currentSalary = previousSalary;
      }
    }
  }

}

export default EmployeesScenario;
