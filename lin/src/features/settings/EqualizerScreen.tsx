import React, { useEffect, useState } from 'react';
import {
  LinInvertedButton,
  LinOutlinedButton,
  LinSquareToggle,
} from '../../core/designsystem/LinComponents';
import { LinIcon } from '../../core/designsystem/LinIcons';
import { formatLinLabel, LIN_BRAND_ORANGE } from '../../core/designsystem/theme';
import {
  BUILT_IN_EQ_PRESETS,
  EQ_BAND_LABELS,
  EQ_MAX_GAIN_DB,
  EQ_MIN_GAIN_DB,
  resolveEqProfile,
} from '../../core/model/constants';
import { useLinStore } from '../../store/useLinStore';

export const EqualizerScreen: React.FC = () => {
  const {
    preferences,
    artworkPalette,
    activeOutputDevice,
    availableOutputDevices,
    popDetail,
    updatePref,
    setActiveEqProfile,
    updateCustomEqLive,
    saveCustomEqProfile,
    importAutoEqProfile,
    deleteCustomEqProfile,
    assignBluetoothEq,
    removeBluetoothEqAssignment,
    selectOutputDevice,
    refreshOutputDevices,
    showToast,
  } = useLinStore();

  const cap = preferences.capitalizeLabels;
  const accent = artworkPalette.brightestAccent;
  const activeProfile = resolveEqProfile(
    preferences.activeEqProfileId,
    preferences.customEqProfiles
  );

  const [bands, setBands] = useState<number[]>(() => [...activeProfile.bandGainsDb]);
  const [preamp, setPreamp] = useState<number>(activeProfile.preampDb);
  const [presetName, setPresetName] = useState('');
  const [autoEqName, setAutoEqName] = useState('');
  const [autoEqText, setAutoEqText] = useState('');
  const [showAutoEq, setShowAutoEq] = useState(false);

  useEffect(() => {
    setBands([...activeProfile.bandGainsDb]);
    setPreamp(activeProfile.preampDb);
  }, [activeProfile.id]);

  useEffect(() => {
    void refreshOutputDevices();
  }, []);

  const handleBandChange = (idx: number, val: number) => {
    const next = [...bands];
    next[idx] = val;
    setBands(next);
    updateCustomEqLive(next, preamp);
  };

  const handlePreampChange = (val: number) => {
    setPreamp(val);
    updateCustomEqLive(bands, val);
  };

  const allProfiles = [...BUILT_IN_EQ_PRESETS, ...preferences.customEqProfiles];

  return (
    <div className="space-y-6 pb-8 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <LinOutlinedButton compact capitalizeLabels={cap} onClick={popDetail}>
          <LinIcon name="ArrowLeft" size={14} />
          back
        </LinOutlinedButton>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium">
            {formatLinLabel(preferences.eqEnabled ? 'dsp active' : 'dsp bypassed', cap)}
          </span>
          <LinSquareToggle
            checked={preferences.eqEnabled}
            onChange={(v) => updatePref('eqEnabled', v)}
            ariaLabel="Toggle 10-band equalizer"
            accentColor={accent}
          />
        </div>
      </div>

      <div>
        <div className="text-[11px] font-semibold tracking-[0.14em]" style={{ color: LIN_BRAND_ORANGE }}>
          {formatLinLabel('10-band web audio biquad dsp', cap)}
        </div>
        <h1 className="text-2xl font-light mt-1">{formatLinLabel('equalizer', cap)}</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--lin-text-secondary)' }}>
          {formatLinLabel(
            'real-time peaking biquad filters + preamp headroom + autoeq parameter parser (active on local & cached audio; cross-origin youtube embeds bypass browser audiocontext).',
            cap
          )}
        </p>
      </div>

      {/* Presets Strip */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-[0.12em]">
            {formatLinLabel('presets', cap)}
          </h2>
          <LinOutlinedButton
            compact
            active={showAutoEq}
            accentColor={accent}
            capitalizeLabels={cap}
            onClick={() => setShowAutoEq((s) => !s)}
          >
            import autoeq
          </LinOutlinedButton>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {BUILT_IN_EQ_PRESETS.map((p) => (
            <LinOutlinedButton
              key={p.id}
              compact
              active={preferences.activeEqProfileId === p.id}
              accentColor={accent}
              capitalizeLabels={cap}
              onClick={() => setActiveEqProfile(p.id)}
            >
              {p.name.toLowerCase()}
            </LinOutlinedButton>
          ))}
          {preferences.customEqProfiles.map((p) => (
            <div key={p.id} className="inline-flex items-center">
              <LinOutlinedButton
                compact
                active={preferences.activeEqProfileId === p.id}
                accentColor={accent}
                capitalizeLabels={cap}
                onClick={() => setActiveEqProfile(p.id)}
              >
                {p.name.toLowerCase()}
              </LinOutlinedButton>
              {p.id !== 'custom_live' && (
                <button
                  type="button"
                  onClick={() => deleteCustomEqProfile(p.id)}
                  aria-label={`Delete ${p.name}`}
                  className="px-1.5 py-1.5 text-xs hover:bg-[var(--lin-queue-item-hover)] cursor-pointer"
                  style={{
                    border: '1px solid var(--lin-glass-border)',
                    borderLeft: 'none',
                    color: 'var(--lin-danger)',
                  }}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* AutoEQ Importer */}
      {showAutoEq && (
        <div
          className="p-4 space-y-3"
          style={{
            backgroundColor: 'var(--lin-queue-item-bg)',
            border: `1px solid ${accent}`,
          }}
        >
          <div className="text-xs font-semibold tracking-[0.1em]">
            {formatLinLabel('paste equalizeraPo / autoeq .txt profile', cap)}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={autoEqName}
              onChange={(e) => setAutoEqName(e.target.value)}
              placeholder={formatLinLabel('headphone / iem name', cap)}
              className="flex-1 min-w-[180px] px-3 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--lin-bg)',
                border: '1px solid var(--lin-glass-border)',
                color: 'var(--lin-text-primary)',
              }}
            />
            <label
              className="px-3 py-1.5 text-xs cursor-pointer hover:bg-[var(--lin-queue-item-hover)]"
              style={{ border: '1px solid var(--lin-glass-border)' }}
            >
              {formatLinLabel('load .txt file', cap)}
              <input
                type="file"
                accept=".txt,text/plain"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!autoEqName) setAutoEqName(file.name.replace(/\.txt$/i, ''));
                  void file.text().then((txt) => setAutoEqText(txt));
                }}
              />
            </label>
          </div>
          <textarea
            rows={4}
            value={autoEqText}
            onChange={(e) => setAutoEqText(e.target.value)}
            placeholder="Preamp: -4.2 dB&#10;Filter 1: ON PK Fc 105 Hz Gain 3.4 dB Q 0.71&#10;or GraphicEQ: 25 1.2; 40 2.0; ..."
            className="w-full px-3 py-2 text-xs font-mono outline-none resize-none"
            style={{
              backgroundColor: 'var(--lin-bg)',
              border: '1px solid var(--lin-glass-border)',
              color: 'var(--lin-text-primary)',
            }}
          />
          <div className="flex justify-end gap-2">
            <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => setShowAutoEq(false)}>
              cancel
            </LinOutlinedButton>
            <LinInvertedButton
              compact
              capitalizeLabels={cap}
              onClick={() => {
                const ok = importAutoEqProfile(autoEqName || 'AutoEQ Profile', autoEqText);
                if (!ok) {
                  showToast('invalid autoeq / graphic eq format');
                } else {
                  setAutoEqText('');
                  setAutoEqName('');
                  setShowAutoEq(false);
                }
              }}
            >
              parse & apply
            </LinInvertedButton>
          </div>
        </div>
      )}

      {/* Preamp + 10-band Sliders */}
      <div
        className="p-4 space-y-5"
        style={{
          backgroundColor: 'var(--lin-queue-item-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
      >
        {/* Preamp */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3" style={{ borderBottom: '1px solid var(--lin-glass-border)' }}>
          <div>
            <div className="text-xs font-medium">{formatLinLabel('preamp headroom', cap)}</div>
            <div className="text-[11px]" style={{ color: 'var(--lin-text-secondary)' }}>
              {preamp >= 0 ? `+${preamp.toFixed(1)}` : preamp.toFixed(1)} dB
            </div>
          </div>
          <input
            type="range"
            min={EQ_MIN_GAIN_DB}
            max={EQ_MAX_GAIN_DB}
            step={0.5}
            value={preamp}
            onChange={(e) => handlePreampChange(parseFloat(e.target.value))}
            className="w-48 sm:w-64 accent-[var(--lin-accent)] cursor-pointer"
          />
        </div>

        {/* 10 Bands */}
        <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-10 gap-3">
          {EQ_BAND_LABELS.map((label, idx) => {
            const db = bands[idx] ?? 0;
            const normPct = ((db - EQ_MIN_GAIN_DB) / (EQ_MAX_GAIN_DB - EQ_MIN_GAIN_DB)) * 100;
            return (
              <div
                key={label}
                className="flex flex-col items-center gap-2 p-2"
                style={{ border: '1px solid var(--lin-glass-border)' }}
              >
                <span className="text-[11px] font-mono tabular-nums" style={{ color: accent }}>
                  {db >= 0 ? `+${db.toFixed(1)}` : db.toFixed(1)}
                </span>
                <div className="h-24 w-full flex items-end justify-center bg-black/20 p-1">
                  <div
                    className="w-full transition-all"
                    style={{
                      height: `${Math.max(4, normPct)}%`,
                      backgroundColor: preferences.eqEnabled ? accent : 'var(--lin-text-secondary)',
                    }}
                  />
                </div>
                <input
                  type="range"
                  min={EQ_MIN_GAIN_DB}
                  max={EQ_MAX_GAIN_DB}
                  step={0.5}
                  value={db}
                  aria-label={`${label} Hz gain`}
                  onChange={(e) => handleBandChange(idx, parseFloat(e.target.value))}
                  className="w-full accent-[var(--lin-accent)] cursor-pointer"
                />
                <span className="text-[10px] font-semibold" style={{ color: 'var(--lin-text-secondary)' }}>
                  {label}Hz
                </span>
              </div>
            );
          })}
        </div>

        {/* Save custom profile */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!presetName.trim()) return;
            saveCustomEqProfile(presetName.trim(), bands, preamp);
            setPresetName('');
          }}
          className="flex flex-wrap gap-2 pt-2"
        >
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder={formatLinLabel('save current curve as custom preset...', cap)}
            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: 'var(--lin-bg)',
              border: '1px solid var(--lin-glass-border)',
              color: 'var(--lin-text-primary)',
            }}
          />
          <LinInvertedButton type="submit" compact capitalizeLabels={cap}>
            save preset
          </LinInvertedButton>
          <LinOutlinedButton
            compact
            capitalizeLabels={cap}
            onClick={() => setActiveEqProfile('flat')}
          >
            reset flat
          </LinOutlinedButton>
        </form>
      </div>

      {/* Output Device & Auto-EQ Assignment */}
      <section
        className="p-4 space-y-3"
        style={{
          backgroundColor: 'var(--lin-queue-item-bg)',
          border: '1px solid var(--lin-glass-border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold tracking-[0.12em]">
              {formatLinLabel('output device auto-profiles', cap)}
            </h2>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--lin-text-secondary)' }}>
              {formatLinLabel('bind an eq curve to switch automatically per audio sink.', cap)}
            </p>
          </div>
          <LinOutlinedButton compact capitalizeLabels={cap} onClick={() => void refreshOutputDevices()}>
            scan outputs
          </LinOutlinedButton>
        </div>

        <div className="space-y-2">
          {availableOutputDevices.map((dev) => {
            const bound = preferences.bluetoothEqAssignments.find(
              (a) => a.deviceKey === dev.key
            );
            const isActive = activeOutputDevice.key === dev.key;
            return (
              <div
                key={dev.key}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5"
                style={{
                  border: `1px solid ${isActive ? accent : 'var(--lin-glass-border)'}`,
                }}
              >
                <button
                  type="button"
                  onClick={() => selectOutputDevice(dev.key, dev.name)}
                  className="text-left text-xs font-medium cursor-pointer"
                  style={{ color: isActive ? accent : 'var(--lin-text-primary)' }}
                >
                  {dev.name} {isActive ? '· ACTIVE' : ''}
                </button>

                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Assign EQ to ${dev.name}`}
                    value={bound?.profileId || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) removeBluetoothEqAssignment(dev.key);
                      else assignBluetoothEq(dev.key, dev.name, val);
                    }}
                    className="px-2 py-1 text-xs outline-none cursor-pointer"
                    style={{
                      backgroundColor: 'var(--lin-bg)',
                      border: '1px solid var(--lin-glass-border)',
                      color: 'var(--lin-text-primary)',
                    }}
                  >
                    <option value="">{formatLinLabel('no auto-profile', cap)}</option>
                    {allProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
