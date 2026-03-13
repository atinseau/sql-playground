/*
 * 💼 Job Board
 *
 * A full-featured job board platform. Companies post job openings across
 * various departments and employment types. Candidates create profiles and
 * submit applications to positions that interest them. Applications move
 * through a pipeline (submitted → screening → interview → offer → hired or
 * rejected), and interviews are scheduled at different stages with ratings
 * and feedback from interviewers.
 *
 * ## Schema
 *
 * COMPANIES — Employers registered on the platform, ranging from startups
 *   to enterprises, across different industries and locations.
 *   id, name, industry, city, country, size, founded_year
 *
 * JOBS — Individual job postings created by companies. Each posting has a
 *   salary range, remote policy, employment type, and a status that tracks
 *   whether it's still accepting applications.
 *   id, company_id FK→companies, title, description, department,
 *   employment_type, salary_min, salary_max, remote, posted_at, closes_at,
 *   status
 *
 * CANDIDATES — Job seekers who have registered on the platform. Each has a
 *   profile with contact info, location, experience level, and current title.
 *   id, first_name, last_name, email (UNIQUE), phone, city,
 *   years_experience, current_title, created_at
 *
 * APPLICATIONS — The link between candidates and jobs. Each application has
 *   a status that progresses through the hiring pipeline, plus timestamps
 *   for tracking velocity.
 *   id, job_id FK→jobs, candidate_id FK→candidates, cover_letter (nullable),
 *   status, applied_at, updated_at
 *
 * INTERVIEWS — Scheduled interviews tied to an application. Each interview
 *   has a type (phone, video, onsite, technical), a duration, and optional
 *   feedback with a 1–5 rating from the interviewer.
 *   id, application_id FK→applications, interviewer_name, interview_type,
 *   scheduled_at, duration_minutes, feedback (nullable), rating (nullable, 1–5)
 *
 * ## Relations
 *
 *   companies ←── jobs ←── applications ──→ candidates
 *                              ↑
 *                          interviews
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class JobBoardScenario extends Scenario {
  readonly name = "job-board";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Create tables ────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      industry TEXT NOT NULL,
      city TEXT NOT NULL,
      country TEXT NOT NULL,
      size TEXT NOT NULL CHECK(size IN ('startup','small','medium','large','enterprise')),
      founded_year INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL REFERENCES companies(id),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      department TEXT NOT NULL,
      employment_type TEXT NOT NULL CHECK(employment_type IN ('full_time','part_time','contract','internship')),
      salary_min INTEGER NOT NULL,
      salary_max INTEGER NOT NULL,
      remote TEXT NOT NULL CHECK(remote IN ('onsite','hybrid','remote')),
      posted_at TEXT NOT NULL,
      closes_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('open','closed','filled'))
    )`);

    sqlite.db.run(`CREATE TABLE candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      city TEXT NOT NULL,
      years_experience INTEGER NOT NULL,
      current_title TEXT,
      created_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL REFERENCES jobs(id),
      candidate_id INTEGER NOT NULL REFERENCES candidates(id),
      cover_letter TEXT,
      status TEXT NOT NULL CHECK(status IN ('submitted','screening','interview','offer','hired','rejected')),
      applied_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE interviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL REFERENCES applications(id),
      interviewer_name TEXT NOT NULL,
      interview_type TEXT NOT NULL CHECK(interview_type IN ('phone','video','onsite','technical')),
      scheduled_at TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      feedback TEXT,
      rating INTEGER CHECK(rating BETWEEN 1 AND 5)
    )`);

    // ── Seed companies (25) ──────────────────────────────────────────

    const sizes = ["startup", "small", "medium", "large", "enterprise"] as const;
    const industries = [
      "Technology", "Finance", "Healthcare", "Education", "Retail",
      "Manufacturing", "Media", "Consulting", "Energy", "Transportation",
    ];

    const insertCompany = sqlite.db.prepare(
      "INSERT INTO companies (name, industry, city, country, size, founded_year) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 25; i++) {
      insertCompany.run(
        faker.company.name(),
        faker.helpers.arrayElement(industries),
        faker.location.city(),
        faker.location.country(),
        faker.helpers.arrayElement(sizes),
        faker.number.int({ min: 1980, max: 2024 })
      );
    }

    // ── Seed jobs (60) ───────────────────────────────────────────────

    const departments = [
      "Engineering", "Product", "Design", "Marketing", "Sales",
      "Human Resources", "Finance", "Operations", "Data Science", "Support",
    ];
    const employmentTypes = ["full_time", "part_time", "contract", "internship"] as const;
    const remotePolicies = ["onsite", "hybrid", "remote"] as const;
    const jobStatuses = ["open", "closed", "filled"] as const;
    const jobTitles = [
      "Software Engineer", "Senior Software Engineer", "Staff Engineer",
      "Product Manager", "Senior Product Manager", "UX Designer",
      "Data Analyst", "Data Scientist", "Marketing Manager",
      "Sales Representative", "DevOps Engineer", "QA Engineer",
      "Technical Writer", "HR Coordinator", "Financial Analyst",
      "Frontend Developer", "Backend Developer", "Full Stack Developer",
      "Machine Learning Engineer", "Cloud Architect",
    ];

    const insertJob = sqlite.db.prepare(
      `INSERT INTO jobs (company_id, title, description, department, employment_type,
       salary_min, salary_max, remote, posted_at, closes_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (let i = 0; i < 60; i++) {
      const salaryMin = faker.number.int({ min: 30000, max: 120000 });
      const salaryMax = salaryMin + faker.number.int({ min: 10000, max: 80000 });
      const postedAt = faker.date.between({ from: "2024-01-01", to: "2025-05-01" });
      const closesAt = new Date(postedAt.getTime() + faker.number.int({ min: 14, max: 90 }) * 86400000);

      insertJob.run(
        faker.number.int({ min: 1, max: 25 }),
        faker.helpers.arrayElement(jobTitles),
        faker.lorem.paragraph({ min: 2, max: 4 }),
        faker.helpers.arrayElement(departments),
        faker.helpers.arrayElement(employmentTypes),
        salaryMin,
        salaryMax,
        faker.helpers.arrayElement(remotePolicies),
        postedAt.toISOString(),
        closesAt.toISOString(),
        faker.helpers.arrayElement(jobStatuses)
      );
    }

    // ── Seed candidates (100) ────────────────────────────────────────

    const candidateTitles = [
      "Software Developer", "Junior Developer", "Senior Engineer",
      "Product Designer", "Data Analyst", "Project Manager",
      "Marketing Specialist", "Sales Associate", "Student",
      "Freelance Consultant", "Tech Lead", "QA Tester",
      null, // some candidates don't have a current title
    ];

    const insertCandidate = sqlite.db.prepare(
      `INSERT INTO candidates (first_name, last_name, email, phone, city,
       years_experience, current_title, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (let i = 0; i < 100; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertCandidate.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase() + i,
        faker.phone.number(),
        faker.location.city(),
        faker.number.int({ min: 0, max: 25 }),
        faker.helpers.arrayElement(candidateTitles),
        faker.date.between({ from: "2023-06-01", to: "2025-04-01" }).toISOString()
      );
    }

    // ── Seed applications (300) ──────────────────────────────────────

    // Weight towards earlier pipeline stages for realism
    const weightedAppStatuses = [
      ...Array(40).fill("submitted"),
      ...Array(30).fill("screening"),
      ...Array(25).fill("interview"),
      ...Array(15).fill("offer"),
      ...Array(10).fill("hired"),
      ...Array(30).fill("rejected"),
    ];

    const insertApplication = sqlite.db.prepare(
      `INSERT INTO applications (job_id, candidate_id, cover_letter, status, applied_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (let i = 0; i < 300; i++) {
      const appliedAt = faker.date.between({ from: "2024-02-01", to: "2025-06-01" });
      const updatedAt = new Date(appliedAt.getTime() + faker.number.int({ min: 0, max: 45 }) * 86400000);
      const hasCoverLetter = faker.datatype.boolean({ probability: 0.6 });

      insertApplication.run(
        faker.number.int({ min: 1, max: 60 }),
        faker.number.int({ min: 1, max: 100 }),
        hasCoverLetter ? faker.lorem.paragraphs({ min: 1, max: 3 }) : null,
        faker.helpers.arrayElement(weightedAppStatuses),
        appliedAt.toISOString(),
        updatedAt.toISOString()
      );
    }

    // ── Seed interviews (150) ────────────────────────────────────────

    // Only applications that reached at least the "interview" stage should
    // realistically have interviews, but for simplicity we pick from all
    // application ids and let the data tell its own story.
    const interviewTypes = ["phone", "video", "onsite", "technical"] as const;

    const insertInterview = sqlite.db.prepare(
      `INSERT INTO interviews (application_id, interviewer_name, interview_type,
       scheduled_at, duration_minutes, feedback, rating)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (let i = 0; i < 150; i++) {
      const hasFeedback = faker.datatype.boolean({ probability: 0.7 });
      const hasRating = faker.datatype.boolean({ probability: 0.75 });

      insertInterview.run(
        faker.number.int({ min: 1, max: 300 }),
        faker.person.fullName(),
        faker.helpers.arrayElement(interviewTypes),
        faker.date.between({ from: "2024-03-01", to: "2025-06-15" }).toISOString(),
        faker.helpers.arrayElement([15, 30, 45, 60, 90]),
        hasFeedback ? faker.lorem.sentences({ min: 1, max: 3 }) : null,
        hasRating ? faker.number.int({ min: 1, max: 5 }) : null
      );
    }
  }
}

export default JobBoardScenario;
