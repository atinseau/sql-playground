/*
 * ⚽ Sports League
 *
 * A professional football (soccer) league simulation. Sixteen teams compete
 * across multiple seasons in round-robin style fixtures. Players score goals,
 * receive cards, and stats accumulate over time.
 *
 * ## Schema
 *
 * TEAMS — The 16 clubs in the league, each with a home stadium.
 *   id, name (UNIQUE), city, stadium, founded_year
 *
 * PLAYERS — ~20 players per team (320 total). Each has a position and nationality.
 *   id, first_name, last_name, team_id FK→teams, position ('goalkeeper','defender',
 *   'midfielder','forward'), jersey_number, date_of_birth, nationality
 *
 * SEASONS — Three seasons of competition.
 *   id, name (UNIQUE), start_date, end_date
 *
 * MATCHES — 120 fixtures spread across the three seasons. Each match is between
 *   a home team and an away team, with final scores and optional attendance.
 *   id, season_id FK→seasons, home_team_id FK→teams, away_team_id FK→teams,
 *   match_date, home_score, away_score, stadium, attendance (nullable),
 *   status ('scheduled','in_progress','completed','postponed')
 *
 * GOALS — Individual goal events within a match. The total goals for each team
 *   in a match exactly equals that team's score (home_score / away_score).
 *   id, match_id FK→matches, player_id FK→players, team_id FK→teams,
 *   minute (1–90+), type ('regular','penalty','own_goal','free_kick')
 *
 * CARDS — Yellow and red cards issued during matches (~200 total).
 *   id, match_id FK→matches, player_id FK→players, card_type ('yellow','red'),
 *   minute
 *
 * ## Relations
 *
 *   teams ←── players
 *   teams ←── matches (home_team_id, away_team_id)
 *   seasons ←── matches ←── goals  ──→ players, teams
 *                        ←── cards  ──→ players
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class SportsLeagueScenario extends Scenario {
  readonly name = "sports-league";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Create tables ──────────────────────────────────────────────

    sqlite.db.run(`CREATE TABLE teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL,
      stadium TEXT NOT NULL,
      founded_year INTEGER NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      team_id INTEGER NOT NULL REFERENCES teams(id),
      position TEXT NOT NULL CHECK(position IN ('goalkeeper','defender','midfielder','forward')),
      jersey_number INTEGER NOT NULL,
      date_of_birth TEXT NOT NULL,
      nationality TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE seasons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      season_id INTEGER NOT NULL REFERENCES seasons(id),
      home_team_id INTEGER NOT NULL REFERENCES teams(id),
      away_team_id INTEGER NOT NULL REFERENCES teams(id),
      match_date TEXT NOT NULL,
      home_score INTEGER NOT NULL DEFAULT 0,
      away_score INTEGER NOT NULL DEFAULT 0,
      stadium TEXT NOT NULL,
      attendance INTEGER,
      status TEXT NOT NULL CHECK(status IN ('scheduled','in_progress','completed','postponed'))
    )`);

    sqlite.db.run(`CREATE TABLE goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL REFERENCES matches(id),
      player_id INTEGER NOT NULL REFERENCES players(id),
      team_id INTEGER NOT NULL REFERENCES teams(id),
      minute INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('regular','penalty','own_goal','free_kick'))
    )`);

    sqlite.db.run(`CREATE TABLE cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL REFERENCES matches(id),
      player_id INTEGER NOT NULL REFERENCES players(id),
      card_type TEXT NOT NULL CHECK(card_type IN ('yellow','red')),
      minute INTEGER NOT NULL
    )`);

    // ── Seed teams ─────────────────────────────────────────────────

    const teamData: { name: string; city: string; stadium: string }[] = [
      { name: "Red Lions FC", city: "Manchester", stadium: "Lion's Den Arena" },
      { name: "Blue Eagles", city: "London", stadium: "Eagle Park" },
      { name: "Golden Bears", city: "Birmingham", stadium: "Bearfield Stadium" },
      { name: "Silver Wolves", city: "Liverpool", stadium: "Wolfmoor Ground" },
      { name: "Green Dragons", city: "Leeds", stadium: "Dragon's Lair" },
      { name: "Black Panthers", city: "Newcastle", stadium: "Panther Park" },
      { name: "White Hawks", city: "Bristol", stadium: "Hawk Heights" },
      { name: "Crimson Foxes", city: "Leicester", stadium: "Fox Hollow Stadium" },
      { name: "Royal Stags", city: "Nottingham", stadium: "Stag Royal Ground" },
      { name: "Iron Titans", city: "Sheffield", stadium: "Titan Forge Arena" },
      { name: "Storm Riders", city: "Southampton", stadium: "Storm Field" },
      { name: "Phoenix United", city: "Brighton", stadium: "Phoenix Park" },
      { name: "Thunder Bolts", city: "Wolverhampton", stadium: "Bolt Arena" },
      { name: "Ocean City FC", city: "Portsmouth", stadium: "Harbour Stadium" },
      { name: "Northern Stars", city: "Sunderland", stadium: "Starlight Ground" },
      { name: "Valley Rangers", city: "Swansea", stadium: "Valley View Park" },
    ];

    const insertTeam = sqlite.db.prepare(
      "INSERT INTO teams (name, city, stadium, founded_year) VALUES (?, ?, ?, ?)"
    );
    for (const t of teamData) {
      insertTeam.run(t.name, t.city, t.stadium, faker.number.int({ min: 1880, max: 1960 }));
    }

    // ── Seed players (~20 per team = 320 total) ────────────────────

    // Position distribution per team: 2 GK, 6 DEF, 7 MID, 5 FWD = 20
    const positionDistribution = [
      "goalkeeper", "goalkeeper",
      "defender", "defender", "defender", "defender", "defender", "defender",
      "midfielder", "midfielder", "midfielder", "midfielder", "midfielder", "midfielder", "midfielder",
      "forward", "forward", "forward", "forward", "forward",
    ];

    const nationalities = [
      "England", "France", "Spain", "Germany", "Brazil", "Argentina",
      "Italy", "Portugal", "Netherlands", "Belgium", "Croatia", "Nigeria",
      "Japan", "South Korea", "Senegal", "Colombia", "Uruguay", "Scotland",
      "Wales", "Ireland",
    ];

    const insertPlayer = sqlite.db.prepare(
      "INSERT INTO players (first_name, last_name, team_id, position, jersey_number, date_of_birth, nationality) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    // Track player IDs per team for later goal/card assignment
    // teamPlayers[teamId] = array of { playerId, position }
    const teamPlayers: Map<number, { playerId: number; position: string }[]> = new Map();
    let playerIdCounter = 1;

    for (let teamId = 1; teamId <= 16; teamId++) {
      teamPlayers.set(teamId, []);
      const usedJerseys = new Set<number>();

      for (let p = 0; p < positionDistribution.length; p++) {
        const position = positionDistribution[p];
        let jersey: number;
        do {
          jersey = faker.number.int({ min: 1, max: 99 });
        } while (usedJerseys.has(jersey));
        usedJerseys.add(jersey);

        const dob = faker.date
          .between({ from: "1988-01-01", to: "2004-12-31" })
          .toISOString()
          .slice(0, 10);

        insertPlayer.run(
          faker.person.firstName("male"),
          faker.person.lastName(),
          teamId,
          position!,
          jersey,
          dob,
          faker.helpers.arrayElement(nationalities)
        );

        teamPlayers.get(teamId)!.push({ playerId: playerIdCounter, position: position! });
        playerIdCounter++;
      }
    }

    // ── Seed seasons ───────────────────────────────────────────────

    const seasonData = [
      { name: "2022-2023", start: "2022-08-13", end: "2023-05-28" },
      { name: "2023-2024", start: "2023-08-12", end: "2024-05-19" },
      { name: "2024-2025", start: "2024-08-17", end: "2025-05-25" },
    ];

    const insertSeason = sqlite.db.prepare(
      "INSERT INTO seasons (name, start_date, end_date) VALUES (?, ?, ?)"
    );
    for (const s of seasonData) {
      insertSeason.run(s.name, s.start, s.end);
    }

    // ── Seed matches (120 total across 3 seasons) ──────────────────
    // Generate round-robin subsets: 40 matches per season

    const insertMatch = sqlite.db.prepare(
      `INSERT INTO matches (season_id, home_team_id, away_team_id, match_date,
        home_score, away_score, stadium, attendance, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Build all possible home/away pairings (16*15 = 240 total)
    const allFixtures: { home: number; away: number }[] = [];
    for (let h = 1; h <= 16; h++) {
      for (let a = 1; a <= 16; a++) {
        if (h !== a) allFixtures.push({ home: h, away: a });
      }
    }

    // Structure to store completed match info for goal generation
    interface MatchInfo {
      matchId: number;
      homeTeamId: number;
      awayTeamId: number;
      homeScore: number;
      awayScore: number;
      status: string;
    }
    const completedMatches: MatchInfo[] = [];
    let matchIdCounter = 1;

    for (let seasonId = 1; seasonId <= 3; seasonId++) {
      const season = seasonData[seasonId - 1]!;
      // Shuffle and pick 40 matches per season
      const shuffled = faker.helpers.shuffle([...allFixtures]);
      const seasonFixtures = shuffled.slice(0, 40);

      for (const fixture of seasonFixtures) {
        const matchDate = faker.date
          .between({ from: season.start, to: season.end })
          .toISOString()
          .slice(0, 10);

        // Most matches are completed, a few scheduled or postponed
        const statusRoll = faker.number.int({ min: 1, max: 100 });
        let status: string;
        if (statusRoll <= 85) {
          status = "completed";
        } else if (statusRoll <= 93) {
          status = "scheduled";
        } else {
          status = "postponed";
        }

        let homeScore = 0;
        let awayScore = 0;
        let attendance: number | null = null;

        if (status === "completed") {
          homeScore = faker.helpers.weightedArrayElement([
            { value: 0, weight: 15 },
            { value: 1, weight: 25 },
            { value: 2, weight: 25 },
            { value: 3, weight: 18 },
            { value: 4, weight: 10 },
            { value: 5, weight: 5 },
            { value: 6, weight: 2 },
          ]);
          awayScore = faker.helpers.weightedArrayElement([
            { value: 0, weight: 20 },
            { value: 1, weight: 28 },
            { value: 2, weight: 25 },
            { value: 3, weight: 15 },
            { value: 4, weight: 8 },
            { value: 5, weight: 3 },
            { value: 6, weight: 1 },
          ]);
          attendance = faker.number.int({ min: 8000, max: 62000 });
        } else if (status === "scheduled") {
          attendance = null;
        } else {
          attendance = null;
        }

        const homeTeamIndex = fixture.home - 1;
        const stadium = teamData[homeTeamIndex]!.stadium;

        insertMatch.run(
          seasonId,
          fixture.home,
          fixture.away,
          matchDate,
          homeScore,
          awayScore,
          stadium,
          attendance,
          status
        );

        if (status === "completed") {
          completedMatches.push({
            matchId: matchIdCounter,
            homeTeamId: fixture.home,
            awayTeamId: fixture.away,
            homeScore,
            awayScore,
            status,
          });
        }

        matchIdCounter++;
      }
    }

    // ── Seed goals (consistent with match scores) ──────────────────
    // CRITICAL: For each completed match, generate exactly home_score goals
    // for the home team and away_score goals for the away team.

    const insertGoal = sqlite.db.prepare(
      "INSERT INTO goals (match_id, player_id, team_id, minute, type) VALUES (?, ?, ?, ?, ?)"
    );

    const goalTypes: { value: string; weight: number }[] = [
      { value: "regular", weight: 65 },
      { value: "penalty", weight: 12 },
      { value: "free_kick", weight: 10 },
      { value: "own_goal", weight: 3 },
    ];

    // Helper: pick a random outfield player from a team (goalkeepers rarely score)
    const pickScorer = (teamId: number): number => {
      const players = teamPlayers.get(teamId)!;
      // 95% chance outfield player, 5% chance goalkeeper
      const outfield = players.filter((p) => p.position !== "goalkeeper");
      if (faker.number.int({ min: 1, max: 100 }) <= 95 && outfield.length > 0) {
        return faker.helpers.arrayElement(outfield).playerId;
      }
      return faker.helpers.arrayElement(players).playerId;
    };

    for (const match of completedMatches) {
      // Generate used minutes so no two goals share the same minute in one match
      const usedMinutes = new Set<number>();
      const pickMinute = (): number => {
        let minute: number;
        do {
          minute = faker.number.int({ min: 1, max: 93 });
        } while (usedMinutes.has(minute));
        usedMinutes.add(minute);
        return minute;
      };

      // Home team goals
      for (let g = 0; g < match.homeScore; g++) {
        const goalType = faker.helpers.weightedArrayElement(goalTypes);
        let scorerTeamId = match.homeTeamId;
        let scorerPlayerId: number;

        if (goalType === "own_goal") {
          // Own goal: scored by a player from the opposing team, but credited to the home team
          scorerPlayerId = pickScorer(match.awayTeamId);
          scorerTeamId = match.homeTeamId; // goal counts for home team
        } else {
          scorerPlayerId = pickScorer(match.homeTeamId);
        }

        insertGoal.run(
          match.matchId,
          scorerPlayerId,
          scorerTeamId,
          pickMinute(),
          goalType
        );
      }

      // Away team goals
      for (let g = 0; g < match.awayScore; g++) {
        const goalType = faker.helpers.weightedArrayElement(goalTypes);
        let scorerTeamId = match.awayTeamId;
        let scorerPlayerId: number;

        if (goalType === "own_goal") {
          // Own goal: scored by a player from the home team, but credited to the away team
          scorerPlayerId = pickScorer(match.homeTeamId);
          scorerTeamId = match.awayTeamId; // goal counts for away team
        } else {
          scorerPlayerId = pickScorer(match.awayTeamId);
        }

        insertGoal.run(
          match.matchId,
          scorerPlayerId,
          scorerTeamId,
          pickMinute(),
          goalType
        );
      }
    }

    // ── Seed cards (~200 total) ────────────────────────────────────

    const insertCard = sqlite.db.prepare(
      "INSERT INTO cards (match_id, player_id, card_type, minute) VALUES (?, ?, ?, ?)"
    );

    let cardCount = 0;
    const targetCards = 200;

    // Distribute cards across completed matches
    for (const match of completedMatches) {
      if (cardCount >= targetCards) break;

      // Each completed match gets 0–4 cards
      const numCards = faker.helpers.weightedArrayElement([
        { value: 0, weight: 10 },
        { value: 1, weight: 25 },
        { value: 2, weight: 30 },
        { value: 3, weight: 20 },
        { value: 4, weight: 15 },
      ]);

      for (let c = 0; c < numCards && cardCount < targetCards; c++) {
        // Pick a random player from either team
        const isHomePlayer = faker.datatype.boolean();
        const teamId = isHomePlayer ? match.homeTeamId : match.awayTeamId;
        const players = teamPlayers.get(teamId)!;
        const player = faker.helpers.arrayElement(players);

        // ~88% yellow, ~12% red
        const cardType = faker.number.int({ min: 1, max: 100 }) <= 88 ? "yellow" : "red";
        const minute = faker.number.int({ min: 1, max: 93 });

        insertCard.run(match.matchId, player.playerId, cardType, minute);
        cardCount++;
      }
    }
  }
}

export default SportsLeagueScenario;
