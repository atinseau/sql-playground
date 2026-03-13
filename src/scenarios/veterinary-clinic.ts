/*
 * 🐾 Veterinary Clinic
 *
 * A busy veterinary clinic manages pet owners, their animals, a team of
 * veterinarians, appointments, vaccination records, and treatments.
 *
 * Owners register at the clinic and can bring one or more animals. Each animal
 * has a species (dog, cat, bird, rabbit, hamster, reptile, or fish), an optional
 * breed, a date of birth, a weight, and a gender.
 *
 * The clinic employs several veterinarians, each with a specialty (e.g. surgery,
 * dentistry, dermatology, general practice, exotic animals, oncology, cardiology,
 * ophthalmology). Appointments link an animal to a vet at a specific date/time,
 * with a reason for the visit, an optional diagnosis (filled after the visit),
 * and a status: scheduled, completed, cancelled, or no_show.
 *
 * Vaccinations track which vaccines have been administered to which animals,
 * when, by which vet, and when the next dose is due. This is critical for
 * identifying overdue vaccines.
 *
 * Treatments are prescribed during appointments. Each treatment records a
 * medication, dosage, instructions, cost, start date, and optional end date
 * (NULL means the treatment is ongoing).
 *
 * ## Schema
 *
 * owners (id, first_name, last_name, email UNIQUE, phone, city, registered_at)
 *   → A pet owner registered with the clinic.
 *
 * animals (id, owner_id FK→owners, name, species, breed, date_of_birth, weight_kg, gender)
 *   → species is one of: dog, cat, bird, rabbit, hamster, reptile, fish.
 *   → breed can be NULL (e.g. mixed breed or unknown).
 *   → gender is 'M' or 'F'.
 *
 * veterinarians (id, first_name, last_name, email UNIQUE, specialty, hire_date)
 *   → A vet working at the clinic.
 *
 * appointments (id, animal_id FK→animals, vet_id FK→veterinarians, scheduled_at,
 *               reason, diagnosis, status)
 *   → diagnosis is NULL until the appointment is completed.
 *   → status is one of: scheduled, completed, cancelled, no_show.
 *
 * vaccinations (id, animal_id FK→animals, vaccine_name, administered_at,
 *               next_due_at, administered_by FK→veterinarians)
 *   → next_due_at allows tracking overdue vaccinations.
 *
 * treatments (id, appointment_id FK→appointments, medication, dosage,
 *             instructions, cost, start_date, end_date)
 *   → end_date NULL means the treatment is still ongoing.
 *   → cost is the price in dollars for that treatment line.
 *
 * ## Relations
 *
 *   owners ←── animals ──→ appointments ──→ veterinarians
 *                 │              │
 *                 ├── vaccinations ──→ veterinarians
 *                 │              │
 *                 │          treatments
 *                 │
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class VeterinaryClinicScenario extends Scenario {
  readonly name = "veterinary-clinic";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Create tables ──────────────────────────────────────────────

    sqlite.db.run(`
      CREATE TABLE owners (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL,
        city TEXT NOT NULL,
        registered_at TEXT NOT NULL
      )
    `);

    sqlite.db.run(`
      CREATE TABLE animals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner_id INTEGER NOT NULL REFERENCES owners(id),
        name TEXT NOT NULL,
        species TEXT NOT NULL CHECK(species IN ('dog', 'cat', 'bird', 'rabbit', 'hamster', 'reptile', 'fish')),
        breed TEXT,
        date_of_birth TEXT NOT NULL,
        weight_kg REAL NOT NULL,
        gender TEXT NOT NULL CHECK(gender IN ('M', 'F'))
      )
    `);

    sqlite.db.run(`
      CREATE TABLE veterinarians (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        specialty TEXT NOT NULL,
        hire_date TEXT NOT NULL
      )
    `);

    sqlite.db.run(`
      CREATE TABLE appointments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        animal_id INTEGER NOT NULL REFERENCES animals(id),
        vet_id INTEGER NOT NULL REFERENCES veterinarians(id),
        scheduled_at TEXT NOT NULL,
        reason TEXT NOT NULL,
        diagnosis TEXT,
        status TEXT NOT NULL CHECK(status IN ('scheduled', 'completed', 'cancelled', 'no_show'))
      )
    `);

    sqlite.db.run(`
      CREATE TABLE vaccinations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        animal_id INTEGER NOT NULL REFERENCES animals(id),
        vaccine_name TEXT NOT NULL,
        administered_at TEXT NOT NULL,
        next_due_at TEXT NOT NULL,
        administered_by INTEGER NOT NULL REFERENCES veterinarians(id)
      )
    `);

    sqlite.db.run(`
      CREATE TABLE treatments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        appointment_id INTEGER NOT NULL REFERENCES appointments(id),
        medication TEXT NOT NULL,
        dosage TEXT NOT NULL,
        instructions TEXT NOT NULL,
        cost REAL NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT
      )
    `);

    // ── Seed data ──────────────────────────────────────────────────

    const OWNER_COUNT = 60;
    const ANIMAL_COUNT = 100;
    const VET_COUNT = 8;
    const APPOINTMENT_COUNT = 300;
    const VACCINATION_COUNT = 200;
    const TREATMENT_COUNT = 250;

    // --- Owners ---
    const insertOwner = sqlite.db.prepare(
      "INSERT INTO owners (first_name, last_name, email, phone, city, registered_at) VALUES (?, ?, ?, ?, ?, ?)"
    );

    const usedEmails = new Set<string>();

    for (let i = 0; i < OWNER_COUNT; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      let email: string;
      do {
        email = faker.internet
          .email({ firstName, lastName })
          .toLowerCase();
      } while (usedEmails.has(email));
      usedEmails.add(email);

      insertOwner.run(
        firstName,
        lastName,
        email,
        faker.phone.number(),
        faker.location.city(),
        faker.date
          .between({ from: "2018-01-01", to: "2025-01-01" })
          .toISOString()
          .split("T")[0]!
      );
    }

    // --- Animals ---
    const speciesList = [
      "dog",
      "cat",
      "bird",
      "rabbit",
      "hamster",
      "reptile",
      "fish",
    ] as const;

    const breedsBySpecies: Record<string, string[]> = {
      dog: [
        "Labrador Retriever", "German Shepherd", "Golden Retriever", "Bulldog",
        "Poodle", "Beagle", "Rottweiler", "Husky", "Dachshund", "Boxer",
        "Shih Tzu", "Chihuahua", "Border Collie", "Cocker Spaniel",
      ],
      cat: [
        "Persian", "Maine Coon", "Siamese", "British Shorthair", "Ragdoll",
        "Bengal", "Abyssinian", "Sphynx", "Scottish Fold", "Russian Blue",
      ],
      bird: [
        "Parakeet", "Cockatiel", "Canary", "Lovebird", "African Grey",
        "Macaw", "Finch", "Conure",
      ],
      rabbit: [
        "Holland Lop", "Mini Rex", "Netherland Dwarf", "Lionhead",
        "Flemish Giant", "Dutch", "Angora",
      ],
      hamster: [
        "Syrian", "Dwarf Campbell", "Dwarf Winter White", "Roborovski", "Chinese",
      ],
      reptile: [
        "Leopard Gecko", "Bearded Dragon", "Ball Python", "Corn Snake",
        "Red-Eared Slider", "Chameleon", "Blue-Tongued Skink",
      ],
      fish: [
        "Betta", "Goldfish", "Guppy", "Neon Tetra", "Angelfish",
        "Oscar", "Clownfish", "Discus",
      ],
    };

    const weightRangeBySpecies: Record<string, { min: number; max: number }> = {
      dog: { min: 2, max: 60 },
      cat: { min: 2, max: 10 },
      bird: { min: 0.02, max: 1.5 },
      rabbit: { min: 0.5, max: 7 },
      hamster: { min: 0.02, max: 0.15 },
      reptile: { min: 0.05, max: 8 },
      fish: { min: 0.01, max: 2 },
    };

    const petNames = [
      "Buddy", "Max", "Charlie", "Cooper", "Rocky", "Bear", "Duke", "Tucker",
      "Bella", "Luna", "Daisy", "Lucy", "Sadie", "Molly", "Lola", "Sophie",
      "Milo", "Leo", "Oliver", "Simba", "Coco", "Nala", "Zoe", "Chloe",
      "Oscar", "Toby", "Jack", "Rex", "Ginger", "Pepper", "Shadow", "Oreo",
      "Biscuit", "Kiwi", "Mango", "Peanut", "Nugget", "Bubbles", "Finn", "Storm",
    ];

    const insertAnimal = sqlite.db.prepare(
      "INSERT INTO animals (owner_id, name, species, breed, date_of_birth, weight_kg, gender) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < ANIMAL_COUNT; i++) {
      const species = faker.helpers.arrayElement(speciesList);
      const breeds = breedsBySpecies[species]!;
      const hasBreed = faker.datatype.boolean({ probability: 0.8 });
      const weightRange = weightRangeBySpecies[species]!;

      insertAnimal.run(
        faker.number.int({ min: 1, max: OWNER_COUNT }),
        faker.helpers.arrayElement(petNames),
        species,
        hasBreed ? faker.helpers.arrayElement(breeds) : null,
        faker.date
          .between({ from: "2010-01-01", to: "2024-06-01" })
          .toISOString()
          .split("T")[0]!,
        Math.round(
          faker.number.float({ min: weightRange.min, max: weightRange.max, fractionDigits: 2 }) * 100
        ) / 100,
        faker.helpers.arrayElement(["M", "F"])
      );
    }

    // --- Veterinarians ---
    const vetSpecialties = [
      "General Practice",
      "Surgery",
      "Dentistry",
      "Dermatology",
      "Exotic Animals",
      "Oncology",
      "Cardiology",
      "Ophthalmology",
    ];

    const insertVet = sqlite.db.prepare(
      "INSERT INTO veterinarians (first_name, last_name, email, specialty, hire_date) VALUES (?, ?, ?, ?, ?)"
    );

    const usedVetEmails = new Set<string>();

    for (let i = 0; i < VET_COUNT; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      let email: string;
      do {
        email = faker.internet
          .email({ firstName, lastName, provider: "vetclinic.com" })
          .toLowerCase();
      } while (usedVetEmails.has(email));
      usedVetEmails.add(email);

      insertVet.run(
        firstName,
        lastName,
        email,
        vetSpecialties[i]!,
        faker.date
          .between({ from: "2010-01-01", to: "2023-06-01" })
          .toISOString()
          .split("T")[0]!
      );
    }

    // --- Appointments ---
    const appointmentReasons = [
      "Annual checkup",
      "Vaccination",
      "Skin irritation",
      "Limping",
      "Vomiting",
      "Diarrhea",
      "Ear infection",
      "Eye discharge",
      "Dental cleaning",
      "Spay/neuter consultation",
      "Weight management",
      "Behavioral issue",
      "Post-surgery follow-up",
      "Breathing difficulty",
      "Urinary issues",
      "Lump or mass",
      "Allergy symptoms",
      "Wound care",
      "Loss of appetite",
      "Lethargy",
    ];

    const diagnoses = [
      "Healthy — no issues found",
      "Otitis externa (ear infection)",
      "Dermatitis",
      "Gastroenteritis",
      "Urinary tract infection",
      "Dental disease — grade 2",
      "Arthritis",
      "Conjunctivitis",
      "Upper respiratory infection",
      "Obesity",
      "Allergic reaction",
      "Fracture — left hind leg",
      "Benign lipoma",
      "Flea allergy dermatitis",
      "Kennel cough",
      "Diabetes mellitus",
      "Chronic kidney disease — early stage",
      "Heart murmur — grade 3",
      "Skin abscess",
      "Parasitic infection",
    ];

    const insertAppointment = sqlite.db.prepare(
      "INSERT INTO appointments (animal_id, vet_id, scheduled_at, reason, diagnosis, status) VALUES (?, ?, ?, ?, ?, ?)"
    );

    // Track which appointments are completed (for assigning treatments later)
    const completedAppointmentIds: number[] = [];

    for (let i = 0; i < APPOINTMENT_COUNT; i++) {
      const scheduledDate = faker.date.between({
        from: "2023-01-01",
        to: "2025-06-15",
      });
      const hour = faker.number.int({ min: 8, max: 17 });
      const minute = faker.helpers.arrayElement([0, 15, 30, 45]);
      const scheduledAt = `${scheduledDate.toISOString().split("T")[0]!} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;

      const status = faker.helpers.weightedArrayElement([
        { value: "completed", weight: 55 },
        { value: "scheduled", weight: 25 },
        { value: "cancelled", weight: 12 },
        { value: "no_show", weight: 8 },
      ]);

      const diagnosis =
        status === "completed"
          ? faker.helpers.arrayElement(diagnoses)
          : null;

      const appointmentId = i + 1;

      insertAppointment.run(
        faker.number.int({ min: 1, max: ANIMAL_COUNT }),
        faker.number.int({ min: 1, max: VET_COUNT }),
        scheduledAt,
        faker.helpers.arrayElement(appointmentReasons),
        diagnosis,
        status
      );

      if (status === "completed") {
        completedAppointmentIds.push(appointmentId);
      }
    }

    // --- Vaccinations ---
    const vaccinesBySpecies: Record<string, string[]> = {
      dog: [
        "Rabies", "DHPP (Distemper)", "Bordetella", "Leptospirosis",
        "Canine Influenza", "Lyme Disease",
      ],
      cat: [
        "Rabies", "FVRCP (Feline Distemper)", "FeLV (Feline Leukemia)",
        "Bordetella", "FIV",
      ],
      bird: ["Polyomavirus", "PBFD"],
      rabbit: ["RHDV (Rabbit Hemorrhagic Disease)", "Myxomatosis"],
      hamster: ["None commonly required"],
      reptile: ["None commonly required"],
      fish: ["None commonly required"],
    };

    // Only vaccinate species that actually get vaccines
    const vaccinableSpecies = ["dog", "cat", "bird", "rabbit"];

    // Fetch animal data to match vaccines to species
    const allAnimals = sqlite.db
      .query("SELECT id, species FROM animals")
      .all() as { id: number; species: string }[];

    const vaccinableAnimals = allAnimals.filter((a) =>
      vaccinableSpecies.includes(a.species)
    );

    const insertVaccination = sqlite.db.prepare(
      "INSERT INTO vaccinations (animal_id, vaccine_name, administered_at, next_due_at, administered_by) VALUES (?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < VACCINATION_COUNT; i++) {
      const animal = faker.helpers.arrayElement(vaccinableAnimals);
      const vaccines = vaccinesBySpecies[animal.species]!;
      const vaccineName = faker.helpers.arrayElement(vaccines);

      const administeredDate = faker.date.between({
        from: "2022-01-01",
        to: "2025-05-01",
      });

      // Next due is 6-18 months after administration
      const daysUntilDue = faker.number.int({ min: 180, max: 540 });
      const nextDue = new Date(administeredDate);
      nextDue.setDate(nextDue.getDate() + daysUntilDue);

      insertVaccination.run(
        animal.id,
        vaccineName,
        administeredDate.toISOString().split("T")[0]!,
        nextDue.toISOString().split("T")[0]!,
        faker.number.int({ min: 1, max: VET_COUNT })
      );
    }

    // --- Treatments ---
    const medications = [
      "Amoxicillin",
      "Clavamox",
      "Metronidazole",
      "Carprofen (Rimadyl)",
      "Meloxicam (Metacam)",
      "Prednisolone",
      "Dexamethasone",
      "Cephalexin",
      "Enrofloxacin (Baytril)",
      "Gabapentin",
      "Tramadol",
      "Apoquel (Oclacitinib)",
      "Fluconazole",
      "Cerenia (Maropitant)",
      "Furosemide",
      "Atenolol",
      "Insulin (Vetsulin)",
      "Methimazole",
      "Sucralfate",
      "Omeprazole",
    ];

    const dosageOptions = [
      "5 mg", "10 mg", "25 mg", "50 mg", "100 mg", "250 mg",
      "0.5 mL", "1 mL", "2 mL", "5 mL",
      "1 tablet", "2 tablets", "0.5 tablet",
    ];

    const instructionOptions = [
      "Administer orally once daily with food",
      "Administer orally twice daily",
      "Apply topically to affected area twice daily",
      "Give on empty stomach once daily",
      "Mix with food, once daily in the morning",
      "Administer orally every 8 hours",
      "Apply ear drops twice daily for 10 days",
      "Give with food, twice daily for 14 days",
      "Inject subcutaneously every 12 hours",
      "Dissolve in water, administer orally once daily",
      "Apply ointment to wound after cleaning, twice daily",
      "Administer 30 minutes before meals",
    ];

    const insertTreatment = sqlite.db.prepare(
      "INSERT INTO treatments (appointment_id, medication, dosage, instructions, cost, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    for (let i = 0; i < TREATMENT_COUNT; i++) {
      const appointmentId = faker.helpers.arrayElement(completedAppointmentIds);

      const startDate = faker.date.between({
        from: "2023-01-01",
        to: "2025-06-01",
      });
      const hasEndDate = faker.datatype.boolean({ probability: 0.7 });
      let endDate: string | null = null;
      if (hasEndDate) {
        const end = new Date(startDate);
        end.setDate(end.getDate() + faker.number.int({ min: 5, max: 60 }));
        endDate = end.toISOString().split("T")[0]!;
      }

      const cost = Math.round(
        faker.number.float({ min: 15, max: 350, fractionDigits: 2 }) * 100
      ) / 100;

      insertTreatment.run(
        appointmentId,
        faker.helpers.arrayElement(medications),
        faker.helpers.arrayElement(dosageOptions),
        faker.helpers.arrayElement(instructionOptions),
        cost,
        startDate.toISOString().split("T")[0]!,
        endDate
      );
    }
  }
}

export default VeterinaryClinicScenario;
