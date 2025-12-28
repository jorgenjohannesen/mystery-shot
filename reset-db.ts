// Quick script to reset the database
import { Database } from "bun:sqlite";
import { unlink } from "fs/promises";

const dbPath = process.env.DATABASE_PATH || (process.env.RAILWAY_ENVIRONMENT ? "/data/data.db" : "./data.db");

console.log("Database path:", dbPath);

try {
  await unlink(dbPath);
  console.log("✅ Database deleted successfully!");
  console.log("The database will be recreated on next server start with no data.");
} catch (error: any) {
  if (error.code === 'ENOENT') {
    console.log("ℹ️  Database file doesn't exist yet - nothing to delete.");
  } else {
    console.error("❌ Error deleting database:", error.message);
  }
}
