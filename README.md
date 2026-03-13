# SQL Playground

A local practice environment for learning SQL. Pick a scenario, write queries in your editor, and see results instantly — no setup, no cloud, no accounts.

Each scenario spins up an in-memory database pre-loaded with realistic fake data (names, dates, prices, etc.) so you can focus on writing SQL instead of building datasets.

## Getting Started

```sh
bun install
```

List all available scenarios:

```sh
bun play
```

Pick one and start practicing:

```sh
bun play ecommerce
```

This does three things:

1. Seeds a database with the scenario's schema and data
2. Creates a `playground.sql` file (if it doesn't exist)
3. Watches that file — every time you save, all queries are re-executed and results are printed to the terminal

Open `playground.sql` in your editor, write some SQL, save, and check the terminal. That's it.

## Workflow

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

## Scenarios

Each scenario is a self-contained dataset designed to practice specific SQL concepts. The schemas are small enough to understand quickly, but rich enough to write interesting queries.

There are **28 scenarios** organized by theme:

### 🏪 Business & Commerce

| Scenario | Theme | Tables | Skills |
|----------|-------|--------|--------|
| `ecommerce` | Online store | categories, products, customers, orders, order_items | Multi-table JOINs, aggregation, revenue calculations |
| `restaurant-orders` | Food delivery | restaurants, menu_items, customers, orders, order_items, reviews | Weighted averages, HAVING, time-series grouping |
| `bookstore` | Book sales | publishers, authors, books, customers, orders, order_items, reviews, wishlists | Bestsellers, wishlist-to-purchase conversion, revenue by publisher |
| `real-estate` | Property market | agents, clients, properties, visits, offers, contracts | Price per sqm, offer vs. listing price, commission rankings |

### 💰 Finance & Insurance

| Scenario | Theme | Tables | Skills |
|----------|-------|--------|--------|
| `banking` | Bank accounts | branches, customers, accounts, transactions, transfers | Running totals (window functions), balance calculations, date filtering |
| `insurance` | Policies & claims | agents, customers, policies, claims, reimbursements | Approval rates, risk analysis (claims vs. premiums), date ranges |
| `saas-billing` | Subscriptions | plans, customers, subscriptions, invoices, payments, plan_changes | MRR calculation, churn rate, upgrade/downgrade analysis |
| `stock-market` | Trading | stocks, daily_prices, investors, portfolios, trades | LAG for daily change, moving averages, P&L calculations |

### 👥 People & Organizations

| Scenario | Theme | Tables | Skills |
|----------|-------|--------|--------|
| `employees` | Company HR | departments, employees, salary_history | Self-joins (manager hierarchy), subqueries, window functions |
| `school-grades` | University | teachers, subjects, students, classes, enrollments, grades | Deep JOIN chains, percentage calculations, RANK/DENSE_RANK |
| `hospital-management` | Hospital | departments, doctors, patients, admissions, prescriptions | NULL filtering (active patients), CASE expressions, date ranges |
| `job-board` | Recruitment | companies, jobs, candidates, applications, interviews | Pipeline conversion rates, time-to-hire, salary range analysis |

### 🌐 Tech & Digital

| Scenario | Theme | Tables | Skills |
|----------|-------|--------|--------|
| `social-network` | Social platform | users, posts, comments, likes, friendships | Many-to-many, self-joins (mutual friends), recursive CTEs |
| `chat-app` | Messaging | users, conversations, conversation_members, messages, reactions, read_receipts | Unread counts, composite keys, message frequency by hour |
| `bug-tracker` | Issue tracking | users, projects, sprints, labels, tickets, ticket_labels, comments | Sprint velocity, resolution times, label co-occurrence |
| `analytics` | Web analytics | pages, users, sessions, pageviews, events | Bounce rate, funnel analysis, UTM attribution, retention |
| `online-courses` | E-learning | instructors, courses, modules, lessons, students, enrollments, lesson_progress, certificates | Completion rates, drop-off analysis, deep JOIN chains |

### 🎭 Entertainment & Culture

| Scenario | Theme | Tables | Skills |
|----------|-------|--------|--------|
| `library` | Municipal library | authors, books, members, loans | NULL handling (unreturned books), date arithmetic, GROUP BY |
| `movie-database` | Film database | directors, genres, movies, actors, castings, reviews | N:N relationships, aggregates across joins, budget vs. revenue |
| `music-streaming` | Music platform | artists, albums, tracks, users, playlists, playlist_tracks, listening_history | Top artists by streams, skip rates, genre preferences |
| `sports-league` | Football league | teams, players, seasons, matches, goals, cards | League standings (points system), top scorers, head-to-head |

### 🚚 Logistics & Operations

| Scenario | Theme | Tables | Skills |
|----------|-------|--------|--------|
| `warehouse` | Inventory | warehouses, suppliers, products, locations, inventory, stock_movements, purchase_orders | Stock levels, low-stock alerts, inventory valuation |
| `airline` | Air travel | airports, aircraft, flights, passengers, bookings | On-time performance, load factor, revenue per route |
| `fleet-management` | Vehicle fleet | vehicles, drivers, trips, fuel_logs, maintenance | Cost per km, fuel efficiency, maintenance scheduling |
| `city-transport` | Public transit | lines, stops, line_stops, schedules, passages, incidents | Average delays, punctuality rate, incident impact |

### 🏥 Health & Wellness

| Scenario | Theme | Tables | Skills |
|----------|-------|--------|--------|
| `veterinary-clinic` | Vet practice | owners, animals, veterinarians, appointments, vaccinations, treatments | Vaccination schedules, species distribution, revenue per vet |
| `fitness-tracker` | Workout tracking | users, activity_types, workouts, goals, body_metrics | Streaks, LAG for progress tracking, goal achievement rates |

### 🏛️ Public & Government

| Scenario | Theme | Tables | Skills |
|----------|-------|--------|--------|
| `election-results` | Elections | regions, polling_stations, parties, candidates, elections, results | Voter turnout, vote share, swing between rounds, regional analysis |

### Finding the schema

Each scenario file in `src/scenarios/` starts with a detailed block comment describing:

- The full schema (tables, columns, foreign keys)
- How the tables relate to each other
- What NULL values mean in context
- Practice goals and example queries to try

Read the comment at the top of the scenario file before you start writing queries — it's your cheat sheet.

## SQL Concepts by Difficulty

Not sure where to start? Here's a rough progression:

### Beginner

- `SELECT`, `WHERE`, `ORDER BY`, `LIMIT`
- `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`
- `GROUP BY`, `HAVING`
- Basic `JOIN` (two tables)

**Good starting scenarios:** `ecommerce`, `library`, `bookstore`

### Intermediate

- Multi-table JOINs (3+ tables)
- `LEFT JOIN` to find missing data (e.g. customers with no orders)
- Subqueries in `WHERE` and `SELECT`
- `CASE WHEN` for conditional logic
- Date functions and filtering
- `NULL` handling (`IS NULL`, `COALESCE`)

**Good scenarios:** `hospital-management`, `restaurant-orders`, `movie-database`, `veterinary-clinic`, `warehouse`

### Advanced

- Window functions (`ROW_NUMBER`, `RANK`, `LAG`, `SUM() OVER`)
- Correlated subqueries
- Self-joins (employee → manager, user → friend)
- Recursive CTEs (`WITH RECURSIVE`)
- Complex aggregations across multiple JOIN paths

**Good scenarios:** `employees`, `school-grades`, `social-network`, `stock-market`, `analytics`, `sports-league`

## Tips

- **Start simple.** `SELECT * FROM orders LIMIT 10;` is a perfectly fine first query. Explore the data before writing complex joins.
- **Use the schema comment.** Open the scenario file and read the block comment at the top. It tells you exactly what's in each table and how they connect.
- **Build queries incrementally.** Start with one table, add a JOIN, then add a GROUP BY. Don't try to write the final query in one shot.
- **Check row counts.** The terminal header shows how many rows each table has. If your query returns 0 rows, you probably have a JOIN or WHERE condition that's too restrictive.
- **Errors are free.** The database is in-memory and resets on restart. You can `INSERT`, `UPDATE`, `DELETE` without consequences — just restart to get fresh data.
- **Try multiple scenarios.** Each one emphasizes different SQL patterns. If you're comfortable with JOINs, try `employees` for self-joins or `social-network` for recursive CTEs.

## Requirements

- [Bun](https://bun.sh) v1.2+