/*
 * 🍽️ Restaurant Orders
 *
 * On modélise une plateforme de livraison de repas type Uber Eats / Deliveroo.
 *
 * Plusieurs restaurants sont référencés sur la plateforme. Chaque restaurant a
 * un type de cuisine (italien, japonais, mexicain…), est situé dans une ville,
 * et possède sa propre carte (menu). La carte est composée de plats classés par
 * catégorie : entrée (appetizer), plat principal (main), dessert, boisson (drink)
 * ou accompagnement (side). Certains plats sont végétariens (is_vegetarian = 1).
 *
 * Des clients s'inscrivent sur la plateforme et passent des commandes auprès
 * d'un restaurant. Une commande peut contenir plusieurs plats (avec une quantité
 * pour chacun) et peut avoir des instructions spéciales ("sans oignons", "extra
 * piment"…). La commande a un statut qui évolue : pending → preparing →
 * delivered (ou cancelled). Elle inclut aussi des frais de livraison et un
 * pourboire optionnel. Le montant total (total_amount) est calculé à partir
 * des plats commandés.
 *
 * Après livraison, un client peut laisser un avis sur le restaurant avec une
 * note de 1 à 5 et un commentaire. Tous les clients ne laissent pas d'avis —
 * environ 40% des commandes livrées en reçoivent un.
 *
 *
 * ## Relations
 *
 *   restaurants ←── menu_items
 *       ↑
 *       │
 *   customers ←── orders ←── order_items ──→ menu_items
 *                   ↑
 *                   └── reviews
 *
 * - Un restaurant a N plats dans sa carte.
 * - Un client passe N commandes, chaque commande auprès d'un seul restaurant.
 * - Une commande contient N lignes (order_items), chaque ligne référence un
 *   plat du menu de CE restaurant.
 * - Un avis (review) est lié à une commande, un client ET un restaurant.
 *
 *
 * ## Tables et champs
 *
 * restaurants
 *   id, name, cuisine_type, city, rating (2.5–5.0), opening_year
 *
 * menu_items
 *   id, restaurant_id → restaurants, name, category, price, is_vegetarian
 *   category : 'appetizer' | 'main' | 'dessert' | 'drink' | 'side'
 *
 * customers
 *   id, first_name, last_name, email, phone, registered_at
 *
 * orders
 *   id, restaurant_id → restaurants, customer_id → customers,
 *   order_date, status, total_amount, delivery_fee, tip
 *   status : 'pending' | 'preparing' | 'delivered' | 'cancelled'
 *   → tip est 0 pour les commandes non livrées
 *
 * order_items
 *   id, order_id → orders, menu_item_id → menu_items,
 *   quantity, unit_price, special_instructions (nullable)
 *
 * reviews
 *   id, restaurant_id → restaurants, customer_id → customers,
 *   order_id → orders, rating (1–5), comment (nullable), created_at
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class RestaurantOrdersScenario extends Scenario {
  readonly name = "restaurant-orders";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    sqlite.db.run(`
      CREATE TABLE restaurants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        cuisine_type TEXT NOT NULL,
        city TEXT NOT NULL,
        rating REAL NOT NULL,
        opening_year INTEGER NOT NULL
      )
    `);

    sqlite.db.run(`
      CREATE TABLE menu_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
        name TEXT NOT NULL,
        category TEXT NOT NULL CHECK(category IN ('appetizer', 'main', 'dessert', 'drink', 'side')),
        price REAL NOT NULL,
        is_vegetarian INTEGER NOT NULL DEFAULT 0
      )
    `);

    sqlite.db.run(`
      CREATE TABLE customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT,
        registered_at TEXT NOT NULL
      )
    `);

    sqlite.db.run(`
      CREATE TABLE orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
        customer_id INTEGER NOT NULL REFERENCES customers(id),
        order_date TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('pending', 'preparing', 'delivered', 'cancelled')),
        total_amount REAL NOT NULL,
        delivery_fee REAL NOT NULL DEFAULT 0,
        tip REAL NOT NULL DEFAULT 0
      )
    `);

    sqlite.db.run(`
      CREATE TABLE order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id),
        menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
        quantity INTEGER NOT NULL DEFAULT 1,
        unit_price REAL NOT NULL,
        special_instructions TEXT
      )
    `);

    sqlite.db.run(`
      CREATE TABLE reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
        customer_id INTEGER NOT NULL REFERENCES customers(id),
        order_id INTEGER NOT NULL REFERENCES orders(id),
        rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
        comment TEXT,
        created_at TEXT NOT NULL
      )
    `);

    // --- Seed data ---

    const cuisineTypes = [
      "Italian",
      "Japanese",
      "Mexican",
      "French",
      "Indian",
      "Thai",
      "Chinese",
      "American",
      "Lebanese",
      "Korean",
    ];

    const cities = ["Paris", "Lyon", "Marseille", "Bordeaux", "Toulouse", "Nice", "Nantes", "Lille"];

    const menuByCategory: Record<string, string[]> = {
      appetizer: [
        "Bruschetta", "Spring Rolls", "Soup of the Day", "Caesar Salad",
        "Edamame", "Guacamole", "Hummus", "Carpaccio",
      ],
      main: [
        "Grilled Salmon", "Beef Burger", "Pad Thai", "Margherita Pizza",
        "Chicken Tikka Masala", "Sushi Platter", "Tacos al Pastor",
        "Steak Frites", "Ramen", "Pasta Carbonara", "Bibimbap", "Falafel Plate",
      ],
      dessert: [
        "Tiramisu", "Crème Brûlée", "Mochi Ice Cream", "Chocolate Fondant",
        "Cheesecake", "Churros", "Mango Sticky Rice", "Baklava",
      ],
      drink: [
        "Sparkling Water", "Fresh Lemonade", "Iced Tea", "Espresso",
        "Matcha Latte", "Mango Lassi", "Thai Iced Tea", "Coca-Cola",
      ],
      side: [
        "French Fries", "Steamed Rice", "Naan Bread", "Mixed Salad",
        "Coleslaw", "Mashed Potatoes", "Grilled Vegetables", "Kimchi",
      ],
    };

    const specialInstructions = [
      "No onions please",
      "Extra spicy",
      "Gluten-free if possible",
      "No sauce",
      "Well done",
      "Allergic to nuts",
      "Extra cheese",
      null,
      null,
      null,
      null,
    ];

    const insertRestaurant = sqlite.db.prepare(
      `INSERT INTO restaurants (name, cuisine_type, city, rating, opening_year) VALUES (?, ?, ?, ?, ?)`
    );

    const insertMenuItem = sqlite.db.prepare(
      `INSERT INTO menu_items (restaurant_id, name, category, price, is_vegetarian) VALUES (?, ?, ?, ?, ?)`
    );

    const insertCustomer = sqlite.db.prepare(
      `INSERT INTO customers (first_name, last_name, email, phone, registered_at) VALUES (?, ?, ?, ?, ?)`
    );

    const insertOrder = sqlite.db.prepare(
      `INSERT INTO orders (restaurant_id, customer_id, order_date, status, total_amount, delivery_fee, tip) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    const insertOrderItem = sqlite.db.prepare(
      `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, special_instructions) VALUES (?, ?, ?, ?, ?)`
    );

    const insertReview = sqlite.db.prepare(
      `INSERT INTO reviews (restaurant_id, customer_id, order_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)`
    );

    // Create 12 restaurants
    const restaurantCount = 12;
    for (let i = 0; i < restaurantCount; i++) {
      insertRestaurant.run(
        `${faker.company.name()} ${faker.helpers.arrayElement(["Bistro", "Kitchen", "Grill", "House", "Table", "Café"])}`,
        faker.helpers.arrayElement(cuisineTypes),
        faker.helpers.arrayElement(cities),
        Math.round((faker.number.float({ min: 2.5, max: 5.0 }) + Number.EPSILON) * 10) / 10,
        faker.number.int({ min: 2005, max: 2023 })
      );
    }

    // Create menu items for each restaurant (8-15 items each)
    const menuItemMap: Record<number, number[]> = {};
    let menuItemId = 1;
    for (let rId = 1; rId <= restaurantCount; rId++) {
      menuItemMap[rId] = [];
      const categories = Object.keys(menuByCategory) as Array<keyof typeof menuByCategory>;
      for (const category of categories) {
        const itemCount = faker.number.int({ min: 1, max: 3 });
        const shuffled = faker.helpers.shuffle([...menuByCategory[category]!]);
        for (let j = 0; j < itemCount; j++) {
          const name = shuffled[j]!;
          const priceRange: Record<string, [number, number]> = {
            appetizer: [5, 14],
            main: [12, 32],
            dessert: [6, 14],
            drink: [2, 8],
            side: [3, 9],
          };
          const [min, max] = priceRange[category]!;
          const price = Math.round((faker.number.float({ min, max }) + Number.EPSILON) * 100) / 100;
          const isVegetarian = faker.datatype.boolean(0.3) ? 1 : 0;
          insertMenuItem.run(rId, name, category, price, isVegetarian);
          menuItemMap[rId]!.push(menuItemId);
          menuItemId++;
        }
      }
    }

    // Create 80 customers
    const customerCount = 80;
    const usedEmails = new Set<string>();
    for (let i = 0; i < customerCount; i++) {
      const firstName = faker.person.firstName();
      const lastName = faker.person.lastName();
      let email = faker.internet.email({ firstName, lastName }).toLowerCase();
      while (usedEmails.has(email)) {
        email = faker.internet.email({ firstName, lastName }).toLowerCase();
      }
      usedEmails.add(email);
      insertCustomer.run(
        firstName,
        lastName,
        email,
        faker.phone.number(),
        faker.date.between({ from: "2020-01-01", to: "2024-06-01" }).toISOString()
      );
    }

    // Create 500 orders spread over 2023-2024
    const orderCount = 500;
    const statuses = ["pending", "preparing", "delivered", "delivered", "delivered", "delivered", "cancelled"];
    const orderMeta: Array<{ restaurantId: number; customerId: number; orderDate: string }> = [];

    for (let i = 0; i < orderCount; i++) {
      const restaurantId = faker.number.int({ min: 1, max: restaurantCount });
      const customerId = faker.number.int({ min: 1, max: customerCount });
      const orderDate = faker.date.between({ from: "2023-01-01", to: "2024-12-15" }).toISOString();
      const status = faker.helpers.arrayElement(statuses);
      const deliveryFee = faker.helpers.arrayElement([0, 0, 2.5, 3.5, 4.99]);
      const tip = status === "delivered"
        ? Math.round((faker.number.float({ min: 0, max: 8 }) + Number.EPSILON) * 100) / 100
        : 0;

      // We'll compute total_amount after inserting order_items — for now use 0 and update later
      insertOrder.run(restaurantId, customerId, orderDate, status, 0, deliveryFee, tip);
      orderMeta.push({ restaurantId, customerId, orderDate });
    }

    // Create order_items and compute totals
    const updateOrderTotal = sqlite.db.prepare(`UPDATE orders SET total_amount = ? WHERE id = ?`);

    for (let orderId = 1; orderId <= orderCount; orderId++) {
      const meta = orderMeta[orderId - 1]!;
      const items = menuItemMap[meta.restaurantId]!;
      const itemCount = faker.number.int({ min: 1, max: 5 });
      let total = 0;

      const chosenItems = faker.helpers.arrayElements(items, Math.min(itemCount, items.length));
      for (const mItemId of chosenItems) {
        const quantity = faker.helpers.weightedArrayElement([
          { value: 1, weight: 60 },
          { value: 2, weight: 25 },
          { value: 3, weight: 10 },
          { value: 4, weight: 5 },
        ]);
        // Get price from db
        const row = sqlite.db.query(`SELECT price FROM menu_items WHERE id = ?`).get(mItemId) as { price: number };
        const unitPrice = row.price;
        const instruction = faker.helpers.arrayElement(specialInstructions);
        insertOrderItem.run(orderId, mItemId, quantity, unitPrice, instruction);
        total += unitPrice * quantity;
      }

      total = Math.round((total + Number.EPSILON) * 100) / 100;
      updateOrderTotal.run(total, orderId);
    }

    // Create reviews (~40% of delivered orders get a review)
    const deliveredOrders = sqlite.db
      .query(`SELECT id, restaurant_id, customer_id, order_date FROM orders WHERE status = 'delivered'`)
      .all() as Array<{ id: number; restaurant_id: number; customer_id: number; order_date: string }>;

    for (const order of deliveredOrders) {
      if (faker.datatype.boolean(0.4)) {
        const reviewDate = new Date(new Date(order.order_date).getTime() + faker.number.int({ min: 3600000, max: 604800000 }));
        const rating = faker.helpers.weightedArrayElement([
          { value: 1, weight: 5 },
          { value: 2, weight: 10 },
          { value: 3, weight: 20 },
          { value: 4, weight: 35 },
          { value: 5, weight: 30 },
        ]);
        const comment = faker.datatype.boolean(0.7)
          ? faker.helpers.arrayElement([
            "Great food, will come back!",
            "Average experience.",
            "The delivery was late but the food was good.",
            "Excellent service and delicious meals.",
            "Not worth the price.",
            "Best restaurant in town!",
            "Food was cold when it arrived.",
            "Love the menu variety.",
            "Portions were too small.",
            "Perfect as always.",
            "Could be better honestly.",
            "Amazing flavors, highly recommend!",
          ])
          : null;
        insertReview.run(
          order.restaurant_id,
          order.customer_id,
          order.id,
          rating,
          comment,
          reviewDate.toISOString()
        );
      }
    }
  }
}

export default RestaurantOrdersScenario;
