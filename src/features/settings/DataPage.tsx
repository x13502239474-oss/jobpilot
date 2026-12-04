import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CloudDownload, CloudUpload, Database, Download, HardDrive, Trash2, Upload } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Field, TextInput } from '@/components/ui';
import { Sheet, ConfirmDialog } from '@/components/Sheet';
import { estimateUsage } from '@/db/idb';
import { fmtSize, fmtDateTime } from '@/services/utils';
import { toast } from '@/stores/ui';
import { useData as useDataStore } from '@/stores/data';
import { useAfterClose } from '@/hooks/useAfterClose';

export function DataPage() {
  const navigate = useNavigate();
  const store = useData();
  const { settings, saveSettings, exportSnapshot, importSnapshot, resetAll } = store;
  const fileRef = useRef<HTMLInputElement>(null);
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);
  const [importing, setImporting] = useState<unknown>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncToken, setSyncToken] = useState(settings.syncToken);
  const [busy, setBusy] = useState(false);
  const afterClose = useAfterClose();

  useEffect(() => {
    void estimateUsage().then(setUsage);
  }, []);

  const download = (text: string, filename: string, type = 'application/json') => {
    const blob = new Blob([text], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doExport = () => {
    const snap = exportSnapshot();
    download(JSON.stringify(snap, null, 2), `jobpilot-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`);
    void saveSettings({ lastBackupAt: Date.now() });
    toast('备份已导出，请保存到安全位置', 'ok');
  };

  const pickFile = async (f: File) => {
    try {
      const text = await f.text();
      const json = JSON.parse(text) as { app?: string };
      if (json.app !== 'jobpilot') {
        toast('这不是 JobPilot 的备份文件', 'error');
        return;
      }
      setImporting(json);
    } catch {
      toast('文件解析失败，请确认是 JSON 备份', 'error');
    }
  };

  const doImport = async () => {
    if (!importing) return;
    setBusy(true);
    try {
      await importSnapshot(importing as Record<string, unknown>);
      setImporting(null);
      toast('数据已恢复', 'ok');
      afterClose(() => navigate('/'));
    } catch (e) {
      toast(e instanceof Error ? e.message : '导入失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const syncUp = async () => {
    const token = syncToken.trim();
    if (token.length < 6) {
      toast('同步码至少 6 位，建议使用随机字符串', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${settings.apiBase.replace(/\/$/, '')}/api/sync/${encodeURIComponent(token)}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(exportSnapshot()),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await saveSettings({ syncToken: token, lastSyncAt: Date.now() });
      toast('已上传到服务端备份', 'ok');
      setSyncOpen(false);
    } catch (e) {
      toast(`同步失败：${e instanceof Error ? e.message : '未知错误'}（需先部署并配置服务端）`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const syncDown = async () => {
    const token = syncToken.trim();
    if (token.length < 6) {
      toast('请输入同步码', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${settings.apiBase.replace(/\/$/, '')}/api/sync/${encodeURIComponent(token)}`);
      if (!res.ok) throw new Error(res.status === 404 ? '服务端没有这个同步码的备份' : `HTTP ${res.status}`);
      const json = (await res.json()) as Record<string, unknown>;
      setImporting(json);
      await saveSettings({ syncToken: token, lastSyncAt: Date.now() });
      setSyncOpen(false);
      toast('已拉取服务端备份，确认后覆盖本机', 'ok');
    } catch (e) {
      toast(`拉取失败：${e instanceof Error ? e.message : '未知错误'}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <TopBar title="数据与备份" subtitle="本地优先，可导出/导入" backTo="/me" />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--color-ink-500)]">
            <HardDrive size={14} /> 本机存储
          </h2>
          <p className="mt-1.5 text-[13px] text-[var(--color-ink-700)]">
            {usage ? `${fmtSize(usage.usage)} / 可用约 ${fmtSize(usage.quota)}` : '正在读取…'}
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
            简历文件、结构化数据均保存在 IndexedDB。清除浏览器数据会同时删除，请定期备份。
          </p>
        </section>

        <section className="card overflow-hidden">
          <div className="hairline-list">
            <button type="button" className="row-tap" onClick={doExport}>
              <Download size={17} className="text-[var(--color-ink-500)]" />
              <span className="flex-1">
                <span className="block text-[14.5px]">导出全部数据</span>
                <span className="block text-[11.5px] text-[var(--color-ink-500)]">
                  JSON 备份，包含档案、简历、岗位、投递、面试
                </span>
              </span>
            </button>
            <button type="button" className="row-tap" onClick={() => fileRef.current?.click()}>
              <Upload size={17} className="text-[var(--color-ink-500)]" />
              <span className="flex-1">
                <span className="block text-[14.5px]">从备份恢复</span>
                <span className="block text-[11.5px] text-[var(--color-ink-500)]">导入后覆盖同名记录</span>
              </span>
            </button>
            <button type="button" className="row-tap" onClick={() => setSyncOpen(true)}>
              <CloudUpload size={17} className="text-[var(--color-ink-500)]" />
              <span className="flex-1">
                <span className="block text-[14.5px]">服务端同步（可选）</span>
                <span className="block text-[11.5px] text-[var(--color-ink-500)]">
                  {settings.lastSyncAt ? `上次同步 ${fmtDateTime(settings.lastSyncAt)}` : '需自行部署服务端，用同步码跨设备'}
                </span>
              </span>
            </button>
          </div>
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--color-ink-500)]">
            <Database size={14} /> 数据流向说明
          </h2>
          <ul className="mt-1.5 space-y-1.5 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">
            <li>· <b>本地缓存</b>：所有实体数据 + 上传的简历文件，仅存在你的设备。</li>
            <li>· <b>服务端</b>：仅在配置了同步码并主动上传时，保存一份加密前的 JSON 快照（部署在你自己控制的环境）。</li>
            <li>· <b>AI 请求</b>：使用 AI 分析时，会把所选简历文本与 JD 文本发送到你配置的模型服务；不会发送其他岗位或投递记录。</li>
            <li>· <b>不发送</b>：手机号、邮箱等联系方式不会进入 AI 提示词（除简历全文解析场景外，解析由你主动触发）。</li>
          </ul>
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--color-danger-600)]">
            <AlertTriangle size={14} /> 危险操作
          </h2>
          <button type="button" className="btn btn-danger mt-2 w-full" onClick={() => setClearOpen(true)}>
            <Trash2 size={16} /> 清空本机全部数据
          </button>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
            会删除档案、简历、岗位、投递、面试与上传文件，且无法恢复。建议先导出备份。
          </p>
        </section>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void pickFile(f);
          e.target.value = '';
        }}
      />

      <Sheet
        open={Boolean(importing)}
        onClose={() => setImporting(null)}
        title="确认恢复数据？"
        desc="将用备份内容覆盖本机同 ID 的记录"
        footer={
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary flex-1" onClick={() => setImporting(null)}>
              取消
            </button>
            <button type="button" className="btn btn-primary flex-1" onClick={doImport} disabled={busy}>
              {busy ? '导入中…' : '确认恢复'}
            </button>
          </div>
        }
      >
        <p className="text-[13px] leading-relaxed text-[var(--color-ink-700)]">
          导入会写入备份中的档案、简历、岗位与分析记录。若本机已有同名记录，将以备份版本为准。建议先导出当前数据再做恢复。
        </p>
      </Sheet>

      <Sheet
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        title="服务端同步"
        desc="需要先部署 server/ 并在设置中填写接口地址"
        footer={
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary flex-1" onClick={syncDown} disabled={busy}>
              <CloudDownload size={15} /> 拉取
            </button>
            <button type="button" className="btn btn-primary flex-1" onClick={syncUp} disabled={busy}>
              <CloudUpload size={15} /> 上传
            </button>
          </div>
        }
      >
        <Field label="同步码" hint="同一同步码可在多台设备之间共享数据，请使用不易被猜到的字符串">
          <TextInput value={syncToken} onChange={setSyncToken} placeholder="例如 jp-8f3k2m9x" />
        </Field>
        <p className="text-[12px] leading-relaxed text-[var(--color-ink-500)]">
          同步是「整包覆盖」而非增量合并：上传会用本机数据覆盖服务端快照；拉取会用服务端快照覆盖本机同名记录。请按需使用，避免互相覆盖。
        </p>
      </Sheet>

      <ConfirmDialog
        open={clearOpen}
        title="清空全部数据？"
        desc="此操作不可撤销。建议先导出备份。确认后所有本地数据与上传文件都会被删除。"
        confirmText="确认清空"
        danger
        onCancel={() => setClearOpen(false)}
        onConfirm={async () => {
          await resetAll();
          setClearOpen(false);
          useDataStore.getState().saveSettings({ onboarded: false });
          toast('已清空全部数据', 'ok');
          afterClose(() => navigate('/'));
        }}
      />
    </div>
  );
}
