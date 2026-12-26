import { answerOfflineNova } from './offline-nova.ts';

(() => {
  'use strict';

  const MAX_MESSAGE_CHARS = 800;
  const MAX_HISTORY_TURNS = 10;
  const WELCOME_MESSAGE =
    'Hi! I am Nova, your CollisionLab mission guide. Ask me what is happening in your simulation, why the outcome was predicted, or about real planets and moons!';

  type ChatRole = 'user' | 'assistant';

  interface HistoryEntry {
    role: ChatRole;
    text: string;
  }

  interface SnapshotData {
    preset?: { key?: string | null; name?: string | null };
    bodyA?: { name?: string; massEarth?: number; densityGcm3?: number; radiusKm?: number; comp?: string };
    bodyB?: { name?: string; massEarth?: number; densityGcm3?: number; radiusKm?: number; comp?: string };
    encounter?: { separationKm?: number; vInfKms?: number; angleDeg?: number; thirdBody?: string; eosMode?: string };
    status?: { phase?: string; simTimeFormatted?: string; paused?: boolean };
    telemetry?: { liveSeparationKm?: number; liveRelativeVelKms?: number; energyErrorLabel?: string; energyErrorPct?: number; energyStatus?: string };
    prediction?: { name?: string; boundaryMarginPct_NOT_probability?: number; nearestBoundary?: string };
    aftermath?: { available?: boolean; largestRemnantPct?: number | null; debrisFracPct?: number | null; diskPct?: number | null; moonStatus?: string | null };
    [key: string]: unknown;
  }

  type CollisionLabWindow = Window & {
    getCollisionLabSnapshot?: () => SnapshotData | null;
  };

  const launcher = document.getElementById('novaLauncherBtn') as HTMLButtonElement | null;
  const panel = document.getElementById('novaPanel') as HTMLElement | null;
  const closeBtn = document.getElementById('novaCloseBtn') as HTMLButtonElement | null;
  const clearBtn = document.getElementById('novaClearBtn') as HTMLButtonElement | null;
  const messagesEl = document.getElementById('novaMessages') as HTMLElement | null;
  const inputEl = document.getElementById('novaInput') as HTMLTextAreaElement | null;
  const sendBtn = document.getElementById('novaSendBtn') as HTMLButtonElement | null;
  const charCountEl = document.getElementById('novaCharCount') as HTMLElement | null;
  const snapToggle = document.getElementById('novaSnapshotToggle') as HTMLButtonElement | null;
  const snapSummaryEl = document.getElementById('novaSnapshotSummary') as HTMLElement | null;
  const snapDrawer = document.getElementById('novaSnapshotDrawer') as HTMLElement | null;
  const widgetEl = document.getElementById('novaWidget') as HTMLElement | null;
  const subtitleEl = panel?.querySelector('.nova-subtitle') as HTMLElement | null;
  const politeAnnouncer = document.getElementById('a11yAnnouncerPolite') as HTMLElement | null;
  const chipBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.nova-chip'));

  if (!launcher || !panel || !closeBtn || !clearBtn || !messagesEl || !inputEl || !sendBtn || !widgetEl) {
    return;
  }

  let history: HistoryEntry[] = [];
  let isOpen = false;
  let isBusy = false;
  let snapExpanded = false;
  let typingNode: HTMLElement | null = null;
  let snapshotTimer = 0;

  function announce(text: string): void {
    if (!politeAnnouncer) return;
    politeAnnouncer.textContent = '';
    window.requestAnimationFrame(() => {
      politeAnnouncer.textContent = text;
    });
  }

  function getLiveSnapshot(): SnapshotData {
    try {
      const getter = (window as CollisionLabWindow).getCollisionLabSnapshot;
      if (typeof getter === 'function') {
        const snap = getter();
        if (snap && typeof snap === 'object' && !Array.isArray(snap)) {
          return snap;
        }
      }
    } catch {
      // Fallback to minimal empty object if simulator state is not initialized yet.
    }
    return {};
  }

  function formatCompactNumber(val: unknown, digits = 2): string {
    if (typeof val !== 'number' || !Number.isFinite(val)) return 'n/a';
    if (val === 0) return '0';
    if (Math.abs(val) < 0.01 || Math.abs(val) >= 1e6) return val.toExponential(2);
    return Number(val.toPrecision(Math.max(2, digits + 1))).toString();
  }

  function formatSnapshotSummary(snap: SnapshotData): string {
    const presetName = snap.preset?.name || 'Custom';
    const phase = snap.status?.phase || 'READY';
    const outcome = snap.prediction?.name || 'Pending';
    return `${presetName} · ${phase} · ${outcome}`;
  }

  function formatSnapshotPreview(snap: SnapshotData): string {
    const lines: string[] = [];
    const presetName = snap.preset?.name || 'Custom';
    lines.push(`Preset: ${presetName}`);
    if (snap.bodyA) {
      lines.push(
        `A: ${snap.bodyA.name ?? 'Body A'} (${snap.bodyA.comp ?? '?'}, ${formatCompactNumber(snap.bodyA.massEarth)} M⊕, ${formatCompactNumber(snap.bodyA.densityGcm3)} g/cm³, ${formatCompactNumber(snap.bodyA.radiusKm, 4)} km)`
      );
    }
    if (snap.bodyB) {
      lines.push(
        `B: ${snap.bodyB.name ?? 'Body B'} (${snap.bodyB.comp ?? '?'}, ${formatCompactNumber(snap.bodyB.massEarth)} M⊕, ${formatCompactNumber(snap.bodyB.densityGcm3)} g/cm³, ${formatCompactNumber(snap.bodyB.radiusKm, 4)} km)`
      );
    }
    if (snap.encounter) {
      lines.push(
        `Init: sep ${formatCompactNumber(snap.encounter.separationKm, 5)} km · v∞ ${formatCompactNumber(snap.encounter.vInfKms)} km/s · θ ${formatCompactNumber(snap.encounter.angleDeg)}° · EOS ${snap.encounter.eosMode ?? '?'}`
      );
    }
    if (snap.status) {
      lines.push(`Status: ${snap.status.phase ?? '?'} · T=${snap.status.simTimeFormatted ?? '0 s'}`);
    }
    if (snap.telemetry) {
      lines.push(
        `Error: ${snap.telemetry.energyErrorLabel ?? 'ΔE'} ${formatCompactNumber(snap.telemetry.energyErrorPct, 3)}% (${snap.telemetry.energyStatus ?? '?'})`
      );
    }
    if (snap.prediction) {
      const margin = snap.prediction.boundaryMarginPct_NOT_probability;
      lines.push(
        `Outcome: ${snap.prediction.name ?? '?'} (boundary margin ${margin ?? '?'}% — not probability)`
      );
    }
    if (snap.aftermath?.available) {
      lines.push(
        `Aftermath: Remnant ${formatCompactNumber(snap.aftermath.largestRemnantPct, 2)}% · Debris ${formatCompactNumber(snap.aftermath.debrisFracPct, 2)}% · Disk ${formatCompactNumber(snap.aftermath.diskPct, 2)}%`
      );
    } else {
      lines.push('Aftermath: Not computed yet (run simulation to finish)');
    }
    return lines.join('\n');
  }

  function refreshSnapshotPreview(): void {
    const snap = getLiveSnapshot();
    if (snapSummaryEl) {
      snapSummaryEl.textContent = formatSnapshotSummary(snap);
    }
    if (snapDrawer && snapExpanded) {
      snapDrawer.textContent = formatSnapshotPreview(snap);
    }
  }

  function scrollMessagesToBottom(): void {
    if (!messagesEl) return;
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function appendSafeInline(parent: HTMLElement, text: string): void {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    for (const part of parts) {
      if (!part) continue;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        parent.appendChild(strong);
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    }
  }

  function appendSafeFormattedText(container: HTMLElement, text: string): void {
    const rawLines = text.replace(/\r\n/g, '\n').split('\n');
    let currentList: HTMLUListElement | null = null;

    for (const rawLine of rawLines) {
      const line = rawLine.trim();
      if (!line) {
        currentList = null;
        continue;
      }

      const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
      if (bulletMatch) {
        if (!currentList) {
          currentList = document.createElement('ul');
          currentList.className = 'nova-msg-list';
          container.appendChild(currentList);
        }
        const li = document.createElement('li');
        appendSafeInline(li, bulletMatch[1]);
        currentList.appendChild(li);
      } else {
        currentList = null;
        const p = document.createElement('p');
        p.className = 'nova-msg-p';
        appendSafeInline(p, line);
        container.appendChild(p);
      }
    }
  }

  function appendMessage(role: ChatRole | 'error', text: string): void {
    if (!messagesEl) return;
    const bubble = document.createElement('div');
    bubble.className =
      role === 'user'
        ? 'nova-msg nova-msg-user'
        : role === 'error'
          ? 'nova-msg nova-msg-error'
          : 'nova-msg nova-msg-assistant';

    if (role === 'assistant') {
      bubble.setAttribute('aria-label', 'Nova replied');
      appendSafeFormattedText(bubble, text);
    } else if (role === 'error') {
      bubble.setAttribute('role', 'alert');
      bubble.textContent = text;
    } else {
      bubble.setAttribute('aria-label', 'You asked');
      bubble.textContent = text;
    }

    messagesEl.appendChild(bubble);
    scrollMessagesToBottom();
  }

  function showTyping(): void {
    if (!messagesEl || typingNode) return;
    const wrap = document.createElement('div');
    wrap.className = 'nova-msg nova-msg-assistant';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');

    const dots = document.createElement('span');
    dots.className = 'nova-typing';
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement('span');
      dot.className = 'nova-typing-dot';
      dot.setAttribute('aria-hidden', 'true');
      dots.appendChild(dot);
    }
    const label = document.createElement('span');
    label.className = 'nova-typing-label';
    label.textContent = 'Nova is checking telemetry…';
    dots.appendChild(label);

    wrap.appendChild(dots);
    typingNode = wrap;
    messagesEl.appendChild(wrap);
    scrollMessagesToBottom();
  }

  function hideTyping(): void {
    if (typingNode && typingNode.parentElement) {
      typingNode.parentElement.removeChild(typingNode);
    }
    typingNode = null;
  }

  function setBusy(busy: boolean): void {
    isBusy = busy;
    if (sendBtn) sendBtn.disabled = busy;
    if (inputEl) inputEl.disabled = busy;
    if (clearBtn) clearBtn.disabled = busy;
    chipBtns.forEach((btn) => {
      btn.disabled = busy;
    });
  }

  function updateCharCount(): void {
    if (!inputEl || !charCountEl) return;
    const len = inputEl.value.length;
    charCountEl.textContent = `${len} / ${MAX_MESSAGE_CHARS}`;
  }

  function autoResizeInput(): void {
    if (!inputEl) return;
    inputEl.rows = 1;
    const lines = inputEl.value.split('\n').length;
    inputEl.rows = Math.min(4, Math.max(1, lines));
  }

  function resetChatView(): void {
    if (!messagesEl) return;
    hideTyping();
    history = [];
    messagesEl.replaceChildren();
    appendMessage('assistant', WELCOME_MESSAGE);
    if (inputEl) {
      inputEl.value = '';
      autoResizeInput();
      updateCharCount();
    }
    refreshSnapshotPreview();
  }

  async function sendQuestion(rawText: string): Promise<void> {
    if (isBusy) return;
    const message = rawText.trim();
    if (!message) {
      inputEl?.focus();
      return;
    }
    if (message.length > MAX_MESSAGE_CHARS) {
      appendMessage('error', `Please keep your message under ${MAX_MESSAGE_CHARS} characters.`);
      return;
    }

    const priorHistory = history.slice(-MAX_HISTORY_TURNS);
    const snapshot = getLiveSnapshot();
    refreshSnapshotPreview();

    appendMessage('user', message);
    if (inputEl) {
      inputEl.value = '';
      autoResizeInput();
      updateCharCount();
    }

    setBusy(true);
    showTyping();

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          history: priorHistory,
          snapshot,
        }),
      });

      const payload = (await response.json().catch(() => null)) as { reply?: unknown; error?: unknown; mode?: unknown } | null;

      hideTyping();

      if (!response.ok) {
        if (response.status === 404 || response.status === 502 || response.status === 503) {
          const fallbackReply = answerOfflineNova(message, priorHistory, snapshot);
          if (subtitleEl) subtitleEl.textContent = 'CollisionLab offline guide';
          appendMessage('assistant', fallbackReply);
          history.push({ role: 'user', text: message });
          history.push({ role: 'assistant', text: fallbackReply });
          if (history.length > MAX_HISTORY_TURNS) {
            history = history.slice(-MAX_HISTORY_TURNS);
          }
          announce(`Nova says: ${fallbackReply}`);
          return;
        }
        const errMsg =
          payload && typeof payload.error === 'string' && payload.error.trim()
            ? payload.error.trim()
            : 'Nova could not reply right now. Please try again in a moment.';
        appendMessage('error', errMsg);
        announce(errMsg);
        return;
      }

      if (subtitleEl) {
        if (payload?.mode === 'offline') {
          subtitleEl.textContent = 'CollisionLab offline guide';
        } else if (payload?.mode === 'gemini') {
          subtitleEl.textContent = 'CollisionLab AI guide';
        }
      }

      const replyText =
        payload && typeof payload.reply === 'string' && payload.reply.trim()
          ? payload.reply.trim()
          : 'I am not aware about this topic. Ask me about planets or your current collision! 🪐';

      appendMessage('assistant', replyText);
      history.push({ role: 'user', text: message });
      history.push({ role: 'assistant', text: replyText });
      if (history.length > MAX_HISTORY_TURNS) {
        history = history.slice(-MAX_HISTORY_TURNS);
      }
      announce(`Nova says: ${replyText}`);
    } catch {
      hideTyping();
      const fallbackReply = answerOfflineNova(message, priorHistory, snapshot);
      if (subtitleEl) subtitleEl.textContent = 'CollisionLab offline guide';
      appendMessage('assistant', fallbackReply);
      history.push({ role: 'user', text: message });
      history.push({ role: 'assistant', text: fallbackReply });
      if (history.length > MAX_HISTORY_TURNS) {
        history = history.slice(-MAX_HISTORY_TURNS);
      }
      announce(`Nova says: ${fallbackReply}`);
    } finally {
      setBusy(false);
      if (isOpen) inputEl?.focus();
    }
  }

  function setOpen(nextOpen: boolean): void {
    if (!panel || !launcher) return;
    isOpen = nextOpen;
    panel.hidden = !isOpen;
    launcher.setAttribute('aria-expanded', String(isOpen));
    launcher.setAttribute('aria-label', isOpen ? 'Close Nova chat' : 'Open Nova chat assistant');

    if (isOpen) {
      refreshSnapshotPreview();
      if (!snapshotTimer) {
        snapshotTimer = window.setInterval(refreshSnapshotPreview, 1000);
      }
      window.requestAnimationFrame(() => inputEl?.focus());
    } else {
      if (snapshotTimer) {
        window.clearInterval(snapshotTimer);
        snapshotTimer = 0;
      }
      launcher.focus();
    }
  }

  // Wire events
  launcher.addEventListener('click', () => {
    setOpen(!isOpen);
  });

  closeBtn.addEventListener('click', () => {
    setOpen(false);
  });

  clearBtn.addEventListener('click', () => {
    resetChatView();
    announce('Chat cleared.');
    inputEl?.focus();
  });

  if (snapToggle && snapDrawer) {
    snapToggle.addEventListener('click', () => {
      snapExpanded = !snapExpanded;
      snapDrawer.hidden = !snapExpanded;
      snapToggle.setAttribute('aria-expanded', String(snapExpanded));
      refreshSnapshotPreview();
    });
  }

  chipBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.dataset.novaQuestion || btn.textContent || '';
      void sendQuestion(q);
    });
  });

  sendBtn.addEventListener('click', () => {
    void sendQuestion(inputEl.value);
  });

  inputEl.addEventListener('input', () => {
    autoResizeInput();
    updateCharCount();
  });

  inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(inputEl.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  });

  // Block any single-key shortcut propagation from inside Nova widget
  widgetEl.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }
    e.stopPropagation();
  });

  // Initial welcome message
  resetChatView();
})();
