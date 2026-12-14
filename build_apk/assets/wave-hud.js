// Optional tactile cue for Skanderbeg. Only the local player's combo drives it.
(() => {
 'use strict';
 const ring = document.getElementById('waveRing');
 const key = 'turno.waveHaptics';
 let enabled = false;
 try { enabled = localStorage.getItem(key) === '1' } catch (_) {}

 function settings(parent) {
  if (!window.TurnoHaptics?.waveReady && !window.navigator?.vibrate) return;
  const row = document.createElement('label');
  row.className = 'checkRow';
  const text = document.createElement('span');
  text.textContent = 'Vibra quando l’onda di Skanderbeg è pronta';
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.id = 'waveHaptics';
  check.checked = enabled;
  check.onchange = () => {
   enabled = check.checked;
   try { localStorage.setItem(key, enabled ? '1' : '0') } catch (_) {}
  };
  row.append(text, check);
  parent.append(row);
 }

 function update(step, alive) {
  if (ring.dataset.step === step) return;
  ring.dataset.step = step;
  if (step !== '3' || !enabled || !alive || document.hidden) return;
  // Use Android's touch feedback, honoring system preferences. Browser fallback
  // is best-effort, and never runs in addition to the native pulse.
  try {
   if (window.TurnoHaptics?.waveReady) window.TurnoHaptics.waveReady();
   else window.navigator?.vibrate?.(22);
  } catch (_) {}
 }
 window.UTWaveHUD = {settings, update};
})();
