import type { Command } from "commander";
import { store } from "../../core/store.js";
import { renderSkillTable } from "../display.js";

export function registerListCommand(program: Command): void {
  program
    .command("list")
    .alias("ls")
    .description("List all skills")
    .option("-t, --tags <tags>", "Filter by tags (comma-separated)")
    .option("-s, --status <status>", "Filter by status (active|archived|draft)")
    .option("--sort <field>", "Sort by: name|priority|updatedAt|createdAt", "updatedAt")
    .option("--asc", "Sort ascending (default is descending)")
    .action(async (opts) => {
      const filter = {
        tags: opts.tags ? opts.tags.split(",").map((t: string) => t.trim()) : undefined,
        status: opts.status,
        sortBy: opts.sort,
        sortOrder: opts.asc ? "asc" as const : "desc" as const,
      };

      const skills = await store.list(filter);
      renderSkillTable(skills);
    });
}
