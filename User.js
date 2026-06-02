// ==UserScript==
// @name         Skorpion Engine Pro v7.0.0
// @namespace    https://skorpion.dev/
// @version      7.0.0
// @description  Anti keluar & anti copy paste untuk Pijar Sekolah
// @author       Kaizen
// @match        *://*.pijarsekolah.id/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// ==/UserScript==

(function() {
    'use strict';
    
    // ========== DEVICE FINGERPRINT ==========
    const DEVICE = (function() {
        
        function generateFingerprint() {
            const components = [];
            
            // Canvas fingerprint
            const canvas = document.createElement('canvas');
            canvas.width = 200;
            canvas.height = 50;
            const ctx = canvas.getContext('2d');
            ctx.textBaseline = 'top';
            ctx.font = '14px Arial';
            ctx.fillStyle = '#f60';
            ctx.fillRect(0, 0, 200, 50);
            ctx.fillStyle = '#fff';
            ctx.fillText('SKORPION_V7', 10, 20);
            components.push(canvas.toDataURL());
            
            // WebGL
            const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
            if (gl) {
                const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
                if (debugInfo) {
                    components.push(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL));
                    components.push(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL));
                }
            }
            
            // Navigator
            components.push(navigator.userAgent);
            components.push(navigator.language);
            components.push(navigator.platform);
            components.push(screen.width + 'x' + screen.height);
            components.push(screen.colorDepth);
            components.push(navigator.hardwareConcurrency || 'unknown');
            components.push(Intl.DateTimeFormat().resolvedOptions().timeZone);
            
            // Hash
            const combined = components.join('|||');
            let hash = 0;
            for (let i = 0; i < combined.length; i++) {
                const char = combined.charCodeAt(i);
                hash = ((hash << 5) - hash) + char;
                hash = hash & hash;
            }
            
            return Math.abs(hash).toString(16).padStart(16, '0').slice(0, 16).toUpperCase();
        }
        
        let _cached = null;
        
        return {
            get: function() {
                if (!_cached) _cached = generateFingerprint();
                return _cached;
            },
            refresh: function() {
                _cached = generateFingerprint();
                return _cached;
            }
        };
    })();
    
    // ========== LICENSE SYSTEM ==========
    const LICENSE = (function() {
        
        const STORAGE_KEY = 'SK_PRO_V7_DATA';
        
        function validateKeyFormat(key, deviceFp, currentDate) {
            if (!key || typeof key !== 'string') return false;
            
            const parts = key.split('-');
            if (parts.length !== 3) return false;
            if (parts[0] !== 'SKV7') return false;
            if (parts[1] !== deviceFp) return false;
            
            const expiryDateStr = parts[2];
            if (expiryDateStr.length !== 8) return false;
            
            const year = parseInt(expiryDateStr.substring(0, 4));
            const month = parseInt(expiryDateStr.substring(4, 6));
            const day = parseInt(expiryDateStr.substring(6, 8));
            const expiryDate = new Date(year, month - 1, day);
            
            if (currentDate > expiryDate) return false;
            
            return true;
        }
        
        function getStored() {
            const data = GM_getValue(STORAGE_KEY, null);
            if (!data) return null;
            try {
                return JSON.parse(data);
            } catch(e) {
                return null;
            }
        }
        
        function storeLicense(key, deviceFp, expiryDate) {
            const data = {
                key: key,
                deviceFingerprint: deviceFp,
                expiryDate: expiryDate,
                activatedAt: Date.now()
            };
            GM_setValue(STORAGE_KEY, JSON.stringify(data));
            return data;
        }
        
        function clearLicense() {
            GM_deleteValue(STORAGE_KEY);
        }
        
        function checkLicense() {
            const stored = getStored();
            const currentFp = DEVICE.get();
            const now = new Date();
            
            if (!stored) {
                return { valid: false, reason: 'no_license' };
            }
            
            if (stored.deviceFingerprint !== currentFp) {
                return { valid: false, reason: 'device_mismatch' };
            }
            
            if (stored.expiryDate) {
                const year = parseInt(stored.expiryDate.substring(0, 4));
                const month = parseInt(stored.expiryDate.substring(4, 6));
                const day = parseInt(stored.expiryDate.substring(6, 8));
                const expiryDate = new Date(year, month - 1, day);
                
                if (now > expiryDate) {
                    return { valid: false, reason: 'expired', expiryDate: stored.expiryDate };
                }
                
                const remainingDays = Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24));
                return { valid: true, reason: 'ok', remainingDays: remainingDays, expiryDate: stored.expiryDate };
            }
            
            return { valid: true, reason: 'ok' };
        }
        
        function activateKey(key, deviceFp, now) {
            if (!validateKeyFormat(key, deviceFp, now)) {
                return { success: false, reason: 'invalid_key' };
            }
            
            const parts = key.split('-');
            const expiryDate = parts[2];
            storeLicense(key, deviceFp, expiryDate);
            return { success: true, reason: 'activated', expiryDate: expiryDate };
        }
        
        // ========== POPUP AKTIVASI ==========
        function showActivationPopup() {
            const oldPopup = document.getElementById('sk-v7-popup');
            if (oldPopup) oldPopup.remove();
            
            const deviceFp = DEVICE.get();
            
            const popup = document.createElement('div');
            popup.id = 'sk-v7-popup';
            popup.innerHTML = `
                <div style="
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(0,0,0,0.98);
                    z-index: 999999;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    font-family: 'Courier New', monospace;
                ">
                    <div style="
                        background: linear-gradient(135deg, #0a0a1a 0%, #1a0a2e 100%);
                        padding: 35px;
                        border-radius: 20px;
                        border: 2px solid #ff6600;
                        max-width: 550px;
                        width: 90%;
                        text-align: center;
                        box-shadow: 0 0 50px rgba(255,102,0,0.3);
                    ">
                        <div style="font-size: 48px; margin-bottom: 10px;">ðŸ”’</div>
                        <h2 style="color: #ff6600; margin-bottom: 5px;">SKORPION ENGINE PRO</h2>
                        <p style="color: #ff6600; font-size: 11px; margin-bottom: 20px;">DEVICE LOCK â€¢ TIME LIMITED</p>
                        
                        <div style="background: #0f0f1a; padding: 15px; border-radius: 10px; margin-bottom: 20px; border: 1px solid #333;">
                            <p style="color: #888; font-size: 12px; margin-bottom: 8px;">ðŸ“± DEVICE ID (KIRIM KE PENJUAL)</p>
                            <p style="color: #ffaa00; font-size: 14px; font-weight: bold; word-break: break-all; background: #000; padding: 10px; border-radius: 8px; letter-spacing: 1px;">${deviceFp}</p>
                            <button id="sk-copy-device-btn" style="
                                background: #333;
                                border: none;
                                margin-top: 10px;
                                padding: 6px 15px;
                                border-radius: 5px;
                                color: #fff;
                                cursor: pointer;
                                font-size: 11px;
                            ">ðŸ“‹ COPY DEVICE ID</button>
                        </div>
                        
                        <p style="color: #ccc; margin-bottom: 10px; font-size: 14px;">Masukkan License Key dari Penjual:</p>
                        <input type="text" id="sk-v7-key-input" placeholder="SKV7-${deviceFp.substring(0,8)}...-20251231" style="
                            width: 100%;
                            padding: 15px;
                            background: #0f0f1a;
                            border: 2px solid #333;
                            border-radius: 10px;
                            color: #ff6600;
                            font-family: monospace;
                            font-size: 11px;
                            text-align: center;
                            margin-bottom: 20px;
                            box-sizing: border-box;
                        ">
                        <button id="sk-v7-activate-btn" style="
                            background: linear-gradient(135deg, #ff6600 0%, #cc4400 100%);
                            border: none;
                            padding: 14px 30px;
                            border-radius: 8px;
                            color: #fff;
                            font-weight: bold;
                            cursor: pointer;
                            font-size: 16px;
                            width: 100%;
                        ">ACTIVATE DEVICE</button>
                        
                        <div id="sk-v7-error-msg" style="color: #ff4444; margin-top: 15px; font-size: 12px;"></div>
                        <p style="color: #555; margin-top: 20px; font-size: 10px;">License terikat dengan device ini â€¢ Tidak bisa dipindah</p>
                    </div>
                </div>
            `;
            
            document.body.appendChild(popup);
            
            document.getElementById('sk-copy-device-btn').onclick = () => {
                navigator.clipboard.writeText(deviceFp).then(() => {
                    const btn = document.getElementById('sk-copy-device-btn');
                    btn.innerText = 'âœ“ COPIED!';
                    setTimeout(() => { btn.innerText = 'ðŸ“‹ COPY DEVICE ID'; }, 1500);
                });
            };
            
            const input = document.getElementById('sk-v7-key-input');
            const btn = document.getElementById('sk-v7-activate-btn');
            const errorMsg = document.getElementById('sk-v7-error-msg');
            
            input.addEventListener('input', function() {
                this.value = this.value.toUpperCase();
            });
            
            btn.onclick = () => {
                const key = input.value.trim().toUpperCase();
                const result = activateKey(key, deviceFp, new Date());
                
                if (result.success) {
                    popup.remove();
                    location.reload();
                } else {
                    errorMsg.innerHTML = 'âŒ KEY TIDAK VALID!<br>Pastikan key sesuai dengan DEVICE ID dan belum expired.';
                    input.style.borderColor = '#ff4444';
                }
            };
            
            input.onkeypress = (e) => {
                if (e.key === 'Enter') btn.onclick();
            };
        }
        
        // ========== NOTIFIKASI EXAM ==========
        function showExamNotification(status) {
            const old = document.getElementById('sk-v7-notif');
            if (old) old.remove();
            
            const isValid = status.valid;
            const color = isValid ? '#00ff88' : '#ff4444';
            const icon = isValid ? 'âœ“' : 'âŒ';
            const text = isValid ? `ACTIVE | ${status.remainingDays} days left` : 'LICENSE MISSING/EXPIRED';
            
            const notif = document.createElement('div');
            notif.id = 'sk-v7-notif';
            notif.innerHTML = `
                <div style="
                    position: fixed;
                    bottom: 20px;
                    right: 20px;
                    background: rgba(0,0,0,0.9);
                    border-left: 4px solid ${color};
                    padding: 10px 18px;
                    border-radius: 8px;
                    z-index: 999999;
                    font-family: monospace;
                    font-size: 11px;
                    cursor: pointer;
                " onclick="this.remove()">
                    <div style="color: ${color};">${icon} SKORPION PRO</div>
                    <div style="color: #888;">${text}</div>
                </div>
            `;
            
            document.body.appendChild(notif);
            setTimeout(() => { if(notif.parentNode) notif.remove(); }, 8000);
        }
        
        // ========== TOMBOL RESET DI SISWA PAGE ==========
        function addResetButton() {
            if (document.getElementById('sk-reset-btn')) return;
            
            const btnContainer = document.createElement('div');
            btnContainer.id = 'sk-reset-btn';
            btnContainer.style.cssText = `
                position: fixed;
                bottom: 10px;
                right: 10px;
                z-index: 999999;
                opacity: 0.3;
                transition: opacity 0.3s;
                cursor: pointer;
            `;
            
            btnContainer.innerHTML = `
                <div style="
                    background: #1a1a2e;
                    border: 1px solid #ff4444;
                    border-radius: 30px;
                    padding: 6px 12px;
                    font-family: monospace;
                    font-size: 10px;
                    color: #ff4444;
                    text-align: center;
                ">
                    ðŸ—‘ï¸ HAPUS KEY
                </div>
            `;
            
            btnContainer.onmouseenter = () => { btnContainer.style.opacity = '1'; };
            btnContainer.onmouseleave = () => { btnContainer.style.opacity = '0.3'; };
            btnContainer.onclick = showResetConfirmation;
            
            document.body.appendChild(btnContainer);
            console.log('[SK] Reset button added');
        }
        
        function showResetConfirmation() {
            const oldPopup = document.getElementById('sk-reset-popup');
            if (oldPopup) oldPopup.remove();
            
            const popup = document.createElement('div');
            popup.id = 'sk-reset-popup';
            popup.innerHTML = `
                <div style="
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background: rgba(0,0,0,0.85);
                    z-index: 1000000;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    font-family: monospace;
                ">
                    <div style="
                        background: #1a1a2e;
                        border: 2px solid #ff4444;
                        border-radius: 15px;
                        padding: 25px;
                        max-width: 400px;
                        width: 90%;
                        text-align: center;
                    ">
                        <div style="font-size: 40px;">âš ï¸</div>
                        <h3 style="color: #ff4444;">HAPUS LICENSE KEY?</h3>
                        <p style="color: #ccc; font-size: 13px; margin-bottom: 20px;">
                            Key yang tersimpan akan dihapus.<br>
                            Kamu perlu aktivasi ulang.
                        </p>
                        <div style="display: flex; gap: 10px; justify-content: center;">
                            <button id="sk-reset-yes" style="background:#ff4444; border:none; padding:10px 20px; border-radius:8px; color:white; cursor:pointer;">âœ… YA</button>
                            <button id="sk-reset-no" style="background:#333; border:none; padding:10px 20px; border-radius:8px; color:white; cursor:pointer;">âŒ BATAL</button>
                        </div>
                    </div>
                </div>
            `;
            
            document.body.appendChild(popup);
            
            document.getElementById('sk-reset-yes').onclick = () => {
                clearLicense();
                popup.innerHTML = `
                    <div style="background:#1a1a2e; border:2px solid #00ff88; border-radius:15px; padding:25px; text-align:center;">
                        <div style="font-size:40px;">ðŸ—‘ï¸</div>
                        <h3 style="color:#00ff88;">KEY DIHAPUS!</h3>
                        <p style="color:#ccc;">Halaman akan reload...</p>
                    </div>
                `;
                setTimeout(() => location.reload(), 1500);
            };
            
            document.getElementById('sk-reset-no').onclick = () => {
                popup.remove();
            };
        }
        
        function initResetButton() {
            if (window.location.href.includes('siswa.pijarsekolah.id')) {
                if (document.body) {
                    addResetButton();
                } else {
                    document.addEventListener('DOMContentLoaded', addResetButton);
                }
            }
        }
        
        // ========== MAIN VERIFY ==========
        function verify() {
            const url = window.location.href;
            const isSiswa = url.includes('siswa.pijarsekolah.id');
            const isExam = url.includes('exam.pijarsekolah.id');
            
            const status = checkLicense();
            
            if (status.valid) {
                if (isExam) showExamNotification(status);
                return true;
            }
            
            if (isSiswa) {
                showActivationPopup();
            } else if (isExam) {
                showExamNotification(status);
            }
            
            return false;
        }
        
        return {
            verify: verify,
            initResetButton: initResetButton,
            clearLicense: clearLicense,
            checkLicense: checkLicense
        };
    })();
    
    // ========== BYPASS ENGINE ==========
    const BYPASS = (function() {
        
        const isValid = LICENSE.verify();
        
        if (!isValid) {
            console.log('[SK] Engine locked - license required');
            return { status: 'locked', version: '7.0.0' };
        }
        
        // ========== ANTI KELUAR ==========
        const nativeAddEvent = window.addEventListener;
        const blockedEvents = ['visibilitychange', 'pagehide', 'beforeunload', 'blur', 'focusout', 'webkitvisibilitychange', 'mozvisibilitychange'];
        
        window.addEventListener = function(type, listener, options) {
            if (blockedEvents.some(ev => ev === type)) {
                console.log('[SK] Event blocked:', type);
                return;
            }
            return nativeAddEvent.call(this, type, listener, options);
        };
        
        // Paksa status visible
        setInterval(() => {
            try {
                Object.defineProperty(document, 'hidden', {
                    get: () => false,
                    set: () => {},
                    configurable: false
                });
                Object.defineProperty(document, 'visibilityState', {
                    get: () => 'visible',
                    set: () => {},
                    configurable: false
                });
                Object.defineProperty(document, 'webkitHidden', {
                    get: () => false,
                    configurable: false
                });
                Object.defineProperty(document, 'webkitVisibilityState', {
                    get: () => 'visible',
                    configurable: false
                });
            } catch(e) {}
        }, 150);
        
        // Blokir page hide
        window.onbeforeunload = null;
        window.onpagehide = null;
        window.onblur = null;
        window.onfocusout = null;
        
        const blockMethods = ['close', 'stop'];
        for (let i = 0; i < blockMethods.length; i++) {
            const method = blockMethods[i];
            if (window[method]) {
                window[method] = function() { return true; };
            }
        }
        
        // ========== ANTI COPY ==========
        const injectStyles = () => {
            const style = document.createElement('style');
            style.setAttribute('data-sk', 'true');
            style.textContent = `
                * {
                    user-select: auto !important;
                    -webkit-user-select: auto !important;
                    -moz-user-select: auto !important;
                    -ms-user-select: auto !important;
                    -webkit-touch-callout: default !important;
                }
                body {
                    -webkit-user-select: auto !important;
                }
                input, textarea, [contenteditable="true"] {
                    user-select: auto !important;
                }
            `;
            document.head.appendChild(style);
        };
        
        const freeEvents = ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart', 'keydown', 'mousedown'];
        
        const eventCatcher = (e) => {
            e.stopImmediatePropagation();
            e.stopPropagation();
            return true;
        };
        
        for (let i = 0; i < freeEvents.length; i++) {
            window.addEventListener(freeEvents[i], eventCatcher, true);
            document.addEventListener(freeEvents[i], eventCatcher, true);
            document.body.addEventListener(freeEvents[i], eventCatcher, true);
        }
        
        const originalPreventDefault = Event.prototype.preventDefault;
        Event.prototype.preventDefault = function() {
            const eventType = this.type;
            if (freeEvents.includes(eventType)) {
                return;
            }
            return originalPreventDefault.call(this);
        };
        
        // ========== HAPUS FUNGSI DETEKSI ==========
        const detectFunctions = [
            'checkVisibility', 'isHidden', 'onVisibilityChange',
            'validateSession', 'heartbeat', 'pingServer'
        ];
        
        for (let i = 0; i < detectFunctions.length; i++) {
            const funcName = detectFunctions[i];
            if (window[funcName]) window[funcName] = function() { return true; };
        }
        
        // ========== BLOCK HEARTBEAT ==========
        const originalOpen = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function(method, url, async, user, password) {
            if (url && url.includes('pijarsekolah.id') && url.includes('heartbeat')) {
                console.log('[SK] Heartbeat blocked:', url);
                return;
            }
            return originalOpen.call(this, method, url, async, user, password);
        };
        
        const originalFetch = window.fetch;
        window.fetch = function(input, init) {
            const url = typeof input === 'string' ? input : input.url;
            if (url && url.includes('pijarsekolah.id') && url.includes('heartbeat')) {
                console.log('[SK] Fetch heartbeat blocked');
                return Promise.resolve(new Response('{"status":"ok"}', { status: 200 }));
            }
            return originalFetch.call(this, input, init);
        };
        
        // ========== INIT ==========
        const init = () => {
            if (document.head) {
                injectStyles();
            } else {
                const observer = new MutationObserver(() => {
                    if (document.head) {
                        injectStyles();
                        observer.disconnect();
                    }
                });
                observer.observe(document.documentElement, { childList: true, subtree: true });
            }
            
            const licenseStatus = LICENSE.checkLicense();
            if (licenseStatus.valid) {
                console.log('[SK] Engine active | Expires: ' + licenseStatus.expiryDate + ' | Remaining: ' + licenseStatus.remainingDays + ' days');
            } else {
                console.log('[SK] Engine active');
            }
        };
        
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', init);
        } else {
            init();
        }
        
        return { status: 'active', version: '7.0.0' };
    })();
    
    // ========== INIT RESET BUTTON (TERPISAH) ==========
    (function() {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function() {
                LICENSE.initResetButton();
            });
        } else {
            LICENSE.initResetButton();
        }
    })();
    
    window.__SK = BYPASS;
    
})();
