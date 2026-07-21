// ==UserScript==
// @name         Vanilla Client
// @namespace    http://tampermonkey.net/
// @version      2.2
// @match        https://app.clickup.com/*
// @grant        GM_xmlhttpRequest
// @connect      api.procmail.xyz
// ==/UserScript==

(function () {
    'use strict';

    const GENERATE_API = 'https://api.procmail.xyz/generate';
    const INBOX_API = 'https://api.procmail.xyz/inbox/';

    let currentEmail = null;
    let inboxPanel = null;
    let refreshInterval = null;
    let menuVisible = false;

    const steps = [
        { sel: 'cu-form-radio-group > form > cu-radio-button > div > div > div > button:nth-child(2)', wait: 800 },
        { sel: 'cu-radio-button-with-other > div > form > cu-radio-button > div > div > div > button:nth-child(2)', wait: 800 },
        { sel: 'cu-radio-button-with-other > div > form > cu-radio-button > div > div > div > button:nth-child(4)', wait: 800 },
        { sel: 'cu-form-footer > div > div.cu-form-footer-v4__bottom-container > div > cu-form-footer-buttons-container > cu-form-next-button > span > button', wait: 1500 },
        { sel: 'cu-form-footer > div > div > div > cu-form-footer-buttons-container > cu-form-next-button > span > button', wait: 1500 },
        { sel: 'cu-modal:nth-child(3) cu-invite-friction-confirmation-modal cu-confirmation-modal div.footer > button.confirm-button', wait: 1500 },
        { sel: 'cu-form-button-multi-select-group > form > cu-checklist-button > div > div > button:nth-child(3)', wait: 800 },
        { sel: 'cu-form-footer > div > div > div > cu-form-footer-buttons-container > cu-form-next-button > span > button', wait: 1500 },
        { sel: 'cu-form-button-multi-select-group > form > cu-checklist-button > div > div > button:nth-child(1)', wait: 800 },
        { sel: 'cu-form-footer > div > div > div > cu-form-footer-buttons-container > cu-form-next-button > span > button', wait: 1500 },
        { sel: 'cu-form-footer > div > div > div > cu-form-footer-buttons-container > cu-form-next-button > span > button', wait: 1500 },
        { sel: 'div.cdk-virtual-scrollable.cu-simple-bar__body div.cu-simple-bar__body-items > div > div:nth-child(2) > div', wait: 1000 },
    ];

    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    function gmFetch(url) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url,
                onload: (res) => resolve(res.responseText),
                onerror: (err) => reject(err)
            });
        });
    }

    function waitForEl(selector, timeout = 10000) {
        return new Promise((resolve, reject) => {
            const start = Date.now();
            const interval = setInterval(() => {
                const el = document.querySelector(selector);
                if (el) { clearInterval(interval); resolve(el); }
                else if (Date.now() - start > timeout) { clearInterval(interval); reject(); }
            }, 200);
        });
    }

    function typeIntoInput(el, value) {
        if (!el) return;
        el.focus();
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    async function runSteps(labelEl, subEl) {
        labelEl.textContent = '⏳ Running...';
        subEl.textContent = 'Please wait...';
        for (const step of steps) {
            try {
                const el = await waitForEl(step.sel);
                el.click();
                await sleep(step.wait);
            } catch (e) { console.warn(`Skipped: ${step.sel}`); }
        }
        labelEl.textContent = '🚀 Auto Setup';
        subEl.textContent = 'Auto-click through team setup';
    }

    async function genAccount(labelEl, subEl) {
        labelEl.textContent = '⏳ Generating...';
        subEl.textContent = 'Fetching temp email...';
        try {
            currentEmail = (await gmFetch(GENERATE_API)).trim();
            const randNum = Math.floor(Math.random() * 90000) + 10000;
            const username = `vanillalol${randNum}`;
            const password = 'Fattim67#';

            await sleep(300);
            typeIntoInput(document.querySelector('#login-email-input'), currentEmail);
            await sleep(400);
            typeIntoInput(document.querySelector('#signup-form > cu-username-input > cu3-form-field > div > input'), username);
            await sleep(400);
            typeIntoInput(document.querySelector('#password-input'), password);

            subEl.textContent = currentEmail;
            showInboxPanel();
            startInboxRefresh();
        } catch (e) {
            console.error('[VanillaClient]', e);
            subEl.textContent = 'Error — check console';
        }
        labelEl.textContent = '👤 Account Gen';
    }

    async function fetchInbox() {
        if (!currentEmail || !inboxPanel) return;
        try {
            const text = await gmFetch(INBOX_API + currentEmail);
            const data = JSON.parse(text);
            renderInbox(data);
        } catch (e) {
            if (inboxPanel) inboxPanel.querySelector('#inbox-body').innerHTML =
                '<p style="color:#c0622a;padding:12px;text-align:center">Failed to load inbox</p>';
        }
    }

    function extractCode(subject) {
        const match = subject && subject.match(/\b(\d{4,8})\b/);
        return match ? match[1] : null;
    }

    function renderInbox(data) {
        if (!inboxPanel) return;
        const body = inboxPanel.querySelector('#inbox-body');
        const emails = Array.isArray(data) ? data : [];

        if (!emails.length) {
            body.innerHTML = '<p style="color:#c8a882;padding:16px;text-align:center;font-size:13px">No emails yet...</p>';
            return;
        }

        body.innerHTML = emails.map(m => {
            const subject = m.Subject || '(no subject)';
            const from = m.Sender || '';
            const plain = m.PlainTextBody || '';
            const received = m.ReceivedAt || '';
            const code = extractCode(subject);

            const codeBlock = code ? `
                <div style="margin:8px 0;padding:10px;background:#fff3e0;border:1.5px solid #f4a460;border-radius:8px;text-align:center">
                    <div style="font-size:10px;color:#e08030;letter-spacing:2px;text-transform:uppercase;margin-bottom:4px">Verification Code</div>
                    <div style="font-size:28px;font-weight:700;color:#c0622a;letter-spacing:6px">${code}</div>
                    <button onclick="navigator.clipboard.writeText('${code}')" style="margin-top:6px;background:#f4a460;color:#fff;border:none;border-radius:6px;padding:4px 14px;cursor:pointer;font-size:12px;font-weight:600">📋 Copy Code</button>
                </div>
            ` : '';

            return `
                <div style="border-bottom:1px solid #ffe0c0;background:#fff">
                    <div style="padding:10px 12px;cursor:pointer"
                         onmouseenter="this.style.background='#fff8f0'"
                         onmouseleave="this.style.background=''"
                         onclick="const b=this.nextElementSibling;b.style.display=b.style.display==='none'?'block':'none'">
                        <div style="font-weight:600;font-size:13px;color:#7a3a0a">${subject}</div>
                        <div style="font-size:11px;color:#c0622a;margin-top:2px">${from}</div>
                        <div style="font-size:10px;color:#d4a07a;margin-top:2px">${received}</div>
                    </div>
                    <div style="display:none;padding:10px 12px;background:#fff8f0">
                        ${codeBlock}
                        <div style="font-size:12px;color:#5a3010;white-space:pre-wrap;line-height:1.5;margin-top:4px">${plain.trim()}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function showInboxPanel() {
        if (inboxPanel) inboxPanel.remove();
        inboxPanel = document.createElement('div');
        Object.assign(inboxPanel.style, {
            position: 'fixed', top: '60px', right: '24px',
            width: '320px', maxHeight: '520px',
            background: '#ffffff', border: '1.5px solid #f4a460',
            borderRadius: '12px', zIndex: '99999',
            display: 'flex', flexDirection: 'column',
            boxShadow: '0 8px 32px rgba(200,100,30,0.15)',
            overflow: 'hidden',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        });

        inboxPanel.innerHTML = `
            <div style="padding:10px 14px;background:linear-gradient(135deg,#fff3e0,#ffe0b2);display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #f4a460">
                <div>
                    <div style="color:#c0622a;font-weight:700;font-size:13px">📬 Inbox</div>
                    <div style="color:#e08030;font-size:11px;margin-top:2px">${currentEmail}</div>
                </div>
                <span id="inbox-close" style="color:#e08030;cursor:pointer;font-size:18px;line-height:1;padding-left:8px">✕</span>
            </div>
            <div id="inbox-body" style="overflow-y:auto;flex:1;font-size:13px;background:#fff">
                <p style="color:#c8a882;padding:16px;text-align:center">Loading...</p>
            </div>
            <div style="padding:8px 10px;background:#fff8f0;border-top:1px solid #ffe0c0;display:flex;gap:8px;justify-content:center">
                <button id="inbox-refresh" style="background:linear-gradient(135deg,#f4a460,#e08030);color:#fff;border:none;border-radius:7px;padding:6px 18px;cursor:pointer;font-size:12px;font-weight:600">🔄 Refresh</button>
                <button id="inbox-copy" style="background:#fff;color:#c0622a;border:1.5px solid #f4a460;border-radius:7px;padding:6px 18px;cursor:pointer;font-size:12px;font-weight:600">📋 Copy Email</button>
            </div>
        `;

        document.body.appendChild(inboxPanel);
        inboxPanel.querySelector('#inbox-close').onclick = () => {
            inboxPanel.remove(); inboxPanel = null; clearInterval(refreshInterval);
        };
        inboxPanel.querySelector('#inbox-refresh').onclick = fetchInbox;
        inboxPanel.querySelector('#inbox-copy').onclick = () => navigator.clipboard.writeText(currentEmail);
        fetchInbox();
    }

    function startInboxRefresh() {
        clearInterval(refreshInterval);
        refreshInterval = setInterval(fetchInbox, 30000);
    }

    function buildMenu() {
        const menu = document.createElement('div');
        menu.id = 'vc-menu';
        Object.assign(menu.style, {
            position: 'fixed', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: '999999', display: 'none',
            flexDirection: 'column', alignItems: 'stretch',
            width: '280px', background: '#ffffff',
            border: '1.5px solid #f4a460', borderRadius: '16px',
            boxShadow: '0 20px 60px rgba(200,100,30,0.18)',
            overflow: 'hidden',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            userSelect: 'none'
        });

        const titleBar = document.createElement('div');
        Object.assign(titleBar.style, {
            background: 'linear-gradient(135deg, #fff3e0, #ffe0b2)',
            padding: '13px 16px', display: 'flex',
            justifyContent: 'space-between', alignItems: 'center',
            borderBottom: '1.5px solid #f4a460', cursor: 'grab'
        });

        const title = document.createElement('div');
        Object.assign(title.style, { color: '#c0622a', fontWeight: '800', fontSize: '15px', letterSpacing: '1px' });
        title.textContent = '🍦 Vanilla Client';

        const closeX = document.createElement('div');
        Object.assign(closeX.style, { color: '#e08030', cursor: 'pointer', fontSize: '18px', lineHeight: '1' });
        closeX.textContent = '✕';
        closeX.onclick = () => { menuVisible = false; menu.style.display = 'none'; };
        titleBar.appendChild(title);
        titleBar.appendChild(closeX);

        let isDragging = false, dragOffX = 0, dragOffY = 0;
        titleBar.addEventListener('mousedown', (e) => {
            if (e.target === closeX) return;
            isDragging = true;
            const rect = menu.getBoundingClientRect();
            dragOffX = e.clientX - rect.left;
            dragOffY = e.clientY - rect.top;
            menu.style.transform = 'none';
            menu.style.left = rect.left + 'px';
            menu.style.top = rect.top + 'px';
            titleBar.style.cursor = 'grabbing';
        });
        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            menu.style.left = (e.clientX - dragOffX) + 'px';
            menu.style.top = (e.clientY - dragOffY) + 'px';
        });
        document.addEventListener('mouseup', () => {
            isDragging = false;
            titleBar.style.cursor = 'grab';
        });

        function sectionLabel(txt) {
            const l = document.createElement('div');
            Object.assign(l.style, {
                padding: '10px 16px 4px', fontSize: '10px', fontWeight: '700',
                color: '#e0a878', letterSpacing: '2px', textTransform: 'uppercase', background: '#fff'
            });
            l.textContent = txt;
            return l;
        }

        function menuRow(icon, label, sublabel, iconBg) {
            const row = document.createElement('div');
            Object.assign(row.style, {
                display: 'flex', alignItems: 'center', gap: '12px',
                padding: '11px 16px', cursor: 'pointer',
                borderBottom: '1px solid #fff0e0',
                transition: 'background 0.12s', background: '#fff'
            });
            row.onmouseenter = () => row.style.background = '#fff8f0';
            row.onmouseleave = () => row.style.background = '#fff';

            const iconBox = document.createElement('div');
            Object.assign(iconBox.style, {
                width: '36px', height: '36px', borderRadius: '9px',
                background: iconBg, display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: '17px', flexShrink: '0'
            });
            iconBox.textContent = icon;

            const textBox = document.createElement('div');
            const labelEl = document.createElement('div');
            Object.assign(labelEl.style, { color: '#7a3a0a', fontWeight: '600', fontSize: '13px' });
            labelEl.textContent = label;
            const subEl = document.createElement('div');
            Object.assign(subEl.style, { color: '#d4956a', fontSize: '11px', marginTop: '2px' });
            subEl.textContent = sublabel;

            textBox.appendChild(labelEl);
            textBox.appendChild(subEl);
            row.appendChild(iconBox);
            row.appendChild(textBox);
            return { row, labelEl, subEl };
        }

        const footer = document.createElement('div');
        Object.assign(footer.style, {
            padding: '10px 16px', fontSize: '10px', color: '#e0c0a0',
            textAlign: 'center', letterSpacing: '1px',
            background: '#fff8f0', borderTop: '1px solid #ffe0c0'
        });
        footer.textContent = 'RIGHT SHIFT TO TOGGLE • DRAG TO MOVE';

        const { row: acctRow, labelEl: acctLabel, subEl: acctSub } = menuRow(
            '👤', 'Account Gen', 'Fill email, username & password',
            'linear-gradient(135deg,#ffe0b2,#f4a460)'
        );
        let acctBusy = false;
        acctRow.addEventListener('click', async () => {
            if (acctBusy) return;
            acctBusy = true;
            await genAccount(acctLabel, acctSub);
            acctBusy = false;
        });

        const { row: autoRow, labelEl: autoLabel, subEl: autoSub } = menuRow(
            '🚀', 'Auto Setup', 'Auto-click through team setup',
            'linear-gradient(135deg,#ffd0a0,#e08030)'
        );
        let autoBusy = false;
        autoRow.addEventListener('click', async () => {
            if (autoBusy) return;
            autoBusy = true;
            await runSteps(autoLabel, autoSub);
            autoBusy = false;
        });

        const { row: inboxRow } = menuRow(
            '📬', 'Show Inbox', 'Open last generated inbox',
            'linear-gradient(135deg,#ffe8d0,#f4c090)'
        );
        inboxRow.addEventListener('click', () => {
            if (currentEmail) showInboxPanel();
        });

        menu.appendChild(titleBar);
        menu.appendChild(sectionLabel('Tools'));
        menu.appendChild(acctRow);
        menu.appendChild(autoRow);
        menu.appendChild(sectionLabel('Inbox'));
        menu.appendChild(inboxRow);
        menu.appendChild(footer);

        document.body.appendChild(menu);
        return menu;
    }

    const menu = buildMenu();

    document.addEventListener('keydown', (e) => {
        if (e.code === 'ShiftRight') {
            menuVisible = !menuVisible;
            if (menuVisible && menu.style.transform !== 'none') {
                menu.style.left = '50%';
                menu.style.top = '50%';
                menu.style.transform = 'translate(-50%, -50%)';
            }
            menu.style.display = menuVisible ? 'flex' : 'none';
        }
    });

})();
