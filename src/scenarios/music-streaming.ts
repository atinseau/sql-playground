/*
 * 🎵 Music Streaming
 *
 * A music streaming platform similar to Spotify or Apple Music. Artists release
 * albums containing tracks. Users create playlists, add tracks to them, and
 * their listening activity is recorded in a history log — including how long
 * they actually listened (which may be less than the full track duration if
 * they skipped).
 *
 * ## Schema
 *
 * ARTISTS — Musicians or bands on the platform. Each has a primary genre,
 *   a home country, and a rolling monthly listener count.
 *   id, name (UNIQUE), genre, country, monthly_listeners
 *
 * ALBUMS — Each album belongs to one artist and has a release date.
 *   id, artist_id → artists, title, release_date, total_tracks
 *
 * TRACKS — Individual songs. Each track belongs to one album, has a position
 *   number within the album, a duration in seconds, and an explicit flag.
 *   id, album_id → albums, title, track_number, duration_seconds, is_explicit
 *
 * USERS — Listeners on the platform. Each user has a unique username and email,
 *   a country, a subscription tier (free or premium), and a join date.
 *   id, username (UNIQUE), email (UNIQUE), country, subscription, joined_at
 *
 * PLAYLISTS — User-created collections of tracks. Can be public or private.
 *   id, user_id → users, name, is_public, created_at
 *
 * PLAYLIST_TRACKS — Junction table linking playlists to tracks. Each entry
 *   records the position within the playlist and when it was added.
 *   Composite primary key (playlist_id, track_id).
 *   playlist_id → playlists, track_id → tracks, position, added_at
 *
 * LISTENING_HISTORY — Every time a user plays a track, a row is logged with
 *   the timestamp and how many seconds they actually listened. If
 *   duration_listened_seconds < track.duration_seconds, the user skipped.
 *   id, user_id → users, track_id → tracks, listened_at, duration_listened_seconds
 *
 * ## Relations
 *
 *   artists ←── albums ←── tracks
 *   users ←── playlists ←── playlist_tracks ──→ tracks
 *   users ←── listening_history ──→ tracks
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class MusicStreamingScenario extends Scenario {
  readonly name = "music-streaming";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Tables ──────────────────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE artists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      genre TEXT NOT NULL,
      country TEXT NOT NULL,
      monthly_listeners INTEGER NOT NULL DEFAULT 0
    )`);

    sqlite.db.run(`CREATE TABLE albums (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      artist_id INTEGER NOT NULL REFERENCES artists(id),
      title TEXT NOT NULL,
      release_date TEXT NOT NULL,
      total_tracks INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE tracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      album_id INTEGER NOT NULL REFERENCES albums(id),
      title TEXT NOT NULL,
      track_number INTEGER NOT NULL,
      duration_seconds INTEGER NOT NULL,
      is_explicit INTEGER NOT NULL DEFAULT 0
    )`);

    sqlite.db.run(`CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      country TEXT NOT NULL,
      subscription TEXT NOT NULL CHECK(subscription IN ('free','premium')),
      joined_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      name TEXT NOT NULL,
      is_public INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE playlist_tracks (
      playlist_id INTEGER NOT NULL REFERENCES playlists(id),
      track_id INTEGER NOT NULL REFERENCES tracks(id),
      position INTEGER NOT NULL,
      added_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (playlist_id, track_id)
    )`);

    sqlite.db.run(`CREATE TABLE listening_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      track_id INTEGER NOT NULL REFERENCES tracks(id),
      listened_at TEXT NOT NULL,
      duration_listened_seconds INTEGER NOT NULL
    )`);

    // ── Seed artists ───────────────────────────────────────────────────

    const genres = [
      "Pop", "Rock", "Hip-Hop", "R&B", "Electronic",
      "Jazz", "Classical", "Country", "Metal", "Indie",
    ];

    const insertArtist = sqlite.db.prepare(
      "INSERT INTO artists (name, genre, country, monthly_listeners) VALUES (?, ?, ?, ?)"
    );

    const usedArtistNames = new Set<string>();
    for (let i = 0; i < 30; i++) {
      let name: string;
      do {
        name = faker.person.fullName();
      } while (usedArtistNames.has(name));
      usedArtistNames.add(name);

      insertArtist.run(
        name,
        faker.helpers.arrayElement(genres),
        faker.location.country(),
        faker.number.int({ min: 5_000, max: 50_000_000 })
      );
    }

    // ── Seed albums (2 per artist = 60) ────────────────────────────────

    const insertAlbum = sqlite.db.prepare(
      "INSERT INTO albums (artist_id, title, release_date, total_tracks) VALUES (?, ?, ?, ?)"
    );

    const albumTrackCounts: number[] = [];
    for (let artistId = 1; artistId <= 30; artistId++) {
      for (let a = 0; a < 2; a++) {
        const totalTracks = faker.number.int({ min: 4, max: 7 });
        albumTrackCounts.push(totalTracks);
        insertAlbum.run(
          artistId,
          faker.music.songName(),
          faker.date.between({ from: "2015-01-01", to: "2025-01-01" }).toISOString().split("T")[0]!,
          totalTracks
        );
      }
    }

    // ── Seed tracks (~5 per album, exact count matches album.total_tracks) ─

    const insertTrack = sqlite.db.prepare(
      "INSERT INTO tracks (album_id, title, track_number, duration_seconds, is_explicit) VALUES (?, ?, ?, ?, ?)"
    );

    let totalTracksInserted = 0;
    for (let albumId = 1; albumId <= 60; albumId++) {
      const trackCount = albumTrackCounts[albumId - 1]!;
      for (let t = 1; t <= trackCount; t++) {
        insertTrack.run(
          albumId,
          faker.music.songName(),
          t,
          faker.number.int({ min: 120, max: 420 }),
          faker.datatype.boolean({ probability: 0.2 }) ? 1 : 0
        );
        totalTracksInserted++;
      }
    }

    // ── Seed users ─────────────────────────────────────────────────────

    const insertUser = sqlite.db.prepare(
      "INSERT INTO users (username, email, country, subscription, joined_at) VALUES (?, ?, ?, ?, ?)"
    );

    const usedUsernames = new Set<string>();
    const usedEmails = new Set<string>();
    for (let i = 0; i < 50; i++) {
      let username: string;
      do {
        username = faker.internet.username().toLowerCase();
      } while (usedUsernames.has(username));
      usedUsernames.add(username);

      let email: string;
      do {
        email = faker.internet.email().toLowerCase();
      } while (usedEmails.has(email));
      usedEmails.add(email);

      insertUser.run(
        username,
        email,
        faker.location.country(),
        faker.helpers.arrayElement(["free", "premium"]),
        faker.date.between({ from: "2020-01-01", to: "2025-01-01" }).toISOString()
      );
    }

    // ── Seed playlists ─────────────────────────────────────────────────

    const playlistNames = [
      "Chill Vibes", "Workout Mix", "Late Night", "Road Trip",
      "Focus Mode", "Party Hits", "Morning Coffee", "Throwbacks",
      "Discover Weekly", "Rainy Day", "Summer Jams", "Acoustic Sessions",
    ];

    const insertPlaylist = sqlite.db.prepare(
      "INSERT INTO playlists (user_id, name, is_public, created_at) VALUES (?, ?, ?, ?)"
    );

    for (let i = 0; i < 40; i++) {
      insertPlaylist.run(
        faker.number.int({ min: 1, max: 50 }),
        faker.helpers.arrayElement(playlistNames) + " " + faker.string.alphanumeric(3),
        faker.datatype.boolean({ probability: 0.75 }) ? 1 : 0,
        faker.date.between({ from: "2022-01-01", to: "2025-06-01" }).toISOString()
      );
    }

    // ── Seed playlist_tracks ───────────────────────────────────────────

    const insertPlaylistTrack = sqlite.db.prepare(
      "INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)"
    );

    let playlistTracksInserted = 0;
    const maxAttempts = 600; // safety limit to avoid infinite loop
    let attempts = 0;

    while (playlistTracksInserted < 300 && attempts < maxAttempts) {
      const playlistId = faker.number.int({ min: 1, max: 40 });
      const trackId = faker.number.int({ min: 1, max: totalTracksInserted });
      const position = playlistTracksInserted + 1;

      const result = insertPlaylistTrack.run(
        playlistId,
        trackId,
        position,
        faker.date.between({ from: "2022-06-01", to: "2025-06-01" }).toISOString()
      );

      if (result.changes > 0) {
        playlistTracksInserted++;
      }
      attempts++;
    }

    // ── Seed listening_history ─────────────────────────────────────────

    // Pre-fetch track durations so we can generate realistic listened times
    const trackDurations = sqlite.db
      .prepare("SELECT id, duration_seconds FROM tracks")
      .all() as { id: number; duration_seconds: number }[];

    const durationMap = new Map<number, number>();
    for (const row of trackDurations) {
      durationMap.set(row.id, row.duration_seconds);
    }

    const insertHistory = sqlite.db.prepare(
      "INSERT INTO listening_history (user_id, track_id, listened_at, duration_listened_seconds) VALUES (?, ?, ?, ?)"
    );

    for (let i = 0; i < 2000; i++) {
      const trackId = faker.number.int({ min: 1, max: totalTracksInserted });
      const trackDuration = durationMap.get(trackId) ?? 200;

      // ~30% chance of a skip (listened less than 50% of the track)
      const skipped = faker.datatype.boolean({ probability: 0.3 });
      const listenedSeconds = skipped
        ? faker.number.int({ min: 5, max: Math.floor(trackDuration * 0.5) })
        : faker.number.int({ min: Math.floor(trackDuration * 0.8), max: trackDuration });

      insertHistory.run(
        faker.number.int({ min: 1, max: 50 }),
        trackId,
        faker.date.between({ from: "2023-01-01", to: "2025-06-01" }).toISOString(),
        listenedSeconds
      );
    }
  }
}

export default MusicStreamingScenario;
