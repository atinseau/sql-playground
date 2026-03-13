/*
 * 🏫 School Grades
 *
 * Une université avec des profs, des matières, des étudiants et des notes.
 *
 * Un professeur (teachers) appartient à un département (Mathematics, Science, etc.)
 * et enseigne une ou plusieurs matières (subjects). Chaque matière a un code unique
 * (ex: MATH101, CS301) et un nombre de crédits.
 *
 * Une matière peut avoir plusieurs classes par semestre — c'est la même matière
 * mais dans une salle différente, à un horaire différent. Par exemple "Algebra"
 * peut avoir une classe le lundi 8h en salle 201 et une autre le mercredi 14h en salle 305.
 *
 * Un étudiant (students) s'inscrit (enrollments) à des classes. C'est la table
 * centrale : elle lie un étudiant à une classe précise. Un même étudiant peut
 * s'inscrire à 3-6 classes par semestre.
 *
 * Chaque inscription reçoit ensuite des notes (grades) : devoirs, quiz, examens,
 * projets... Chaque note a un score et un score maximum (pas toujours sur 100 —
 * un quiz peut être sur 20, un examen sur 50).
 *
 * La chaîne complète : student → enrollment → class → subject → teacher
 * Pour avoir "les notes de tel étudiant dans telle matière avec tel prof",
 * il faut traverser toute cette chaîne.
 *
 * ## Tables
 *
 * teachers
 *   id, first_name, last_name, email, department, hired_at
 *
 * subjects
 *   id, name, code, credits
 *   → teacher_id (le prof qui enseigne cette matière)
 *
 * students
 *   id, first_name, last_name, email, date_of_birth, enrollment_year, grade_level
 *   grade_level = nombre d'années depuis l'inscription (1 à 4)
 *
 * classes
 *   id, room, schedule_day, schedule_time, semester (Fall/Spring/Summer), year
 *   → subject_id (quelle matière est enseignée dans cette classe)
 *
 * enrollments
 *   id, enrolled_at
 *   → student_id + class_id (un étudiant inscrit à une classe)
 *   Contrainte : un étudiant ne peut s'inscrire qu'une fois à une classe donnée
 *
 * grades
 *   id, assignment_name, score, max_score, graded_at
 *   → enrollment_id (la note est rattachée à une inscription, pas directement à un étudiant)
 *   assignment_name = "Homework 1", "Midterm Exam", "Final Exam", "Project", etc.
 *   score/max_score : le score n'est PAS toujours sur 100 — il faut calculer score/max_score
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class SchoolGradesScenario extends Scenario {
  readonly name = "school-grades";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    sqlite.db.run(`CREATE TABLE teachers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      department TEXT NOT NULL,
      hired_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      teacher_id INTEGER NOT NULL REFERENCES teachers(id),
      credits INTEGER NOT NULL DEFAULT 3
    )`);

    sqlite.db.run(`CREATE TABLE students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      date_of_birth TEXT NOT NULL,
      enrollment_year INTEGER NOT NULL,
      grade_level INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id INTEGER NOT NULL REFERENCES subjects(id),
      room TEXT NOT NULL,
      schedule_day TEXT NOT NULL,
      schedule_time TEXT NOT NULL,
      semester TEXT NOT NULL CHECK(semester IN ('Fall', 'Spring', 'Summer')),
      year INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id),
      class_id INTEGER NOT NULL REFERENCES classes(id),
      enrolled_at TEXT NOT NULL,
      UNIQUE(student_id, class_id)
    )`);

    sqlite.db.run(`CREATE TABLE grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      enrollment_id INTEGER NOT NULL REFERENCES enrollments(id),
      assignment_name TEXT NOT NULL,
      score REAL NOT NULL,
      max_score REAL NOT NULL DEFAULT 100,
      graded_at TEXT NOT NULL
    )`);

    // --- Seed teachers ---
    const departments = [
      "Mathematics",
      "Science",
      "Literature",
      "History",
      "Computer Science",
      "Arts",
      "Physical Education",
    ];

    const insertTeacher = sqlite.db.prepare(
      `INSERT INTO teachers (first_name, last_name, email, department, hired_at) VALUES (?, ?, ?, ?, ?)`
    );
    const teacherIds: number[] = [];
    for (let i = 0; i < 15; i++) {
      const first = faker.person.firstName();
      const last = faker.person.lastName();
      const result = insertTeacher.run(
        first,
        last,
        faker.internet.email({ firstName: first, lastName: last }).toLowerCase(),
        faker.helpers.arrayElement(departments),
        faker.date.past({ years: 10 }).toISOString().split("T")[0]!
      );
      teacherIds.push(Number(result.lastInsertRowid));
    }

    // --- Seed subjects ---
    const subjectData = [
      { name: "Algebra", code: "MATH101" },
      { name: "Calculus", code: "MATH201" },
      { name: "Statistics", code: "MATH301" },
      { name: "Biology", code: "SCI101" },
      { name: "Chemistry", code: "SCI201" },
      { name: "Physics", code: "SCI301" },
      { name: "English Literature", code: "LIT101" },
      { name: "Creative Writing", code: "LIT201" },
      { name: "World History", code: "HIST101" },
      { name: "Modern History", code: "HIST201" },
      { name: "Intro to Programming", code: "CS101" },
      { name: "Data Structures", code: "CS201" },
      { name: "Databases", code: "CS301" },
      { name: "Drawing", code: "ART101" },
      { name: "Physical Education", code: "PE101" },
    ];

    const insertSubject = sqlite.db.prepare(
      `INSERT INTO subjects (name, code, teacher_id, credits) VALUES (?, ?, ?, ?)`
    );
    const subjectIds: number[] = [];
    for (const s of subjectData) {
      const result = insertSubject.run(
        s.name,
        s.code,
        faker.helpers.arrayElement(teacherIds),
        faker.helpers.arrayElement([2, 3, 3, 4])
      );
      subjectIds.push(Number(result.lastInsertRowid));
    }

    // --- Seed students ---
    const insertStudent = sqlite.db.prepare(
      `INSERT INTO students (first_name, last_name, email, date_of_birth, enrollment_year, grade_level) VALUES (?, ?, ?, ?, ?, ?)`
    );
    const studentIds: number[] = [];
    for (let i = 0; i < 80; i++) {
      const first = faker.person.firstName();
      const last = faker.person.lastName();
      const enrollYear = faker.helpers.arrayElement([2021, 2022, 2023, 2024]);
      const gradeLevel = 2025 - enrollYear;
      const result = insertStudent.run(
        first,
        last,
        faker.internet
          .email({ firstName: first, lastName: last })
          .toLowerCase() + i,
        faker.date
          .birthdate({ min: 16, max: 22, mode: "age" })
          .toISOString()
          .split("T")[0]!,
        enrollYear,
        gradeLevel
      );
      studentIds.push(Number(result.lastInsertRowid));
    }

    // --- Seed classes ---
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    const times = ["08:00", "09:30", "11:00", "13:00", "14:30", "16:00"];
    const semesters: Array<{ semester: string; year: number }> = [
      { semester: "Fall", year: 2023 },
      { semester: "Spring", year: 2024 },
      { semester: "Fall", year: 2024 },
      { semester: "Spring", year: 2025 },
    ];

    const insertClass = sqlite.db.prepare(
      `INSERT INTO classes (subject_id, room, schedule_day, schedule_time, semester, year) VALUES (?, ?, ?, ?, ?, ?)`
    );
    const classIds: number[] = [];
    for (const subjectId of subjectIds) {
      // Each subject gets 1-3 classes across semesters
      const numClasses = faker.number.int({ min: 1, max: 3 });
      const chosenSemesters = faker.helpers.arrayElements(semesters, numClasses);
      for (const sem of chosenSemesters) {
        const result = insertClass.run(
          subjectId,
          `Room ${faker.number.int({ min: 100, max: 450 })}`,
          faker.helpers.arrayElement(days),
          faker.helpers.arrayElement(times),
          sem.semester,
          sem.year
        );
        classIds.push(Number(result.lastInsertRowid));
      }
    }

    // --- Seed enrollments ---
    const insertEnrollment = sqlite.db.prepare(
      `INSERT INTO enrollments (student_id, class_id, enrolled_at) VALUES (?, ?, ?)`
    );
    const enrollmentIds: number[] = [];
    const enrollmentSet = new Set<string>();

    for (const studentId of studentIds) {
      // Each student enrolls in 3 to 6 classes
      const numClasses = faker.number.int({ min: 3, max: 6 });
      const chosenClasses = faker.helpers.arrayElements(classIds, numClasses);
      for (const classId of chosenClasses) {
        const key = `${studentId}-${classId}`;
        if (enrollmentSet.has(key)) continue;
        enrollmentSet.add(key);
        const result = insertEnrollment.run(
          studentId,
          classId,
          faker.date.past({ years: 2 }).toISOString().split("T")[0]!
        );
        enrollmentIds.push(Number(result.lastInsertRowid));
      }
    }

    // --- Seed grades ---
    const assignmentNames = [
      "Homework 1",
      "Homework 2",
      "Homework 3",
      "Quiz 1",
      "Quiz 2",
      "Midterm Exam",
      "Final Exam",
      "Project",
      "Lab Report",
      "Presentation",
    ];

    const insertGrade = sqlite.db.prepare(
      `INSERT INTO grades (enrollment_id, assignment_name, score, max_score, graded_at) VALUES (?, ?, ?, ?, ?)`
    );

    for (const enrollmentId of enrollmentIds) {
      // Each enrollment gets 4-8 graded assignments
      const numAssignments = faker.number.int({ min: 4, max: 8 });
      const chosen = faker.helpers.arrayElements(assignmentNames, numAssignments);
      for (const assignment of chosen) {
        const maxScore = faker.helpers.arrayElement([20, 50, 100]);
        // Weighted towards higher scores but with some variance
        const score = Math.min(
          maxScore,
          Math.max(
            0,
            Math.round(
              faker.number.float({ min: maxScore * 0.3, max: maxScore }) * 10
            ) / 10
          )
        );
        insertGrade.run(
          enrollmentId,
          assignment,
          score,
          maxScore,
          faker.date.recent({ days: 180 }).toISOString().split("T")[0]!
        );
      }
    }
  }
}

export default SchoolGradesScenario;
