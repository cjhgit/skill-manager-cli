import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { v7 as uuidv7 } from "uuid";
import { SkillSchema, type Skill, type SkillFilter, type CreateSkillInput } from "./skill.js";

const DEFAULT_DATA_DIR = path.join(os.homedir(), ".skill-manager");
const DATA_FILE = "data.json";
const SKILLS_DIR = "skills";

interface StoreData {
  skills: Skill[];
}

function defaultData(): StoreData {
  return { skills: [] };
}

export class SkillStore {
  private dataDir: string;
  private dataPath: string;
  private skillsDir: string;

  constructor(dataDir?: string) {
    this.dataDir = dataDir ?? DEFAULT_DATA_DIR;
    this.dataPath = path.join(this.dataDir, DATA_FILE);
    this.skillsDir = path.join(this.dataDir, SKILLS_DIR);
  }

  // ── Read / Write ──────────────────────────────────────

  private load(): StoreData {
    if (!fs.existsSync(this.dataPath)) {
      return defaultData();
    }
    const raw = fs.readFileSync(this.dataPath, "utf-8");
    return JSON.parse(raw) as StoreData;
  }

  private save(data: StoreData): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.writeFileSync(this.dataPath, JSON.stringify(data, null, 2) + "\n", "utf-8");
  }

  // ── CRUD ──────────────────────────────────────────────

  async create(input: CreateSkillInput, skipCopy = false, force = false): Promise<Skill> {
    const data = this.load();

    // 检查 name 唯一性
    const existingIndex = data.skills.findIndex((s) => s.name === input.name);
    if (existingIndex !== -1) {
      if (!force) {
        throw new Error(`Skill "${input.name}" already exists`);
      }
      
      // 如果启用了 force，先删除旧的 skill
      const oldSkill = data.skills[existingIndex];
      await this.deleteSkillFile(oldSkill);
      data.skills.splice(existingIndex, 1);
    }

    const now = new Date().toISOString();
    const skill: Skill = SkillSchema.parse({
      id: uuidv7(),
      name: input.name,
      description: input.description ?? "",
      content: input.content ?? "",
      tags: input.tags ?? [],
      priority: input.priority ?? 3,
      status: input.status ?? "active",
      version: 1,
      source: input.source,
      createdAt: now,
      updatedAt: now,
    });

    data.skills.push(skill);
    this.save(data);

    // 同时保存到 skills 目录（除非手动跳过）
    if (!skipCopy) {
      await this.copyToSkillsDir(skill);
    }

    return skill;
  }

  async read(idOrName: string): Promise<Skill | null> {
    const data = this.load();
    return data.skills.find((s) => s.id === idOrName || s.name === idOrName) ?? null;
  }

  async list(filter?: SkillFilter): Promise<Skill[]> {
    const data = this.load();
    let skills = data.skills;

    if (filter) {
      if (filter.status) {
        skills = skills.filter((s) => s.status === filter.status);
      }
      if (filter.tags && filter.tags.length > 0) {
        skills = skills.filter((s) =>
          filter.tags!.some((t) => s.tags.includes(t))
        );
      }
      if (filter.sortBy) {
        const order = filter.sortOrder === "desc" ? -1 : 1;
        skills.sort((a, b) => {
          const av = a[filter.sortBy!];
          const bv = b[filter.sortBy!];
          if (typeof av === "string" && typeof bv === "string") {
            return av.localeCompare(bv) * order;
          }
          return ((av as number) - (bv as number)) * order;
        });
      }
    }

    return skills;
  }

  async update(idOrName: string, patch: Partial<Skill>): Promise<Skill> {
    const data = this.load();
    const idx = data.skills.findIndex((s) => s.id === idOrName || s.name === idOrName);
    if (idx === -1) throw new Error(`Skill "${idOrName}" not found`);

    const updated = SkillSchema.parse({
      ...data.skills[idx],
      ...patch,
      id: data.skills[idx].id,       // 不可改
      version: data.skills[idx].version + 1,
      updatedAt: new Date().toISOString(),
    });

    data.skills[idx] = updated;
    this.save(data);
    return updated;
  }

  async delete(idOrName: string): Promise<void> {
    const data = this.load();
    const idx = data.skills.findIndex((s) => s.id === idOrName || s.name === idOrName);
    if (idx === -1) throw new Error(`Skill "${idOrName}" not found`);

    const skill = data.skills[idx];
    
    // 删除文件
    await this.deleteSkillFile(skill);

    data.skills.splice(idx, 1);
    this.save(data);
  }

  // ── Stats ─────────────────────────────────────────────

  async stats(): Promise<{
    total: number;
    byStatus: Record<string, number>;
  }> {
    const data = this.load();
    const byStatus: Record<string, number> = {};

    for (const s of data.skills) {
      byStatus[s.status] = (byStatus[s.status] ?? 0) + 1;
    }

    return { total: data.skills.length, byStatus };
  }

  // ── File Management ───────────────────────────────────

  /**
   * 生成 skill 的文件名（slug 化）
   */
  private slugify(name: string): string {
    return name
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "");
  }

  /**
   * 获取 skill 在 skills 目录中的路径（JSON 文件）
   */
  getSkillFilePath(skill: Skill): string {
    const filename = this.slugify(skill.name) + ".json";
    return path.join(this.skillsDir, filename);
  }

  /**
   * 获取 skill 在 skills 目录中的目录路径
   */
  getSkillDirPath(skill: Skill): string {
    return path.join(this.skillsDir, this.slugify(skill.name));
  }

  /**
   * 将 skill 的源文件复制到 skills 目录
   */
  async copyToSkillsDir(skill: Skill, sourcePath?: string): Promise<void> {
    fs.mkdirSync(this.skillsDir, { recursive: true });

    const targetPath = this.getSkillFilePath(skill);

    if (sourcePath && fs.existsSync(sourcePath)) {
      // 如果有源文件，复制源文件
      fs.copyFileSync(sourcePath, targetPath);
    } else {
      // 否则，将 skill 对象写入 JSON 文件
      fs.writeFileSync(targetPath, JSON.stringify(skill, null, 2) + "\n", "utf-8");
    }
  }

  /**
   * 将整个目录复制到 skills 目录
   */
  async copyDirectoryToSkillsDir(skill: Skill, sourceDir: string): Promise<void> {
    const targetDir = this.getSkillDirPath(skill);
    
    // 递归复制目录
    this.copyRecursive(sourceDir, targetDir);
  }

  /**
   * 递归复制目录
   */
  private copyRecursive(src: string, dest: string): void {
    if (!fs.existsSync(src)) return;

    const stat = fs.statSync(src);

    if (stat.isDirectory()) {
      // 创建目标目录
      fs.mkdirSync(dest, { recursive: true });

      // 复制目录内容
      const files = fs.readdirSync(src);
      for (const file of files) {
        // 跳过 .DS_Store 等隐藏文件
        if (file === ".DS_Store" || file.startsWith(".git")) continue;
        
        const srcPath = path.join(src, file);
        const destPath = path.join(dest, file);
        this.copyRecursive(srcPath, destPath);
      }
    } else {
      // 复制文件
      fs.copyFileSync(src, dest);
    }
  }

  /**
   * 删除 skills 目录中的文件或目录
   */
  private async deleteSkillFile(skill: Skill): Promise<void> {
    // 尝试删除目录
    const dirPath = this.getSkillDirPath(skill);
    if (fs.existsSync(dirPath)) {
      fs.rmSync(dirPath, { recursive: true, force: true });
      return;
    }

    // 如果不是目录，尝试删除 JSON 文件
    const filePath = this.getSkillFilePath(skill);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

// 单例
export const store = new SkillStore();
