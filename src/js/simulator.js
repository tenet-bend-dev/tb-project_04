import { ARCH_LAYERS, UTILITIES_DATA } from './data.js';

let audioCtx = null;
let audioEnabled = false;
let activeRunTimer = null;

export function playChime(freq = 520, duration = 0.09) {
  if (!audioEnabled) return;
  try {
    if (!audioCtx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // AudioContext blocked or unavailable
  }
}

export function initInspector({ onToast, getTools = () => UTILITIES_DATA }) {
  const tabSim = document.getElementById('tab-simulator');
  const tabDiag = document.getElementById('tab-diagram');
  const panelSim = document.getElementById('panel-simulator');
  const panelDiag = document.getElementById('panel-diagram');
  const presetsWrap = document.getElementById('sim-presets');
  const simForm = document.getElementById('sim-command-form');
  const simInput = document.getElementById('sim-command-input');
  const simOutput = document.getElementById('sim-terminal-output');
  const statusText = document.getElementById('sim-status-text');
  const pctText = document.getElementById('sim-pct-text');
  const progressBar = document.getElementById('sim-progressbar');
  const progressFill = document.getElementById('sim-progress-fill');
  const audioToggleBtn = document.getElementById('audio-toggle-btn');

  const commandHistory = [];
  let historyIndex = -1;

  function appendLog(text, level = 'info') {
    const line = document.createElement('div');
    line.className = `term-line term-${level}`;
    line.textContent = text;
    simOutput.appendChild(line);
    simOutput.scrollTop = simOutput.scrollHeight;
  }

  function setProgress(pct, label) {
    const clamped = Math.max(0, Math.min(100, pct));
    progressFill.style.width = `${clamped}%`;
    pctText.textContent = `${clamped}%`;
    progressBar.setAttribute('aria-valuenow', String(clamped));
    statusText.textContent = label;
  }

  function switchInspectorTab(mode) {
    const isSim = mode === 'simulator';
    tabSim.classList.toggle('is-active', isSim);
    tabDiag.classList.toggle('is-active', !isSim);
    tabSim.setAttribute('aria-selected', String(isSim));
    tabDiag.setAttribute('aria-selected', String(!isSim));
    panelSim.hidden = !isSim;
    panelDiag.hidden = isSim;
    playChime(isSim ? 540 : 480);
  }

  function runSimulatedCommand(rawCommand) {
    const cmd = rawCommand.trim();
    if (!cmd) return;

    const allTools = getTools();

    if (commandHistory[commandHistory.length - 1] !== cmd) {
      commandHistory.push(cmd);
    }
    historyIndex = commandHistory.length;

    if (activeRunTimer) {
      clearInterval(activeRunTimer);
      activeRunTimer = null;
    }

    appendLog(`sys-sim> ${cmd}`, 'muted');
    playChime(620);

    const lower = cmd.toLowerCase();
    if (lower === 'clear') {
      simOutput.innerHTML = '';
      appendLog('[READY] Terminal buffer cleared.', 'info');
      setProgress(0, 'Ready for command');
      return;
    }

    if (lower === 'help' || lower === 'sysprobe --help' || lower === '--help') {
      appendLog('Available sandbox commands:', 'info');
      appendLog(`  list                                List all ${allTools.length} documented utilities`, 'muted');
      appendLog('  sysprobe inspect --target kernel-io Sample eBPF/kernel latency counters', 'muted');
      appendLog('  streammux merge --container mkv     Simulate adaptive container remux', 'muted');
      appendLog('  tilescale run --scale 4             Simulate chunked 4x raster scaling', 'muted');
      appendLog('  vaultseal verify --digest-algo sha256 Verify binary artifact checksum', 'muted');
      appendLog('  clear                               Clear terminal buffer', 'muted');
      setProgress(100, 'Help printed');
      return;
    }

    if (lower === 'list') {
      allTools.forEach((tool) => {
        appendLog(`  ${tool.id.padEnd(15, ' ')} [${tool.utilityType}]`, 'info');
      });
      setProgress(100, `${allTools.length} utilities listed`);
      return;
    }

    const matchedTool = allTools.find((tool) => {
      const binaryName = (tool.baseCommand || tool.id).split(' ')[0].toLowerCase();
      return (
        lower.startsWith(binaryName) ||
        lower.includes(tool.id.toLowerCase()) ||
        lower === (tool.simCommand || '').toLowerCase()
      );
    });

    const steps =
      matchedTool && Array.isArray(matchedTool.simLogs) && matchedTool.simLogs.length > 0
        ? matchedTool.simLogs
        : [
            { level: 'info', text: `[DISPATCH] Parsing flags for "${cmd}"...` },
            { level: 'warn', text: '[SANDBOX] Arguments verified against SysDoc CLI schema.' },
            { level: 'success', text: '[EXIT 0] Simulated execution completed cleanly.' }
          ];

    let stepIndex = 0;
    setProgress(15, 'Executing command...');

    activeRunTimer = setInterval(() => {
      const current = steps[stepIndex];
      if (!current) {
        clearInterval(activeRunTimer);
        activeRunTimer = null;
        return;
      }
      appendLog(current.text, current.level);
      stepIndex += 1;
      const pct = Math.round((stepIndex / steps.length) * 100);
      setProgress(pct, stepIndex >= steps.length ? 'Execution complete' : 'Processing...');
      if (stepIndex >= steps.length) {
        clearInterval(activeRunTimer);
        activeRunTimer = null;
        playChime(760);
      }
    }, 240);
  }

  function renderPresets(activeTool) {
    presetsWrap.innerHTML = '';
    const allTools = getTools();
    const presetTools = [
      activeTool,
      ...allTools.filter((u) => u.id !== activeTool.id).slice(0, 2)
    ].filter(Boolean);

    presetTools.forEach((tool) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sim-preset-btn';
      btn.textContent = tool.simPresetLabel || `${tool.title} Run`;
      btn.addEventListener('click', () => {
        const cmd = tool.simCommand || tool.cliCommand || tool.baseCommand || tool.id;
        simInput.value = cmd;
        runSimulatedCommand(cmd);
      });
      presetsWrap.appendChild(btn);
    });
  }

  function selectArchLayer(layerId) {
    const info = ARCH_LAYERS[layerId];
    if (!info) return;

    document.querySelectorAll('.arch-layer').forEach((node) => {
      node.classList.toggle('is-selected', node.getAttribute('data-layer') === layerId);
    });

    document.getElementById('layer-card-title').textContent = info.title;
    document.getElementById('layer-card-desc').textContent = info.desc;
    document.getElementById('layer-card-boundary').textContent = info.boundary;
    document.getElementById('layer-card-protocol').textContent = info.protocol;
    playChime(580);
  }

  tabSim.addEventListener('click', () => switchInspectorTab('simulator'));
  tabDiag.addEventListener('click', () => switchInspectorTab('diagram'));

  simForm.addEventListener('submit', (event) => {
    event.preventDefault();
    runSimulatedCommand(simInput.value);
    simInput.value = '';
  });

  simInput.addEventListener('keydown', (event) => {
    if (commandHistory.length === 0) return;

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      historyIndex = Math.max(0, historyIndex - 1);
      simInput.value = commandHistory[historyIndex] || '';
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      historyIndex = Math.min(commandHistory.length, historyIndex + 1);
      simInput.value = historyIndex < commandHistory.length ? commandHistory[historyIndex] : '';
    }
  });

  audioToggleBtn.addEventListener('click', () => {
    audioEnabled = !audioEnabled;
    audioToggleBtn.setAttribute('aria-pressed', String(audioEnabled));
    audioToggleBtn.innerHTML = audioEnabled
      ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`
      : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
    if (audioEnabled) playChime(660);
    onToast(audioEnabled ? 'Audio chimes enabled.' : 'Audio chimes muted.');
  });

  document.querySelectorAll('.arch-layer').forEach((layerEl) => {
    layerEl.addEventListener('click', () => selectArchLayer(layerEl.getAttribute('data-layer')));
    layerEl.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectArchLayer(layerEl.getAttribute('data-layer'));
      }
    });
  });

  return {
    renderPresets,
    runCommand(command) {
      switchInspectorTab('simulator');
      simInput.value = command;
      runSimulatedCommand(command);
    },
    switchToSimulator() {
      switchInspectorTab('simulator');
    }
  };
}
