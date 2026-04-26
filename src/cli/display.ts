import Table from "cli-table3";
import chalk from "chalk";
import type { Skill } from "../core/skill.js";
import { timeAgo, priorityStars } from "../utils/format.js";

export function renderSkillTable(skills: Skill[]): void {
  if (skills.length === 0) {
    console.log(chalk.yellow("  No skills found."));
    return;
  }

  const table = new Table({
    head: [
      chalk.cyan("Name"),
      chalk.cyan("Tags"),
      chalk.cyan("Prio"),
      chalk.cyan("Status"),
      chalk.cyan("Updated"),
    ],
    colWidths: [30, 30, 8, 10, 12],
    style: { head: [], border: ["gray"] },
    chars: {
      top: "─", "top-mid": "┬", "top-left": "┌", "top-right": "┐",
      bottom: "─", "bottom-mid": "┴", "bottom-left": "└", "bottom-right": "┘",
      left: "│", "left-mid": "├", mid: "│", "mid-mid": "┼", right: "│", "right-mid": "┤",
      middle: "│",
    },
  });

  for (const s of skills) {
    const tags = s.tags.length > 0 ? s.tags.join(", ") : chalk.dim("-");
    const statusColor =
      s.status === "active" ? chalk.green :
      s.status === "archived" ? chalk.gray :
      chalk.yellow;

    table.push([
      chalk.white(s.name),
      tags,
      priorityStars(s.priority),
      statusColor(s.status),
      chalk.dim(timeAgo(s.updatedAt)),
    ]);
  }

  console.log(table.toString());

  // 汇总行
  const active = skills.filter((s) => s.status === "active").length;
  const archived = skills.filter((s) => s.status === "archived").length;
  const draft = skills.filter((s) => s.status === "draft").length;
  const parts = [`${skills.length} skills`];
  if (active) parts.push(`${active} active`);
  if (archived) parts.push(`${archived} archived`);
  if (draft) parts.push(`${draft} draft`);
  console.log(chalk.dim(`  ${parts.join(", ")}`));
}
