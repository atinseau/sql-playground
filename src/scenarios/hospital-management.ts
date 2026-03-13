/*
 * 🏥 Hospital Management
 *
 * Un hôpital est organisé en services (Cardiologie, Urgences, Chirurgie…).
 * Chaque service a un étage, une capacité d'accueil et des médecins qui y travaillent.
 *
 * Un médecin a une spécialité et est rattaché à un service. Plusieurs médecins
 * peuvent travailler dans le même service.
 *
 * Les patients arrivent à l'hôpital et sont admis. Chaque admission lie un patient
 * à un médecin référent et à un service. L'admission a une date d'entrée, un
 * diagnostic, et un statut : "admitted" (encore hospitalisé), "discharged" (sorti),
 * ou "transferred" (transféré dans un autre service). La date de sortie est NULL
 * tant que le patient est encore hospitalisé — c'est un point clé pour filtrer
 * les patients en cours.
 *
 * Un même patient peut avoir plusieurs admissions (rechute, nouveau problème…).
 *
 * Pendant une admission, le médecin prescrit des médicaments. Chaque prescription
 * est liée à une admission (pas directement au patient) et contient le nom du
 * médicament, le dosage, la fréquence, une date de début et une date de fin
 * optionnelle (NULL = traitement en cours).
 *
 * ## Les données
 *
 * departments
 *   id, name, floor, capacity
 *
 * doctors
 *   id, first_name, last_name, specialty, department_id → departments, hire_date
 *   → Un médecin appartient à un service.
 *
 * patients
 *   id, first_name, last_name, birth_date, gender (M/F), blood_type, phone
 *   → phone peut être NULL.
 *
 * admissions
 *   id, patient_id → patients, doctor_id → doctors, department_id → departments,
 *   admission_date, discharge_date, diagnosis, status (admitted/discharged/transferred)
 *   → C'est la table centrale. Elle relie patients, médecins et services.
 *   → discharge_date est NULL quand status = 'admitted'.
 *
 * prescriptions
 *   id, admission_id → admissions, medication, dosage, frequency, start_date, end_date
 *   → Liée à une admission, pas directement au patient.
 *   → end_date NULL = traitement toujours actif.
 *
 * ## Relations clés
 *
 *   patients ←── admissions ──→ doctors
 *                    │
 *                    ├──→ departments
 *                    │
 *                    └──── prescriptions
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class HospitalManagementScenario extends Scenario {
  readonly name = "hospital-management";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    sqlite.db.run(`
      CREATE TABLE departments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        floor INTEGER NOT NULL,
        capacity INTEGER NOT NULL
      )
    `);

    sqlite.db.run(`
      CREATE TABLE doctors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        specialty TEXT NOT NULL,
        department_id INTEGER NOT NULL REFERENCES departments(id),
        hire_date TEXT NOT NULL
      )
    `);

    sqlite.db.run(`
      CREATE TABLE patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        birth_date TEXT NOT NULL,
        gender TEXT NOT NULL CHECK(gender IN ('M', 'F')),
        blood_type TEXT NOT NULL,
        phone TEXT
      )
    `);

    sqlite.db.run(`
      CREATE TABLE admissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL REFERENCES patients(id),
        doctor_id INTEGER NOT NULL REFERENCES doctors(id),
        department_id INTEGER NOT NULL REFERENCES departments(id),
        admission_date TEXT NOT NULL,
        discharge_date TEXT,
        diagnosis TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('admitted', 'discharged', 'transferred'))
      )
    `);

    sqlite.db.run(`
      CREATE TABLE prescriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admission_id INTEGER NOT NULL REFERENCES admissions(id),
        medication TEXT NOT NULL,
        dosage TEXT NOT NULL,
        frequency TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT
      )
    `);

    // --- Seed departments ---
    const departmentNames = [
      "Cardiologie",
      "Neurologie",
      "Pédiatrie",
      "Urgences",
      "Chirurgie",
      "Oncologie",
      "Orthopédie",
      "Dermatologie",
      "Psychiatrie",
      "Radiologie",
    ];

    const insertDept = sqlite.db.prepare(
      "INSERT INTO departments (name, floor, capacity) VALUES (?, ?, ?)"
    );
    for (let i = 0; i < departmentNames.length; i++) {
      insertDept.run(
        departmentNames[i]!,
        faker.number.int({ min: 0, max: 5 }),
        faker.number.int({ min: 10, max: 50 })
      );
    }

    // --- Seed doctors ---
    const specialties = [
      "Cardiologue",
      "Neurologue",
      "Pédiatre",
      "Urgentiste",
      "Chirurgien",
      "Oncologue",
      "Orthopédiste",
      "Dermatologue",
      "Psychiatre",
      "Radiologue",
      "Généraliste",
      "Anesthésiste",
    ];

    const insertDoctor = sqlite.db.prepare(
      "INSERT INTO doctors (first_name, last_name, specialty, department_id, hire_date) VALUES (?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 30; i++) {
      insertDoctor.run(
        faker.person.firstName(),
        faker.person.lastName(),
        faker.helpers.arrayElement(specialties),
        faker.number.int({ min: 1, max: departmentNames.length }),
        faker.date
          .between({ from: "2005-01-01", to: "2024-01-01" })
          .toISOString()
          .split("T")[0]!
      );
    }

    // --- Seed patients ---
    const bloodTypes = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

    const insertPatient = sqlite.db.prepare(
      "INSERT INTO patients (first_name, last_name, birth_date, gender, blood_type, phone) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 120; i++) {
      const gender = faker.helpers.arrayElement(["M", "F"] as const);
      insertPatient.run(
        faker.person.firstName(gender === "M" ? "male" : "female"),
        faker.person.lastName(),
        faker.date
          .between({ from: "1940-01-01", to: "2020-01-01" })
          .toISOString()
          .split("T")[0]!,
        gender,
        faker.helpers.arrayElement(bloodTypes),
        faker.helpers.maybe(() => faker.phone.number(), { probability: 0.8 }) ??
        null
      );
    }

    // --- Seed admissions ---
    const diagnoses = [
      "Insuffisance cardiaque",
      "Fracture du fémur",
      "Pneumonie",
      "Appendicite",
      "AVC",
      "Diabète décompensé",
      "Infection urinaire",
      "Migraine chronique",
      "Brûlure degré 2",
      "Dépression sévère",
      "Tumeur bénigne",
      "Hypertension artérielle",
      "Asthme aigu",
      "Entorse cheville",
      "Gastro-entérite",
    ];

    const insertAdmission = sqlite.db.prepare(
      "INSERT INTO admissions (patient_id, doctor_id, department_id, admission_date, discharge_date, diagnosis, status) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    const admissionCount = 200;
    for (let i = 0; i < admissionCount; i++) {
      const admissionDate = faker.date.between({
        from: "2023-01-01",
        to: "2025-05-01",
      });
      const isCurrentlyAdmitted = faker.datatype.boolean({ probability: 0.15 });
      let dischargeDate: string | null = null;
      let status: string;

      if (isCurrentlyAdmitted) {
        status = "admitted";
        dischargeDate = null;
      } else {
        const daysStayed = faker.number.int({ min: 1, max: 30 });
        const discharge = new Date(admissionDate);
        discharge.setDate(discharge.getDate() + daysStayed);
        dischargeDate = discharge.toISOString().split("T")[0]!;
        status = faker.helpers.arrayElement(["discharged", "transferred"]);
      }

      insertAdmission.run(
        faker.number.int({ min: 1, max: 120 }),
        faker.number.int({ min: 1, max: 30 }),
        faker.number.int({ min: 1, max: departmentNames.length }),
        admissionDate.toISOString().split("T")[0]!,
        dischargeDate,
        faker.helpers.arrayElement(diagnoses),
        status
      );
    }

    // --- Seed prescriptions ---
    const medications = [
      "Paracétamol",
      "Ibuprofène",
      "Amoxicilline",
      "Oméprazole",
      "Metformine",
      "Atorvastatine",
      "Amlodipine",
      "Morphine",
      "Insuline",
      "Prednisone",
      "Diazépam",
      "Furosémide",
    ];

    const dosages = [
      "500mg",
      "250mg",
      "100mg",
      "1g",
      "200mg",
      "50mg",
      "10mg",
      "5mg",
      "20mg",
    ];

    const frequencies = [
      "1x/jour",
      "2x/jour",
      "3x/jour",
      "toutes les 8h",
      "toutes les 12h",
      "au besoin",
      "1x/semaine",
    ];

    const insertPrescription = sqlite.db.prepare(
      "INSERT INTO prescriptions (admission_id, medication, dosage, frequency, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < 350; i++) {
      const admissionId = faker.number.int({ min: 1, max: admissionCount });
      const startDate = faker.date.between({
        from: "2023-01-01",
        to: "2025-05-01",
      });
      const hasEndDate = faker.datatype.boolean({ probability: 0.7 });
      let endDate: string | null = null;
      if (hasEndDate) {
        const end = new Date(startDate);
        end.setDate(end.getDate() + faker.number.int({ min: 3, max: 30 }));
        endDate = end.toISOString().split("T")[0]!;
      }

      insertPrescription.run(
        admissionId,
        faker.helpers.arrayElement(medications),
        faker.helpers.arrayElement(dosages),
        faker.helpers.arrayElement(frequencies),
        startDate.toISOString().split("T")[0]!,
        endDate
      );
    }
  }
}

export default HospitalManagementScenario;
