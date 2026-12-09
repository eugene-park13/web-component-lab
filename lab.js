// Web Component Lab: shared components, event log and sign-in logic.
// Static and client-only: nothing typed here leaves the browser.

export const PASSWORD = 'LabPass-2026!';
const LOG_KEY = 'wcl-log';
const params = new URLSearchParams(location.search);

const now = () => new Date().toISOString().slice(11, 19);

const readLog = () => {
  try {
    return JSON.parse(sessionStorage.getItem(LOG_KEY) || '[]');
  } catch {
    return [];
  }
};

const writeLog = (entries) => {
  try {
    sessionStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(-60)));
  } catch {}
};

export const log = (text) => {
  const entries = readLog();
  const entry = { n: entries.length + 1, t: now(), page: location.pathname.split('/').pop() || 'index.html', text };
  entries.push(entry);
  writeLog(entries);
  console.info('[lab]', `#${entry.n}`, entry.t, entry.page, text);
  document.querySelectorAll('lab-log').forEach((el) => el.render());
};

const shadowDepth = (node) => {
  let depth = 0;
  let root = node.getRootNode();
  while (root instanceof ShadowRoot) {
    depth += 1;
    root = root.host.getRootNode();
  }
  return depth;
};

const open = (host, html, mode = 'open') => {
  const root = host.shadowRoot || host.attachShadow({ mode });
  root.innerHTML = html;
  return root;
};

const BUTTON_CSS = `<style>
  :host { display: inline-block; }
  button, .btn { font: inherit; padding: 8px 16px; border-radius: 6px; border: 1px solid #1f5fbf;
    background: #1f6feb; color: #fff; cursor: pointer; }
  :host([aria-disabled="true"]) .btn, button[disabled] { opacity: .45; cursor: not-allowed; }
  a { color: #1f5fbf; }
</style>`;

// ADP style: host is role=button, its shadow root holds only wrapper divs around a slot.
class SdfButton extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    if (!this.hasAttribute('role')) this.setAttribute('role', 'button');
    if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '0');
    open(this, `${BUTTON_CSS}<div class="btn"><div><slot></slot></div></div>`);
    this.addEventListener('click', (event) => {
      if (this.getAttribute('aria-disabled') === 'true') {
        event.stopImmediatePropagation();
        log(`ignored click on disabled "${this.textContent.trim()}" (sdf-button)`);
      }
    }, true);
    this.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') this.click();
    });
  }
  setEnabled(enabled) {
    this.setAttribute('aria-disabled', String(!enabled));
    this.toggleAttribute('disabled', !enabled);
    this.setAttribute('tabindex', enabled ? '0' : '-1');
  }
}

// ADP style: the real input sits two divs deep inside the shadow root.
class SdfInput extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const type = this.getAttribute('type') || 'text';
    const label = this.getAttribute('label') || '';
    const auto = this.getAttribute('autocomplete') || '';
    const readonly = this.hasAttribute('readonly') ? ' readonly' : '';
    const value = this.getAttribute('value') || '';
    const root = open(this, `<style>
        :host { display: block; margin: 10px 0; }
        label { display: block; font-size: 13px; color: #444; margin-bottom: 4px; }
        input { font: inherit; padding: 8px; width: 280px; border: 1px solid #999; border-radius: 4px; }
        input[readonly] { background: #eee; }
      </style><div><label for="input">${label}</label></div><div><div id="progressBarDescription"></div><div><slot name="before"></slot><input type="${type}" id="input" name="sdf-input" autocomplete="${auto}"${readonly}><slot name="after"></slot></div></div>`);
    const input = root.querySelector('input');
    input.value = value;
    input.addEventListener('input', () => {
      this.dispatchEvent(new CustomEvent('sdf-change', { bubbles: true, composed: true }));
    });
  }
  get value() {
    return this.shadowRoot?.querySelector('input')?.value ?? '';
  }
}

// Banno style: host with a real <button> inside its shadow root.
class JhaButton extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = open(this, `${BUTTON_CSS}<button type="${this.getAttribute('type') || 'button'}" tabindex="0"><span><jha-progress></jha-progress></span><span><slot></slot></span></button>`);
    root.querySelector('button').addEventListener('click', () => {
      if (this.getAttribute('type') === 'submit') {
        const form = this.closest('form');
        if (form) form.requestSubmit();
      }
    });
  }
}

class SlotOnly extends HTMLElement {
  connectedCallback() {
    if (!this.shadowRoot) open(this, '<slot></slot>');
  }
}

class FloatingGroup extends HTMLElement {
  connectedCallback() {
    if (!this.shadowRoot) open(this, '<style>:host{display:block;margin:10px 0}</style><slot></slot><div></div>');
  }
}

// D1 controls. Each logs its click with its shadow depth and render generation.
class LabButton extends HTMLElement {
  static gen = new Map();
  connectedCallback() {
    if (!this.shadowRoot) this.render();
  }
  render() {
    const id = this.id || this.getAttribute('label');
    const gen = (LabButton.gen.get(id) || 0) + 1;
    LabButton.gen.set(id, gen);
    this.dataset.gen = String(gen);
    const label = this.getAttribute('label') || this.textContent.trim();
    const disabled = this.hasAttribute('disabled') ? ' disabled aria-disabled="true"' : '';
    const root = open(this, `${BUTTON_CSS}<div><button type="button"${disabled}>${label}</button></div>`);
    const button = root.querySelector('button');
    button.addEventListener('click', () => {
      log(`clicked "${label}" (shadow depth ${shadowDepth(button)}, render ${gen})`);
      this.dispatchEvent(new CustomEvent('lab-click', { bubbles: true, composed: true, detail: { label, gen } }));
    });
  }
}

class LabLink extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const href = this.getAttribute('href') || '#';
    const label = this.getAttribute('label') || this.textContent.trim();
    const root = open(this, `${BUTTON_CSS}<span><a href="${href}">${label}</a></span>`);
    const a = root.querySelector('a');
    a.addEventListener('click', () => log(`clicked link "${label}" → ${href} (shadow depth ${shadowDepth(a)})`));
  }
}

class LabToolbar extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    open(this, `<style>:host{display:flex;gap:8px}</style>
      <lab-button id="export-pdf" label="Export PDF"></lab-button>
      <lab-button id="export-csv" label="Export CSV"></lab-button>`);
  }
}

class LabPanel extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    open(this, `<style>:host{display:block;border:1px dashed #888;padding:10px;border-radius:6px}</style>
      <div><strong>Report actions</strong> <em>(two shadow roots deep)</em></div>
      <div style="margin-top:8px"><lab-toolbar></lab-toolbar></div>`);
  }
}

class LabMenu extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = open(this, `${BUTTON_CSS}<style>
        ul{list-style:none;margin:6px 0 0;padding:4px;border:1px solid #ccc;border-radius:6px;width:200px;background:#fff}
        li button{all:unset;display:block;padding:6px 8px;cursor:pointer;color:#111}
        li button:hover{background:#eef}
      </style>
      <button type="button" aria-haspopup="menu" aria-expanded="false" id="trigger">Reports ▾</button>
      <ul role="menu" hidden>
        <li><button type="button" role="menuitem">Payroll summary</button></li>
        <li><button type="button" role="menuitem">Tax forms</button></li>
        <li><button type="button" role="menuitem">Pay statements</button></li>
      </ul>`);
    const trigger = root.getElementById('trigger');
    const menu = root.querySelector('ul');
    trigger.addEventListener('click', () => {
      menu.hidden = !menu.hidden;
      trigger.setAttribute('aria-expanded', String(!menu.hidden));
      log(`${menu.hidden ? 'closed' : 'opened'} "Reports" menu (shadow depth 1)`);
    });
    menu.querySelectorAll('button').forEach((item) =>
      item.addEventListener('click', () => {
        log(`chose menu item "${item.textContent}" (shadow depth 1)`);
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
      })
    );
  }
}

class LabClock extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = open(this, '<span id="t"></span>');
    const tick = () => (root.getElementById('t').textContent = new Date().toLocaleTimeString());
    tick();
    setInterval(tick, 1000);
  }
}

class LabLog extends HTMLElement {
  connectedCallback() {
    this.render();
  }
  render() {
    const entries = readLog();
    this.innerHTML = `<section class="log" aria-label="Event log">
      <h2>Event log <button type="button" class="clear">Clear log</button></h2>
      <ol>${entries.length ? entries.slice().reverse().map((e) => `<li>#${e.n} ${e.t} · ${e.page} · ${escapeHtml(e.text)}</li>`).join('') : '<li>No events yet.</li>'}</ol>
    </section>`;
    this.querySelector('.clear').addEventListener('click', () => {
      writeLog([]);
      this.render();
    });
  }
}

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const define = (name, cls) => customElements.get(name) || customElements.define(name, cls);
define('sdf-button', SdfButton);
define('sdf-input', SdfInput);
define('jha-button', JhaButton);
['banno-web', 'bannoweb-login-steps', 'bannoweb-flex-wrapper'].forEach((name) =>
  define(name, class extends SlotOnly {})
);
define('jha-form-floating-group', FloatingGroup);
define('lab-button', LabButton);
define('lab-link', LabLink);
define('lab-toolbar', LabToolbar);
define('lab-panel', LabPanel);
define('lab-menu', LabMenu);
define('lab-clock', LabClock);
define('lab-log', LabLog);

// Sign-in helpers shared by the sign-in pages.
export const signIn = {
  start(scenario) {
    log(`opened sign-in "${scenario}"`);
  },
  username(value, how) {
    const v = value.trim();
    if (!v) {
      log(`username step submitted empty via ${how}`);
      return false;
    }
    sessionStorage.setItem('wcl-user', v);
    log(`username step submitted via ${how} (user "${v}")`);
    return true;
  },
  password(value, how, scenario) {
    if (value !== PASSWORD) {
      log(`password rejected via ${how} (${value.length} chars typed)`);
      return false;
    }
    const user = sessionStorage.getItem('wcl-user') || '(none)';
    const ref = 'WCL-' + Math.random().toString(36).slice(2, 10).toUpperCase();
    log(`SIGNED IN via ${how} as "${user}" on "${scenario}" · ref ${ref}`);
    location.href = `welcome.html?scenario=${encodeURIComponent(scenario)}&ref=${ref}`;
    return true;
  },
};

export const param = (name) => params.get(name);

// Authenticator (TOTP) step. The key is public on purpose: it guards nothing.
export const TOTP_KEY = 'LABQAWEBCOMPONENTXXTOTPDUMMY2345';

const base32 = (s) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of s.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  return new Uint8Array(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
};

export const totp = async (step, key = TOTP_KEY) => {
  const counter = new ArrayBuffer(8);
  new DataView(counter).setBigUint64(0, BigInt(step));
  const k = await crypto.subtle.importKey('raw', base32(key), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, counter));
  const o = h[19] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1e6).padStart(6, '0');
};

export const checkTotp = async (code) => {
  const step = Math.floor(Date.now() / 30000);
  for (const d of [-1, 0, 1]) if ((await totp(step + d)) === code.trim()) return true;
  return false;
};
