import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  MapPin,
  RotateCcw,
  Save,
  Sliders,
  Upload,
} from 'lucide-react';
import { useNeshan } from '../context/NeshanContext';
import { AXES_META, AXIS_ORDER } from '../engine/scoring';
import { AxisKey, NeshanState, RuleVersion } from '../types';
import { formatJalaliShort, toPersianDigits } from '../utils/jalali';
import { StatusLabel } from '../components/TierBadge';

export const SettingsPage: React.FC = () => {
  const {
    state,
    activeRuleVersion,
    updateState,
    restoreFullState,
    resetDemoData,
    notify,
    currentActorName,
  } = useNeshan();

  // Rule Version Editor State
  const [weightsPct, setWeightsPct] = useState<Record<AxisKey, number>>({
    A: Math.round(activeRuleVersion.weights.A * 100),
    M: Math.round(activeRuleVersion.weights.M * 100),
    E: Math.round(activeRuleVersion.weights.E * 100),
    O: Math.round(activeRuleVersion.weights.O * 100),
    C: Math.round(activeRuleVersion.weights.C * 100),
  });
  const [discrepancyThreshold, setDiscrepancyThreshold] = useState(
    activeRuleVersion.discrepancyThreshold
  );
  const [authMin, setAuthMin] = useState(activeRuleVersion.cutoffs.authenticityMin);
  const [ethicsMin, setEthicsMin] = useState(activeRuleVersion.cutoffs.ethicsMin);
  const [compMin, setCompMin] = useState(activeRuleVersion.cutoffs.completenessMinPercent);
  const [ruleTitle, setRuleTitle] = useState('آیین‌نامه به‌روزرسانی‌شده ارزیابی ۱۴۰۵');

  // Province/City Base Table Editor
  const [selectedProv, setSelectedProv] = useState(Object.keys(state.provinces)[0] ?? 'تهران');
  const [newCityName, setNewCityName] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const weightSum = AXIS_ORDER.reduce((acc, k) => acc + (weightsPct[k] || 0), 0);

  const handleSaveNewRuleVersion = (e: React.FormEvent) => {
    e.preventDefault();
    if (weightSum !== 100) {
      notify('مجموع وزن‌های پنج محور باید دقیقاً ۱۰۰٪ باشد.', 'error');
      return;
    }

    const nextMinor = state.ruleVersions.length;
    const nextVersionStr = `v1.${nextMinor}`;
    const newRule: RuleVersion = {
      id: `rule-${nextVersionStr}`,
      version: nextVersionStr,
      title: ruleTitle.trim() || `آیین‌نامه نسخه ${nextVersionStr}`,
      effectiveDate: new Date().toISOString(),
      active: true,
      weights: {
        A: weightsPct.A / 100,
        M: weightsPct.M / 100,
        E: weightsPct.E / 100,
        O: weightsPct.O / 100,
        C: weightsPct.C / 100,
      },
      discrepancyThreshold,
      cutoffs: {
        authenticityMin: authMin,
        ethicsMin,
        completenessMinPercent: compMin,
      },
      tiers: activeRuleVersion.tiers,
      createdBy: currentActorName,
    };

    updateState(
      (prev) => ({
        ...prev,
        ruleVersions: [
          newRule,
          ...prev.ruleVersions.map((r) => ({ ...r, active: false })),
        ],
      }),
      {
        action: `انتشار نسخه جدید آیین‌نامه ارزیابی (${nextVersionStr})`,
        category: 'تنظیمات',
        details: `وزن‌ها: علمی ${weightsPct.A}٪، مهارتی ${weightsPct.M}٪، اخلاقی ${weightsPct.E}٪، اصالت ${weightsPct.O}٪، اجتماعی ${weightsPct.C}٪ · آستانه اختلاف: ${discrepancyThreshold}`,
      }
    );

    notify(
      `نسخه جدید ${nextVersionStr} ذخیره و فعال شد (کارنامه‌های تاریخی نسخه v1.0 بدون تغییر حفظ شدند).`,
      'success'
    );
  };

  const handleActivateRule = (ruleId: string) => {
    updateState(
      (prev) => ({
        ...prev,
        ruleVersions: prev.ruleVersions.map((r) => ({ ...r, active: r.id === ruleId })),
      }),
      {
        action: `تغییر نسخه فعال آیین‌نامه به ${ruleId}`,
        category: 'تنظیمات',
        details: 'نسخه فعال برای پرونده‌ها و ارزیابی‌های جدید تغییر کرد.',
      }
    );
    notify('نسخه فعال آیین‌نامه تغییر یافت.', 'success');
  };

  const handleAddCity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCityName.trim()) return;
    updateState((prev) => ({
      ...prev,
      provinces: {
        ...prev.provinces,
        [selectedProv]: Array.from(
          new Set([...(prev.provinces[selectedProv] ?? []), newCityName.trim()])
        ),
      },
    }));
    notify(`شهرستان «${newCityName.trim()}» به استان ${selectedProv} اضافه شد.`, 'success');
    setNewCityName('');
  };

  const handleToggleNotifTemplate = (id: string) => {
    updateState((prev) => ({
      ...prev,
      notificationTemplates: prev.notificationTemplates.map((nt) =>
        nt.id === id ? { ...nt, enabled: !nt.enabled } : nt
      ),
    }));
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neshan-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('فایل پشتیبان کامل JSON سامانه دانلود شد.', 'success');
  };

  const handleRestoreUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as NeshanState;
        if (!parsed || !Array.isArray(parsed.talents) || !Array.isArray(parsed.referrers)) {
          notify('ساختار فایل JSON پشتیبان معتبر نیست.', 'error');
          return;
        }
        restoreFullState(parsed);
      } catch {
        notify('خطا در خواندن فایل JSON پشتیبان.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#0F2942]">تنظیمات سامانه و نسخه‌بندی آیین‌نامه ارزیابی</h1>
        <p className="text-xs text-slate-500 mt-1">
          مدیریت نسخه‌دار وزن‌های پنج‌محوری و حدنصاب‌ها، قالب کدها، اطلاعات پایه استان/شهرستان، قالب اعلان‌ها و پشتیبان‌گیری JSON
        </p>
      </div>

      {/* Versioned Evaluation Rules (RuleVersion) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <form
          onSubmit={handleSaveNewRuleVersion}
          className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 font-bold text-sm text-[#0F2942]">
              <Sliders className="w-4 h-4 text-[#B48A3E]" />
              <span>ویرایش وزن‌ها و حدنصاب‌ها (ایجاد نسخه جدید RuleVersion)</span>
            </div>
            <span
              className={`font-bold tabular-nums ${
                weightSum === 100 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              مجموع وزن‌ها: {toPersianDigits(weightSum)}٪
            </span>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">عنوان نسخه جدید آیین‌نامه</label>
            <input
              value={ruleTitle}
              onChange={(e) => setRuleTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {AXIS_ORDER.map((ax) => (
              <div key={ax} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <label className="block font-semibold text-slate-700 mb-1">
                  {AXES_META[ax].title} ({ax})
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={weightsPct[ax]}
                  onChange={(e) =>
                    setWeightsPct((prev) => ({
                      ...prev,
                      [ax]: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-center font-bold tabular-nums"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">آستانه اختلاف داوری</label>
              <input
                type="number"
                min={5}
                max={30}
                value={discrepancyThreshold}
                onChange={(e) => setDiscrepancyThreshold(Number(e.target.value) || 15)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">حدنصاب اصالت (O)</label>
              <input
                type="number"
                min={50}
                max={95}
                value={authMin}
                onChange={(e) => setAuthMin(Number(e.target.value) || 70)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">حدنصاب اخلاق (E)</label>
              <input
                type="number"
                min={50}
                max={95}
                value={ethicsMin}
                onChange={(e) => setEthicsMin(Number(e.target.value) || 65)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">حداقل تکمیل (٪)</label>
              <input
                type="number"
                min={20}
                max={100}
                value={compMin}
                onChange={(e) => setCompMin(Number(e.target.value) || 60)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg tabular-nums font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">
              ذخیره تغییرات یک نسخه جدید (v1.{toPersianDigits(state.ruleVersions.length)}) ایجاد می‌کند و نسخه v1.0 را برای کارنامه‌های تاریخی حفظ می‌نماید.
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F2942] text-white font-semibold rounded-lg hover:bg-[#163A5C] shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>انتشار نسخه جدید آیین‌نامه</span>
            </button>
          </div>
        </form>

        {/* Rule Versions History */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[#0F2942] border-b border-slate-100 pb-2">
            تاریخچه نسخه‌های آیین‌نامه ({toPersianDigits(state.ruleVersions.length)})
          </h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {state.ruleVersions.map((rv) => (
              <div
                key={rv.id}
                className={`p-3 rounded-lg border space-y-1 ${
                  rv.active ? 'bg-[#0F2942]/5 border-[#0F2942]' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#0F2942]">{rv.version}</span>
                  {rv.active ? (
                    <StatusLabel label="نسخه فعال" tone="emerald" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleActivateRule(rv.id)}
                      className="text-[11px] font-semibold text-[#B48A3E] hover:underline"
                    >
                      فعال‌سازی
                    </button>
                  )}
                </div>
                <div className="font-semibold text-slate-800">{rv.title}</div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  وزن‌ها: {toPersianDigits(rv.weights.A * 100)}/{toPersianDigits(rv.weights.M * 100)}/
                  {toPersianDigits(rv.weights.E * 100)}/{toPersianDigits(rv.weights.O * 100)}/
                  {toPersianDigits(rv.weights.C * 100)} · تاریخ: {formatJalaliShort(rv.effectiveDate)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Code Templates, Provinces & Notification Templates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
        {/* Code Templates */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F2942] border-b border-slate-100 pb-2">
            قالب کدهای تغییرناپذیر سامانه
          </h3>
          <dl className="space-y-2">
            {[
              ['نشانگر عام', state.codeTemplates.referrerGeneral],
              ['نشانگر خاص', state.codeTemplates.referrerInstitutional],
              ['نشانگر ویژه', state.codeTemplates.referrerSpecial],
              ['نشان‌دار دانش‌آموزی', state.codeTemplates.talentSchool],
              ['نشان‌دار دانشجویی', state.codeTemplates.talentUniversity],
              ['ارزیاب تخصصی', state.codeTemplates.evaluator],
              ['برنامه و رویداد', state.codeTemplates.program],
            ].map(([label, tpl]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-slate-600">{label}</dt>
                <dd className="font-mono font-bold text-[#0F2942]">{tpl}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Province / City Base Tables */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0F2942] border-b border-slate-100 pb-2 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#B48A3E]" />
            <span>جداول پایه استان و شهرستان</span>
          </h3>
          <select
            value={selectedProv}
            onChange={(e) => setSelectedProv(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-semibold"
          >
            {Object.keys(state.provinces).map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <div className="text-slate-600 leading-relaxed">
            شهرستان‌های ثبت‌شده: {(state.provinces[selectedProv] ?? []).join('، ')}
          </div>
          <form onSubmit={handleAddCity} className="flex gap-2">
            <input
              value={newCityName}
              onChange={(e) => setNewCityName(e.target.value)}
              placeholder="نام شهرستان جدید..."
              className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg"
            />
            <button type="submit" className="px-3 py-1.5 bg-[#0F2942] text-white font-semibold rounded-lg">
              افزودن
            </button>
          </form>
        </div>

        {/* Notification Templates */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#0F2942] border-b border-slate-100 pb-2">
            قالب‌های اعلان و پیامک خودکار
          </h3>
          <div className="space-y-2.5">
            {state.notificationTemplates.map((nt) => (
              <div key={nt.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0F2942]">{nt.eventName}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleNotifTemplate(nt.id)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                      nt.enabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-200 text-slate-500 border-slate-300'
                    }`}
                  >
                    {nt.enabled ? 'فعال' : 'خاموش'}
                  </button>
                </div>
                <div className="text-[11px] text-slate-600">{nt.templateText}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full JSON Backup & Restore */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-[#0F2942] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-[#0F2942]">پشتیبان‌گیری و بازیابی کامل پایگاه داده (JSON Backup & Restore)</h3>
            <p className="text-slate-500 mt-0.5">
              دریافت نسخه کامل تمام پرونده‌ها، نمرات، آیین‌نامه‌ها و لاگ‌های حسابرسی یا بازیابی از فایل پشتیبان
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F2942] text-white font-semibold rounded-lg hover:bg-[#163A5C]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>دانلود پشتیبان JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-800 font-semibold rounded-lg hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>بازیابی از JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleRestoreUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 border border-rose-200 text-rose-800 font-semibold rounded-lg hover:bg-rose-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازنشانی کامل داده‌های نمونه</span>
          </button>
        </div>
      </div>
    </div>
  );
};
