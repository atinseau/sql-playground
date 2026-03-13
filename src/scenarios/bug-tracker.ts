/*
 * 🐛 Bug Tracker
 *
 * A project management and bug tracking system, similar to Jira or Linear.
 * Teams organize work into projects and sprints. Users create tickets (bugs,
 * features, tasks, improvements), assign them to developers, tag them with
 * labels, and discuss progress through comments.
 *
 * ─── How the data is connected ───
 *
 * A user (users) can own projects, create tickets, be assigned to tickets, and
 * write comments. Each user has a role: developer, tester, manager, or admin.
 *
 * A project (projects) belongs to an owner (a user). Projects contain sprints
 * and tickets. Sprints represent time-boxed iterations within a project and
 * go through planning → active → completed states.
 *
 * A ticket (tickets) belongs to a project and optionally to a sprint. It has a
 * creator and an optional assignee (both users). Tickets have a type (bug,
 * feature, task, improvement), a priority (critical, high, medium, low), and a
 * status (open, in_progress, in_review, resolved, closed). Resolved tickets
 * have a resolved_at timestamp so you can compute resolution time.
 *
 * Labels (labels) are global tags like "frontend", "backend", "urgent", etc.
 * The ticket_labels junction table creates a many-to-many relationship between
 * tickets and labels — a ticket can have multiple labels, and a label can be
 * applied to many tickets.
 *
 * Comments (comments) are tied to both a ticket and a user, forming a
 * discussion thread on each ticket.
 *
 * ─── Tables and columns ───
 *
 * users
 *   id, username (UNIQUE), email (UNIQUE), role, created_at
 *   role: 'developer' | 'tester' | 'manager' | 'admin'
 *
 * projects
 *   id, name, description, owner_id → users, created_at
 *
 * sprints
 *   id, project_id → projects, name, start_date, end_date, status
 *   status: 'planning' | 'active' | 'completed'
 *
 * labels
 *   id, name (UNIQUE), color
 *
 * tickets
 *   id, project_id → projects, sprint_id → sprints (nullable),
 *   creator_id → users, assignee_id → users (nullable),
 *   title, description, type, priority, status, created_at, resolved_at (nullable)
 *   type: 'bug' | 'feature' | 'task' | 'improvement'
 *   priority: 'critical' | 'high' | 'medium' | 'low'
 *   status: 'open' | 'in_progress' | 'in_review' | 'resolved' | 'closed'
 *
 * ticket_labels
 *   ticket_id → tickets, label_id → labels
 *   PRIMARY KEY (ticket_id, label_id)
 *
 * comments
 *   id, ticket_id → tickets, user_id → users, content, created_at
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class BugTrackerScenario extends Scenario {
  readonly name = "bug-tracker";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Schema ──

    sqlite.db.run(`CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK(role IN ('developer', 'tester', 'manager', 'admin')),
      created_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      owner_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id)
    )`);

    sqlite.db.run(`CREATE TABLE sprints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('planning', 'active', 'completed')),
      FOREIGN KEY (project_id) REFERENCES projects(id)
    )`);

    sqlite.db.run(`CREATE TABLE labels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      sprint_id INTEGER,
      creator_id INTEGER NOT NULL,
      assignee_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      type TEXT NOT NULL CHECK(type IN ('bug', 'feature', 'task', 'improvement')),
      priority TEXT NOT NULL CHECK(priority IN ('critical', 'high', 'medium', 'low')),
      status TEXT NOT NULL CHECK(status IN ('open', 'in_progress', 'in_review', 'resolved', 'closed')),
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      FOREIGN KEY (project_id) REFERENCES projects(id),
      FOREIGN KEY (sprint_id) REFERENCES sprints(id),
      FOREIGN KEY (creator_id) REFERENCES users(id),
      FOREIGN KEY (assignee_id) REFERENCES users(id)
    )`);

    sqlite.db.run(`CREATE TABLE ticket_labels (
      ticket_id INTEGER NOT NULL,
      label_id INTEGER NOT NULL,
      PRIMARY KEY (ticket_id, label_id),
      FOREIGN KEY (ticket_id) REFERENCES tickets(id),
      FOREIGN KEY (label_id) REFERENCES labels(id)
    )`);

    sqlite.db.run(`CREATE TABLE comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    // ── Seed users (15) ──

    const userCount = 15;
    const roles = ["developer", "developer", "developer", "developer", "tester", "tester", "manager", "admin"] as const;
    const insertUser = sqlite.db.prepare(
      `INSERT INTO users (username, email, role, created_at) VALUES (?, ?, ?, ?)`
    );

    const usedUsernames = new Set<string>();
    for (let i = 0; i < userCount; i++) {
      let username: string;
      do {
        username = faker.internet.username().toLowerCase().replace(/[^a-z0-9_]/g, "_");
      } while (usedUsernames.has(username));
      usedUsernames.add(username);

      insertUser.run(
        username,
        faker.internet.email({ firstName: username }),
        faker.helpers.arrayElement(roles),
        faker.date.past({ years: 2 }).toISOString()
      );
    }

    // ── Seed projects (5) ──

    const projectCount = 5;
    const projectNames = [
      "Phoenix Platform",
      "Nova Mobile App",
      "Atlas Data Pipeline",
      "Mercury API Gateway",
      "Orbit Dashboard",
    ];
    const insertProject = sqlite.db.prepare(
      `INSERT INTO projects (name, description, owner_id, created_at) VALUES (?, ?, ?, ?)`
    );

    for (let i = 0; i < projectCount; i++) {
      insertProject.run(
        projectNames[i]!,
        faker.company.catchPhrase(),
        faker.number.int({ min: 1, max: userCount }),
        faker.date.past({ years: 1, refDate: new Date("2024-06-01") }).toISOString()
      );
    }

    // ── Seed sprints (12) ──

    const sprintCount = 12;
    const sprintStatuses = ["planning", "active", "completed", "completed", "completed"] as const;
    const insertSprint = sqlite.db.prepare(
      `INSERT INTO sprints (project_id, name, start_date, end_date, status) VALUES (?, ?, ?, ?, ?)`
    );

    // Distribute sprints across projects: ~2-3 per project
    let sprintIndex = 0;
    for (let p = 1; p <= projectCount; p++) {
      const sprintsForProject = p <= 2 ? 3 : 2; // first 2 projects get 3, rest get 2 → total 12
      for (let s = 0; s < sprintsForProject && sprintIndex < sprintCount; s++) {
        const startDate = faker.date.between({
          from: new Date("2024-01-01"),
          to: new Date("2025-03-01"),
        });
        const endDate = new Date(startDate.getTime() + 14 * 24 * 60 * 60 * 1000); // 2-week sprint

        insertSprint.run(
          p,
          `Sprint ${s + 1}`,
          startDate.toISOString().split("T")[0]!,
          endDate.toISOString().split("T")[0]!,
          faker.helpers.arrayElement(sprintStatuses)
        );
        sprintIndex++;
      }
    }

    // ── Seed labels (8) ──

    const labelData = [
      { name: "frontend", color: "#3B82F6" },
      { name: "backend", color: "#10B981" },
      { name: "urgent", color: "#EF4444" },
      { name: "documentation", color: "#8B5CF6" },
      { name: "UX", color: "#F59E0B" },
      { name: "performance", color: "#EC4899" },
      { name: "security", color: "#DC2626" },
      { name: "database", color: "#6366F1" },
    ];
    const labelCount = labelData.length;
    const insertLabel = sqlite.db.prepare(
      `INSERT INTO labels (name, color) VALUES (?, ?)`
    );

    for (const label of labelData) {
      insertLabel.run(label.name, label.color);
    }

    // ── Seed tickets (200) ──

    const ticketCount = 200;
    const ticketTypes = ["bug", "bug", "bug", "feature", "feature", "task", "task", "improvement"] as const;
    const priorities = ["critical", "high", "high", "medium", "medium", "medium", "low", "low"] as const;
    const statuses = ["open", "open", "in_progress", "in_progress", "in_review", "resolved", "resolved", "closed"] as const;

    const insertTicket = sqlite.db.prepare(
      `INSERT INTO tickets (project_id, sprint_id, creator_id, assignee_id, title, description, type, priority, status, created_at, resolved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const bugTitles = [
      "Login page crashes on submit",
      "Broken layout on mobile Safari",
      "API returns 500 on empty payload",
      "Memory leak in background worker",
      "Date picker shows wrong timezone",
      "Search results not paginated",
      "Export CSV missing headers",
      "Notification emails sent twice",
      "Dashboard chart data stale after refresh",
      "Permission check bypassed for admin route",
    ];

    const featureTitles = [
      "Add dark mode support",
      "Implement two-factor authentication",
      "Add bulk import from CSV",
      "Create webhook integration",
      "Support markdown in comments",
      "Add user activity timeline",
      "Implement real-time notifications",
      "Add project archiving",
    ];

    for (let i = 0; i < ticketCount; i++) {
      const projectId = faker.number.int({ min: 1, max: projectCount });
      const status = faker.helpers.arrayElement(statuses);
      const ticketType = faker.helpers.arrayElement(ticketTypes);

      // ~60% of tickets belong to a sprint, rest are backlog
      const sprintId = faker.helpers.maybe(
        () => faker.number.int({ min: 1, max: sprintCount }),
        { probability: 0.6 }
      ) ?? null;

      // ~75% of tickets have an assignee
      const assigneeId = faker.helpers.maybe(
        () => faker.number.int({ min: 1, max: userCount }),
        { probability: 0.75 }
      ) ?? null;

      const createdAt = faker.date.between({
        from: new Date("2024-01-01"),
        to: new Date("2025-05-01"),
      });

      // resolved_at only for resolved/closed tickets
      let resolvedAt: string | null = null;
      if (status === "resolved" || status === "closed") {
        const resolveDate = new Date(
          createdAt.getTime() +
          faker.number.int({ min: 1, max: 30 }) * 24 * 60 * 60 * 1000
        );
        resolvedAt = resolveDate.toISOString();
      }

      let title: string;
      if (ticketType === "bug") {
        title = faker.helpers.arrayElement(bugTitles) + (i > 30 ? ` (#${i})` : "");
      } else if (ticketType === "feature") {
        title = faker.helpers.arrayElement(featureTitles) + (i > 30 ? ` (#${i})` : "");
      } else {
        title = faker.hacker.phrase();
      }

      insertTicket.run(
        projectId,
        sprintId,
        faker.number.int({ min: 1, max: userCount }),
        assigneeId,
        title,
        faker.lorem.sentences({ min: 1, max: 3 }),
        ticketType,
        faker.helpers.arrayElement(priorities),
        status,
        createdAt.toISOString(),
        resolvedAt
      );
    }

    // ── Seed ticket_labels (~300) ──

    const ticketLabelSet = new Set<string>();
    const insertTicketLabel = sqlite.db.prepare(
      `INSERT OR IGNORE INTO ticket_labels (ticket_id, label_id) VALUES (?, ?)`
    );

    // Each ticket gets 1-3 labels on average to reach ~300 associations
    for (let i = 0; i < 350; i++) {
      const ticketId = faker.number.int({ min: 1, max: ticketCount });
      const labelId = faker.number.int({ min: 1, max: labelCount });
      const key = `${ticketId}-${labelId}`;
      if (ticketLabelSet.has(key)) continue;
      ticketLabelSet.add(key);

      insertTicketLabel.run(ticketId, labelId);
    }

    // ── Seed comments (500) ──

    const commentCount = 500;
    const insertComment = sqlite.db.prepare(
      `INSERT INTO comments (ticket_id, user_id, content, created_at) VALUES (?, ?, ?, ?)`
    );

    const commentTemplates = [
      "I can reproduce this on the latest build.",
      "Looks like a regression from the last release.",
      "I'll take a look at this today.",
      "Could you provide more details on the expected behavior?",
      "Fixed in the latest commit, pending review.",
      "This might be related to the database migration we ran last week.",
      "Moving this to in_review — ready for QA.",
      "Confirmed fixed. Closing.",
      "Reopening — the fix didn't cover the edge case.",
      "Added a unit test to prevent regression.",
    ];

    for (let i = 0; i < commentCount; i++) {
      const ticketId = faker.number.int({ min: 1, max: ticketCount });
      const content = faker.helpers.maybe(
        () => faker.helpers.arrayElement(commentTemplates),
        { probability: 0.4 }
      ) ?? faker.lorem.sentences({ min: 1, max: 3 });

      insertComment.run(
        ticketId,
        faker.number.int({ min: 1, max: userCount }),
        content,
        faker.date.between({
          from: new Date("2024-02-01"),
          to: new Date("2025-05-15"),
        }).toISOString()
      );
    }
  }
}

export default BugTrackerScenario;
