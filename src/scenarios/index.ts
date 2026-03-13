import { Scenario } from "../scenario.ts";

import EcommerceScenario from "./ecommerce.ts";
import EmployeesScenario from "./employees.ts";
import LibraryScenario from "./library.ts";
import SocialNetworkScenario from "./social-network.ts";
import SchoolGradesScenario from "./school-grades.ts";
import HospitalManagementScenario from "./hospital-management.ts";
import MovieDatabaseScenario from "./movie-database.ts";
import RestaurantOrdersScenario from "./restaurant-orders.ts";
import BankingScenario from "./banking.ts";
import InsuranceScenario from "./insurance.ts";
import SaaSBillingScenario from "./saas-billing.ts";
import StockMarketScenario from "./stock-market.ts";
import RealEstateScenario from "./real-estate.ts";
import ChatAppScenario from "./chat-app.ts";
import BugTrackerScenario from "./bug-tracker.ts";
import WarehouseScenario from "./warehouse.ts";
import JobBoardScenario from "./job-board.ts";
import AnalyticsScenario from "./analytics.ts";
import MusicStreamingScenario from "./music-streaming.ts";
import AirlineScenario from "./airline.ts";
import OnlineCoursesScenario from "./online-courses.ts";
import SportsLeagueScenario from "./sports-league.ts";
import FleetManagementScenario from "./fleet-management.ts";
import VeterinaryClinicScenario from "./veterinary-clinic.ts";
import BookstoreScenario from "./bookstore.ts";
import ElectionResultsScenario from "./election-results.ts";
import CityTransportScenario from "./city-transport.ts";
import FitnessTrackerScenario from "./fitness-tracker.ts";

const scenarios: Record<string, Scenario> = {};

function register(scenario: Scenario) {
  scenarios[scenario.name] = scenario;
}

// Register all scenarios
register(new EcommerceScenario());
register(new EmployeesScenario());
register(new LibraryScenario());
register(new SocialNetworkScenario());
register(new SchoolGradesScenario());
register(new HospitalManagementScenario());
register(new MovieDatabaseScenario());
register(new RestaurantOrdersScenario());
register(new BankingScenario());
register(new InsuranceScenario());
register(new SaaSBillingScenario());
register(new StockMarketScenario());
register(new RealEstateScenario());
register(new ChatAppScenario());
register(new BugTrackerScenario());
register(new WarehouseScenario());
register(new JobBoardScenario());
register(new AnalyticsScenario());
register(new MusicStreamingScenario());
register(new AirlineScenario());
register(new OnlineCoursesScenario());
register(new SportsLeagueScenario());
register(new FleetManagementScenario());
register(new VeterinaryClinicScenario());
register(new BookstoreScenario());
register(new ElectionResultsScenario());
register(new CityTransportScenario());
register(new FitnessTrackerScenario());

export function getScenario(name: string): Scenario {
  const scenario = scenarios[name];
  if (!scenario) {
    const available = Object.keys(scenarios).join(", ");
    throw new Error(
      `Unknown scenario "${name}". Available scenarios: ${available}`
    );
  }
  return scenario;
}

export function listScenarios(): Scenario[] {
  return Object.values(scenarios);
}

export { scenarios };
