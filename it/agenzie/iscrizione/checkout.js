'use strict';

// This is the existing Ponte Dom Render backend. The API only enables Stripe test keys.
const API = 'https://adriatica-backend.onrender.com/api/agency-checkout';
const form = document.getElementById('checkout-form');
const button = document.getElementById('start');
const accepted = document.getElementById('accepted');
const status = document.getElementById('status');
let enabled = false;
let busy = false;
let requestId = null;

function message(text, kind = '') {
  status.textContent = text;
  status.dataset.kind = kind;
}
function updateButton() {
  button.disabled = !enabled || busy || !accepted.checked;
}
async function request(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    credentials: 'omit',
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('Checkout unavailable');
  return response.json();
}
function trustedUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === 'https://checkout.stripe.com' && !url.username && !url.password;
  } catch { return false; }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!enabled || busy || !accepted.checked) return;
  busy = true;
  updateButton();
  message('Apertura del checkout di prova…');
  try {
    requestId ||= crypto.randomUUID();
    const result = await request('/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acceptedTestTerms: true, requestId })
    });
    if (!trustedUrl(result.url)) throw new Error('Invalid redirect');
    window.location.assign(result.url);
  } catch {
    message('Non è stato possibile aprire Stripe. Riprova tra poco; nessun pagamento è stato avviato da questa pagina.', 'error');
    busy = false;
    updateButton();
  }
});
accepted.addEventListener('change', updateButton);

async function init() {
  const params = new URLSearchParams(location.search);
  const sessionId = params.get('session_id');
  // A return URL is not proof of payment. Verify the test session server-side.
  if (sessionId) {
    form.hidden = true;
    try {
      if (!/^cs_test_[A-Za-z0-9_]{1,250}$/.test(sessionId)) throw new Error('Invalid session');
      const result = await request('/session/' + encodeURIComponent(sessionId));
      if (result.status === 'paid') {
        message('Pagamento di prova verificato. Nessun addebito reale; l’agenzia non è stata attivata.', 'ok');
      } else {
        message('Il pagamento di prova non risulta completato. Verifica lo stato nella dashboard Stripe.', 'error');
      }
    } catch {
      message('Impossibile verificare il pagamento di prova. Controlla la dashboard Stripe. Nessuna attivazione è stata effettuata.', 'error');
      return;
    }
    history.replaceState(null, '', location.pathname);
    return;
  }
  try {
    const state = await request('/status');
    enabled = state.enabled === true && state.testMode === true;
    if (enabled) message(params.get('checkout') === 'cancelled'
      ? 'Checkout annullato. Puoi iniziare una nuova prova.' : 'Il checkout di prova è disponibile.');
    else message('Il checkout non è ancora attivo. Nessun dato o pagamento sarà raccolto.', 'error');
  } catch {
    message('Il checkout non è disponibile al momento. Nessun dato o pagamento sarà raccolto.', 'error');
  }
  updateButton();
}
init();
