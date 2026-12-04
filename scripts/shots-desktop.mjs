/** 桌面端截图（1440×900）：验证侧边栏、双栏布局与信息密度 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = process.env.E2E_BASE || 'http://localhost:8787';
const OUT = resolve(process.cwd(), 'screenshots');
mkdirSync(OUT, { recursive: true });

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));

await p.goto(`${BASE}/profile/edit`, { waitUntil: 'domcontentloaded' });
await p.getByPlaceholder('张三').fill('林知远');
await p.getByPlaceholder('13800000000').fill('13800138000');
await p.getByPlaceholder('you@example.com').fill('lin.zhiyuan@example.com');
await p.getByPlaceholder('深圳').fill('深圳');
await p.getByPlaceholder('后端工程师').fill('高级后端工程师');
await p.locator('textarea').first().fill('6 年后端开发经验，主要做高并发交易系统与稳定性建设；带过 4 人小组。');
await p.waitForTimeout(800);

await p.goto(`${BASE}/resumes/new`, { waitUntil: 'domcontentloaded' });
await p.getByRole('button', { name: '创建并编辑' }).click();
await p.waitForTimeout(1200);
await p.screenshot({ path: resolve(OUT, 'd1-resume-editor.png') });

await p.goto(`${BASE}/jobs/new`, { waitUntil: 'domcontentloaded' });
await p.getByRole('button', { name: /粘贴 JD/ }).click();
await p.waitForTimeout(300);
await p.locator('[role="dialog"] textarea').fill(
  '公司：星野数据\n岗位：高级后端工程师\n城市：深圳\n薪资：35-55K·15薪\n学历：本科\n经验：5年以上\n\n岗位职责：\n1. 负责核心交易系统的架构设计与开发；\n2. 主导高并发场景下的性能优化。\n\n任职要求：\n1. 5 年以上 Java 经验，熟悉 Spring Boot；\n2. 熟悉 MySQL、Redis、Kafka。',
);
await p.getByRole('button', { name: /识别并填入/ }).click();
await p.waitForTimeout(400);
await p.getByRole('button', { name: '添加岗位' }).first().click();
await p.waitForTimeout(1000);
await p.screenshot({ path: resolve(OUT, 'd2-job-detail.png') });

await p.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(800);
await p.screenshot({ path: resolve(OUT, 'd3-dashboard.png') });

await p.goto(`${BASE}/resumes`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(600);
await p.screenshot({ path: resolve(OUT, 'd4-resumes.png') });

console.log('desktop shots done, errors:', errs.length ? errs : 'none');
await b.close();
process.exit(0);
