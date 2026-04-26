# Skill Manager CLI

一个基于 TypeScript 的命令行工具，用于管理个人技能/知识条目（skills）。

## 安装

```bash
npm install
npm run build
npm link  # 或者直接使用 npm run dev
```

## 使用

### 添加技能

#### 1. 交互式创建

```bash
skm add
```

按照提示输入技能的各项信息。

#### 2. 快速创建

```bash
skm add -n "技能名称" -d "描述" -t "标签1,标签2" -p 4
```

选项说明：
- `-n, --name`: 技能名称（必需）
- `-d, --description`: 描述
- `-t, --tags`: 标签（逗号分隔）
- `-p, --priority`: 优先级 1-5（默认：3）
- `--content`: 内容文本
- `--status`: 状态 active|draft|archived（默认：active）
- `-f, --force`: 如果技能已存在则覆盖

#### 3. 从文件导入

```bash
skm add path/to/skill.md -t "docker,k8s"
```

支持的文件格式：
- `.md` - Markdown 文件
- `.txt` - 文本文件
- `.json` - JSON 格式的技能文件

如果技能已存在，可以使用 `--force` 选项覆盖：
```bash
skm add path/to/skill.md -t "docker,k8s" --force
```

#### 4. 从目录导入（复制整个目录）

```bash
skm add /path/to/skill-directory
```

会将整个目录作为一个技能单元复制到 `~/.skill-manager/skills/`。

**特别支持 Hermes Skills 格式：**
- 自动解析目录中的 `SKILL.md` 的 YAML front matter
- 提取 name, description, tags 等元数据
- 保留完整的目录结构（包括子目录和所有文件）

示例：
```bash
skm add ~/.hermes/skills/github/github-issues
```

覆盖已存在的技能：
```bash
skm add /path/to/skill-directory --force
```

结果：
```
~/.skill-manager/skills/github-issues/
├── SKILL.md
└── templates/
    ├── bug-report.md
    └── feature-request.md
```

### 列出技能

```bash
# 列出所有技能
skm list

# 按标签筛选
skm list -t docker,k8s

# 按状态筛选
skm list --status active

# 排序
skm list --sort priority --asc
```

## 数据存储

数据存储在 `~/.skill-manager/` 目录下：

```
~/.skill-manager/
├── data.json              # 所有技能的索引数据
└── skills/
    ├── docker-basics.json         # 单文件技能
    ├── k8s-deploy.json
    ├── git-workflow.json
    └── github-issues/             # 目录型技能
        ├── SKILL.md
        └── templates/
            ├── bug-report.md
            └── feature-request.md
```

每个技能：
1. 记录在 `data.json` 索引文件中
2. 存储方式：
   - **单文件导入**：存储为 `skills/<slug>.json` 文件
   - **目录导入**：保留完整目录结构 `skills/<slug>/`

## 开发

```bash
# 开发模式
npm run dev -- list

# 构建
npm run build

# 测试
npm test
```

## 示例

```bash
# 创建一个 Docker 技能
skm add -n "Docker 基础" -d "Docker 容器化技术" -t "docker,容器"

# 从 Markdown 文件导入
skm add ./notes/kubernetes.md -t "k8s,部署"

# 从 Hermes skills 导入（保留完整目录结构）
skm add ~/.hermes/skills/github/github-issues

# 按标签筛选
skm list -t docker

# 按优先级排序
skm list --sort priority
```
