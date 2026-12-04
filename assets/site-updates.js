(function () {
var topBtn = document.getElementById("back-to-top");
if (topBtn) {
topBtn.addEventListener("click", function () {
window.scrollTo({ top: 0, behavior: "smooth"});
});
}
// ページ全体を更新するボタン（ヘッダー＋フローティング両方）
var refreshBtns = document.querySelectorAll('[data-action="reload-page"]');
refreshBtns.forEach(function (btn) {
btn.addEventListener("click", function () {
btn.disabled = true;
var orig = btn.textContent;
btn.textContent = "更新中…";
try {
if (typeof window.__siteReload === "function") { window.__siteReload(); }
else { window.location.reload(); }
} catch (e) { btn.disabled = false; btn.textContent = orig; }
setTimeout(function () { btn.disabled = false; btn.textContent = orig; }, 3000);
});
});
})();
(function () {
// ===== サイト自体の自動更新 =====
// 公開ページ自身を定期的に取得し、版（ETag/Last-Modified、なければ本文ハッシュ）の変化を検知したら
// 自動でリロードして最新版に切り替える。掲示板の自動更新（30秒）とは独立に動く。
// 配慮: (1) 掲示板に未送信の入力がある間はリロードを保留し、バナーで「新しい内容があります」と知らせる。
//       (2) リロード前にスクロール位置と掲示板の下書きを sessionStorage に退避し、リロード後に復元する。
//       (3) 短時間に自動リロードが繰り返される場合はサーキットブレーカでバナー表示に切り替え、無限ループを防ぐ。
var CHECK_INTERVAL_MS = 45000;
var RESTORE_KEY = "swiss-room-reload-restore-v1";
var RELOADED_KEY = "swiss-room-auto-reloaded-for-v1";
var GUARD_KEY = "swiss-room-auto-reload-guard-v1";
var NAME_KEY = "swiss-room-board-name";

var bannerEl = document.getElementById("site-update-banner");
var bannerSubEl = document.getElementById("site-update-sub");
var nowBtn = document.getElementById("site-update-now");
var laterBtn = document.getElementById("site-update-later");
var nameEl = document.getElementById("msg-name");
var bodyEl = document.getElementById("msg-body");
var formEl = document.getElementById("board-form");

var baselineSig = null;
var pendingSig = null;
var updateAvailable = false;
var userDeferredSig = null;
var checking = false;
var lastCheckAt = 0;
var imeComposing = false;
var reloadGuard = { count: 0, windowStart: 0 };
try {
var g = JSON.parse(window.sessionStorage.getItem(GUARD_KEY) || "null");
if (g && typeof g.count === "number" && typeof g.windowStart === "number") reloadGuard = g;
} catch (e) { /* ガードが読めなくても動作は続行 */ }

function nowMs() { return Date.now(); }

function hashText(text) {
var h = 5381, i;
for (i = 0; i < text.length; i++) { h = ((h << 5) + h + text.charCodeAt(i)) | 0; }
return text.length + ":" + (h >>> 0).toString(36);
}

function savedBoardName() {
try { return window.localStorage.getItem(NAME_KEY) || ""; } catch (e) { return ""; }
}
function hasUnsentBoardInput() {
if (bodyEl && bodyEl.value && bodyEl.value.trim().length > 0) return true;
// 名前だけ書き換えて未送信の場合も下書きとして扱う
if (nameEl && nameEl.value && nameEl.value.trim().length > 0 && nameEl.value.trim() !== savedBoardName().trim()) return true;
return false;
}
function shouldHoldReload() {
return hasUnsentBoardInput() || imeComposing || !!(document.getElementById("trip-dialog") && document.getElementById("trip-dialog").open);
}

function saveRestoreState() {
try {
window.sessionStorage.setItem(RESTORE_KEY, JSON.stringify({
y: window.scrollY || window.pageYOffset || 0,
x: window.scrollX || window.pageXOffset || 0,
name: nameEl ? nameEl.value : "",
body: bodyEl ? bodyEl.value : "",
at: nowMs()
}));
} catch (e) { /* 保存できなくてもリロード自体は行う */ }
}
function saveGuard() {
try { window.sessionStorage.setItem(GUARD_KEY, JSON.stringify(reloadGuard)); } catch (e) {}
}

function doReload(sig, force) {
if (!force) {
var t = nowMs();
if (t - reloadGuard.windowStart > 5 * 60 * 1000) { reloadGuard.count = 0; reloadGuard.windowStart = t; }
reloadGuard.count++;
saveGuard();
if (reloadGuard.count > 2) {
showBanner("自動更新が繰り返し発生したため、自動リロードを止めています。内容を確認してから「今すぐ更新する」を押してください。");
return;
}
}
saveRestoreState();
try { if (sig) window.sessionStorage.setItem(RELOADED_KEY, sig); } catch (e) {}
window.location.reload();
}
// 手動の「ページを更新」ボタンからも使えるよう公開（スクロール・下書きを保持してリロード）
window.__siteReload = function () { doReload(null, true); };

function showBanner(sub) {
if (bannerSubEl && sub) bannerSubEl.textContent = sub;
if (bannerEl) bannerEl.hidden = false;
}
function hideBanner() { if (bannerEl) bannerEl.hidden = true; }

function onUpdateDetected(sig) {
updateAvailable = true;
pendingSig = sig;
if (userDeferredSig === sig) return; // この版については本人が「あとで」を選択済み
if (shouldHoldReload()) {
showBanner("掲示板に入力中のため、自動更新を保留しています。投稿が終わったら自動で切り替わります。下書きは保持されるので、このまま更新しても消えません。");
return;
}
hideBanner();
doReload(sig, false);
}

function maybeFinishPending() {
if (!updateAvailable || !pendingSig) return;
if (userDeferredSig === pendingSig) return;
if (shouldHoldReload()) return;
hideBanner();
doReload(pendingSig, false);
}

function fetchLatest() {
// 自ページのURLは読み取らず、クエリだけの相対参照で現在ページ自身を取得する（版チェック専用）
var checkUrl = "?__site_vcheck=" + nowMs();
return fetch(checkUrl, { method: "GET", cache: "no-store", credentials: "same-origin", headers: { "Cache-Control": "no-cache" } })
.then(function (res) {
if (!res.ok) throw new Error("HTTP " + res.status);
var tag = null;
try { tag = res.headers.get("ETag") || res.headers.get("Last-Modified") || null; } catch (e) { tag = null; }
return res.text().then(function (text) {
return { sig: tag ? "tag:" + tag : "hash:" + hashText(text) };
});
});
}

function checkVersion(force) {
if (checking) return;
if (typeof fetch !== "function") return;
var t = nowMs();
if (!force && t - lastCheckAt < 10000) return;
lastCheckAt = t;
checking = true;
fetchLatest().then(function (info) {
checking = false;
if (!info || !info.sig) return;
if (baselineSig === null) { baselineSig = info.sig; return; }
if (info.sig === baselineSig) return;
var already = null;
try { already = window.sessionStorage.getItem(RELOADED_KEY); } catch (e) {}
if (already === info.sig) {
// この版へは既に自動リロード済み（サーバ側の揺れ等）→ 基線を進めてループを防ぐ
baselineSig = info.sig;
updateAvailable = false;
pendingSig = null;
hideBanner();
return;
}
onUpdateDetected(info.sig);
}).catch(function () { checking = false; });
}
window.__checkSiteVersion = checkVersion;

// --- リロード後の復元（スクロール位置＋掲示板の下書き） ---
(function restoreAfterReload() {
var raw = null;
try {
raw = window.sessionStorage.getItem(RESTORE_KEY);
if (raw) window.sessionStorage.removeItem(RESTORE_KEY);
} catch (e) {}
if (!raw) return;
var data = null;
try { data = JSON.parse(raw); } catch (e) { return; }
if (!data || !data.at || nowMs() - data.at > 10 * 60 * 1000) return;
if (nameEl && data.name) nameEl.value = data.name;
if (bodyEl && data.body) bodyEl.value = data.body;
if (typeof data.y === "number" && data.y > 8) {
try { if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual"; } catch (e) {}
var targetY = data.y, targetX = data.x || 0, tries = 0;
window.scrollTo(targetX, targetY);
var iv = window.setInterval(function () {
tries++;
window.scrollTo(targetX, targetY);
if (tries >= 8 || Math.abs((window.scrollY || 0) - targetY) < 4) window.clearInterval(iv);
}, 250);
}
})();

// --- 入力状態の監視：入力が終わったら保留中の更新を再開する ---
if (bodyEl) {
bodyEl.addEventListener("compositionstart", function () { imeComposing = true; });
bodyEl.addEventListener("compositionend", function () { imeComposing = false; window.setTimeout(maybeFinishPending, 1000); });
bodyEl.addEventListener("blur", function () { window.setTimeout(maybeFinishPending, 1200); });
}
if (nameEl) {
nameEl.addEventListener("compositionstart", function () { imeComposing = true; });
nameEl.addEventListener("compositionend", function () { imeComposing = false; window.setTimeout(maybeFinishPending, 1000); });
nameEl.addEventListener("blur", function () { window.setTimeout(maybeFinishPending, 1200); });
}
if (formEl) {
formEl.addEventListener("submit", function () { window.setTimeout(maybeFinishPending, 3000); });
}
window.setInterval(maybeFinishPending, 5000);

// --- バナーのボタン ---
if (nowBtn) {
nowBtn.addEventListener("click", function () {
hideBanner();
doReload(pendingSig, true);
});
}
if (laterBtn) {
laterBtn.addEventListener("click", function () {
userDeferredSig = pendingSig;
hideBanner();
});
}

// --- 定期チェック＋タブに戻った時のチェック ---
window.setTimeout(function () { checkVersion(true); }, 1200);
window.setInterval(function () {
if (typeof document !== "undefined" && document.hidden) return;
checkVersion(false);
}, CHECK_INTERVAL_MS);
document.addEventListener("visibilitychange", function () {
if (!document.hidden) checkVersion(false);
});
})();
