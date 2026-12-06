import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  signInWithGoogle,
  signInWithGithub,
  signInAsAdminWithPassword,
  sendAdminVerificationEmail,
  signOutUser
} from './firebase.js';

function getFriendlyAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return { message: 'Sign-in popup was closed before completing.', setupHint: '' };
  }
  if (code === 'auth/popup-blocked') {
    return { message: 'Browser blocked the sign-in popup. Please allow popups for this site and try again.', setupHint: '' };
  }
  if (code === 'auth/operation-not-allowed') {
    const consoleUrl = FIREBASE_PROJECT_ID
      ? `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`
      : 'https://console.firebase.google.com/';
    return {
      message: 'This sign-in provider is not enabled yet in your Firebase project.',
      setupHint: `Enable it in Firebase Console -> Authentication -> Sign-in method (${consoleUrl}). Google Sign-In works immediately.`
    };
  }
  if (code === 'auth/unauthorized-domain') {
    const consoleUrl = FIREBASE_PROJECT_ID
      ? `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`
      : 'https://console.firebase.google.com/';
    const host = window.location.hostname || 'this domain';
    return {
      message: `Sign-in popup blocked: "${host}" is not in Firebase Authorized domains yet.`,
      setupHint: `Add "${host}" in Firebase Console -> Authentication -> Settings -> Authorized domains (${consoleUrl}).`
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      message: 'An account already exists with this email using a different sign-in provider. Try signing in with Google or Admin Email.',
      setupHint: ''
    };
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return {
      message: 'Invalid admin email or password. Double-check your credentials or sign in with Google using the admin email.',
      setupHint: ''
    };
  }
  if (code === 'auth/too-many-requests') {
    return { message: 'Too many failed attempts. Please wait a minute before retrying.', setupHint: '' };
  }
  if (code === 'auth/network-request-failed') {
    return { message: 'Network error while contacting authentication server.', setupHint: '' };
  }
  return { message: err?.message || 'Authentication failed. Please try again.', setupHint: '' };
}

function getInitials(user) {
  const src = user?.displayName || user?.email || 'U';
  const parts = src.trim().split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function initAuthUI({ onToast, onNavigate, onOpenSaved }) {
  const authTriggerBtn = document.getElementById('auth-trigger-btn');
  const mobileAuthBtn = document.getElementById('mobile-auth-btn');
  const accountMenuWrap = document.getElementById('account-menu-wrap');
  const accountMenuBtn = document.getElementById('account-menu-btn');
  const accountDropdown = document.getElementById('account-dropdown');
  const accountAvatar = document.getElementById('account-avatar');
  const accountLabel = document.getElementById('account-label');
  const dropdownName = document.getElementById('dropdown-user-name');
  const dropdownEmail = document.getElementById('dropdown-user-email');
  const dropdownRole = document.getElementById('dropdown-user-role');
  const dropdownSavedBtn = document.getElementById('dropdown-saved-btn');
  const dropdownPublishBtn = document.getElementById('dropdown-publish-btn');
  const dropdownSignoutBtn = document.getElementById('dropdown-signout-btn');

  const modalBackdrop = document.getElementById('auth-modal-backdrop');
  const modalCloseBtn = document.getElementById('auth-modal-close');
  const googleBtn = document.getElementById('auth-google-btn');
  const githubBtn = document.getElementById('auth-github-btn');
  const adminToggleBtn = document.getElementById('auth-admin-toggle-btn');
  const adminPanel = document.getElementById('auth-admin-panel');
  const adminForm = document.getElementById('auth-admin-form');
  const adminEmailInput = document.getElementById('admin-email-input');
  const adminPassInput = document.getElementById('admin-pass-input');
  const adminRememberInput = document.getElementById('admin-remember-input');
  const adminGoogleBtn = document.getElementById('auth-admin-google-btn');
  const authFeedback = document.getElementById('auth-modal-feedback');
  const authVerifyWrap = document.getElementById('auth-verify-wrap');
  const authVerifyBtn = document.getElementById('auth-verify-email-btn');

  let currentUser = null;
  let currentIsAdmin = false;
  let adminExpanded = false;
  let busy = false;

  function setBusy(nextBusy) {
    busy = nextBusy;
    [googleBtn, githubBtn, adminGoogleBtn].forEach((btn) => {
      if (btn) btn.disabled = nextBusy;
    });
    const submitBtn = adminForm?.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = nextBusy;
  }

  function showFeedback(message = '', setupHint = '', isError = true) {
    if (!authFeedback) return;
    if (!message) {
      authFeedback.hidden = true;
      authFeedback.innerHTML = '';
      return;
    }
    authFeedback.hidden = false;
    authFeedback.className = `auth-feedback${isError ? ' is-error' : ' is-info'}`;
    authFeedback.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = message;
    authFeedback.appendChild(p);
    if (setupHint) {
      const hint = document.createElement('p');
      hint.className = 'auth-feedback-hint';
      hint.textContent = setupHint;
      authFeedback.appendChild(hint);
    }
  }

  function setAdminPanelExpanded(expanded) {
    adminExpanded = expanded;
    if (adminPanel) adminPanel.hidden = !expanded;
    if (adminToggleBtn) {
      adminToggleBtn.setAttribute('aria-expanded', String(expanded));
      adminToggleBtn.classList.toggle('is-active', expanded);
    }
    if (expanded && adminEmailInput) {
      setTimeout(() => adminEmailInput.focus(), 40);
    }
  }

  function openModal(mode = 'user') {
    if (!modalBackdrop) return;
    showFeedback('');
    if (authVerifyWrap) authVerifyWrap.hidden = true;
    modalBackdrop.hidden = false;
    document.body.classList.add('modal-open');
    setAdminPanelExpanded(mode === 'admin');
    if (mode !== 'admin' && googleBtn) {
      setTimeout(() => googleBtn.focus(), 40);
    }
  }

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    document.body.classList.remove('modal-open');
    showFeedback('');
    if (adminPassInput) adminPassInput.value = '';
  }

  function closeDropdown() {
    if (!accountDropdown || !accountMenuBtn) return;
    accountDropdown.hidden = true;
    accountMenuBtn.setAttribute('aria-expanded', 'false');
  }

  function updateAuthState(user, isAdmin) {
    currentUser = user;
    currentIsAdmin = isAdmin;

    if (!user) {
      if (authTriggerBtn) authTriggerBtn.hidden = false;
      if (accountMenuWrap) accountMenuWrap.hidden = true;
      if (mobileAuthBtn) mobileAuthBtn.textContent = 'Sign In / Admin';
      closeDropdown();
      return;
    }

    if (authTriggerBtn) authTriggerBtn.hidden = true;
    if (accountMenuWrap) accountMenuWrap.hidden = false;

    const shortName = user.displayName || user.email?.split('@')[0] || 'Account';
    if (accountAvatar) {
      if (user.photoURL) {
        accountAvatar.innerHTML = '';
        const img = document.createElement('img');
        img.src = user.photoURL;
        img.alt = shortName;
        img.referrerPolicy = 'no-referrer';
        img.className = 'account-avatar-img';
        accountAvatar.appendChild(img);
      } else {
        accountAvatar.textContent = getInitials(user);
      }
    }
    if (accountLabel) {
      accountLabel.textContent = isAdmin ? 'Admin' : shortName.split(' ')[0].slice(0, 12);
    }
    if (dropdownName) dropdownName.textContent = shortName;
    if (dropdownEmail) dropdownEmail.textContent = user.email || 'Connected account';
    if (dropdownRole) {
      const providerId = user.providerData?.[0]?.providerId || 'account';
      const providerLabel =
        providerId === 'github.com'
          ? 'GitHub'
          : providerId === 'google.com'
            ? 'Google'
            : 'Email / Password';
      dropdownRole.textContent = isAdmin
        ? `Administrator · ${providerLabel}`
        : `Member · ${providerLabel}`;
    }
    if (mobileAuthBtn) {
      mobileAuthBtn.textContent = isAdmin ? `Admin (${shortName.split(' ')[0]})` : `Account: ${shortName.split(' ')[0]}`;
    }

    // If user signed in with bootstrapped admin email via password but unverified email
    if (
      !user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
      authVerifyWrap
    ) {
      authVerifyWrap.hidden = false;
    }
  }

  // Event listeners
  authTriggerBtn?.addEventListener('click', () => openModal('user'));
  mobileAuthBtn?.addEventListener('click', () => {
    if (currentUser) {
      onNavigate('publish');
    } else {
      openModal('user');
    }
  });

  modalCloseBtn?.addEventListener('click', closeModal);
  modalBackdrop?.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modalBackdrop && !modalBackdrop.hidden) closeModal();
      closeDropdown();
    }
  });

  document.addEventListener('click', (e) => {
    if (accountMenuWrap && !accountMenuWrap.contains(e.target)) {
      closeDropdown();
    }
  });

  accountMenuBtn?.addEventListener('click', () => {
    const isOpen = !accountDropdown.hidden;
    accountDropdown.hidden = isOpen;
    accountMenuBtn.setAttribute('aria-expanded', String(!isOpen));
  });

  dropdownSavedBtn?.addEventListener('click', () => {
    closeDropdown();
    onOpenSaved();
  });

  dropdownPublishBtn?.addEventListener('click', () => {
    closeDropdown();
    onNavigate('publish');
  });

  dropdownSignoutBtn?.addEventListener('click', async () => {
    closeDropdown();
    try {
      await signOutUser();
      onToast('Signed out cleanly.');
    } catch {
      onToast('Could not sign out right now.', true);
    }
  });

  adminToggleBtn?.addEventListener('click', () => {
    showFeedback('');
    setAdminPanelExpanded(!adminExpanded);
  });

  googleBtn?.addEventListener('click', async () => {
    if (busy) return;
    setBusy(true);
    showFeedback('');
    try {
      const user = await signInWithGoogle(false);
      closeModal();
      onToast(`Signed in with Google as ${user.displayName || user.email}.`);
    } catch (err) {
      const { message, setupHint } = getFriendlyAuthError(err);
      showFeedback(message, setupHint, true);
    } finally {
      setBusy(false);
    }
  });

  githubBtn?.addEventListener('click', async () => {
    if (busy) return;
    setBusy(true);
    showFeedback('');
    try {
      const user = await signInWithGithub();
      closeModal();
      onToast(`Connected GitHub account (${user.displayName || user.email}).`);
    } catch (err) {
      const { message, setupHint } = getFriendlyAuthError(err);
      showFeedback(message, setupHint, true);
    } finally {
      setBusy(false);
    }
  });

  adminGoogleBtn?.addEventListener('click', async () => {
    if (busy) return;
    setBusy(true);
    showFeedback('');
    try {
      const sessionOnly = !adminRememberInput?.checked;
      const user = await signInWithGoogle(sessionOnly);
      closeModal();
      onToast(`Signed in as ${user.email}. Checking admin access...`);
    } catch (err) {
      const { message, setupHint } = getFriendlyAuthError(err);
      showFeedback(message, setupHint, true);
    } finally {
      setBusy(false);
    }
  });

  adminForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const email = adminEmailInput?.value.trim() || '';
    const pass = adminPassInput?.value || '';
    if (!email || !pass) {
      showFeedback('Enter both your admin email and password.', '', true);
      return;
    }
    setBusy(true);
    showFeedback('');
    try {
      const user = await signInAsAdminWithPassword(email, pass, Boolean(adminRememberInput?.checked));
      if (!user.emailVerified) {
        showFeedback(
          'Signed in, but your email is not verified yet. Verify your email before publishing live cloud changes.',
          'Check your inbox or click the button below to send a verification email.',
          false
        );
        if (authVerifyWrap) authVerifyWrap.hidden = false;
      } else {
        closeModal();
        onToast(`Admin session active (${user.email}).`);
      }
    } catch (err) {
      const { message, setupHint } = getFriendlyAuthError(err);
      showFeedback(message, setupHint, true);
    } finally {
      setBusy(false);
    }
  });

  authVerifyBtn?.addEventListener('click', async () => {
    try {
      await sendAdminVerificationEmail();
      onToast('Verification email sent. Refresh after verifying.');
    } catch (err) {
      onToast(err?.message || 'Could not send verification email.', true);
    }
  });

  return {
    openModal,
    closeModal,
    updateAuthState,
    isModalOpen: () => Boolean(modalBackdrop && !modalBackdrop.hidden)
  };
}
