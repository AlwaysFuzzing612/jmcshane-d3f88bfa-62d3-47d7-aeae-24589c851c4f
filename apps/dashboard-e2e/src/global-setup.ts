/**
 * The e2e API resets and reseeds its own SQLite database on boot (RESET_DB +
 * SEED_ON_BOOT in playwright.config.ts), which is the reliable place to do it:
 * Playwright starts the web servers before this global setup runs, so deleting
 * the database here would race the already-open connection.
 */
export default function globalSetup(): void {
  // Intentionally empty — kept as an explicit hook for future e2e fixtures.
}
