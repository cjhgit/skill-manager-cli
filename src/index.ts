import { Command } from "commander";
import { registerAddCommand } from "./cli/commands/add.js";
import { registerListCommand } from "./cli/commands/list.js";

const program = new Command();

program
  .name("skm")
  .description("Skill Manager CLI — manage your personal skills/knowledge entries")
  .version("0.1.0");

// 注册命令
registerAddCommand(program);
registerListCommand(program);

program.parse();
