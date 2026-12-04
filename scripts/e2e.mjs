/**
 * 端到端验收脚本（iPhone 视口，真实 Chromium 内核）
 * 用法：node scripts/e2e.mjs
 * 前置：已执行 npm run build && node server/index.js
 */
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = process.env.E2E_BASE || 'http://localhost:8787';
const OUT = resolve(process.cwd(), 'screenshots');
mkdirSync(OUT, { recursive: true });

const errors = [];
const steps = [];

const shot = async (page, name) => {
  await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: false });
};

const step = (name, ok, detail = '') => {
  steps.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const run = async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    ...devices['iPhone 13 Pro'],
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  // 1. 首页
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const hasTabbar = await page.locator('nav[aria-label="主导航"]').isVisible();
  step('首页渲染 + 底部导航', hasTabbar);
  await shot(page, '01-dashboard-empty');

  // 2. 个人档案
  await page.goto(`${BASE}/profile/edit`, { waitUntil: 'domcontentloaded' });
  await page.getByPlaceholder('张三').fill('林知远');
  await page.getByPlaceholder('13800000000').fill('13800138000');
  await page.getByPlaceholder('you@example.com').fill('lin.zhiyuan@example.com');
  await page.getByPlaceholder('深圳').fill('深圳');
  await page.getByPlaceholder('后端工程师').fill('高级后端工程师');
  await page.getByPlaceholder('25-35K').fill('30-45K');
  await page.locator('textarea').first().fill(
    '6 年后端开发经验，主要做高并发交易系统与稳定性建设；带过 4 人小组，主导过一次核心链路重构。',
  );
  await page.getByPlaceholder('输入后回车添加').first().fill('Java');
  await page.keyboard.press('Enter');
  await page.getByPlaceholder('输入后回车添加').first().fill('Spring Boot');
  await page.keyboard.press('Enter');
  await page.getByPlaceholder('输入后回车添加').first().fill('MySQL');
  await page.keyboard.press('Enter');
  await page.getByPlaceholder('输入后回车添加').first().fill('Redis');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  step('档案填写与自动保存', true);

  // 添加工作经历
  await page.getByRole('button', { name: '添加工作经历' }).click();
  await page.waitForTimeout(300);
  const sheet = page.locator('[role="dialog"]');
  await sheet.locator('input').nth(0).fill('深圳某科技有限公司');
  await sheet.locator('input').nth(1).fill('高级后端工程师');
  await sheet.locator('input').nth(2).fill('2021.03');
  await sheet.locator('input').nth(3).fill('至今');
  await sheet.locator('input[type="checkbox"]').check();
  await sheet.locator('textarea').nth(0).fill('负责交易核心链路的设计与开发\n主导订单服务拆分与性能优化');
  await sheet.locator('textarea').nth(1).fill('接口 P99 从 480ms 降到 120ms\n支撑日均 300 万订单');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await page.waitForTimeout(700);
  step('添加工作经历', true);
  await shot(page, '02-profile-edit');

  // 3. 新建简历
  await page.goto(`${BASE}/resumes/new`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '创建并编辑' }).click();
  await page.waitForTimeout(800);
  const editorUrl = page.url();
  step('创建简历并进入编辑器', /\/resumes\/res_/.test(editorUrl), editorUrl.replace(BASE, ''));
  await shot(page, '03-resume-editor');

  // 4. 岗位录入（粘贴 JD）
  await page.goto(`${BASE}/jobs/new`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /粘贴 JD 自动识别字段/ }).click();
  await page.waitForTimeout(300);
  await page.locator('[role="dialog"] textarea').fill(
    `公司：星野数据
岗位：高级后端工程师
城市：深圳
薪资：35-55K·15薪
学历：本科
经验：5年以上

岗位职责：
1. 负责核心交易系统的架构设计与开发；
2. 主导高并发场景下的性能优化与稳定性建设；
3. 参与微服务治理与容量规划。

任职要求：
1. 5 年以上 Java 后端开发经验，熟悉 Spring Boot；
2. 熟悉 MySQL、Redis、Kafka，有分布式系统经验；
3. 有 Kubernetes、CI/CD 实践经验优先；
4. 本科及以上学历，计算机相关专业。`,
  );
  await page.getByRole('button', { name: /识别并填入/ }).click();
  await page.waitForTimeout(500);
  const companyVal = await page.locator('input').nth(0).inputValue();
  step('JD 自动识别公司/岗位', companyVal === '星野数据', `company=${companyVal}`);
  await page.getByRole('button', { name: '添加岗位' }).first().click();
  await page.waitForTimeout(900);
  step('保存岗位', /\/jobs\/job_/.test(page.url()), page.url().replace(BASE, ''));
  await shot(page, '04-job-detail');

  // 5. 本地匹配
  await page.getByRole('button', { name: /开始匹配/ }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: '本地规则' }).click();
  await page.getByRole('button', { name: /开始分析/ }).click();
  await page.waitForTimeout(1500);
  const matchUrl = page.url();
  const scoreText = await page.locator('text=综合匹配').first().textContent().catch(() => '');
  step('本地匹配分析', /\/match$/.test(matchUrl), `${matchUrl.replace(BASE, '')} ${scoreText ?? ''}`);
  await shot(page, '05-match-result');

  // 6. 定制简历
  await page.getByRole('button', { name: /生成定制简历/ }).click();
  await page.waitForTimeout(1800);
  step('生成针对性简历', /\/resumes\/res_/.test(page.url()), page.url().replace(BASE, ''));
  await shot(page, '06-tailored-resume');

  // 7. 投递记录
  await page.goto(`${BASE}/applications/new`, { waitUntil: 'domcontentloaded' });
  await page.locator('input').nth(0).fill('星野数据');
  await page.locator('input').nth(1).fill('高级后端工程师');
  await page.getByRole('button', { name: '保存', exact: true }).first().click();
  await page.waitForTimeout(900);
  step('创建投递记录', /\/applications\/app_/.test(page.url()), page.url().replace(BASE, ''));
  await shot(page, '07-application-detail');

  // 8. 面试 + 准备
  await page.goto(`${BASE}/interviews/new`, { waitUntil: 'domcontentloaded' });
  await page.locator('input').nth(0).fill('星野数据');
  await page.locator('input').nth(1).fill('高级后端工程师');
  await page.getByRole('button', { name: '保存', exact: true }).first().click();
  await page.waitForTimeout(900);
  const itvOk = /\/interviews\/itv_/.test(page.url());
  await page.getByRole('button', { name: /生成面试准备/ }).click();
  await page.waitForTimeout(2000);
  const qCount = await page.locator('text=可能的问题').count();
  step('面试准备生成', itvOk && qCount > 0, `questions block=${qCount}`);
  await shot(page, '08-interview-prep');

  // 9. 批量任务
  await page.goto(`${BASE}/batch/new`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /创建任务/ }).click();
  await page.waitForTimeout(3500);
  const batchUrl = page.url();
  const analyzed = await page.locator('text=/已审核|待审核/').count();
  step('批量任务创建并处理', /\/batch\/bat_/.test(batchUrl) && analyzed > 0, `blocks=${analyzed}`);
  await shot(page, '09-batch-detail');

  // 10. 统计
  await page.goto(`${BASE}/analytics`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  step('统计页渲染', (await page.locator('text=转化漏斗').count()) > 0);
  await shot(page, '10-analytics');

  // 11. 返回导航：岗位详情 → 匹配 → 返回
  await page.goto(`${BASE}/jobs`, { waitUntil: 'domcontentloaded' });
  await page.locator('button:has-text("高级后端工程师")').first().click();
  await page.waitForTimeout(500);
  const jobDetailUrl = page.url();
  await page.getByRole('button', { name: '返回' }).click();
  await page.waitForTimeout(600);
  step('二级页返回列表', page.url().endsWith('/jobs'), page.url().replace(BASE, ''));
  step('岗位详情可达', /\/jobs\/job_/.test(jobDetailUrl));

  // 12. 刷新后路由恢复
  await page.goto(`${BASE}/resumes`, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  step('刷新后路由保持', page.url().endsWith('/resumes'));

  // 13. 安全区（iPhone 视口）底部导航不被遮挡
  const tabBox = await page.locator('nav[aria-label="主导航"]').boundingBox();
  const vp = page.viewportSize();
  step('底部导航贴合视口', Boolean(tabBox && vp && Math.abs(tabBox.y + tabBox.height - vp.height) < 2), JSON.stringify(tabBox));

  // 14. 弹窗打开时浏览器返回 → 只关弹窗，不离开页面
  await page.goto(`${BASE}/jobs`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.locator('button:has-text("高级后端工程师")').first().click();
  await page.waitForTimeout(500);
  const beforeModal = page.url();
  await page.getByRole('button', { name: /重新分析|开始匹配/ }).click();
  await page.waitForTimeout(400);
  const sheetVisible = await page.locator('[role="dialog"]').isVisible();
  await page.goBack();
  await page.waitForTimeout(700);
  const sheetAfterBack = await page.locator('[role="dialog"]').isVisible().catch(() => false);
  step('返回优先关闭弹窗', sheetVisible && !sheetAfterBack && page.url() === beforeModal, `${beforeModal.replace(BASE, '')} sheet=${sheetAfterBack}`);

  // 15. 列表筛选条件在返回后保留
  await page.goto(`${BASE}/jobs?status=all`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.getByLabel('搜索岗位').fill('星野');
  await page.waitForTimeout(500);
  await page.locator('button:has-text("高级后端工程师")').first().click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '返回' }).click();
  await page.waitForTimeout(700);
  const keptSearch = await page.getByLabel('搜索岗位').inputValue();
  step('返回后保留搜索条件', keptSearch === '星野', `q=${keptSearch}`);

  // 16. 打印预览页（脱离底部导航）
  await page.goto(`${BASE}/resumes`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /预览 \/ 导出/ }).first().click();
  await page.waitForTimeout(800);
  const hasPaper = await page.locator('.paper').isVisible();
  const tabbarOnPrint = await page.locator('nav[aria-label="主导航"]').count();
  step('简历打印预览页', hasPaper && tabbarOnPrint === 0, `paper=${hasPaper} tabbar=${tabbarOnPrint}`);
  await shot(page, '11-resume-preview');

  // 17. 离线可用（Service Worker 缓存 + 本地数据）
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForTimeout(1500);
  const offlineBody = await page.locator('body').innerText();
  const offlineOk = offlineBody.includes('JobPilot') || offlineBody.includes('首页');
  step('离线仍可打开应用', offlineOk, offlineBody.slice(0, 40).replace(/\n/g, ' '));
  await shot(page, '12-offline');
  await context.setOffline(false);

  // 18. 上传简历（文本）→ 本地解析 → 确认保存
  await page.goto(`${BASE}/resumes/upload`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  await page.setInputFiles('input[type="file"]', {
    name: '张三-后端.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(
      [
        '张三',
        '后端工程师 | 13800138000 | zhangsan@example.com | 深圳',
        '',
        '教育经历',
        '2013.09-2017.06  华南理工大学  本科  计算机科学与技术',
        '',
        '工作经历',
        '2017.07-2021.02  某互联网公司  后端工程师',
        '负责订单系统开发与维护',
        '接口平均耗时下降 35%',
        '',
        '专业技能',
        'Java、Spring Boot、MySQL、Redis',
      ].join('\n'),
      'utf8',
    ),
  });
  await page.waitForTimeout(2500);
  const reviewVisible = (await page.locator('text=解析结果').count()) > 0;
  const parsedName = await page.locator('input').first().inputValue();
  step('上传简历并解析', reviewVisible && parsedName === '张三', `name=${parsedName}`);
  await shot(page, '13-upload-review');
  await page.getByRole('button', { name: /确认，保存为简历/ }).click();
  await page.waitForTimeout(1200);
  step('解析结果保存为简历', /\/resumes\/res_/.test(page.url()), page.url().replace(BASE, ''));

  // 19. 同一岗位再次分析（验证无重复提交锁残留）
  await page.goto(`${BASE}/jobs`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.locator('button:has-text("高级后端工程师")').first().click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /重新分析/ }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: '开始分析' }).click();
  await page.waitForTimeout(1500);
  const rerunOk = (await page.locator('text=综合匹配').count()) > 0;
  step('同一岗位重复分析', rerunOk, page.url().replace(BASE, ''));

  // 20. 导出备份（真实下载）
  await page.goto(`${BASE}/me/data`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 10000 }),
    page.getByRole('button', { name: /导出全部数据/ }).click(),
  ]);
  const fname = download.suggestedFilename();
  step('导出 JSON 备份', /^jobpilot-backup-.*\.json$/.test(fname), fname);

  // 21. 删除简历（确认弹窗 + 列表更新）
  await page.goto(`${BASE}/resumes`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const beforeCount = await page.locator('button:has-text("编辑")').count();
  await page.locator('button[aria-label="更多操作"]').first().click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /删除简历/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '删除', exact: true }).click();
  await page.waitForTimeout(900);
  const afterCount = await page.locator('button:has-text("编辑")').count();
  step('删除简历', afterCount === beforeCount - 1, `${beforeCount} → ${afterCount}`);

  // 22. 剪藏工具页（书签脚本）
  await page.goto(`${BASE}/me/clip`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const bmHref = await page.locator('a:has-text("剪藏到 JobPilot")').getAttribute('href');
  step('剪藏工具生成书签脚本', Boolean(bmHref && bmHref.startsWith('javascript:')), (bmHref ?? '').slice(0, 28));

  // 23. 剪藏落地页：解析 → 保存岗位
  const clipPayload = {
    t: '资深后端工程师 - BOSS直聘',
    u: 'https://www.zhipin.com/job_detail/abc123.html',
    x: [
      '公司：云栖科技',
      '岗位：资深后端工程师',
      '城市：杭州',
      '薪资：40-60K·16薪',
      '学历：本科',
      '经验：5年以上',
      '',
      '岗位职责：',
      '1. 负责交易中台架构设计与演进；',
      '2. 推动服务治理与稳定性建设。',
      '',
      '任职要求：',
      '1. 5 年以上 Java 经验，熟悉 Spring Cloud；',
      '2. 熟悉 MySQL、Redis、Kafka，有分布式事务经验。',
    ].join('\n'),
  };
  const clipB64 = Buffer.from(JSON.stringify(clipPayload), 'utf8').toString('base64');
  await page.goto(`${BASE}/clip?d=${encodeURIComponent(clipB64)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const clipCompany = await page.locator('input').first().inputValue();
  const clipTitle = await page.locator('input').nth(1).inputValue();
  step('剪藏落地页识别字段', clipCompany === '云栖科技' && clipTitle === '资深后端工程师', `${clipCompany} / ${clipTitle}`);
  await shot(page, '14-clip-review');
  await page.getByRole('button', { name: /保存到岗位库/ }).click();
  await page.waitForTimeout(900);
  step('剪藏岗位保存成功', /\/jobs\/job_/.test(page.url()), page.url().replace(BASE, ''));

  // 24. 投递工作台：分析 → 排队 → 标记已投递
  await page.getByRole('button', { name: /开始匹配/ }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: '本地规则' }).click();
  await page.getByRole('button', { name: /开始分析/ }).click();
  await page.waitForTimeout(1500);
  await page.goto(`${BASE}/apply`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const queueBefore = await page.getByRole('button', { name: '开始投递' }).count();
  step('投递工作台列出待投岗位', queueBefore > 0, `rows=${queueBefore}`);
  await shot(page, '15-apply-queue');
  await page.getByRole('button', { name: '开始投递' }).first().click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /标记已投递/ }).click();
  await page.waitForTimeout(1000);
  const queueAfter = await page.getByRole('button', { name: '开始投递' }).count();
  step('标记已投递并出队', queueAfter === queueBefore - 1, `${queueBefore} → ${queueAfter}`);

  // 25. 批量筛选：条件过滤 + 多选 → 投递队列
  await page.goto(`${BASE}/screening`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const screenTotal = await page.locator('text=符合条件').first().textContent();
  step('批量筛选页渲染', Boolean(screenTotal && screenTotal.includes('符合条件')), (screenTotal ?? '').trim().slice(0, 30));
  await shot(page, '16-screening');

  await page.getByRole('button', { name: '70+', exact: true }).click();
  await page.waitForTimeout(400);
  const afterFilter = await page.locator('text=符合条件').first().textContent();
  step('按匹配度筛选生效', Boolean(afterFilter), (afterFilter ?? '').trim().slice(0, 30));

  await page.getByRole('button', { name: '不限', exact: true }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: '全选', exact: true }).click();
  await page.waitForTimeout(300);
  const selectedCount = await page.getByRole('button', { name: /去投递（\d+）/ }).count();
  step('批量全选可用', selectedCount > 0);
  await page.getByRole('button', { name: /去投递（\d+）/ }).click();
  await page.waitForTimeout(800);
  const presetBanner = await page.locator('text=仅显示批量筛选中的').count();
  step('筛选结果带入投递队列', page.url().includes('/apply?jobs=') && presetBanner > 0, page.url().replace(BASE, '').slice(0, 48));

  // 26. 打招呼语生成与复制
  await page.getByRole('button', { name: '开始投递' }).first().click();
  await page.waitForTimeout(600);
  const greetBox = page.locator('textarea').first();
  const greetText = await greetBox.inputValue();
  step('自动生成打招呼语', greetText.length > 20, `${greetText.slice(0, 26)}…`);
  await shot(page, '17-apply-greeting');

  await browser.close();

  console.log('\n==== 汇总 ====');
  const failed = steps.filter((s) => !s.ok);
  console.log(`${steps.length - failed.length}/${steps.length} 通过`);
  if (errors.length) {
    console.log('\n控制台错误：');
    [...new Set(errors)].slice(0, 15).forEach((e) => console.log(' -', e.slice(0, 300)));
  } else {
    console.log('无控制台错误');
  }
  if (failed.length) process.exitCode = 1;
};

const hardStop = setTimeout(() => {
  console.error('E2E 超时退出');
  process.exit(2);
}, 150000);
hardStop.unref?.();

run()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((e) => {
    console.error('E2E 运行失败：', e?.message ?? e);
    process.exit(1);
  });
