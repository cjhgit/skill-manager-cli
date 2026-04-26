import { z } from "zod";

export const SkillSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(""),
  content: z.string().default(""),
  tags: z.array(z.string()).default([]),
  priority: z.number().min(1).max(5).default(3),
  status: z.enum(["active", "archived", "draft"]).default("active"),
  version: z.number().default(1),
  source: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  metadata: z.record(z.unknown()).optional(),
});

export type Skill = z.infer<typeof SkillSchema>;

export interface SkillFilter {
  tags?: string[];
  status?: "active" | "archived" | "draft";
  sortBy?: "name" | "priority" | "updatedAt" | "createdAt";
  sortOrder?: "asc" | "desc";
}

export interface CreateSkillInput {
  name: string;
  description?: string;
  content?: string;
  tags?: string[];
  priority?: number;
  status?: "active" | "archived" | "draft";
  source?: string;
}
