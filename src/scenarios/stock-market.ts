/*
 * 📈 Stock Market
 *
 * A stock market simulation with daily price tracking, investor portfolios,
 * and buy/sell trades. 20 real-world stocks are tracked over 25 trading days
 * with realistic price movements. Investors manage portfolios and execute
 * trades at market prices.
 *
 * ## Schema
 *
 * STOCKS — The listed companies, each with a unique ticker symbol and sector.
 *   id, symbol (UNIQUE), company_name, sector, market_cap
 *
 * DAILY_PRICES — One row per stock per trading day. Prices follow a random
 *   walk (±3% daily change) so they look realistic. High is always ≥ open
 *   and close; low is always ≤ open and close.
 *   id, stock_id FK→stocks, trade_date, open_price, close_price,
 *   high_price, low_price, volume
 *
 * INVESTORS — Individual investors with a risk profile that influences their
 *   trading style.
 *   id, first_name, last_name, email, risk_profile ('conservative' |
 *   'moderate' | 'aggressive'), joined_at
 *
 * PORTFOLIOS — Each investor can have multiple named portfolios (e.g.
 *   "Retirement", "Growth", "Fun Money").
 *   id, investor_id FK→investors, name, created_at
 *
 * TRADES — Buy and sell events within a portfolio. Each trade records the
 *   stock, direction, quantity, and price at execution time.
 *   id, portfolio_id FK→portfolios, stock_id FK→stocks,
 *   trade_type ('buy' | 'sell'), quantity, price_per_share, traded_at
 *
 * ## Relations
 *
 *   stocks ←── daily_prices
 *   stocks ←── trades ──→ portfolios ──→ investors
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

// ---------------------------------------------------------------------------
// Realistic stock data
// ---------------------------------------------------------------------------

const STOCK_DATA: { symbol: string; company_name: string; sector: string; base_price: number; market_cap: number }[] = [
  { symbol: "AAPL", company_name: "Apple Inc.", sector: "Technology", base_price: 178.0, market_cap: 2.8e12 },
  { symbol: "MSFT", company_name: "Microsoft Corporation", sector: "Technology", base_price: 370.0, market_cap: 2.75e12 },
  { symbol: "GOOG", company_name: "Alphabet Inc.", sector: "Technology", base_price: 140.0, market_cap: 1.7e12 },
  { symbol: "AMZN", company_name: "Amazon.com Inc.", sector: "Consumer Cyclical", base_price: 155.0, market_cap: 1.6e12 },
  { symbol: "NVDA", company_name: "NVIDIA Corporation", sector: "Technology", base_price: 480.0, market_cap: 1.2e12 },
  { symbol: "META", company_name: "Meta Platforms Inc.", sector: "Technology", base_price: 350.0, market_cap: 9.0e11 },
  { symbol: "TSLA", company_name: "Tesla Inc.", sector: "Consumer Cyclical", base_price: 245.0, market_cap: 7.8e11 },
  { symbol: "JPM", company_name: "JPMorgan Chase & Co.", sector: "Financial", base_price: 155.0, market_cap: 4.5e11 },
  { symbol: "V", company_name: "Visa Inc.", sector: "Financial", base_price: 260.0, market_cap: 5.3e11 },
  { symbol: "JNJ", company_name: "Johnson & Johnson", sector: "Healthcare", base_price: 160.0, market_cap: 3.9e11 },
  { symbol: "WMT", company_name: "Walmart Inc.", sector: "Consumer Defensive", base_price: 162.0, market_cap: 4.4e11 },
  { symbol: "PG", company_name: "Procter & Gamble Co.", sector: "Consumer Defensive", base_price: 152.0, market_cap: 3.6e11 },
  { symbol: "XOM", company_name: "Exxon Mobil Corporation", sector: "Energy", base_price: 105.0, market_cap: 4.2e11 },
  { symbol: "UNH", company_name: "UnitedHealth Group Inc.", sector: "Healthcare", base_price: 530.0, market_cap: 4.9e11 },
  { symbol: "HD", company_name: "The Home Depot Inc.", sector: "Consumer Cyclical", base_price: 320.0, market_cap: 3.2e11 },
  { symbol: "BAC", company_name: "Bank of America Corp.", sector: "Financial", base_price: 33.0, market_cap: 2.6e11 },
  { symbol: "DIS", company_name: "The Walt Disney Company", sector: "Communication", base_price: 92.0, market_cap: 1.7e11 },
  { symbol: "NFLX", company_name: "Netflix Inc.", sector: "Communication", base_price: 460.0, market_cap: 2.0e11 },
  { symbol: "KO", company_name: "The Coca-Cola Company", sector: "Consumer Defensive", base_price: 58.0, market_cap: 2.5e11 },
  { symbol: "PFE", company_name: "Pfizer Inc.", sector: "Healthcare", base_price: 28.0, market_cap: 1.6e11 },
];

class StockMarketScenario extends Scenario {
  readonly name = "stock-market";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ------------------------------------------------------------------
    // CREATE TABLES
    // ------------------------------------------------------------------

    sqlite.db.run(`CREATE TABLE stocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      sector TEXT NOT NULL,
      market_cap REAL NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE daily_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stock_id INTEGER NOT NULL REFERENCES stocks(id),
      trade_date TEXT NOT NULL,
      open_price REAL NOT NULL,
      close_price REAL NOT NULL,
      high_price REAL NOT NULL,
      low_price REAL NOT NULL,
      volume INTEGER NOT NULL,
      UNIQUE(stock_id, trade_date)
    )`);

    sqlite.db.run(`CREATE TABLE investors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      risk_profile TEXT NOT NULL CHECK(risk_profile IN ('conservative','moderate','aggressive')),
      joined_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE portfolios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      investor_id INTEGER NOT NULL REFERENCES investors(id),
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    sqlite.db.run(`CREATE TABLE trades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      portfolio_id INTEGER NOT NULL REFERENCES portfolios(id),
      stock_id INTEGER NOT NULL REFERENCES stocks(id),
      trade_type TEXT NOT NULL CHECK(trade_type IN ('buy','sell')),
      quantity INTEGER NOT NULL,
      price_per_share REAL NOT NULL,
      traded_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);

    // ------------------------------------------------------------------
    // SEED STOCKS
    // ------------------------------------------------------------------

    const insertStock = sqlite.db.prepare(
      "INSERT INTO stocks (symbol, company_name, sector, market_cap) VALUES (?, ?, ?, ?)"
    );
    for (const s of STOCK_DATA) {
      insertStock.run(s.symbol, s.company_name, s.sector, s.market_cap);
    }

    // ------------------------------------------------------------------
    // SEED DAILY PRICES — 25 trading days × 20 stocks = 500 rows
    // Price follows a random walk: each day opens at previous close,
    // then close = open × (1 + rand ±3%). High/low bracket the range.
    // ------------------------------------------------------------------

    // Generate 25 consecutive weekday dates starting from a fixed Monday
    const tradingDays: string[] = [];
    const startDate = new Date("2025-01-06"); // a Monday
    let cursor = new Date(startDate);
    while (tradingDays.length < 25) {
      const day = cursor.getDay();
      if (day !== 0 && day !== 6) {
        // format as YYYY-MM-DD
        tradingDays.push(cursor.toISOString().slice(0, 10));
      }
      cursor.setDate(cursor.getDate() + 1);
    }

    const insertPrice = sqlite.db.prepare(
      "INSERT INTO daily_prices (stock_id, trade_date, open_price, close_price, high_price, low_price, volume) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );

    // Track running price per stock for the random walk
    const currentPrices: number[] = STOCK_DATA.map((s) => s.base_price);

    for (const dateStr of tradingDays) {
      for (let stockIdx = 0; stockIdx < STOCK_DATA.length; stockIdx++) {
        const stockId = stockIdx + 1;
        const openPrice = currentPrices[stockIdx]!;

        // Random daily change between -3% and +3%
        const changePct = (faker.number.float({ min: -3, max: 3, fractionDigits: 2 })) / 100;
        const closePrice = Math.round(openPrice * (1 + changePct) * 100) / 100;

        // Intraday swing for high/low
        const extraHigh = faker.number.float({ min: 0, max: 1.5, fractionDigits: 2 }) / 100;
        const extraLow = faker.number.float({ min: 0, max: 1.5, fractionDigits: 2 }) / 100;

        const highPrice = Math.round(Math.max(openPrice, closePrice) * (1 + extraHigh) * 100) / 100;
        const lowPrice = Math.round(Math.min(openPrice, closePrice) * (1 - extraLow) * 100) / 100;

        // Volume correlates loosely with stock price (cheaper stocks trade more)
        const baseVolume = Math.round(5_000_000 / Math.sqrt(openPrice));
        const volume = faker.number.int({
          min: Math.round(baseVolume * 0.5),
          max: Math.round(baseVolume * 1.8),
        });

        insertPrice.run(stockId, dateStr, openPrice, closePrice, highPrice, lowPrice, volume);

        // Carry forward: tomorrow opens at today's close
        currentPrices[stockIdx] = closePrice;
      }
    }

    // ------------------------------------------------------------------
    // SEED INVESTORS — 30 investors
    // ------------------------------------------------------------------

    const riskProfiles = ["conservative", "moderate", "aggressive"] as const;
    const insertInvestor = sqlite.db.prepare(
      "INSERT INTO investors (first_name, last_name, email, risk_profile, joined_at) VALUES (?, ?, ?, ?, ?)"
    );
    for (let i = 0; i < 30; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      insertInvestor.run(
        firstName,
        lastName,
        faker.internet.email({ firstName, lastName }).toLowerCase(),
        faker.helpers.arrayElement(riskProfiles),
        faker.date.between({ from: "2022-01-01", to: "2025-01-01" }).toISOString()
      );
    }

    // ------------------------------------------------------------------
    // SEED PORTFOLIOS — 40 portfolios spread across investors
    // ------------------------------------------------------------------

    const portfolioNames = [
      "Retirement", "Growth", "Tech Focus", "Dividends",
      "Aggressive Growth", "Blue Chip", "Fun Money", "Long Term",
      "Swing Trading", "Value Picks",
    ];
    const insertPortfolio = sqlite.db.prepare(
      "INSERT INTO portfolios (investor_id, name, created_at) VALUES (?, ?, ?)"
    );
    for (let i = 0; i < 40; i++) {
      insertPortfolio.run(
        faker.number.int({ min: 1, max: 30 }),
        faker.helpers.arrayElement(portfolioNames),
        faker.date.between({ from: "2023-01-01", to: "2025-01-05" }).toISOString()
      );
    }

    // ------------------------------------------------------------------
    // SEED TRADES — 300 trades across portfolios and stocks
    // Trades happen on actual trading days at prices close to that day's
    // range to keep things realistic.
    // ------------------------------------------------------------------

    const tradeTypes = ["buy", "sell"] as const;
    const insertTrade = sqlite.db.prepare(
      "INSERT INTO trades (portfolio_id, stock_id, trade_type, quantity, price_per_share, traded_at) VALUES (?, ?, ?, ?, ?, ?)"
    );

    // Pre-fetch daily prices for realistic trade pricing
    const priceRows = sqlite.db.prepare(
      "SELECT stock_id, trade_date, low_price, high_price FROM daily_prices"
    ).all() as { stock_id: number; trade_date: string; low_price: number; high_price: number }[];

    // Index prices by stock_id → trade_date for quick lookup
    const priceMap = new Map<string, { low: number; high: number }>();
    for (const row of priceRows) {
      priceMap.set(`${row.stock_id}-${row.trade_date}`, {
        low: row.low_price,
        high: row.high_price,
      });
    }

    for (let i = 0; i < 300; i++) {
      const portfolioId = faker.number.int({ min: 1, max: 40 });
      const stockId = faker.number.int({ min: 1, max: 20 });
      const tradeType = faker.helpers.arrayElement(tradeTypes);
      const quantity = faker.number.int({ min: 1, max: 100 });

      // Pick a random trading day
      const tradeDate = faker.helpers.arrayElement(tradingDays);
      const key = `${stockId}-${tradeDate}`;
      const dayPrice = priceMap.get(key)!;

      // Price per share falls within the day's low-high range
      const pricePerShare = Math.round(
        faker.number.float({
          min: dayPrice.low,
          max: dayPrice.high,
          fractionDigits: 2,
        }) * 100
      ) / 100;

      // Add a random time-of-day to the trade timestamp
      const hour = faker.number.int({ min: 9, max: 15 });
      const minute = faker.number.int({ min: 0, max: 59 });
      const second = faker.number.int({ min: 0, max: 59 });
      const tradedAt = `${tradeDate}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`;

      insertTrade.run(portfolioId, stockId, tradeType, quantity, pricePerShare, tradedAt);
    }
  }
}

export default StockMarketScenario;
