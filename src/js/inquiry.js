import { UTILITIES_DATA } from './data.js';
import { createCloudInquiry, fetchCloudInquiries } from './firebase.js';

const STORAGE_KEY = 'sysdoc_inquiries_v1';

function loadSubmissions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSubmissions(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

function downloadBlob(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function buildMarkdownReport(entry) {
  return [
    `# SysDoc Hub Inquiry Record (${entry.id})`,
    '',
    `- **Submitted**: ${entry.timestamp || 'Cloud Synced'}`,
    `- **Status**: ${entry.status || 'local'}`,
    `- **Name**: ${entry.name}`,
    `- **Email**: ${entry.email}`,
    `- **Inquiry Type**: ${entry.inquiryType}`,
    `- **Target Utility**: ${entry.utility}`,
    `- **Preferred Language**: ${entry.language}`,
    '',
    '## Specification / Message',
    '',
    entry.message,
    ''
  ].join('\n');
}

export function initInquiryPortal({ onToast }) {
  const form = document.getElementById('inquiry-form');
  const nameInput = document.getElementById('inq-name');
  const emailInput = document.getElementById('inq-email');
  const typeSelect = document.getElementById('inq-type');
  const utilitySelect = document.getElementById('inq-utility');
  const messageInput = document.getElementById('inq-message');
  const charCount = document.getElementById('inq-char-count');
  const logList = document.getElementById('inquiry-log-list');
  const clearBtn = document.getElementById('clear-inquiries-btn');
  const syncNote = document.getElementById('inquiry-sync-note');

  const errName = document.getElementById('err-name');
  const errEmail = document.getElementById('err-email');
  const errType = document.getElementById('err-type');
  const errMessage = document.getElementById('err-message');

  let currentUser = null;
  let localSubmissions = loadSubmissions();
  let cloudSubmissions = [];

  function syncUtilityOptions(tools = UTILITIES_DATA) {
    const previous = utilitySelect.value;
    utilitySelect.innerHTML = '<option value="General Platform">General Platform</option>';
    tools.forEach((tool) => {
      const opt = document.createElement('option');
      opt.value = tool.title;
      opt.textContent = tool.title;
      utilitySelect.appendChild(opt);
    });
    if ([...utilitySelect.options].some((o) => o.value === previous)) {
      utilitySelect.value = previous;
    }
  }

  syncUtilityOptions(UTILITIES_DATA);

  function setError(input, errEl, message) {
    errEl.textContent = message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    return !message;
  }

  function validateName() {
    const val = nameInput.value.trim();
    if (!val) return setError(nameInput, errName, 'Full name is required.');
    if (val.length < 2) return setError(nameInput, errName, 'Please enter at least 2 characters.');
    return setError(nameInput, errName, '');
  }

  function validateEmail() {
    const val = emailInput.value.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!val) return setError(emailInput, errEmail, 'Email address is required.');
    if (!emailPattern.test(val)) return setError(emailInput, errEmail, 'Enter a valid email address (e.g. name@domain.com).');
    return setError(emailInput, errEmail, '');
  }

  function validateType() {
    if (!typeSelect.value) return setError(typeSelect, errType, 'Select an inquiry type.');
    return setError(typeSelect, errType, '');
  }

  function validateMessage() {
    const val = messageInput.value.trim();
    if (!val) return setError(messageInput, errMessage, 'Please provide a technical specification or feedback.');
    if (val.length < 15) return setError(messageInput, errMessage, 'Please enter at least 15 characters for clarity.');
    return setError(messageInput, errMessage, '');
  }

  function renderLog() {
    logList.innerHTML = '';
    const mergedMap = new Map();
    cloudSubmissions.forEach((item) => mergedMap.set(item.id, item));
    localSubmissions.forEach((item) => {
      if (!mergedMap.has(item.id)) mergedMap.set(item.id, item);
    });
    const combined = [...mergedMap.values()];

    clearBtn.hidden = localSubmissions.length === 0;

    if (combined.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'log-panel-desc';
      empty.textContent =
        'No inquiries recorded yet. Validated submissions appear here with JSON and Markdown export actions.';
      logList.appendChild(empty);
      return;
    }

    combined.forEach((entry) => {
      const card = document.createElement('div');
      card.className = 'inquiry-record';

      const statusLabel = entry._source === 'cloud' ? `Cloud · ${(entry.status || 'open').toUpperCase()}` : 'Local';
      const meta = document.createElement('div');
      meta.className = 'inquiry-record-meta';
      meta.textContent = `${statusLabel} · ${entry.inquiryType} · ${entry.utility} · ${entry.language}`;

      const msg = document.createElement('p');
      msg.className = 'inquiry-record-msg';
      msg.textContent = entry.message;

      const footer = document.createElement('div');
      footer.className = 'inquiry-record-actions';

      const jsonBtn = document.createElement('button');
      jsonBtn.type = 'button';
      jsonBtn.className = 'text-action-btn';
      jsonBtn.textContent = 'Export JSON';
      jsonBtn.addEventListener('click', () => {
        downloadBlob(`${entry.id}.json`, JSON.stringify(entry, null, 2), 'application/json');
        onToast(`Exported ${entry.id}.json`);
      });

      const mdBtn = document.createElement('button');
      mdBtn.type = 'button';
      mdBtn.className = 'text-action-btn';
      mdBtn.textContent = 'Export Markdown';
      mdBtn.addEventListener('click', () => {
        downloadBlob(`${entry.id}.md`, buildMarkdownReport(entry), 'text/markdown');
        onToast(`Exported ${entry.id}.md`);
      });

      footer.append(jsonBtn, mdBtn);
      card.append(meta, msg, footer);
      logList.appendChild(card);
    });
  }

  async function updateAuth(user) {
    currentUser = user;
    if (user) {
      if (!nameInput.value && user.displayName) nameInput.value = user.displayName;
      if (!emailInput.value && user.email) emailInput.value = user.email;
      if (syncNote) {
        syncNote.textContent = 'Signed in: submissions sync directly to the cloud inbox for admin review and export.';
      }
      try {
        cloudSubmissions = await fetchCloudInquiries(user, false);
      } catch {
        cloudSubmissions = [];
      }
    } else {
      cloudSubmissions = [];
      if (syncNote) {
        syncNote.textContent = 'Guest mode: saved in local browser storage. Sign in with Google or GitHub to sync requests to the admin inbox.';
      }
    }
    renderLog();
  }

  nameInput.addEventListener('blur', validateName);
  emailInput.addEventListener('blur', validateEmail);
  typeSelect.addEventListener('change', validateType);
  messageInput.addEventListener('input', () => {
    charCount.textContent = `${messageInput.value.length} / 600`;
    if (errMessage.textContent) validateMessage();
  });
  messageInput.addEventListener('blur', validateMessage);

  form.addEventListener('reset', () => {
    setTimeout(() => {
      charCount.textContent = '0 / 600';
      setError(nameInput, errName, '');
      setError(emailInput, errEmail, '');
      setError(typeSelect, errType, '');
      setError(messageInput, errMessage, '');
    }, 0);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const valid = [validateName(), validateEmail(), validateType(), validateMessage()].every(Boolean);

    if (!valid) {
      const firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      onToast('Please correct the highlighted form fields.', true);
      return;
    }

    const langRadio = form.querySelector('input[name="language"]:checked');
    const newEntry = {
      id: `sysdoc-inq-${Date.now().toString(36)}`,
      timestamp: new Date().toLocaleString(),
      name: nameInput.value.trim(),
      email: emailInput.value.trim(),
      inquiryType: typeSelect.value,
      utility: utilitySelect.value,
      language: langRadio ? langRadio.value : 'CLI / Bash',
      message: messageInput.value.trim()
    };

    if (currentUser) {
      try {
        const cloudSaved = await createCloudInquiry(newEntry, currentUser);
        if (cloudSaved) {
          cloudSubmissions = [cloudSaved, ...cloudSubmissions];
          renderLog();
          form.reset();
          if (currentUser.displayName) nameInput.value = currentUser.displayName;
          if (currentUser.email) emailInput.value = currentUser.email;
          onToast('Inquiry submitted & synced to cloud admin inbox.');
          return;
        }
      } catch {
        // Fall through to local storage save if cloud write fails
      }
    }

    localSubmissions = [newEntry, ...localSubmissions].slice(0, 12);
    saveSubmissions(localSubmissions);
    renderLog();
    form.reset();
    onToast('Inquiry validated and saved to local portal log.');
  });

  clearBtn.addEventListener('click', () => {
    localSubmissions = [];
    saveSubmissions(localSubmissions);
    renderLog();
    onToast('Cleared local inquiry history.');
  });

  renderLog();

  return {
    prefillUtility(toolTitle) {
      if (toolTitle) utilitySelect.value = toolTitle;
    },
    syncUtilityOptions,
    updateAuth
  };
}
