/*
 * 📊 Web Analytics
 *
 * A website analytics dataset modelling user behaviour across a mid-size SaaS
 * marketing site. Anonymous visitors land on the site from different traffic
 * sources, browse pages, trigger events (CTA clicks, form submissions, video
 * plays…), and sometimes come back days later. The data lets you practice the
 * kind of queries a growth / product-analytics team runs daily.
 *
 * ## Schema
 *
 * PAGES — The distinct pages on the website. Each page has a unique path.
 *   id, path (TEXT UNIQUE), title
 *
 * USERS — Anonymous visitors identified by a random ID. We track when they
 *   were first and last seen, what device / browser / country they use.
 *   id, anonymous_id (TEXT UNIQUE), first_seen_at, last_seen_at,
 *   device_type CHECK('desktop','mobile','tablet'), browser, country
 *
 * SESSIONS — A single visit. A user may have many sessions over time.
 *   Each session has a landing page and optional UTM attribution parameters.
 *   id, user_id FK→users, started_at, ended_at (nullable),
 *   landing_page_id FK→pages, utm_source (nullable), utm_medium (nullable),
 *   utm_campaign (nullable)
 *
 * PAGEVIEWS — Every individual page load within a session.
 *   id, session_id FK→sessions, page_id FK→pages, viewed_at,
 *   time_on_page_seconds (INTEGER, nullable)
 *
 * EVENTS — Discrete user interactions tied to a session and page.
 *   id, session_id FK→sessions, page_id FK→pages, event_name TEXT,
 *   event_data (TEXT, nullable JSON blob), created_at
 *
 * ## Relations
 *
 *   users ←── sessions ←── pageviews ──→ pages
 *                  │
 *                  └──── events ──→ pages
 *
 * A session belongs to one user. Pageviews and events belong to one session
 * and reference the page where they occurred. The landing_page_id on sessions
 * points to the first page the user saw.
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class AnalyticsScenario extends Scenario {
  readonly name = "analytics";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Tables ──────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE pages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      path TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      anonymous_id TEXT NOT NULL UNIQUE,
      first_seen_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      device_type TEXT NOT NULL CHECK(device_type IN ('desktop','mobile','tablet')),
      browser TEXT NOT NULL,
      country TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      started_at TEXT NOT NULL,
      ended_at TEXT,
      landing_page_id INTEGER NOT NULL REFERENCES pages(id),
      utm_source TEXT,
      utm_medium TEXT,
      utm_campaign TEXT
    )`);

    sqlite.db.run(`CREATE TABLE pageviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL REFERENCES sessions(id),
      page_id INTEGER NOT NULL REFERENCES pages(id),
      viewed_at TEXT NOT NULL,
      time_on_page_seconds INTEGER
    )`);

    sqlite.db.run(`CREATE TABLE events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL REFERENCES sessions(id),
      page_id INTEGER NOT NULL REFERENCES pages(id),
      event_name TEXT NOT NULL,
      event_data TEXT,
      created_at TEXT NOT NULL
    )`);

    // ── Seed pages (30) ────────────────────────────────────────────────

    const pageDefs: { path: string; title: string }[] = [
      { path: "/", title: "Home" },
      { path: "/pricing", title: "Pricing" },
      { path: "/features", title: "Features" },
      { path: "/about", title: "About Us" },
      { path: "/contact", title: "Contact" },
      { path: "/signup", title: "Sign Up" },
      { path: "/login", title: "Log In" },
      { path: "/dashboard", title: "Dashboard" },
      { path: "/dashboard/settings", title: "Settings" },
      { path: "/dashboard/analytics", title: "Analytics Overview" },
      { path: "/blog", title: "Blog" },
      { path: "/blog/getting-started", title: "Getting Started Guide" },
      { path: "/blog/best-practices", title: "10 Best Practices for Growth" },
      { path: "/blog/case-study-acme", title: "Case Study: Acme Corp" },
      { path: "/blog/product-update-q1", title: "Product Update — Q1" },
      { path: "/blog/product-update-q2", title: "Product Update — Q2" },
      { path: "/blog/seo-tips", title: "SEO Tips for Startups" },
      { path: "/blog/analytics-101", title: "Analytics 101" },
      { path: "/docs", title: "Documentation" },
      { path: "/docs/api-reference", title: "API Reference" },
      { path: "/docs/webhooks", title: "Webhooks Guide" },
      { path: "/docs/integrations", title: "Integrations" },
      { path: "/careers", title: "Careers" },
      { path: "/terms", title: "Terms of Service" },
      { path: "/privacy", title: "Privacy Policy" },
      { path: "/demo", title: "Request a Demo" },
      { path: "/changelog", title: "Changelog" },
      { path: "/status", title: "System Status" },
      { path: "/partners", title: "Partner Program" },
      { path: "/enterprise", title: "Enterprise Plan" },
    ];

    const insertPage = sqlite.db.prepare(
      "INSERT INTO pages (path, title) VALUES (?, ?)"
    );
    for (const p of pageDefs) {
      insertPage.run(p.path, p.title);
    }
    const totalPages = pageDefs.length;

    // ── Seed users (200) ───────────────────────────────────────────────

    const deviceTypes = ["desktop", "mobile", "tablet"] as const;
    const browsers = ["Chrome", "Firefox", "Safari", "Edge", "Opera", "Samsung Internet", "Brave"] as const;

    const insertUser = sqlite.db.prepare(
      "INSERT INTO users (anonymous_id, first_seen_at, last_seen_at, device_type, browser, country) VALUES (?, ?, ?, ?, ?, ?)"
    );

    const userFirstSeen: string[] = [];

    for (let i = 0; i < 200; i++) {
      const firstSeen = faker.date.between({ from: "2024-01-01", to: "2025-04-01" });
      const lastSeen = faker.date.between({ from: firstSeen, to: "2025-06-01" });
      const firstSeenStr = firstSeen.toISOString();
      userFirstSeen.push(firstSeenStr);

      insertUser.run(
        faker.string.uuid(),
        firstSeenStr,
        lastSeen.toISOString(),
        faker.helpers.arrayElement(deviceTypes),
        faker.helpers.arrayElement(browsers),
        faker.location.country()
      );
    }

    // ── Seed sessions (500) ────────────────────────────────────────────

    const utmSources = [null, "google", "facebook", "twitter", "linkedin", "newsletter", "reddit", "producthunt", "bing", "direct"];
    const utmMediums = [null, "cpc", "organic", "social", "email", "referral", "display"];
    const utmCampaigns = [null, "spring_sale", "launch_week", "retargeting", "brand_awareness", "webinar_promo", "black_friday", "product_hunt_launch"];

    const insertSession = sqlite.db.prepare(
      "INSERT INTO sessions (user_id, started_at, ended_at, landing_page_id, utm_source, utm_medium, utm_campaign) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    // Store session metadata for pageview / event generation
    const sessionMeta: { id: number; userId: number; startedAt: Date; endedAt: Date | null; landingPageId: number }[] = [];

    // Give some users many sessions (power users / returning visitors)
    const userIds: number[] = [];
    // 40 "power users" get extra sessions
    const powerUsers = faker.helpers.arrayElements(
      Array.from({ length: 200 }, (_, i) => i + 1),
      40
    );

    for (let i = 0; i < 500; i++) {
      // 30 % of sessions come from power users
      const userId =
        i < 150
          ? faker.helpers.arrayElement(powerUsers)
          : faker.number.int({ min: 1, max: 200 });
      userIds.push(userId);

      const sessionStart = faker.date.between({
        from: userFirstSeen[userId - 1]!,
        to: "2025-06-01",
      });

      // ~15 % of sessions have no ended_at (still active / bounce)
      let sessionEnd: Date | null = null;
      if (Math.random() > 0.15) {
        sessionEnd = new Date(
          sessionStart.getTime() + faker.number.int({ min: 10, max: 3600 }) * 1000
        );
      }

      const landingPageId = faker.number.int({ min: 1, max: totalPages });
      const source = faker.helpers.arrayElement(utmSources);
      const medium = source ? faker.helpers.arrayElement(utmMediums.filter(Boolean)) : null;
      const campaign = source && Math.random() > 0.4 ? faker.helpers.arrayElement(utmCampaigns.filter(Boolean)) : null;

      insertSession.run(
        userId,
        sessionStart.toISOString(),
        sessionEnd ? sessionEnd.toISOString() : null,
        landingPageId,
        source,
        medium,
        campaign
      );

      sessionMeta.push({
        id: i + 1,
        userId,
        startedAt: sessionStart,
        endedAt: sessionEnd,
        landingPageId,
      });
    }

    // ── Seed pageviews (2000) ──────────────────────────────────────────

    const insertPageview = sqlite.db.prepare(
      "INSERT INTO pageviews (session_id, page_id, viewed_at, time_on_page_seconds) VALUES (?, ?, ?, ?)"
    );

    let pageviewsCreated = 0;
    const targetPageviews = 2000;

    // Distribute pageviews across sessions — each session gets at least 1
    // (the landing page), then we randomly add more until we hit 2000.
    const pageviewsPerSession: number[] = new Array(500).fill(1);
    let remaining = targetPageviews - 500;

    while (remaining > 0) {
      const idx = faker.number.int({ min: 0, max: 499 });
      const toAdd = Math.min(remaining, faker.number.int({ min: 1, max: 4 }));
      pageviewsPerSession[idx]! += toAdd;
      remaining -= toAdd;
    }

    for (let s = 0; s < 500; s++) {
      const sess = sessionMeta[s]!;
      const count = pageviewsPerSession[s]!;
      const sessionDurationMs = sess.endedAt
        ? sess.endedAt.getTime() - sess.startedAt.getTime()
        : faker.number.int({ min: 5000, max: 60000 });

      for (let p = 0; p < count; p++) {
        const pageId = p === 0 ? sess.landingPageId : faker.number.int({ min: 1, max: totalPages });
        const offsetMs = count === 1 ? 0 : Math.round((p / (count - 1)) * sessionDurationMs);
        const viewedAt = new Date(sess.startedAt.getTime() + offsetMs);
        const timeOnPage =
          p < count - 1
            ? faker.number.int({ min: 3, max: 300 })
            : Math.random() > 0.3
              ? faker.number.int({ min: 3, max: 180 })
              : null;

        insertPageview.run(
          sess.id,
          pageId,
          viewedAt.toISOString(),
          timeOnPage
        );
        pageviewsCreated++;
      }
    }

    // ── Seed events (800) ──────────────────────────────────────────────

    const eventNames = [
      "click_cta",
      "form_submit",
      "scroll_to_bottom",
      "video_play",
      "add_to_cart",
      "copy_code_snippet",
      "toggle_faq",
      "share_page",
      "download_pdf",
      "open_chat",
    ];

    const insertEvent = sqlite.db.prepare(
      "INSERT INTO events (session_id, page_id, event_name, event_data, created_at) VALUES (?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 800; i++) {
      const sess = faker.helpers.arrayElement(sessionMeta);
      const pageId = faker.number.int({ min: 1, max: totalPages });
      const eventName = faker.helpers.arrayElement(eventNames);

      // Generate contextual event_data for some event types
      let eventData: string | null = null;
      switch (eventName) {
        case "click_cta":
          eventData = JSON.stringify({
            button: faker.helpers.arrayElement(["hero_signup", "nav_demo", "pricing_start", "banner_trial"]),
          });
          break;
        case "form_submit":
          eventData = JSON.stringify({
            form: faker.helpers.arrayElement(["signup", "contact", "demo_request", "newsletter"]),
          });
          break;
        case "video_play":
          eventData = JSON.stringify({
            video_id: faker.string.alphanumeric(8),
            duration_seconds: faker.number.int({ min: 30, max: 600 }),
          });
          break;
        case "add_to_cart":
          eventData = JSON.stringify({
            plan: faker.helpers.arrayElement(["starter", "pro", "enterprise"]),
          });
          break;
        case "scroll_to_bottom":
          eventData = JSON.stringify({
            scroll_depth_pct: 100,
            time_to_bottom_seconds: faker.number.int({ min: 5, max: 120 }),
          });
          break;
        default:
          // ~40 % of other events carry no extra data
          eventData = Math.random() > 0.4 ? JSON.stringify({ ref: faker.string.alphanumeric(6) }) : null;
          break;
      }

      // Place the event somewhere within the session timeframe
      const sessionDurationMs = sess.endedAt
        ? sess.endedAt.getTime() - sess.startedAt.getTime()
        : faker.number.int({ min: 5000, max: 60000 });
      const eventOffset = faker.number.int({ min: 0, max: sessionDurationMs });
      const createdAt = new Date(sess.startedAt.getTime() + eventOffset);

      insertEvent.run(
        sess.id,
        pageId,
        eventName,
        eventData,
        createdAt.toISOString()
      );
    }
  }
}

export default AnalyticsScenario;
