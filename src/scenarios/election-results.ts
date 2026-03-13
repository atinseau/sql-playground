/*
 * 🗳️ Election Results
 *
 * A comprehensive election dataset modelling multi-round voting across regions.
 * Six political parties field thirty candidates across ten regions, with fifty
 * polling stations recording granular vote counts. Three elections (presidential,
 * legislative, municipal) are held, each potentially going to a second round.
 * Results capture per-station, per-candidate, per-round vote tallies — enabling
 * rich analysis of turnout, swing, regional strongholds, and margins of victory.
 *
 * ## Schema
 *
 * REGIONS — Ten administrative regions, each with a population and geographic area.
 *   id, name (TEXT UNIQUE), population (INTEGER), area_sqkm (REAL)
 *
 * POLLING_STATIONS — Fifty voting locations spread across regions, each with a
 *   maximum voter capacity.
 *   id, name (TEXT), region_id (FK→regions), address (TEXT), capacity (INTEGER)
 *
 * PARTIES — Six political parties spanning the ideological spectrum.
 *   id, name (TEXT UNIQUE), abbreviation (TEXT UNIQUE), color (TEXT), ideology (TEXT)
 *
 * CANDIDATES — Thirty individuals running for office, each affiliated with a party
 *   and based in a region. Some are incumbents.
 *   id, first_name (TEXT), last_name (TEXT), party_id (FK→parties),
 *   region_id (FK→regions), date_of_birth (TEXT), is_incumbent (INTEGER DEFAULT 0)
 *
 * ELECTIONS — Three elections of different types with specific dates.
 *   id, name (TEXT), election_date (TEXT),
 *   type (TEXT CHECK IN ('presidential','legislative','municipal','referendum'))
 *
 * RESULTS — ~800 individual vote-count rows. Each row records how many votes a
 *   candidate received at a specific polling station in a specific round of a
 *   specific election. Total votes per station per round never exceed 90% of that
 *   station's capacity. Not every candidate appears at every station — some parties
 *   only compete in certain regions.
 *   id, election_id (FK→elections), polling_station_id (FK→polling_stations),
 *   candidate_id (FK→candidates), round (INTEGER CHECK IN (1, 2)),
 *   votes (INTEGER), is_valid (INTEGER DEFAULT 1)
 *
 * ## Relations
 *
 *   regions ←── polling_stations ←── results ──→ candidates ──→ parties
 *                                        │                  ──→ regions
 *                                        └──→ elections
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class ElectionResultsScenario extends Scenario {
  readonly name = "election-results";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Create tables ──────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE regions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      population INTEGER NOT NULL,
      area_sqkm REAL NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE polling_stations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      region_id INTEGER NOT NULL REFERENCES regions(id),
      address TEXT NOT NULL,
      capacity INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE parties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      abbreviation TEXT NOT NULL UNIQUE,
      color TEXT NOT NULL,
      ideology TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE candidates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      party_id INTEGER NOT NULL REFERENCES parties(id),
      region_id INTEGER NOT NULL REFERENCES regions(id),
      date_of_birth TEXT NOT NULL,
      is_incumbent INTEGER NOT NULL DEFAULT 0
    )`);

    sqlite.db.run(`CREATE TABLE elections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      election_date TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('presidential', 'legislative', 'municipal', 'referendum'))
    )`);

    sqlite.db.run(`CREATE TABLE results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      election_id INTEGER NOT NULL REFERENCES elections(id),
      polling_station_id INTEGER NOT NULL REFERENCES polling_stations(id),
      candidate_id INTEGER NOT NULL REFERENCES candidates(id),
      round INTEGER NOT NULL CHECK(round IN (1, 2)),
      votes INTEGER NOT NULL,
      is_valid INTEGER NOT NULL DEFAULT 1
    )`);

    // ── Seed regions (10) ──────────────────────────────────────────

    const regionData = [
      { name: "Northfield Province", population: 1250000, area: 12400.5 },
      { name: "Suncoast Region", population: 980000, area: 8750.3 },
      { name: "Central Plateau", population: 1520000, area: 15200.8 },
      { name: "Eastern Highlands", population: 670000, area: 9800.2 },
      { name: "Westmere District", population: 890000, area: 11300.6 },
      { name: "Southern Valley", population: 1100000, area: 13500.4 },
      { name: "Lakeside Canton", population: 540000, area: 6200.9 },
      { name: "Riverbend Territory", population: 750000, area: 10100.7 },
      { name: "Mountain Reach", population: 420000, area: 18900.1 },
      { name: "Coastal Plains", population: 1380000, area: 7600.5 },
    ];

    const insertRegion = sqlite.db.prepare(
      `INSERT INTO regions (name, population, area_sqkm) VALUES (?, ?, ?)`
    );
    for (const r of regionData) {
      insertRegion.run(r.name, r.population, r.area);
    }

    // ── Seed polling stations (50) — ~5 per region ─────────────────

    const insertStation = sqlite.db.prepare(
      `INSERT INTO polling_stations (name, region_id, address, capacity) VALUES (?, ?, ?, ?)`
    );

    const stationsByRegion: Map<number, { id: number; capacity: number }[]> = new Map();
    let stationId = 1;

    for (let regionId = 1; regionId <= 10; regionId++) {
      const count = regionId <= 10 ? 5 : 5; // 5 per region = 50 total
      const stations: { id: number; capacity: number }[] = [];

      for (let s = 0; s < count; s++) {
        const region = regionData[regionId - 1]!;
        const stationName = `${region.name} Station ${s + 1}`;
        const address = `${faker.location.streetAddress()}, ${region.name}`;
        const capacity = faker.number.int({ min: 400, max: 1200 });

        insertStation.run(stationName, regionId, address, capacity);
        stations.push({ id: stationId, capacity });
        stationId++;
      }

      stationsByRegion.set(regionId, stations);
    }

    // ── Seed parties (6) ───────────────────────────────────────────

    const partyData = [
      { name: "Democratic Alliance", abbreviation: "DA", color: "#2563EB", ideology: "centre-left" },
      { name: "National Unity Party", abbreviation: "NUP", color: "#DC2626", ideology: "centre-right" },
      { name: "Green Future Movement", abbreviation: "GFM", color: "#16A34A", ideology: "green politics" },
      { name: "Progressive Reform Party", abbreviation: "PRP", color: "#9333EA", ideology: "social democracy" },
      { name: "Liberty Front", abbreviation: "LF", color: "#F59E0B", ideology: "libertarian" },
      { name: "People's Solidarity", abbreviation: "PS", color: "#E11D48", ideology: "democratic socialism" },
    ];

    const insertParty = sqlite.db.prepare(
      `INSERT INTO parties (name, abbreviation, color, ideology) VALUES (?, ?, ?, ?)`
    );
    for (const p of partyData) {
      insertParty.run(p.name, p.abbreviation, p.color, p.ideology);
    }

    // ── Seed candidates (30) — 5 per party ─────────────────────────

    const insertCandidate = sqlite.db.prepare(
      `INSERT INTO candidates (first_name, last_name, party_id, region_id, date_of_birth, is_incumbent)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    interface CandidateInfo {
      id: number;
      partyId: number;
      regionId: number;
    }

    const candidates: CandidateInfo[] = [];
    let candidateId = 1;

    for (let partyId = 1; partyId <= 6; partyId++) {
      for (let c = 0; c < 5; c++) {
        const firstName = faker.person.firstName();
        const lastName = faker.person.lastName();
        const regionId = faker.number.int({ min: 1, max: 10 });
        const dob = faker.date
          .birthdate({ min: 30, max: 70, mode: "age" })
          .toISOString()
          .slice(0, 10);
        const isIncumbent = faker.number.int({ min: 0, max: 100 }) < 20 ? 1 : 0;

        insertCandidate.run(firstName, lastName, partyId, regionId, dob, isIncumbent);
        candidates.push({ id: candidateId, partyId, regionId });
        candidateId++;
      }
    }

    // ── Seed elections (3) ─────────────────────────────────────────

    const electionData = [
      { name: "2023 Presidential Election", date: "2023-04-15", type: "presidential" },
      { name: "2023 Legislative Election", date: "2023-09-10", type: "legislative" },
      { name: "2024 Municipal Election", date: "2024-03-22", type: "municipal" },
    ];

    const insertElection = sqlite.db.prepare(
      `INSERT INTO elections (name, election_date, type) VALUES (?, ?, ?)`
    );
    for (const e of electionData) {
      insertElection.run(e.name, e.date, e.type);
    }

    // ── Seed results (~800) ────────────────────────────────────────
    //
    // Strategy:
    // - For each election, determine which rounds exist (all have round 1;
    //   presidential also has round 2).
    // - For each polling station in each round, pick a subset of candidates
    //   to appear (not all parties compete everywhere).
    // - Distribute votes realistically: total votes at a station in a round
    //   must not exceed capacity × 0.9.
    // - Introduce a "dominant party" per region to create regional strongholds.

    const insertResult = sqlite.db.prepare(
      `INSERT INTO results (election_id, polling_station_id, candidate_id, round, votes, is_valid)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    // Assign a dominant party to each region (party that gets bonus votes)
    const regionDominantParty: Map<number, number> = new Map();
    for (let regionId = 1; regionId <= 10; regionId++) {
      regionDominantParty.set(regionId, ((regionId - 1) % 6) + 1);
    }

    // Determine rounds per election
    const electionRounds: Map<number, number[]> = new Map();
    electionRounds.set(1, [1, 2]); // presidential: 2 rounds
    electionRounds.set(2, [1]);    // legislative: 1 round
    electionRounds.set(3, [1, 2]); // municipal: 2 rounds

    let resultCount = 0;

    for (let electionId = 1; electionId <= 3; electionId++) {
      const rounds = electionRounds.get(electionId)!;

      // For round 2, only top 2 candidates per station advance
      // We'll track round 1 results to determine round 2 participants
      const round1TopCandidates: Map<number, number[]> = new Map(); // stationId → candidateIds

      for (const round of rounds) {
        for (let regionId = 1; regionId <= 10; regionId++) {
          const stations = stationsByRegion.get(regionId)!;
          const dominantPartyId = regionDominantParty.get(regionId)!;

          for (const station of stations) {
            const maxVotes = Math.floor(station.capacity * 0.9);

            let eligibleCandidates: CandidateInfo[];

            if (round === 1) {
              // Not all candidates appear at every station.
              // Pick 1 candidate from the dominant party plus a small random
              // subset of others — typically 4–5 candidates per station to
              // keep the total result count near ~800.
              const dominant = candidates.filter((c) => c.partyId === dominantPartyId);
              const others = candidates.filter((c) => c.partyId !== dominantPartyId);

              // Pick 1 dominant-party candidate (randomly)
              const dominantPick = faker.helpers.arrayElement(dominant);

              // Shuffle others and take 3–4 from different parties
              const shuffled = faker.helpers.shuffle([...others]);
              const seen = new Set<number>();
              const otherPicks: CandidateInfo[] = [];
              for (const c of shuffled) {
                if (seen.has(c.partyId)) continue;
                seen.add(c.partyId);
                otherPicks.push(c);
                if (otherPicks.length >= faker.number.int({ min: 3, max: 4 })) break;
              }
              eligibleCandidates = [dominantPick, ...otherPicks];
            } else {
              // Round 2: only the top 2 candidates from round 1 at this station
              const topIds = round1TopCandidates.get(station.id);
              if (!topIds || topIds.length === 0) continue;
              eligibleCandidates = candidates.filter((c) => topIds.includes(c.id));
            }

            if (eligibleCandidates.length === 0) continue;

            // Distribute votes among eligible candidates
            // Give dominant party candidates a boost
            const weights: number[] = eligibleCandidates.map((c) => {
              let weight = faker.number.float({ min: 0.5, max: 3.0 });
              if (c.partyId === dominantPartyId) {
                weight *= faker.number.float({ min: 1.5, max: 2.5 });
              }
              return weight;
            });

            const totalWeight = weights.reduce((sum, w) => sum + w, 0);

            // Total turnout for this station in this round: 50–90% of max
            const turnoutRate = faker.number.float({ min: 0.50, max: 0.90 });
            const totalVotesAtStation = Math.floor(maxVotes * turnoutRate);

            const voteAllocations: number[] = [];
            let allocated = 0;

            for (let i = 0; i < eligibleCandidates.length; i++) {
              if (i === eligibleCandidates.length - 1) {
                // Last candidate gets the remainder to avoid rounding issues
                voteAllocations.push(totalVotesAtStation - allocated);
              } else {
                const share = weights[i]! / totalWeight;
                const votes = Math.floor(totalVotesAtStation * share);
                voteAllocations.push(votes);
                allocated += votes;
              }
            }

            // Track top 2 for round 2 selection
            if (round === 1) {
              const paired = eligibleCandidates.map((c, i) => ({
                candidateId: c.id,
                votes: voteAllocations[i]!,
              }));
              paired.sort((a, b) => b.votes! - a.votes!);
              round1TopCandidates.set(
                station.id,
                paired.slice(0, 2).map((p) => p.candidateId)
              );
            }

            // Insert result rows
            for (let i = 0; i < eligibleCandidates.length; i++) {
              const isValid = faker.number.int({ min: 0, max: 100 }) < 97 ? 1 : 0;
              insertResult.run(
                electionId,
                station.id,
                eligibleCandidates[i]!.id,
                round,
                voteAllocations[i]!,
                isValid
              );
              resultCount++;
            }
          }
        }
      }
    }
  }
}

export default ElectionResultsScenario;
