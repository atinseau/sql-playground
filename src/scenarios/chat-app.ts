/*
 * 💬 Chat App
 *
 * A real-time messaging application dataset. Users participate in direct (1:1)
 * and group conversations, send messages of various types, react to messages
 * with emoji, and have read receipts tracking how far they've read in each
 * conversation.
 *
 * ─── How the data is connected ───
 *
 * A user (users) can participate in many conversations, and a conversation
 * (conversations) can have many members — this many-to-many relationship is
 * handled by conversation_members, which also tracks when the user joined and
 * their role (member or admin).
 *
 * Direct conversations have exactly 2 members and a NULL name. Group
 * conversations have 3+ members and a name.
 *
 * Each message (messages) belongs to one conversation and one sender. Messages
 * can be text, image, file, or system-generated (e.g. "Alice joined the group").
 * Messages can be edited (edited_at) or soft-deleted (is_deleted).
 *
 * Reactions (reactions) link a user to a message with an emoji. The same user
 * can react to the same message with different emoji, but cannot use the same
 * emoji twice on the same message (UNIQUE constraint).
 *
 * Read receipts (read_receipts) track the last message each user has read in
 * each conversation. This allows computing unread message counts — a classic
 * real-world query.
 *
 * ─── Tables and columns ───
 *
 * users
 *   id, username (UNIQUE), display_name, avatar_url (nullable),
 *   status ('online'|'offline'|'away'), last_active_at
 *
 * conversations
 *   id, name (nullable), type ('direct'|'group'), created_at,
 *   created_by → users
 *
 * conversation_members
 *   conversation_id → conversations, user_id → users, joined_at,
 *   role ('member'|'admin')
 *   PRIMARY KEY (conversation_id, user_id)
 *
 * messages
 *   id, conversation_id → conversations, sender_id → users, content,
 *   message_type ('text'|'image'|'file'|'system'), created_at,
 *   edited_at (nullable), is_deleted (default 0)
 *
 * reactions
 *   id, message_id → messages, user_id → users, emoji, created_at
 *   UNIQUE (message_id, user_id, emoji)
 *
 * read_receipts
 *   conversation_id → conversations, user_id → users,
 *   last_read_message_id → messages, read_at
 *   PRIMARY KEY (conversation_id, user_id)
 */

import { Scenario } from "../scenario.ts";
import { SQLiteAdapter } from "../adapters/index.ts";
import type { DatabaseAdapter } from "../adapters/index.ts";
import { faker } from "@faker-js/faker";

class ChatAppScenario extends Scenario {
  readonly name = "chat-app";
  protected adapter!: DatabaseAdapter;

  setup() {
    const sqlite = new SQLiteAdapter();
    this.adapter = sqlite;

    // ── Create tables ──

    sqlite.db.run(`CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      avatar_url TEXT,
      status TEXT NOT NULL CHECK(status IN ('online', 'offline', 'away')),
      last_active_at TEXT NOT NULL
    )`);

    sqlite.db.run(`CREATE TABLE conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      type TEXT NOT NULL CHECK(type IN ('direct', 'group')),
      created_at TEXT NOT NULL,
      created_by INTEGER NOT NULL,
      FOREIGN KEY (created_by) REFERENCES users(id)
    )`);

    sqlite.db.run(`CREATE TABLE conversation_members (
      conversation_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      joined_at TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('member', 'admin')),
      PRIMARY KEY (conversation_id, user_id),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    sqlite.db.run(`CREATE TABLE messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      message_type TEXT NOT NULL CHECK(message_type IN ('text', 'image', 'file', 'system')),
      created_at TEXT NOT NULL,
      edited_at TEXT,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id),
      FOREIGN KEY (sender_id) REFERENCES users(id)
    )`);

    sqlite.db.run(`CREATE TABLE reactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      emoji TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (message_id) REFERENCES messages(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      UNIQUE(message_id, user_id, emoji)
    )`);

    sqlite.db.run(`CREATE TABLE read_receipts (
      conversation_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      last_read_message_id INTEGER NOT NULL,
      read_at TEXT NOT NULL,
      PRIMARY KEY (conversation_id, user_id),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (last_read_message_id) REFERENCES messages(id)
    )`);

    // ── Seed users (40) ──

    const userCount = 40;
    const insertUser = sqlite.db.prepare(
      `INSERT INTO users (username, display_name, avatar_url, status, last_active_at) VALUES (?, ?, ?, ?, ?)`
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
        faker.person.fullName(),
        faker.helpers.maybe(() => faker.image.avatar(), { probability: 0.7 }) ?? null,
        faker.helpers.arrayElement(["online", "offline", "offline", "offline", "away"]),
        faker.date.recent({ days: 7 }).toISOString()
      );
    }

    // ── Seed conversations (25: 15 direct, 10 group) ──

    const directCount = 15;
    const groupCount = 10;
    const totalConversations = directCount + groupCount;

    const insertConversation = sqlite.db.prepare(
      `INSERT INTO conversations (name, type, created_at, created_by) VALUES (?, ?, ?, ?)`
    );

    const insertMember = sqlite.db.prepare(
      `INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, joined_at, role) VALUES (?, ?, ?, ?)`
    );

    // Track members per conversation for message seeding
    const conversationMembers: Map<number, number[]> = new Map();

    // Direct conversations (1:1)
    const directPairs = new Set<string>();
    for (let i = 0; i < directCount; i++) {
      let userA: number, userB: number;
      do {
        userA = faker.number.int({ min: 1, max: userCount });
        userB = faker.number.int({ min: 1, max: userCount });
      } while (
        userA === userB ||
        directPairs.has(`${Math.min(userA, userB)}-${Math.max(userA, userB)}`)
      );
      directPairs.add(`${Math.min(userA, userB)}-${Math.max(userA, userB)}`);

      const createdAt = faker.date.past({ years: 1 }).toISOString();
      const convId = i + 1;

      insertConversation.run(null, "direct", createdAt, userA);
      insertMember.run(convId, userA, createdAt, "member");
      insertMember.run(convId, userB, createdAt, "member");

      conversationMembers.set(convId, [userA, userB]);
    }

    // Group conversations
    const groupNames = [
      "Engineering Team", "Design Crew", "Random", "Watercooler",
      "Project Alpha", "Weekend Plans", "Book Club", "Foodies",
      "Music Lovers", "Gaming Squad",
    ];

    for (let i = 0; i < groupCount; i++) {
      const creatorId = faker.number.int({ min: 1, max: userCount });
      const createdAt = faker.date.past({ years: 1 }).toISOString();
      const convId = directCount + i + 1;

      insertConversation.run(groupNames[i]!, "group", createdAt, creatorId);

      // Add creator as admin
      insertMember.run(convId, creatorId, createdAt, "admin");

      // Add 3–12 additional members
      const memberCount = faker.number.int({ min: 3, max: 12 });
      const members = new Set<number>([creatorId]);

      for (let j = 0; j < memberCount; j++) {
        let userId: number;
        do {
          userId = faker.number.int({ min: 1, max: userCount });
        } while (members.has(userId));
        members.add(userId);

        const joinedAt = faker.date
          .between({ from: createdAt, to: new Date() })
          .toISOString();
        const role = faker.helpers.maybe(() => "admin" as const, { probability: 0.15 }) ?? "member";
        insertMember.run(convId, userId, joinedAt, role);
      }

      conversationMembers.set(convId, Array.from(members));
    }

    // ── Seed messages (1000) ──

    const messageCount = 1000;
    const insertMessage = sqlite.db.prepare(
      `INSERT INTO messages (conversation_id, sender_id, content, message_type, created_at, edited_at, is_deleted) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    // Track which message IDs belong to which conversation for read receipts
    const conversationMessageIds: Map<number, number[]> = new Map();
    for (let c = 1; c <= totalConversations; c++) {
      conversationMessageIds.set(c, []);
    }

    for (let i = 0; i < messageCount; i++) {
      const convId = faker.number.int({ min: 1, max: totalConversations });
      const members = conversationMembers.get(convId)!;
      const senderId = faker.helpers.arrayElement(members);

      const messageType = faker.helpers.weightedArrayElement([
        { value: "text", weight: 85 },
        { value: "image", weight: 6 },
        { value: "file", weight: 5 },
        { value: "system", weight: 4 },
      ]);

      let content: string;
      switch (messageType) {
        case "text":
          content = faker.lorem.sentences({ min: 1, max: 3 });
          break;
        case "image":
          content = faker.image.url();
          break;
        case "file":
          content = faker.system.fileName();
          break;
        case "system":
          content = faker.helpers.arrayElement([
            "joined the conversation",
            "left the conversation",
            "changed the group name",
            "added a new member",
          ]);
          break;
        default:
          content = faker.lorem.sentence();
      }

      const createdAt = faker.date.past({ years: 1 }).toISOString();
      const editedAt =
        messageType === "text"
          ? (faker.helpers.maybe(
            () => faker.date.between({ from: createdAt, to: new Date() }).toISOString(),
            { probability: 0.08 }
          ) ?? null)
          : null;
      const isDeleted = faker.helpers.maybe(() => 1, { probability: 0.03 }) ?? 0;

      insertMessage.run(convId, senderId, content, messageType, createdAt, editedAt, isDeleted);

      const messageId = i + 1;
      conversationMessageIds.get(convId)!.push(messageId);
    }

    // ── Seed reactions (400) ──

    const emojiOptions = ["👍", "❤️", "😂", "🎉", "👀", "🔥"];
    const insertReaction = sqlite.db.prepare(
      `INSERT OR IGNORE INTO reactions (message_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)`
    );

    const reactionSet = new Set<string>();
    let reactionsInserted = 0;

    while (reactionsInserted < 400) {
      const messageId = faker.number.int({ min: 1, max: messageCount });
      const userId = faker.number.int({ min: 1, max: userCount });
      const emoji = faker.helpers.arrayElement(emojiOptions);

      const key = `${messageId}-${userId}-${emoji}`;
      if (reactionSet.has(key)) continue;
      reactionSet.add(key);

      insertReaction.run(
        messageId,
        userId,
        emoji,
        faker.date.past({ years: 1 }).toISOString()
      );
      reactionsInserted++;
    }

    // ── Seed read receipts (200) ──

    const insertReadReceipt = sqlite.db.prepare(
      `INSERT OR IGNORE INTO read_receipts (conversation_id, user_id, last_read_message_id, read_at) VALUES (?, ?, ?, ?)`
    );

    const receiptSet = new Set<string>();
    let receiptsInserted = 0;

    // Count total possible unique (conv, user) pairs to avoid infinite loop
    let maxPossibleReceipts = 0;
    for (const [, members] of conversationMembers) {
      maxPossibleReceipts += members.length;
    }
    const targetReceipts = Math.min(200, maxPossibleReceipts);

    while (receiptsInserted < targetReceipts) {
      const convId = faker.number.int({ min: 1, max: totalConversations });
      const members = conversationMembers.get(convId)!;
      const userId = faker.helpers.arrayElement(members);

      const key = `${convId}-${userId}`;
      if (receiptSet.has(key)) continue;

      const msgIds = conversationMessageIds.get(convId)!;
      if (msgIds.length === 0) continue;

      // Pick a message somewhere in the conversation as the last read point
      const lastReadMessageId = faker.helpers.arrayElement(msgIds);

      receiptSet.add(key);
      insertReadReceipt.run(
        convId,
        userId,
        lastReadMessageId,
        faker.date.recent({ days: 14 }).toISOString()
      );
      receiptsInserted++;
    }
  }
}

export default ChatAppScenario;
