import { Database } from "bun:sqlite";

export type Option = {
  id: string;
  type: "person" | "shotType";
  label: string;
};

export type Shot = {
  id: string;
  senderOptionId: string;
  receiverOptionId: string;
  shotTypeId: string;
  status: "queued" | "active" | "resolved";
  timestamp: string;
  guess?: {
    choiceOptionId: string;
    correct: boolean;
    timestamp: string;
  };
};

export type Settings = {
  adminToken: string;
  vippsString: string;
  activeTheme: "western" | "christmas";
};

// Use /data volume on Railway, local file in development
// Railway sets RAILWAY_ENVIRONMENT_NAME or we can check for Railway-specific vars
const isRailway = process.env.RAILWAY_ENVIRONMENT_NAME || process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID;
const dbPath = process.env.DATABASE_PATH || (isRailway ? "/data/data.db" : "./data.db");

console.log("🗄️  Database path:", dbPath);
console.log("🚂 Running on Railway:", !!isRailway);

const db = new Database(dbPath, { create: true });

// Initialize schema
db.run(`
  CREATE TABLE IF NOT EXISTS options (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    label TEXT NOT NULL
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS shots (
    id TEXT PRIMARY KEY,
    senderOptionId TEXT,
    receiverOptionId TEXT NOT NULL,
    shotTypeId TEXT NOT NULL,
    status TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    guessChoiceOptionId TEXT,
    guessCorrect INTEGER,
    guessTimestamp TEXT
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )
`);

// Initialize default settings
const adminToken = process.env.ADMIN_TOKEN || "changeme";
const vippsString = process.env.VIPPS_STRING || "Vipps 12345 - Melding: MysteryShot";
const activeTheme = process.env.ACTIVE_THEME || "christmas";

db.run(
  "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
  "adminToken",
  adminToken
);
db.run(
  "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
  "vippsString",
  vippsString
);
db.run(
  "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
  "activeTheme",
  activeTheme
);

// Helper functions
export function getAllOptions(): Option[] {
  return db.query("SELECT * FROM options ORDER BY label").all() as Option[];
}

export function addOption(type: "person" | "shotType", label: string): Option {
  const id = crypto.randomUUID();
  db.run("INSERT INTO options (id, type, label) VALUES (?, ?, ?)", id, type, label);
  return { id, type, label };
}

export function deleteOption(id: string): void {
  db.run("DELETE FROM options WHERE id = ?", id);
}

export function deleteShot(id: string): void {
  db.run("DELETE FROM shots WHERE id = ?", id);
}

export function getQueuedShots(): Shot[] {
  const rows = db
    .query("SELECT * FROM shots WHERE status = ? ORDER BY timestamp")
    .all("queued") as any[];
  return rows.map(mapRowToShot);
}

export function getActiveShot(): Shot | null {
  const row = db.query("SELECT * FROM shots WHERE status = ?").get("active") as any;
  return row ? mapRowToShot(row) : null;
}

export function getAllShots(): Shot[] {
  const rows = db
    .query("SELECT * FROM shots ORDER BY timestamp DESC")
    .all() as any[];
  return rows.map(mapRowToShot);
}

export function addShot(
  senderOptionId: string,
  receiverOptionId: string,
  shotTypeId: string
): Shot {
  const id = crypto.randomUUID();
  const timestamp = new Date().toISOString();
  db.run(
    "INSERT INTO shots (id, senderOptionId, receiverOptionId, shotTypeId, status, timestamp) VALUES (?, ?, ?, ?, ?, ?)",
    id,
    senderOptionId,
    receiverOptionId,
    shotTypeId,
    "queued",
    timestamp
  );
  return {
    id,
    senderOptionId,
    receiverOptionId,
    shotTypeId,
    status: "queued",
    timestamp,
  };
}

export function nextShot(): Shot | null {
  // Get the oldest queued shot
  const row = db
    .query("SELECT * FROM shots WHERE status = ? ORDER BY timestamp LIMIT 1")
    .get("queued") as any;

  if (!row) return null;

  // Mark it as active
  db.run("UPDATE shots SET status = ? WHERE id = ?", "active", row.id);

  return mapRowToShot({ ...row, status: "active" });
}

export function submitGuess(shotId: string, guessedOptionId: string): { shot: Shot; correct: boolean } {
  const shot = db.query("SELECT * FROM shots WHERE id = ?").get(shotId) as any;

  if (!shot) throw new Error("Shot not found");
  if (shot.status !== "active") throw new Error("Shot is not active");

  const correct = shot.senderOptionId === guessedOptionId;
  const guessTimestamp = new Date().toISOString();

  db.run(
    "UPDATE shots SET status = ?, guessChoiceOptionId = ?, guessCorrect = ?, guessTimestamp = ? WHERE id = ?",
    "resolved",
    guessedOptionId,
    correct ? 1 : 0,
    guessTimestamp,
    shotId
  );

  return {
    shot: mapRowToShot({
      ...shot,
      status: "resolved",
      guessChoiceOptionId: guessedOptionId,
      guessCorrect: correct ? 1 : 0,
      guessTimestamp,
    }),
    correct,
  };
}

export function getSetting(key: string): string | null {
  const row = db.query("SELECT value FROM settings WHERE key = ?").get(key) as any;
  return row ? row.value : null;
}

export function updateSetting(key: string, value: string): void {
  db.run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", key, value);
}

function mapRowToShot(row: any): Shot {
  const shot: Shot = {
    id: row.id,
    senderOptionId: row.senderOptionId,
    receiverOptionId: row.receiverOptionId,
    shotTypeId: row.shotTypeId,
    status: row.status,
    timestamp: row.timestamp,
  };

  if (row.guessChoiceOptionId) {
    shot.guess = {
      choiceOptionId: row.guessChoiceOptionId,
      correct: row.guessCorrect === 1,
      timestamp: row.guessTimestamp,
    };
  }

  return shot;
}

export { db };
