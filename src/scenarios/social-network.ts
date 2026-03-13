/*
 * 🌐 Social Network
 *
 * Un réseau social classique. Des utilisateurs publient des posts, les autres
 * commentent et likent. Les utilisateurs peuvent s'envoyer des demandes d'amitié
 * qui sont ensuite acceptées ou refusées.
 *
 * ─── Comment les données sont liées ───
 *
 * Un utilisateur (users) publie des posts. Chaque post appartient à un seul
 * auteur, mais un utilisateur peut publier autant de posts qu'il veut.
 *
 * N'importe quel utilisateur peut commenter (comments) n'importe quel post.
 * Un commentaire est lié à la fois au post ET à l'utilisateur qui commente —
 * donc on peut retrouver "qui a commenté quoi".
 *
 * Les likes fonctionnent pareil : un utilisateur like un post. La combinaison
 * (post_id, user_id) est unique — on ne peut pas liker deux fois le même post.
 *
 * Les amitiés (friendships) sont directionnelles : user_id envoie une demande
 * à friend_id. Le champ status indique si c'est 'pending', 'accepted' ou
 * 'rejected'. Pour trouver les amis mutuels, il faut chercher les paires où
 * les deux directions existent et sont acceptées — c'est un cas classique de
 * self-join sur la même table.
 *
 * ─── Tables et champs ───
 *
 * users
 *   id, username, email, bio (nullable), city, country, created_at
 *
 * posts
 *   id, user_id → users, content, image_url (nullable), created_at
 *
 * comments
 *   id, post_id → posts, user_id → users, content, created_at
 *
 * likes
 *   id, post_id → posts, user_id → users, created_at
 *   Contrainte UNIQUE sur (post_id, user_id)
 *
 * friendships
 *   id, user_id → users, friend_id → users, status, created_at
 *   status : 'pending' | 'accepted' | 'rejected'
 *   Contrainte UNIQUE sur (user_id, friend_id)
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class SocialNetworkScenario extends Scenario {
  readonly name = "social-network";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    sqlite.db.run(`CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      bio TEXT,
      city TEXT,
      country TEXT,
      created_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      image_url TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    sqlite.db.run(`CREATE TABLE comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (post_id) REFERENCES posts(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    sqlite.db.run(`CREATE TABLE likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (post_id) REFERENCES posts(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      UNIQUE(post_id, user_id)
    )`);

    sqlite.db.run(`CREATE TABLE friendships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      friend_id INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'accepted', 'rejected')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (friend_id) REFERENCES users(id),
      UNIQUE(user_id, friend_id)
    )`);

    // Seed users
    const userCount = 50;
    const insertUser = sqlite.db.prepare(
      `INSERT INTO users (username, email, bio, city, country, created_at) VALUES (?, ?, ?, ?, ?, ?)`
    );

    const usedUsernames = new Set<string>();
    for (let i = 0; i < userCount; i++) {
      let username: string;
      do {
        username = faker.internet.username().toLowerCase().replace(/[^a-z0-9_]/g, "_");
      } while (usedUsernames.has(username));
      usedUsernames.add(username);

      insertUser.run(
        username,
        faker.internet.email({ firstName: username }),
        faker.helpers.maybe(() => faker.person.bio(), { probability: 0.7 }) ?? null,
        faker.location.city(),
        faker.location.country(),
        faker.date.past({ years: 2 }).toISOString()
      );
    }

    // Seed posts
    const postCount = 200;
    const insertPost = sqlite.db.prepare(
      `INSERT INTO posts (user_id, content, image_url, created_at) VALUES (?, ?, ?, ?)`
    );

    for (let i = 0; i < postCount; i++) {
      insertPost.run(
        faker.number.int({ min: 1, max: userCount }),
        faker.lorem.sentences({ min: 1, max: 4 }),
        faker.helpers.maybe(() => faker.image.url(), { probability: 0.3 }) ?? null,
        faker.date.past({ years: 1 }).toISOString()
      );
    }

    // Seed comments
    const commentCount = 500;
    const insertComment = sqlite.db.prepare(
      `INSERT INTO comments (post_id, user_id, content, created_at) VALUES (?, ?, ?, ?)`
    );

    for (let i = 0; i < commentCount; i++) {
      insertComment.run(
        faker.number.int({ min: 1, max: postCount }),
        faker.number.int({ min: 1, max: userCount }),
        faker.lorem.sentence(),
        faker.date.past({ years: 1 }).toISOString()
      );
    }

    // Seed likes (with uniqueness handling)
    const likeSet = new Set<string>();
    const insertLike = sqlite.db.prepare(
      `INSERT OR IGNORE INTO likes (post_id, user_id, created_at) VALUES (?, ?, ?)`
    );

    for (let i = 0; i < 800; i++) {
      const postId = faker.number.int({ min: 1, max: postCount });
      const userId = faker.number.int({ min: 1, max: userCount });
      const key = `${postId}-${userId}`;
      if (likeSet.has(key)) continue;
      likeSet.add(key);

      insertLike.run(postId, userId, faker.date.past({ years: 1 }).toISOString());
    }

    // Seed friendships
    const friendshipSet = new Set<string>();
    const insertFriendship = sqlite.db.prepare(
      `INSERT OR IGNORE INTO friendships (user_id, friend_id, status, created_at) VALUES (?, ?, ?, ?)`
    );

    const statuses = ["pending", "accepted", "accepted", "accepted", "rejected"];

    for (let i = 0; i < 150; i++) {
      const userId = faker.number.int({ min: 1, max: userCount });
      let friendId: number;
      do {
        friendId = faker.number.int({ min: 1, max: userCount });
      } while (friendId === userId);

      const key = `${userId}-${friendId}`;
      const reverseKey = `${friendId}-${userId}`;
      if (friendshipSet.has(key) || friendshipSet.has(reverseKey)) continue;
      friendshipSet.add(key);

      insertFriendship.run(
        userId,
        friendId,
        faker.helpers.arrayElement(statuses),
        faker.date.past({ years: 1 }).toISOString()
      );
    }
  }
}

export default SocialNetworkScenario;
