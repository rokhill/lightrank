import { loadEnvFile } from "node:process";
for (const f of [".env.local", ".env"]) { try { loadEnvFile(f); } catch { /* optional */ } }
