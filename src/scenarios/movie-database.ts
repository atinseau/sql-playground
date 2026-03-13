/*
 * 🎬 Movie Database
 *
 * On modélise une base de données type IMDb. Des réalisateurs font des films,
 * des acteurs jouent dedans, et le public laisse des avis.
 *
 * ## Comment les données sont liées
 *
 * Un RÉALISATEUR (director) réalise plusieurs FILMS (movies). Chaque film n'a
 * qu'un seul réalisateur.
 *
 * Un FILM peut appartenir à plusieurs GENRES (Action, Comédie, Drame…) et un
 * genre regroupe plusieurs films. C'est une relation many-to-many, matérialisée
 * par la table de liaison movie_genres.
 *
 * Un ACTEUR peut jouer dans plusieurs films, et un film a plusieurs acteurs.
 * C'est aussi du many-to-many, via la table castings. Chaque casting porte
 * aussi le nom du rôle joué par l'acteur dans ce film.
 *
 * N'importe qui peut laisser un AVIS (review) sur un film, avec une note de
 * 1 à 10 et un commentaire. Un film peut avoir zéro, un ou plusieurs avis.
 *
 * ## Tables et champs
 *
 * directors
 *   id, first_name, last_name, birth_date, nationality
 *
 * genres
 *   id, name (unique — "Action", "Comedy", "Drama"…)
 *
 * movies
 *   id, title, director_id → directors, release_year,
 *   duration_minutes, budget, box_office
 *   → budget et box_office sont en dollars, utiles pour comparer la rentabilité
 *
 * movie_genres (table de liaison)
 *   movie_id → movies, genre_id → genres
 *
 * actors
 *   id, first_name, last_name, birth_date, nationality
 *
 * castings (table de liaison)
 *   movie_id → movies, actor_id → actors, role_name
 *
 * reviews
 *   id, movie_id → movies, reviewer_name, rating (1–10), comment, review_date
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class MovieDatabaseScenario extends Scenario {
  readonly name = "movie-database";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // --- Schema ---
    sqlite.db.run(`CREATE TABLE directors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      birth_date TEXT,
      nationality TEXT
    )`);

    sqlite.db.run(`CREATE TABLE genres (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    )`);

    sqlite.db.run(`CREATE TABLE movies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      director_id INTEGER NOT NULL REFERENCES directors(id),
      release_year INTEGER NOT NULL,
      duration_minutes INTEGER,
      budget INTEGER,
      box_office INTEGER
    )`);

    sqlite.db.run(`CREATE TABLE movie_genres (
      movie_id INTEGER NOT NULL REFERENCES movies(id),
      genre_id INTEGER NOT NULL REFERENCES genres(id),
      PRIMARY KEY (movie_id, genre_id)
    )`);

    sqlite.db.run(`CREATE TABLE actors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      birth_date TEXT,
      nationality TEXT
    )`);

    sqlite.db.run(`CREATE TABLE castings (
      movie_id INTEGER NOT NULL REFERENCES movies(id),
      actor_id INTEGER NOT NULL REFERENCES actors(id),
      role_name TEXT NOT NULL,
      PRIMARY KEY (movie_id, actor_id)
    )`);

    sqlite.db.run(`CREATE TABLE reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      movie_id INTEGER NOT NULL REFERENCES movies(id),
      reviewer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 10),
      comment TEXT,
      review_date TEXT NOT NULL
    )`);

    // --- Seed data ---

    const nationalities = [
      "American",
      "British",
      "French",
      "Canadian",
      "Australian",
      "German",
      "Italian",
      "Spanish",
      "Japanese",
      "South Korean",
    ];

    const genreNames = [
      "Action",
      "Comedy",
      "Drama",
      "Horror",
      "Sci-Fi",
      "Thriller",
      "Romance",
      "Animation",
      "Documentary",
      "Fantasy",
      "Adventure",
      "Crime",
    ];

    // Insert genres
    const insertGenre = sqlite.db.prepare(`INSERT INTO genres (name) VALUES (?)`);
    for (const name of genreNames) {
      insertGenre.run(name);
    }

    // Insert directors
    const insertDirector = sqlite.db.prepare(
      `INSERT INTO directors (first_name, last_name, birth_date, nationality) VALUES (?, ?, ?, ?)`
    );
    const directorCount = 20;
    for (let i = 0; i < directorCount; i++) {
      insertDirector.run(
        faker.person.firstName(),
        faker.person.lastName(),
        faker.date.birthdate({ min: 1940, max: 1985, mode: "year" }).toISOString().split("T")[0]!,
        faker.helpers.arrayElement(nationalities)
      );
    }

    // Insert actors
    const insertActor = sqlite.db.prepare(
      `INSERT INTO actors (first_name, last_name, birth_date, nationality) VALUES (?, ?, ?, ?)`
    );
    const actorCount = 50;
    for (let i = 0; i < actorCount; i++) {
      insertActor.run(
        faker.person.firstName(),
        faker.person.lastName(),
        faker.date.birthdate({ min: 1950, max: 2000, mode: "year" }).toISOString().split("T")[0]!,
        faker.helpers.arrayElement(nationalities)
      );
    }

    // Insert movies
    const insertMovie = sqlite.db.prepare(
      `INSERT INTO movies (title, director_id, release_year, duration_minutes, budget, box_office) VALUES (?, ?, ?, ?, ?, ?)`
    );
    const movieCount = 40;
    const movieTitlePrefixes = [
      "The Last",
      "Rise of the",
      "Beyond the",
      "Return to",
      "Shadows of",
      "The Secret",
      "Lost in",
      "Edge of",
      "Into the",
      "Chronicles of",
    ];
    const movieTitleSuffixes = [
      "Dawn",
      "Horizon",
      "Empire",
      "Kingdom",
      "Silence",
      "Storm",
      "Dream",
      "Night",
      "World",
      "Legacy",
      "Fire",
      "Ocean",
    ];

    for (let i = 0; i < movieCount; i++) {
      const title = `${faker.helpers.arrayElement(movieTitlePrefixes)} ${faker.helpers.arrayElement(movieTitleSuffixes)}`;
      const budget = faker.number.int({ min: 5_000_000, max: 250_000_000 });
      const multiplier = faker.number.float({ min: 0.3, max: 5.0 });
      const boxOffice = Math.round(budget * multiplier);

      insertMovie.run(
        title,
        faker.number.int({ min: 1, max: directorCount }),
        faker.number.int({ min: 1990, max: 2024 }),
        faker.number.int({ min: 80, max: 200 }),
        budget,
        boxOffice
      );
    }

    // Assign genres to movies (1 to 3 genres per movie)
    const insertMovieGenre = sqlite.db.prepare(
      `INSERT OR IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)`
    );
    for (let movieId = 1; movieId <= movieCount; movieId++) {
      const nbGenres = faker.number.int({ min: 1, max: 3 });
      const selectedGenres = faker.helpers.arrayElements(
        Array.from({ length: genreNames.length }, (_, i) => i + 1),
        nbGenres
      );
      for (const genreId of selectedGenres) {
        insertMovieGenre.run(movieId, genreId);
      }
    }

    // Assign actors to movies (3 to 7 actors per movie)
    const insertCasting = sqlite.db.prepare(
      `INSERT OR IGNORE INTO castings (movie_id, actor_id, role_name) VALUES (?, ?, ?)`
    );
    for (let movieId = 1; movieId <= movieCount; movieId++) {
      const nbActors = faker.number.int({ min: 3, max: 7 });
      const selectedActors = faker.helpers.arrayElements(
        Array.from({ length: actorCount }, (_, i) => i + 1),
        nbActors
      );
      for (const actorId of selectedActors) {
        insertCasting.run(
          movieId,
          actorId,
          faker.person.firstName() + " " + faker.lorem.word()
        );
      }
    }

    // Insert reviews (0 to 6 reviews per movie)
    const insertReview = sqlite.db.prepare(
      `INSERT INTO reviews (movie_id, reviewer_name, rating, comment, review_date) VALUES (?, ?, ?, ?, ?)`
    );
    for (let movieId = 1; movieId <= movieCount; movieId++) {
      const nbReviews = faker.number.int({ min: 0, max: 6 });
      for (let j = 0; j < nbReviews; j++) {
        insertReview.run(
          movieId,
          faker.person.fullName(),
          faker.number.int({ min: 1, max: 10 }),
          faker.lorem.sentence({ min: 5, max: 20 }),
          faker.date.between({ from: "2015-01-01", to: "2024-12-31" }).toISOString().split("T")[0]!
        );
      }
    }
  }
}

export default MovieDatabaseScenario;
