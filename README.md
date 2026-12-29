# Doc Weave Kit — Official website

[**Open the official website →**](https://doc-weave-kit.github.io/) · [Developer tools](https://doc-weave-kit.github.io/#tools) · [GitHub organization](https://github.com/Doc-Weave-Kit)

Doc Weave Kit brings together six focused open-source projects for document generation, data import, document preview, API integration and database schema migration, alongside browser-based developer tools. This repository hosts the bilingual, responsive organization website and its developer tools.

## Six focused projects

| Project | Description | Entry |
| --- | --- | --- |
| [SheetWeave](https://github.com/Doc-Weave-Kit/SheetWeave) | Generate XLSX and XLSB reports with composable Java components and streaming output. Java 8+, no third-party runtime dependencies. | [Source & docs](https://github.com/Doc-Weave-Kit/SheetWeave#readme) |
| [PdfWeave](https://github.com/Doc-Weave-Kit/PDFWeave) | Generate PDF reports with code-defined layouts, reusable styles and streaming pages. Java 8+, no third-party library dependencies. | [Source & docs](https://github.com/Doc-Weave-Kit/PDFWeave#readme) |
| [RowBind](https://github.com/Doc-Weave-Kit/RowBind) | Stream CSV, XLSX and XLSB rows into Java objects; supports batch processing and SQL Server bulk copy integration. | [Source & docs](https://github.com/Doc-Weave-Kit/RowBind#readme) |
| [DocMonocle](https://github.com/Doc-Weave-Kit/DocMonocle) | Read-only, fidelity-focused document preview for the browser. XLSX preview is available; additional document formats are planned. | [Live demo](https://doc-weave-kit.github.io/DocMonocle/) |
| [ApiBridge](https://github.com/Doc-Weave-Kit/ApiBridge) | Synchronous Java API client for authenticated services with reusable sessions, token lifecycle management and pluggable HTTP transports. | [Source & docs](https://github.com/Doc-Weave-Kit/ApiBridge#readme) |
| [SchemaDiff](https://github.com/Doc-Weave-Kit/SchemaDiff) — **Coming Soon** | Semantic database schema comparison and guarded, re-runnable migration planning. SQL Server first; extensible dialect architecture. | [Roadmap](https://github.com/Doc-Weave-Kit/SchemaDiff/blob/main/TODO.md) |

## Developer tools

All available tools run in the browser without uploading input data to a service.

| Tool | Description | Open |
| --- | --- | --- |
| DateTime Pattern Inferrer | Infer Java date and timestamp formats from samples; inspect ambiguity and candidate patterns. | [Open tool](https://doc-weave-kit.github.io/tools/datetime-pattern-inferrer/) · [Source](https://github.com/Doc-Weave-Kit/datetime-pattern-inferrer) |
| RowBind Mapping Generator | Generate Java column mappings from SQL Server table DDL and Excel headers. | [Open tool](https://doc-weave-kit.github.io/tools/rowbind-mapping-generator/) |
| TimeAtlas | Compare world clocks, time zones and daylight-saving offsets with a draggable time ruler. | [Open tool](https://everyday-kit.github.io/TimeAtlas/) · [Migration notice](https://doc-weave-kit.github.io/tools/time-atlas/) |
| CronLens | Compare Linux, Spring and Quartz cron schedules, visualize durations and detect overlapping executions. | [Open tool](https://doc-weave-kit.github.io/tools/cron-lens/) |
| ExecutionPlanLens | Visualize SQL Server ShowPlan XML, inspect operators and diagnostics, compare plans and export diagrams. | [Open tool](https://doc-weave-kit.github.io/tools/execution-plan-lens/) · [Implementation notes](tools/execution-plan-lens/README.md) |

SchemaDiff is under development; no production migration tool is available from this website yet.

## Website architecture

- Static HTML, CSS and JavaScript, served by GitHub Pages.
- Shared theme and English/Chinese language controls in `assets/site.css` and `assets/site.js`.
- Each browser tool has its own directory under `tools/`, with local scripts and styles as needed.
- The DocMonocle demo is published separately from the DocMonocle project.
- Tools are designed for local browser processing; tool-specific preferences may use browser storage. See each tool for its capabilities and limitations.

## Run locally

Serve the repository root using a static HTTP server (the site uses root-relative asset links):

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). No website build is required for the checked-in static files. Open the tool pages through the home page. Do not open the HTML directly from the filesystem when testing root-relative assets or web workers.

## Deployment and contributions

GitHub Pages serves the published website at [doc-weave-kit.github.io](https://doc-weave-kit.github.io/). Update static assets and tool pages in this repository, verify them locally, and commit the changes. Project-specific issues and contributions belong in their respective repositories; website and browser-tool issues can be reported [here](https://github.com/Doc-Weave-Kit/doc-weave-kit.github.io/issues).

See each project's repository for its license, API documentation, development status and limitations.

---

## 简体中文

[**进入组织官网 →**](https://doc-weave-kit.github.io/) · [开发者工具](https://doc-weave-kit.github.io/#tools)

Doc Weave Kit 拥有六个专注的开源项目：SheetWeave、PdfWeave、RowBind、DocMonocle、ApiBridge 和 SchemaDiff（即将推出），并提供独立的浏览器开发者工具。

开发者工具目前包括日期格式推断、RowBind 映射生成器、TimeAtlas、CronLens 和 ExecutionPlanLens。核心项目 SchemaDiff 正在开发中，第一版面向 SQL Server，计划提供语义级数据库结构比较与带安全校验的迁移规划。

官网支持中英文和深浅色模式。工具在浏览器本地处理输入，不需要上传文件或 SQL。项目源码、文档、适用范围和限制请参阅上方对应入口。

本地预览可在仓库根目录执行 `python3 -m http.server 8000`，然后打开 [http://localhost:8000](http://localhost:8000)。
