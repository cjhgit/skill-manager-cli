import type { Command } from "commander";
import fs from "node:fs";
import path from "node:path";
import chalk from "chalk";
import inquirer from "inquirer";
import { store } from "../../core/store.js";
import type { CreateSkillInput } from "../../core/skill.js";

export function registerAddCommand(program: Command): void {
  program
    .command("add [source]")
    .description("Add a new skill (interactive or from file/directory)")
    .option("-n, --name <name>", "Skill name")
    .option("-d, --description <desc>", "Description")
    .option("-t, --tags <tags>", "Comma-separated tags")
    .option("-p, --priority <n>", "Priority (1-5)", "3")
    .option("--content <text>", "Content text")
    .option("--status <status>", "Status (active|archived|draft)", "active")
    .option("-f, --force", "Overwrite if skill already exists")
    .action(async (source: string | undefined, opts) => {
      try {
        if (source) {
          // 从文件或目录导入
          await addFromPath(source, opts);
        } else {
          // 交互式创建
          await addInteractive(opts);
        }
      } catch (err) {
        console.error(chalk.red("Error:"), (err as Error).message);
        process.exit(1);
      }
    });
}

async function addFromPath(sourcePath: string, opts: any): Promise<void> {
  const absPath = path.resolve(sourcePath);

  if (!fs.existsSync(absPath)) {
    throw new Error(`Path not found: ${sourcePath}`);
  }

  const stat = fs.statSync(absPath);

  if (stat.isFile()) {
    await addFromFile(absPath, opts);
  } else if (stat.isDirectory()) {
    await addFromDirectory(absPath, opts);
  } else {
    throw new Error(`Invalid path: ${sourcePath}`);
  }
}

async function addFromFile(filePath: string, opts: any): Promise<void> {
  const ext = path.extname(filePath);
  const basename = path.basename(filePath, ext);

  // 读取文件内容
  let content = "";
  let description = "";

  if (ext === ".json") {
    // 如果是 JSON 文件，尝试解析
    const json = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    content = json.content || "";
    description = json.description || "";
  } else if (ext === ".md" || ext === ".txt") {
    // Markdown 或文本文件
    content = fs.readFileSync(filePath, "utf-8");
    // 尝试从文件开头提取描述
    const firstLine = content.split("\n")[0];
    if (firstLine.startsWith("#")) {
      description = firstLine.replace(/^#+\s*/, "").trim();
    }
  } else {
    content = fs.readFileSync(filePath, "utf-8");
  }

  const name = opts.name || basename;

  const input: CreateSkillInput = {
    name,
    description: opts.description || description,
    content: opts.content || content,
    tags: opts.tags ? opts.tags.split(",").map((t: string) => t.trim()) : [],
    priority: parseInt(opts.priority, 10),
    status: opts.status || "active",
    source: filePath,
  };

  const skill = await store.create(input, false, opts.force);

  // 复制文件到 ~/.skill-manager/skills
  await store.copyToSkillsDir(skill, filePath);

  console.log(chalk.green("✓"), `Skill "${skill.name}" added successfully`);
  console.log(chalk.dim(`  ID: ${skill.id}`));
  console.log(chalk.dim(`  File: ${store.getSkillFilePath(skill)}`));
}

async function addFromDirectory(dirPath: string, opts: any): Promise<void> {
  const dirName = path.basename(dirPath);
  
  // 读取目录中的 SKILL.md 或 README.md 来获取技能信息
  let content = "";
  let description = "";
  let metadata: any = {};
  
  const skillMdPath = path.join(dirPath, "SKILL.md");
  const readmePath = path.join(dirPath, "README.md");
  
  if (fs.existsSync(skillMdPath)) {
    content = fs.readFileSync(skillMdPath, "utf-8");
    const parsed = parseFrontMatter(content);
    description = parsed.description || "";
    metadata = parsed.metadata || {};
  } else if (fs.existsSync(readmePath)) {
    content = fs.readFileSync(readmePath, "utf-8");
    const firstLine = content.split("\n").find(line => line.startsWith("#"));
    if (firstLine) {
      description = firstLine.replace(/^#+\s*/, "").trim();
    }
  }

  const name = opts.name || metadata.name || dirName;

  const input: CreateSkillInput = {
    name,
    description: opts.description || description,
    content: opts.content || content,
    tags: opts.tags 
      ? opts.tags.split(",").map((t: string) => t.trim()) 
      : (metadata.tags || []),
    priority: parseInt(opts.priority, 10),
    status: opts.status || "active",
    source: dirPath,
  };

  const skill = await store.create(input, true, opts.force); // skipCopy = true, force = opts.force

  // 复制整个目录到 ~/.skill-manager/skills
  await store.copyDirectoryToSkillsDir(skill, dirPath);

  console.log(chalk.green("✓"), `Skill "${skill.name}" added successfully`);
  console.log(chalk.dim(`  ID: ${skill.id}`));
  console.log(chalk.dim(`  Directory: ${store.getSkillDirPath(skill)}`));
}

/**
 * 解析 YAML front matter
 */
function parseFrontMatter(content: string): { description: string; metadata: any } {
  const frontMatterRegex = /^---\n([\s\S]*?)\n---/;
  const match = content.match(frontMatterRegex);
  
  if (!match) {
    return { description: "", metadata: {} };
  }

  const yamlContent = match[1];
  const metadata: any = {};
  
  // 简单解析 YAML（仅支持基本的 key: value 格式）
  const lines = yamlContent.split("\n");
  let currentKey = "";
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("name:")) {
      metadata.name = trimmed.replace("name:", "").trim();
    } else if (trimmed.startsWith("description:")) {
      metadata.description = trimmed.replace("description:", "").trim();
    } else if (trimmed.startsWith("tags:")) {
      const tagsMatch = trimmed.match(/tags:\s*\[(.*?)\]/);
      if (tagsMatch) {
        metadata.tags = tagsMatch[1].split(",").map((t: string) => t.trim());
      }
    }
  }
  
  return { 
    description: metadata.description || "", 
    metadata 
  };
}

async function addInteractive(opts: any): Promise<void> {
  // 如果已提供所有必需选项，跳过交互
  if (opts.name) {
    const input: CreateSkillInput = {
      name: opts.name,
      description: opts.description || "",
      content: opts.content || "",
      tags: opts.tags ? opts.tags.split(",").map((t: string) => t.trim()) : [],
      priority: parseInt(opts.priority, 10),
      status: opts.status || "active",
    };

    const skill = await store.create(input, false, opts.force);
    console.log(chalk.green("✓"), `Skill "${skill.name}" created successfully`);
    console.log(chalk.dim(`  ID: ${skill.id}`));
    return;
  }

  // 交互式表单
  const answers = await inquirer.prompt([
    {
      type: "input",
      name: "name",
      message: "Skill name:",
      default: opts.name,
      validate: (v) => (v.trim().length > 0 ? true : "Name is required"),
    },
    {
      type: "input",
      name: "description",
      message: "Description:",
      default: opts.description || "",
    },
    {
      type: "input",
      name: "tags",
      message: "Tags (comma-separated):",
      default: opts.tags || "",
    },
    {
      type: "list",
      name: "priority",
      message: "Priority:",
      choices: ["1", "2", "3", "4", "5"],
      default: opts.priority || "3",
    },
    {
      type: "list",
      name: "status",
      message: "Status:",
      choices: ["active", "draft", "archived"],
      default: opts.status || "active",
    },
    {
      type: "editor",
      name: "content",
      message: "Content (press Enter to open editor):",
      default: opts.content || "",
    },
  ]);

  const input: CreateSkillInput = {
    name: answers.name,
    description: answers.description,
    content: answers.content,
    tags: answers.tags ? answers.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : [],
    priority: parseInt(answers.priority, 10),
    status: answers.status,
  };

  const skill = await store.create(input, false, opts.force);
  console.log(chalk.green("✓"), `Skill "${skill.name}" created successfully`);
  console.log(chalk.dim(`  ID: ${skill.id}`));
}
