/*
 * 🎓 Online Courses
 *
 * A comprehensive online learning platform. Instructors create courses organized
 * into modules and lessons. Students enroll in courses, track their progress
 * through individual lessons, and earn certificates upon completion.
 *
 * ## Schema
 *
 * INSTRUCTORS — The people who create and teach courses. Each has a specialty area.
 *   id, first_name, last_name, email (UNIQUE), bio, specialty
 *
 * COURSES — Each course belongs to one instructor. Courses have a category,
 *   difficulty level, and price. They may or may not be published yet.
 *   id, instructor_id → instructors, title, description, category,
 *   difficulty ('beginner','intermediate','advanced'), price, published_at, is_published
 *
 * MODULES — Courses are divided into sequential modules. Each module has a
 *   position within the course and an estimated duration.
 *   id, course_id → courses, title, position, duration_minutes
 *
 * LESSONS — Modules contain individual lessons of varying content types.
 *   Each lesson has a position within its module and a duration.
 *   id, module_id → modules, title, content_type ('video','text','quiz','exercise'),
 *   position, duration_minutes
 *
 * STUDENTS — Learners on the platform, identified by email.
 *   id, first_name, last_name, email (UNIQUE), country, joined_at
 *
 * ENROLLMENTS — A student enrolls in a course. Tracks overall progress as a
 *   percentage and optionally a completion date.
 *   id, student_id → students, course_id → courses, enrolled_at,
 *   completed_at (nullable), progress_percent (0–100)
 *
 * LESSON_PROGRESS — Per-lesson tracking for each enrollment. Records whether a
 *   lesson has been started or completed. Only references lessons that belong
 *   to the enrolled course.
 *   id, enrollment_id → enrollments, lesson_id → lessons,
 *   status ('not_started','in_progress','completed'), started_at, completed_at
 *
 * CERTIFICATES — Issued when an enrollment reaches 100% progress. Each has a
 *   unique certificate number.
 *   id, enrollment_id → enrollments, issued_at, certificate_number (UNIQUE)
 *
 * ## Relations
 *
 *   instructors ←── courses ←── modules ←── lessons
 *   students ←── enrollments ──→ courses
 *   enrollments ←── lesson_progress ──→ lessons
 *   enrollments ←── certificates
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class OnlineCoursesScenario extends Scenario {
  readonly name = "online-courses";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Create tables ──────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE instructors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      bio TEXT,
      specialty TEXT
    )`);

    sqlite.db.run(`CREATE TABLE courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      instructor_id INTEGER NOT NULL REFERENCES instructors(id),
      title TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('beginner','intermediate','advanced')),
      price REAL NOT NULL,
      published_at TEXT,
      is_published INTEGER NOT NULL DEFAULT 0
    )`);

    sqlite.db.run(`CREATE TABLE modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL REFERENCES courses(id),
      title TEXT NOT NULL,
      position INTEGER NOT NULL,
      duration_minutes INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_id INTEGER NOT NULL REFERENCES modules(id),
      title TEXT NOT NULL,
      content_type TEXT NOT NULL CHECK(content_type IN ('video','text','quiz','exercise')),
      position INTEGER NOT NULL,
      duration_minutes INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      country TEXT,
      joined_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id),
      course_id INTEGER NOT NULL REFERENCES courses(id),
      enrolled_at TEXT NOT NULL,
      completed_at TEXT,
      progress_percent INTEGER NOT NULL DEFAULT 0
    )`);

    sqlite.db.run(`CREATE TABLE lesson_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enrollment_id INTEGER NOT NULL REFERENCES enrollments(id),
      lesson_id INTEGER NOT NULL REFERENCES lessons(id),
      status TEXT NOT NULL CHECK(status IN ('not_started','in_progress','completed')),
      started_at TEXT,
      completed_at TEXT
    )`);

    sqlite.db.run(`CREATE TABLE certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enrollment_id INTEGER NOT NULL REFERENCES enrollments(id),
      issued_at TEXT NOT NULL,
      certificate_number TEXT NOT NULL UNIQUE
    )`);

    // ── Seed instructors (10) ──────────────────────────────────────

    const specialties = [
      "Web Development", "Data Science", "Machine Learning",
      "Mobile Development", "Cloud Computing", "Cybersecurity",
      "UX Design", "DevOps", "Blockchain", "Game Development",
    ];

    const insertInstructor = sqlite.db.prepare(
      "INSERT INTO instructors (first_name, last_name, email, bio, specialty) VALUES (?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 10; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertInstructor.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        faker.lorem.paragraph(),
        specialties[i]!
      );
    }

    // ── Seed courses (20) ──────────────────────────────────────────

    const categories = [
      "Programming", "Data Science", "Design", "Business",
      "Marketing", "DevOps", "Security", "Mobile",
    ];
    const difficulties = ["beginner", "intermediate", "advanced"] as const;

    const courseTitles = [
      "Introduction to Python", "Advanced JavaScript Patterns",
      "Data Analysis with SQL", "React for Beginners",
      "Machine Learning Fundamentals", "Cloud Architecture on AWS",
      "UX Research Methods", "Building REST APIs",
      "Docker & Kubernetes", "iOS App Development",
      "Cybersecurity Essentials", "Blockchain Basics",
      "Data Visualization with D3.js", "Full-Stack Web Development",
      "Agile Project Management", "Digital Marketing Strategy",
      "Deep Learning with PyTorch", "Android Development with Kotlin",
      "GraphQL Masterclass", "Ethical Hacking",
    ];

    const insertCourse = sqlite.db.prepare(
      "INSERT INTO courses (instructor_id, title, description, category, difficulty, price, published_at, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 20; i++) {
      const isPublished = faker.datatype.boolean({ probability: 0.8 });
      const publishedAt = isPublished
        ? faker.date.between({ from: "2023-01-01", to: "2024-12-01" }).toISOString()
        : null;
      insertCourse.run(
        faker.number.int({ min: 1, max: 10 }),
        courseTitles[i]!,
        faker.lorem.paragraph(2),
        faker.helpers.arrayElement(categories),
        faker.helpers.arrayElement(difficulties),
        parseFloat(faker.commerce.price({ min: 19, max: 199 })),
        publishedAt ?? null,
        isPublished ? 1 : 0
      );
    }

    // ── Seed modules (~80, ~4 per course) ──────────────────────────

    const moduleTemplates = [
      "Getting Started", "Core Concepts", "Hands-On Practice",
      "Intermediate Topics", "Advanced Techniques", "Real-World Projects",
      "Best Practices", "Testing & Debugging",
    ];

    const insertModule = sqlite.db.prepare(
      "INSERT INTO modules (course_id, title, position, duration_minutes) VALUES (?, ?, ?, ?)"
    );

    // Track module IDs per course for lesson seeding
    // modulesByCourse[courseId] = [moduleId, moduleId, ...]
    const modulesByCourse: Map<number, number[]> = new Map();
    let moduleId = 0;

    for (let courseId = 1; courseId <= 20; courseId++) {
      const moduleCount = faker.number.int({ min: 3, max: 5 });
      const courseModules: number[] = [];
      for (let pos = 1; pos <= moduleCount; pos++) {
        moduleId++;
        const titleBase = moduleTemplates[(pos - 1) % moduleTemplates.length];
        insertModule.run(
          courseId,
          `${titleBase}`,
          pos,
          faker.number.int({ min: 30, max: 120 })
        );
        courseModules.push(moduleId);
      }
      modulesByCourse.set(courseId, courseModules);
    }

    // ── Seed lessons (~300, ~4 per module) ─────────────────────────

    const contentTypes = ["video", "text", "quiz", "exercise"] as const;
    const lessonVerbs = [
      "Understanding", "Working with", "Exploring", "Building",
      "Mastering", "Implementing", "Designing", "Testing",
      "Debugging", "Deploying", "Optimizing", "Reviewing",
    ];
    const lessonNouns = [
      "Variables", "Functions", "Classes", "Interfaces",
      "Databases", "APIs", "Components", "Modules",
      "Patterns", "Algorithms", "Structures", "Workflows",
    ];

    const insertLesson = sqlite.db.prepare(
      "INSERT INTO lessons (module_id, title, content_type, position, duration_minutes) VALUES (?, ?, ?, ?, ?)"
    );

    // Track lesson IDs per module for progress seeding
    // lessonsByModule[moduleId] = [lessonId, lessonId, ...]
    const lessonsByModule: Map<number, number[]> = new Map();
    let lessonId = 0;

    for (let mId = 1; mId <= moduleId; mId++) {
      const lessonCount = faker.number.int({ min: 3, max: 5 });
      const moduleLessons: number[] = [];
      for (let pos = 1; pos <= lessonCount; pos++) {
        lessonId++;
        const verb = faker.helpers.arrayElement(lessonVerbs);
        const noun = faker.helpers.arrayElement(lessonNouns);
        insertLesson.run(
          mId,
          `${verb} ${noun}`,
          faker.helpers.arrayElement(contentTypes),
          pos,
          faker.number.int({ min: 5, max: 45 })
        );
        moduleLessons.push(lessonId);
      }
      lessonsByModule.set(mId, moduleLessons);
    }

    // Build a lookup: courseId → [lessonId, ...]
    const lessonsByCourse: Map<number, number[]> = new Map();
    for (const [courseId, courseModuleIds] of modulesByCourse) {
      const courseLessons: number[] = [];
      for (const mId of courseModuleIds) {
        const mLessons = lessonsByModule.get(mId) ?? [];
        courseLessons.push(...mLessons);
      }
      lessonsByCourse.set(courseId, courseLessons);
    }

    // ── Seed students (150) ────────────────────────────────────────

    const insertStudent = sqlite.db.prepare(
      "INSERT INTO students (first_name, last_name, email, country, joined_at) VALUES (?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 150; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertStudent.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase() + i,
        faker.location.country(),
        faker.date.between({ from: "2023-01-01", to: "2025-01-01" }).toISOString()
      );
    }

    // ── Seed enrollments (400) ─────────────────────────────────────

    // We'll track which enrollments are "completed" (progress = 100) so we can
    // issue certificates for some of them and seed coherent lesson_progress.

    interface EnrollmentRecord {
      id: number;
      studentId: number;
      courseId: number;
      enrolledAt: string;
      completedAt: string | null;
      progressPercent: number;
    }

    const enrollments: EnrollmentRecord[] = [];

    const insertEnrollment = sqlite.db.prepare(
      "INSERT INTO enrollments (student_id, course_id, enrolled_at, completed_at, progress_percent) VALUES (?, ?, ?, ?, ?)"
    );

    // Only enroll in published courses (IDs where is_published = 1).
    // For simplicity, we assume most of the 20 courses are published (~16).
    const publishedCourseIds = sqlite.db
      .prepare("SELECT id FROM courses WHERE is_published = 1")
      .all() as { id: number }[];
    const publishedIds = publishedCourseIds.map((r) => r.id);

    for (let i = 0; i < 400; i++) {
      const studentId = faker.number.int({ min: 1, max: 150 });
      const courseId = faker.helpers.arrayElement(publishedIds);
      const enrolledAt = faker.date.between({ from: "2023-06-01", to: "2025-03-01" });
      const progressPercent = faker.helpers.weightedArrayElement([
        { value: 0, weight: 5 },
        { value: faker.number.int({ min: 1, max: 25 }), weight: 15 },
        { value: faker.number.int({ min: 26, max: 50 }), weight: 20 },
        { value: faker.number.int({ min: 51, max: 75 }), weight: 20 },
        { value: faker.number.int({ min: 76, max: 99 }), weight: 25 },
        { value: 100, weight: 15 },
      ]);

      const completedAt =
        progressPercent === 100
          ? faker.date
            .between({ from: enrolledAt, to: "2025-06-01" })
            .toISOString()
          : null;

      insertEnrollment.run(
        studentId,
        courseId,
        enrolledAt.toISOString(),
        completedAt,
        progressPercent
      );

      enrollments.push({
        id: i + 1,
        studentId,
        courseId,
        enrolledAt: enrolledAt.toISOString(),
        completedAt,
        progressPercent,
      });
    }

    // ── Seed lesson_progress (~2000) ───────────────────────────────
    //
    // For each enrollment we pick a subset of lessons from the enrolled course.
    // The number of lessons marked depends on the enrollment's progress_percent.
    // This ensures lesson_progress entries reference lessons within the correct course.

    const insertProgress = sqlite.db.prepare(
      "INSERT INTO lesson_progress (enrollment_id, lesson_id, status, started_at, completed_at) VALUES (?, ?, ?, ?, ?)"
    );

    let progressCount = 0;
    const targetProgress = 2000;

    // Shuffle enrollments so we get a random spread
    const shuffledEnrollments = faker.helpers.shuffle([...enrollments]);

    for (const enrollment of shuffledEnrollments) {
      if (progressCount >= targetProgress) break;

      const courseLessons = lessonsByCourse.get(enrollment.courseId) ?? [];
      if (courseLessons.length === 0) continue;

      // Determine how many lessons this student has interacted with
      const fractionTouched = Math.min(
        1,
        (enrollment.progressPercent / 100) * 1.2 + 0.05
      );
      const lessonsToTouch = Math.max(
        1,
        Math.round(courseLessons.length * fractionTouched)
      );
      const selectedLessons = courseLessons.slice(0, lessonsToTouch);

      for (const lId of selectedLessons) {
        if (progressCount >= targetProgress) break;

        // Determine status based on enrollment progress
        let status: "not_started" | "in_progress" | "completed";
        if (enrollment.progressPercent === 100) {
          status = "completed";
        } else if (enrollment.progressPercent > 50) {
          status = faker.helpers.weightedArrayElement([
            { value: "completed" as const, weight: 60 },
            { value: "in_progress" as const, weight: 25 },
            { value: "not_started" as const, weight: 15 },
          ]);
        } else {
          status = faker.helpers.weightedArrayElement([
            { value: "completed" as const, weight: 30 },
            { value: "in_progress" as const, weight: 30 },
            { value: "not_started" as const, weight: 40 },
          ]);
        }

        const startedAt =
          status !== "not_started"
            ? faker.date
              .between({
                from: enrollment.enrolledAt,
                to: enrollment.completedAt ?? "2025-06-01",
              })
              .toISOString()
            : null;

        const lessonCompletedAt =
          status === "completed" && startedAt
            ? faker.date
              .between({
                from: startedAt,
                to: enrollment.completedAt ?? "2025-06-01",
              })
              .toISOString()
            : null;

        insertProgress.run(
          enrollment.id,
          lId,
          status,
          startedAt,
          lessonCompletedAt
        );

        progressCount++;
      }
    }

    // ── Seed certificates (50) ─────────────────────────────────────
    //
    // Only enrollments with progress_percent = 100 can receive a certificate.

    const completedEnrollments = enrollments.filter(
      (e) => e.progressPercent === 100
    );
    const certificateRecipients = faker.helpers
      .shuffle(completedEnrollments)
      .slice(0, Math.min(50, completedEnrollments.length));

    const insertCertificate = sqlite.db.prepare(
      "INSERT INTO certificates (enrollment_id, issued_at, certificate_number) VALUES (?, ?, ?)"
    );

    for (const enrollment of certificateRecipients) {
      const issuedAt = enrollment.completedAt
        ? faker.date
          .between({ from: enrollment.completedAt, to: "2025-06-15" })
          .toISOString()
        : faker.date
          .between({ from: enrollment.enrolledAt, to: "2025-06-15" })
          .toISOString();

      const certNumber = `CERT-${faker.string.alphanumeric({ length: 8, casing: "upper" })}`;

      insertCertificate.run(enrollment.id, issuedAt, certNumber);
    }
  }
}

export default OnlineCoursesScenario;
