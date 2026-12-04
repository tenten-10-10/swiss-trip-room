(function () {
var SUPABASE_URL = "https://buakxvvxvdhdxlbclztq.supabase.co";
var SUPABASE_KEY = "sb_publishable_aGkX73CLmK1Y1LEk9o70Pg_4dVq3SLi";
var NAME_KEY = "swiss-room-board-name";

var statusEl = document.getElementById("board-status");
var listEl = document.getElementById("msg-list");
var formEl = document.getElementById("board-form");
var nameEl = document.getElementById("msg-name");
var bodyEl = document.getElementById("msg-body");
var errEl = document.getElementById("form-err");
var postBtn = document.getElementById("post-btn");
var typingEl = document.getElementById("typing-indicator");
var refreshBtn = document.getElementById("board-refresh-btn");
var updatedEl = document.getElementById("board-updated");
var agentStatusEl = document.getElementById("agent-status");
var agentStatusTextEl = document.getElementById("agent-status-text");
var agentStatusTimeEl = document.getElementById("agent-status-time");
var agentStatusLiveEl = document.getElementById("agent-status-live");
var boardLoading = false;
var boardLoadedOnce = false;
var statusLoading = false;
var lastStatusCreatedAt = null;
var lastStatusText = "待機中";

var savedName = "";
try { savedName = window.localStorage.getItem(NAME_KEY) || "";} catch (e) { savedName = "";}
if (savedName) nameEl.value = savedName;

function fmtTime(iso) {
var d = new Date(iso);
if (isNaN(d.getTime())) return "";
try {
return new Intl.DateTimeFormat("ja-JP", {
timeZone: "Asia/Tokyo",
year: "numeric", month: "numeric", day: "numeric",
hour: "numeric", minute: "2-digit", weekday: "short"
}).format(d);
} catch (e) {
return d.toLocaleString("ja-JP");
}
}

function isTenTen(name) {
var n = (name || "").trim().toLowerCase();
if (!n) return false;
return n.indexOf("てんてん") >= 0 || n.indexOf("ten:ten") >= 0 || n.indexOf("10:10") >= 0 || n === "tenten";
}
var STATUS_MARKER = "[[status]]";
function getBody(m) { return (m && (m.body != null ? m.body : (m.content != null ? m.content : ""))) || ""; }
function isStatusMessage(m) {
var b = getBody(m).trim();
return b.indexOf(STATUS_MARKER) === 0;
}
function stripStatusMarker(m) {
var b = getBody(m).trim();
if (b.indexOf(STATUS_MARKER) === 0) b = b.slice(STATUS_MARKER.length).trim();
return b || "待機中";
}
function visibleMessages(messages) {
return (messages || []).filter(function (m) { return !isStatusMessage(m); });
}
function fmtAgo(iso) {
if (!iso) return "";
var d = new Date(iso);
if (isNaN(d.getTime())) return "";
var sec = Math.floor((Date.now() - d.getTime()) / 1000);
if (sec < 20) return "たった今";
if (sec < 60) return sec + "秒前";
var min = Math.floor(sec / 60);
if (min < 60) return min + "分前";
var hr = Math.floor(min / 60);
if (hr < 24) return hr + "時間前";
var day = Math.floor(hr / 24);
return day + "日前";
}
function isActiveStatus(text) {
if (!text) return false;
var t = text.trim();
if (t.indexOf("待機") === 0) return false;
return t.indexOf("中") >= 0 || t.indexOf("…") >= 0 || t.indexOf("...") >= 0 || t.indexOf("しています") >= 0 || t.indexOf("してます") >= 0;
}
function updateAgentStatus(messages) {
if (!agentStatusEl) return;
var statusMsgs = (messages || []).filter(isStatusMessage);
if (!statusMsgs.length) {
lastStatusText = "待機中";
lastStatusCreatedAt = null;
if (agentStatusTextEl) agentStatusTextEl.textContent = "待機中";
if (agentStatusTimeEl) agentStatusTimeEl.textContent = "";
agentStatusEl.classList.remove("is-active");
agentStatusEl.classList.add("is-idle");
if (agentStatusLiveEl) agentStatusLiveEl.textContent = "待機中";
return;
}
var latest = statusMsgs[statusMsgs.length - 1];
var text = stripStatusMarker(latest);
lastStatusText = text;
lastStatusCreatedAt = latest.created_at || null;
if (agentStatusTextEl) agentStatusTextEl.textContent = text;
if (agentStatusTimeEl) agentStatusTimeEl.textContent = lastStatusCreatedAt ? fmtAgo(lastStatusCreatedAt) + "に更新" : "";
var active = isActiveStatus(text);
agentStatusEl.classList.toggle("is-active", active);
agentStatusEl.classList.toggle("is-idle", !active);
if (agentStatusLiveEl) agentStatusLiveEl.textContent = active ? "● 活動中" : "待機中";
}
function refreshStatusAgo() {
if (agentStatusTimeEl && lastStatusCreatedAt) {
agentStatusTimeEl.textContent = fmtAgo(lastStatusCreatedAt) + "に更新";
}
}
function updateTyping(messages) {
if (!typingEl) return;
var vis = visibleMessages(messages);
var show = false;
if (vis && vis.length) {
var last = vis[vis.length - 1];
show = !isTenTen(last.name);
}
typingEl.hidden = !show;
}
function fmtClock(d) {
try {
return new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", hour: "numeric", minute: "2-digit", second: "2-digit" }).format(d);
} catch (e) {
return d.toLocaleTimeString("ja-JP");
}
}

function render(messages) {
listEl.innerHTML = "";
visibleMessages(messages).forEach(function (m) {
var li = document.createElement("li");
li.className = "msg";
var head = document.createElement("div");
head.className = "msg-head";
var name = document.createElement("span");
name.className = "msg-name";
name.textContent = m.name || "（名前なし）";
var time = document.createElement("span");
time.className = "msg-time";
time.textContent = fmtTime(m.created_at);
head.appendChild(name);
head.appendChild(time);
var body = document.createElement("p");
body.className = "msg-body";
body.textContent = getBody(m);
li.appendChild(head);
li.appendChild(body);
listEl.appendChild(li);
});
}

function headers(extra) {
var h = { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + SUPABASE_KEY};
if (extra) { for (var k in extra) h[k] = extra[k];}
return h;
}

function load() {
if (boardLoading) return Promise.resolve();
boardLoading = true;
if (refreshBtn) { refreshBtn.disabled = true; refreshBtn.textContent = "更新中…"; }
return fetch(SUPABASE_URL + "/rest/v1/messages?select=*&order=created_at.asc", { headers: headers()})
.then(function (res) {
if (!res.ok) throw new Error("HTTP " + res.status);
return res.json();
})
.then(function (messages) {
render(messages);
updateTyping(messages);
updateAgentStatus(messages);
boardLoadedOnce = true;
statusEl.textContent = visibleMessages(messages).length === 0 ? "まだ書き込みはありません。最初の感想をどうぞ。" : "";
statusEl.classList.remove("err");
if (updatedEl) updatedEl.textContent = "最終更新 " + fmtClock(new Date()) + " ・ 30秒ごとに自動更新";
})
.catch(function () {
if (!boardLoadedOnce) { if (typingEl) typingEl.hidden = true;
statusEl.textContent = "書き込みを読み込めませんでした。通信状態を確認して「掲示板を更新」を押してみてください。";
statusEl.classList.add("err");
} else if (updatedEl) {
updatedEl.textContent = "更新できませんでした（通信状態を確認してください）";
}
})
.then(function () {
boardLoading = false;
if (refreshBtn) { refreshBtn.disabled = false; refreshBtn.textContent = "↻ 掲示板を更新"; }
});
}
window.__reloadBoard = load;
function loadStatus() {
if (statusLoading) return Promise.resolve();
statusLoading = true;
return fetch(SUPABASE_URL + "/rest/v1/messages?select=*&order=created_at.desc&limit=50", { headers: headers() })
.then(function (res) {
if (!res.ok) throw new Error("HTTP " + res.status);
return res.json();
})
.then(function (rows) {
// desc順で返るので、ステータス行だけを古い順に戻して updateAgentStatus に渡す
var statusRows = (rows || []).filter(isStatusMessage).slice().reverse();
updateAgentStatus(statusRows.length ? statusRows : (rows || []));
refreshStatusAgo();
})
.catch(function () { /* ステータス取得失敗時は前回表示を維持 */ })
.then(function () { statusLoading = false; });
}
window.__reloadAgentStatus = loadStatus;
if (refreshBtn) {
refreshBtn.addEventListener("click", function () { load(); });
}
// てんてんの活動ステータスは15秒ごとにポーリングして随時更新する
setInterval(function () {
if (typeof document !== "undefined" && document.hidden) return;
loadStatus();
}, 15000);
// 「◯分前」表示も1分ごとに進める
setInterval(function () { refreshStatusAgo(); }, 60000);
// 30秒ごとに自動更新（新しい投稿・てんてんの返信を再読み込みなしで表示）。タブが裏側のときは次に表に戻ったタイミングでも更新する。
setInterval(function () {
if (typeof document !== "undefined" && document.hidden) return;
load();
}, 30000);
document.addEventListener("visibilitychange", function () {
if (!document.hidden) load();
});

formEl.addEventListener("submit", function (ev) {
ev.preventDefault();
var name = nameEl.value.trim();
var body = bodyEl.value.trim();
errEl.style.display = "none";
if (!name) {
errEl.textContent = "名前を入力してください。";
errEl.style.display = "block";
nameEl.focus();
return;
}
if (!body) {
errEl.textContent = "メッセージを入力してください。";
errEl.style.display = "block";
bodyEl.focus();
return;
}
postBtn.disabled = true;
postBtn.textContent = "送信中…";
fetch(SUPABASE_URL + "/rest/v1/messages", {
method: "POST",
headers: headers({ "Content-Type": "application/json", "Prefer": "return=minimal"}),
body: JSON.stringify({ name: name, body: body})
})
.then(function (res) {
if (!res.ok) throw new Error("HTTP " + res.status);
try { window.localStorage.setItem(NAME_KEY, name);} catch (e) { /* 保存できなくても投稿は続行 */ }
bodyEl.value = "";
return load();
})
.catch(function () {
errEl.textContent = "送信できませんでした。通信状態を確認して、もう一度お試しください（入力内容はそのまま残っています）。";
errEl.style.display = "block";
})
.then(function () {
postBtn.disabled = false;
postBtn.textContent = "投稿する";
});
});

load();
})();
