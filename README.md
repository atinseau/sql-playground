# SQL Playground

A local practice environment for learning SQL. Pick a scenario, write queries in your editor, and see results instantly — no setup, no cloud, no accounts.

Each scenario spins up an in-memory database pre-loaded with realistic fake data (names, dates, prices, etc.) so you can focus on writing SQL instead of building datasets.

## Getting Started

```sh
bun install
```

List all available scenarios and exercises:

```sh
bun src/index.ts
```

## Playground Mode

Pick a scenario and start practicing freely:

```sh
bun src/index.ts ecommerce
```

This does three things:

1. Seeds a database with the scenario's schema and data
2. Creates a `playground.sql` file (if it doesn't exist)
3. Watches that file — every time you save, all queries are re-executed and results are printed to the terminal

Open `playground.sql` in your editor, write some SQL, save, and check the terminal. That's it.

```
 ┌─────────────────────┐       ┌──────────────────┐
 │   playground.sql     │       │    Terminal       │
 │                      │ save  │                   │
 │  SELECT ...          │──────▶│  📊 Results       │
 │  FROM orders         │       │  ┌──┬──────┬───┐  │
 │  JOIN customers ...  │       │  │id│ name │...│  │
 │                      │       │  └──┴──────┴───┘  │
 └─────────────────────┘       └──────────────────┘
```

- Write as many queries as you want, separated by `;`
- `SELECT`, `WITH`, `EXPLAIN`, and `PRAGMA` statements return rows
- `INSERT`, `UPDATE`, `DELETE` statements report affected row count
- Errors are shown inline — fix the query, save again
- The database resets every time you restart the process, so you can't break anything

## Exercise Mode

Pick an exercise and solve it:

```sh
bun src/index.ts exercices/001-nombre-commandes-par-client.sql
```

This does three things:

1. Reads the exercise file and detects which scenario to load automatically
2. Seeds the database — you never need to specify the scenario yourself
3. Watches the exercise file — every save re-executes your query and prints results

Each exercise file is a `.sql` file that contains the problem statement, a hint (for harder ones), and the expected output format — all as SQL comments. You write your query at the bottom of the file, below the `✏️` marker.

```
 ┌──────────────────────────────┐       ┌──────────────────────┐
 │  exercices/001-....sql        │       │    Terminal           │
 │                               │       │                       │
 │  -- 🎯 Exercice : ...        │       │  ╔════════════════╗   │
 │  -- 📊 Scénario : ecommerce  │       │  ║ 🎯 Titre       ║   │
 │  -- ...                       │       │  ║ 📎 scenario.ts  ║   │
 │  -- ✏️ Écris ta requête :    │       │  ╚════════════════╝   │
 │                               │ save  │                       │
 │  SELECT ...                   │──────▶│  📊 Tables: ...       │
 │  FROM customers c             │       │  📤 Résultat :        │
 │  JOIN orders o ON ...         │       │  ┌──┬──────┬───┐      │
 │                               │       │  │id│ name │...│      │
 └──────────────────────────────┘       └──┴──┴──────┴───┘──────┘
```

### Available exercises

There are **20 exercises** covering a range of difficulties:

| # | Exercise | Scenario | Difficulty |
|---|----------|----------|------------|
| 001 | Nombre de commandes par client | `ecommerce` | ⭐ |
| 002 | Top 5 des aéroports au départ | `airline` | ⭐⭐ |
| 003 | Livres jamais empruntés | `library` | ⭐⭐ |
| 004 | Artistes les plus écoutés | `music-streaming` | ⭐⭐ |
| 005 | Solde total par type de compte | `banking` | ⭐ |
| 006 | Classement des équipes | `sports-league` | ⭐⭐⭐ |
| 007 | Plat le plus commandé par catégorie | `restaurant-orders` | ⭐⭐⭐ |
| 008 | Utilisateurs avec le plus d'amis | `social-network` | ⭐⭐ |
| 009 | Bugs ouverts depuis plus de 30 jours | `bug-tracker` | ⭐⭐ |
| 010 | Variation journalière moyenne par action | `stock-market` | ⭐⭐⭐ |
| 011 | Véhicules sans maintenance | `fleet-management` | ⭐⭐ |
| 012 | Revenu Mensuel Récurrent (MRR) | `saas-billing` | ⭐⭐⭐⭐ |
| 013 | Taux de complétion par cours | `online-courses` | ⭐⭐⭐ |
| 014 | Candidat gagnant par région | `election-results` | ⭐⭐⭐ |
| 015 | Prix moyen au m² par ville | `real-estate` | ⭐⭐ |
| 016 | Clients avec plus de 2 sinistres | `insurance` | ⭐⭐ |
| 017 | Produits sous le seuil de stock | `warehouse` | ⭐ |
| 018 | Offres par entreprise avec salaire moyen | `job-board` | ⭐⭐⭐ |
| 019 | Streak de jours consécutifs d'activité | `fitness-tracker` | ⭐⭐⭐⭐⭐ |
| 020 | Patients actuellement hospitalisés | `hospital-management` | ⭐ |

## Scenarios

Each scenario is a self-contained dataset designed to practice specific SQL concepts. The schemas are small enough to understand quickly, but rich enough to write interesting queries.

There are **28 scenarios** organized by theme:

### 🏪 Business & Commerce

| Scenario | Theme | Tables |
|----------|-------|--------|
| `ecommerce` | Online store | categories, products, customers, orders, order_items |
| `restaurant-orders` | Food delivery | restaurants, menu_items, customers, orders, order_items, reviews |
| `bookstore` | Book sales | publishers, authors, books, customers, orders, order_items, reviews, wishlists |
| `real-estate` | Property market | agents, clients, properties, visits, offers, contracts |

### 💰 Finance & Insurance

| Scenario | Theme | Tables |
|----------|-------|--------|
| `banking` | Bank accounts | branches, customers, accounts, transactions, transfers |
| `insurance` | Policies & claims | agents, customers, policies, claims, reimbursements |
| `saas-billing` | Subscriptions | plans, customers, subscriptions, invoices, payments, plan_changes |
| `stock-market` | Trading | stocks, daily_prices, investors, portfolios, trades |

### 👥 People & Organizations

| Scenario | Theme | Tables |
|----------|-------|--------|
| `employees` | Company HR | departments, employees, salary_history |
| `school-grades` | University | teachers, subjects, students, classes, enrollments, grades |
| `hospital-management` | Hospital | departments, doctors, patients, admissions, prescriptions |
| `job-board` | Recruitment | companies, jobs, candidates, applications, interviews |

### 🌐 Tech & Digital

| Scenario | Theme | Tables |
|----------|-------|--------|
| `social-network` | Social platform | users, posts, comments, likes, friendships |
| `chat-app` | Messaging | users, conversations, conversation_members, messages, reactions, read_receipts |
| `bug-tracker` | Issue tracking | users, projects, sprints, labels, tickets, ticket_labels, comments |
| `analytics` | Web analytics | pages, users, sessions, pageviews, events |
| `online-courses` | E-learning | instructors, courses, modules, lessons, students, enrollments, lesson_progress, certificates |

### 🎭 Entertainment & Culture

| Scenario | Theme | Tables |
|----------|-------|--------|
| `library` | Municipal library | authors, books, members, loans |
| `movie-database` | Film database | directors, genres, movies, actors, castings, reviews |
| `music-streaming` | Music platform | artists, albums, tracks, users, playlists, playlist_tracks, listening_history |
| `sports-league` | Football league | teams, players, seasons, matches, goals, cards |

### 🚚 Logistics & Operations

| Scenario | Theme | Tables |
|----------|-------|--------|
| `warehouse` | Inventory | warehouses, suppliers, products, locations, inventory, stock_movements, purchase_orders |
| `airline` | Air travel | airports, aircraft, flights, passengers, bookings |
| `fleet-management` | Vehicle fleet | vehicles, drivers, trips, fuel_logs, maintenance |
| `city-transport` | Public transit | lines, stops, line_stops, schedules, passages, incidents |

### 🏥 Health & Wellness

| Scenario | Theme | Tables |
|----------|-------|--------|
| `veterinary-clinic` | Vet practice | owners, animals, veterinarians, appointments, vaccinations, treatments |
| `fitness-tracker` | Workout tracking | users, activity_types, workouts, goals, body_metrics |

### 🏛️ Public & Government

| Scenario | Theme | Tables |
|----------|-------|--------|
| `election-results` | Elections | regions, polling_stations, parties, candidates, elections, results |

### Finding the schema

Each scenario file in `src/scenarios/` starts with a detailed block comment describing:

- The full schema (tables, columns, foreign keys)
- How the tables relate to each other
- What NULL values mean in context

Read the comment at the top of the scenario file before you start writing queries — it's your cheat sheet.

## SQL Concepts by Difficulty

Not sure where to start? Here's a rough progression:

### Beginner

- `SELECT`, `WHERE`, `ORDER BY`, `LIMIT`
- `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`
- `GROUP BY`, `HAVING`
- Basic `JOIN` (two tables)

**Good starting scenarios:** `ecommerce`, `library`, `bookstore`
**Good starting exercises:** 001, 005, 017, 020

### Intermediate

- Multi-table JOINs (3+ tables)
- `LEFT JOIN` to find missing data (e.g. customers with no orders)
- Subqueries in `WHERE` and `SELECT`
- `CASE WHEN` for conditional logic
- Date functions and filtering
- `NULL` handling (`IS NULL`, `COALESCE`)

**Good scenarios:** `hospital-management`, `restaurant-orders`, `movie-database`, `veterinary-clinic`, `warehouse`
**Good exercises:** 002, 003, 004, 008, 009, 011, 015, 016

### Advanced

- Window functions (`ROW_NUMBER`, `RANK`, `LAG`, `SUM() OVER`)
- Correlated subqueries
- Self-joins (employee → manager, user → friend)
- Recursive CTEs (`WITH RECURSIVE`)
- Complex aggregations across multiple JOIN paths

**Good scenarios:** `employees`, `school-grades`, `social-network`, `stock-market`, `analytics`, `sports-league`
**Good exercises:** 006, 007, 010, 012, 013, 014, 018, 019

## Tips

- **Start simple.** `SELECT * FROM orders LIMIT 10;` is a perfectly fine first query. Explore the data before writing complex joins.
- **Use the schema comment.** Open the scenario file and read the block comment at the top. It tells you exactly what's in each table and how they connect.
- **Build queries incrementally.** Start with one table, add a JOIN, then add a GROUP BY. Don't try to write the final query in one shot.
- **Check row counts.** The terminal header shows how many rows each table has. If your query returns 0 rows, you probably have a JOIN or WHERE condition that's too restrictive.
- **Errors are free.** The database is in-memory and resets on restart. You can `INSERT`, `UPDATE`, `DELETE` without consequences — just restart to get fresh data.
- **Try multiple scenarios.** Each one emphasizes different SQL patterns. If you're comfortable with JOINs, try `employees` for self-joins or `social-network` for recursive CTEs.

## Requirements

- [Bun](https://bun.sh) v1.2+