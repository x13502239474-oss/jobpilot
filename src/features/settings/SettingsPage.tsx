import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, RefreshCw } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Field, TextInput, Toggle } from '@/components/ui';
import { toast } from '@/stores/ui';
import { getAIStatus } from '@/services/ai';

export function SettingsPage() {
  const navigate = useNavigate();
  const { settings, saveSettings } = useData();
  const [apiBase, setApiBase] = useState(settings.apiBase);
  const [testing, setTesting] = useState(false);

  const save = async () => {
    await saveSettings({ apiBase: apiBase.trim().replace(/\/$/, '') });
    toast('已保存', 'ok');
  };

  const test = async () => {
    await saveSettings({ apiBase: apiBase.trim().replace(/\/$/, '') });
    setTesting(true);
    const s = await getAIStatus();
    setTesting(false);
    toast(s.reachable ? (s.configured ? `连接成功：${s.model}` : '服务端可达，但未配置 Key') : '无法连接服务端', s.reachable ? 'ok' : 'error');
  };

  return (
    <div>
      <TopBar title="设置" backTo="/me" />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">AI 服务地址</h2>
          <div className="mt-2">
            <Field label="API Base URL" hint="留空表示与前端同源（推荐同域部署 /api）">
              <TextInput value={apiBase} onChange={setApiBase} placeholder="https://your-server.com" inputMode="url" />
            </Field>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary flex-1" onClick={save}>
              保存
            </button>
            <button type="button" className="btn btn-secondary flex-1" onClick={test} disabled={testing}>
              {testing ? '检测中…' : <><RefreshCw size={15} /> 测试连接</>}
            </button>
          </div>
          <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
            跨域部署时，服务端需允许该来源（CORS_ORIGIN）。Key 永远只放在服务端环境变量。
          </p>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="text-[14px]">添加岗位后自动分析</p>
              <p className="text-[11.5px] text-[var(--color-ink-500)]">关闭后需手动点击「开始匹配」</p>
            </div>
            <Toggle checked={settings.autoAnalyze} onChange={(v) => void saveSettings({ autoAnalyze: v })} label="自动分析" />
          </div>
        </section>

        <section className="card overflow-hidden">
          <button type="button" className="row-tap" onClick={() => navigate('/me/ai')}>
            <Info size={17} className="text-[var(--color-ink-500)]" />
            <span className="flex-1 text-[14px]">AI 配置与调用记录</span>
          </button>
          <button type="button" className="row-tap border-t border-[var(--color-line)]" onClick={() => navigate('/me/data')}>
            <Info size={17} className="text-[var(--color-ink-500)]" />
            <span className="flex-1 text-[14px]">数据与备份</span>
          </button>
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">关于</h2>
          <dl className="mt-2 space-y-1.5 text-[12.5px]">
            <div className="flex justify-between"><dt className="text-[var(--color-ink-500)]">版本</dt><dd>1.0.0</dd></div>
            <div className="flex justify-between"><dt className="text-[var(--color-ink-500)]">数据存储</dt><dd>IndexedDB（本机）</dd></div>
            <div className="flex justify-between"><dt className="text-[var(--color-ink-500)]">提示词版本</dt><dd>v1.3</dd></div>
            <div className="flex justify-between"><dt className="text-[var(--color-ink-500)]">运行模式</dt><dd>{window.matchMedia('(display-mode: standalone)').matches ? '独立 PWA' : '浏览器'}</dd></div>
          </dl>
        </section>

        <p className="px-1 pb-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
          JobPilot 不提供自动投递、不接管招聘平台账号。所有投递动作都需要你在原始页面自行完成。
        </p>
      </div>
    </div>
  );
}
