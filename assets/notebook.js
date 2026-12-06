/* Personal notebook UI. The existing board remains the shared source of truth. */
(() => {
  'use strict';
  const D = window.TRIP_DATA;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const number = value => new Intl.NumberFormat('ja-JP').format(value);
  const clone = value => JSON.parse(JSON.stringify(value));
  const KEY = 'swiss-notebook-v2';
  const dayLabels = ['チューリッヒへ', '旅に出よう', '街とマーケット', 'クリスマス・イブ', 'クリスマス', '冬の休日', 'またね、スイス'];
  const dayHints = ['到着', '自由日', '買い物', 'イブ', '祝日', '祝日', '帰国'];
  const shortNotes = ['13:50 到着 ／ 15:00 チェックイン', '山の日は、空模様と相談。', 'マーケット・買い物は早めに。', '買い出しは午前中に。夜の候補は eCHo。', '祝日。夕食は予約を確認。', '祝日。電車のダイヤを確認。', '11:00 チェックアウト ／ 15:15 出発'];
  const PREP_TITLES = {flight:'航空券', hotel:'宿の予約', dinner25:'12/25の夕食を予約', dinner25tel:'お店のクリスマス営業を確認', dinner26:'12/26の夕食を予約', railpass:'鉄道パス', daytrip:'日帰り先を決める', insurance:'旅行保険', esim:'ふたり分の通信', money:'現金・カード', plug:'変換プラグ', checkin:'羽田でチェックイン', packing:'冬の荷造り', passport:'パスポート・予約控え'};
  const shortNames = {arrive:'到着＆チェックイン','shop-first':'近所で買い出し',depart:'チェックアウト＆空港へ',oldtown:'旧市街さんぽ',xmas:'クリスマスマーケット',illuminarium:'Illuminarium',lake:'湖クルーズ',uetli:'ウトリベルク',lindt:'リンツのチョコレート博物館',museum:'スイス国立博物館',kunsthaus:'Kunsthaus',rietberg:'リトベルク美術館',lucerne:'ルツェルン',verkehrshaus:'ルツェルン交通博物館',pilatus:'ピラトゥス',rigi:'リギ山・温泉・湖の船','rigi-walk':'リギ山で途中下車さんぽ（任意）',titlis:'ティトリス',rhine:'ライン滝',bern:'ベルン',interlaken:'インターラーケン',rapperswil:'ラッパースヴィール',einsiedeln:'アインジーデルン',fondue:'チーズフォンデュ',thai:'Zentral Thai',cafe:'近所カフェで朝食',slow:'洗濯＆のんびり',souvenir:'お土産さがし'};
  const icons = {arrive:'plane','shop-first':'shopping-bag',depart:'plane',oldtown:'building-2',xmas:'gift',illuminarium:'sun',lake:'map',uetli:'mountain',lindt:'gift',museum:'building-2',kunsthaus:'building-2',rietberg:'building-2',lucerne:'map-pin',verkehrshaus:'train-front',pilatus:'mountain',rigi:'train-front','rigi-walk':'mountain',titlis:'snowflake',rhine:'trees',bern:'building-2',interlaken:'mountain',rapperswil:'building-2',einsiedeln:'building-2','echo-xmas':'utensils',fondue:'utensils',thai:'utensils',cafe:'coffee',slow:'house',souvenir:'shopping-bag',freiburg:'globe',strasbourg:'globe'};
  const shortMetas = {arrive:'チューリッヒ着 → Vineyard 71','shop-first':'宿の近くで食料を',depart:'11:00までにチェックアウト',oldtown:'リンデンホフ・大聖堂',xmas:'中央駅・旧市街',illuminarium:'国立博物館の中庭 · 夜',lake:'チューリッヒ湖',uetli:'チューリッヒ近郊',lindt:'キルヒベルク · 要予約',museum:'おうちから約200m',kunsthaus:'Heimplatz · アート',rietberg:'Enge · アート',lucerne:'湖とカペル橋',verkehrshaus:'乗り物と交通の博物館',pilatus:'Kriensからゴンドラ',rigi:'山頂 → スパ → 船でルツェルン','rigi-walk':'歩道が開いていれば約35分',titlis:'雪と氷河 · 3,020m',rhine:'滝と川沿いの景色',bern:'首都の旧市街',interlaken:'アルプスの入り口',rapperswil:'湖畔の旧市街',einsiedeln:'修道院の町',fondue:'旧市街で夕食',thai:'おうちから徒歩約4分',cafe:'おうちの近くで',slow:'おうちでひと休み',souvenir:'Sprüngli・バーンホフ通り',freiburg:'ドイツ · マーケットは12/23まで',strasbourg:'フランス · マーケットは12/24まで'};
  D.activities.push(
    {id:'freiburg',group:'海外',name:'フライブルク',meta:'ドイツのクリスマスマーケット。2026年は12/23 19:30まで。',note:'開催日は12/4に公式で確認。往復の列車・所要時間はSBBで確認してから。バウムクーヘンの販売店は未確認。',url:'https://weihnachtsmarkt.freiburg.de/'},
    {id:'strasbourg',group:'海外',name:'ストラスブール',meta:'フランスのクリスマスマーケット。2026年は12/24 18:00まで。',note:'開催日は12/4に公式で確認。日帰りの往復列車・現地の滞在時間をSBBで確認してから。',url:'https://www.strasbourg.eu/en/web/noel/frequently-asked-questions'}
  );
  const blankPlan = () => Object.fromEntries(D.days.map(day => [day.id, []]));
  const defaultPrep = () => Object.fromEntries(D.prep.flatMap(group => group.items.map(item => [item.id, !!item.checked])));
  let state = {plan:blankPlan(), prep:defaultPrep(), custom:[], favorites:[], day:'1221', dirtyPlan:false, dirtyPrep:false, planSource:'empty', prepSource:'local', basePlan:'', basePrep:''};
  let storageOK = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.version === 2) {
      state.custom = (Array.isArray(saved.custom) ? saved.custom : []).filter(item => typeof item.id === 'string' && item.id.startsWith('custom-') && typeof item.name === 'string' && item.name.length <= 80).map(item => ({id:item.id,name:item.name,meta:'自分たちの予定',icon:$('#i-' + item.icon) ? item.icon : 'bookmark',group:'自分たちの予定',note:typeof item.note === 'string' ? item.note.slice(0,160) : ''}));
      const allowedIds = new Set([...D.activities, ...state.custom].map(item => item.id));
      for (const day of D.days) {
        const entries = Array.isArray(saved.plan?.[day.id]) ? saved.plan[day.id] : [];
        const seen = new Set();
        state.plan[day.id] = entries.filter(entry => entry && allowedIds.has(entry.id) && !seen.has(entry.id) && seen.add(entry.id)).map(entry => ({id:entry.id,time:/^\d{2}:\d{2}$/.test(entry.time) ? entry.time : '',note:typeof entry.note === 'string' ? entry.note.slice(0,160) : ''}));
      }
      for (const key of Object.keys(state.prep)) if (typeof saved.prep?.[key] === 'boolean') state.prep[key] = saved.prep[key];
      state.favorites = (Array.isArray(saved.favorites) ? saved.favorites : []).filter(id => allowedIds.has(id));
      if (D.days.some(day => day.id === saved.day)) state.day = saved.day;
      state.dirtyPlan = !!saved.dirtyPlan;
      state.dirtyPrep = !!saved.dirtyPrep;
      state.planSource = ['empty','shared','local'].includes(saved.planSource) ? saved.planSource : 'local';
      state.prepSource = saved.prepSource === 'shared' ? 'shared' : 'local';
      state.basePlan = typeof saved.basePlan === 'string' ? saved.basePlan : '';
      state.basePrep = typeof saved.basePrep === 'string' ? saved.basePrep : '';
    }
  } catch { storageOK = false; }
  const activities = () => [...D.activities, ...state.custom];
  const getActivity = id => activities().find(item => item.id === id);
  const label = day => `${day.label}（${day.dow}）`;
  const title = activity => shortNames[activity.id] || activity.name;
  const activityIcon = activity => icons[activity.id] || activity.icon || 'bookmark';
  let view = 'itinerary';
  let lastPlanSignature = '';
  let lastPrepSignature = '';
  let pendingPlan = null;
  let pendingPrep = null;
  let sharedPlanSnapshot = null;
  let receivedSharedPlan = false;
  let receivedSharedPrep = false;
  let dialogReturnFocus = null;
  let toastTimer;
  let ideaFilter = 'all';
  let showAllIdeas = false;
  let dragEntry = null;
  let map = null;
  let mapLoading = false;

  function rememberFocus() {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    if (element.id) return '#' + CSS.escape(element.id);
    for (const attribute of ['data-favorite','data-filter','data-day','data-entry-id','data-edit','data-activity','data-pick','data-action']) {
      if (element.hasAttribute(attribute)) return `[${attribute}="${CSS.escape(element.getAttribute(attribute))}"]`;
    }
    return element;
  }
  function restoreFocus(saved) {
    const element = typeof saved === 'string' ? $(saved) : saved;
    if (!element?.isConnected || element.disabled || !element.getClientRects().length) return false;
    if (element !== document.activeElement) element.focus({preventScroll:true});
    return true;
  }
  function hydrate(root = document) {
    $$('[data-icon]',root).forEach(element => {
      if (!element.className && !element.hasAttribute('style')) element.outerHTML = icon(element.dataset.icon);
      else { element.innerHTML = icon(element.dataset.icon); element.removeAttribute('data-icon'); element.setAttribute('aria-hidden','true'); }
    });
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify({...state,version:2})); storageOK = true; }
    catch { storageOK = false; }
    $('#storage-warning').hidden = storageOK;
  }
  function toast(message, undo) {
    clearTimeout(toastTimer);
    $('#toast-text').textContent = message;
    $('#toast-action').hidden = !undo;
    $('#toast-action').onclick = undo ? () => { undo(); $('#toast').hidden = true; } : null;
    $('#toast').hidden = false;
    toastTimer = setTimeout(() => { $('#toast').hidden = true; }, undo ? 30000 : 4500);
  }
  function commitPlan() {
    state.dirtyPlan = true;
    state.planSource = 'local';
    persist();
    renderPlanner();
  }
  function showView(next, changeHash = true) {
    if (!['itinerary','ideas','notes','prep','expenses','board'].includes(next)) next = 'itinerary';
    const changed = view !== next;
    view = next;
    $$('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== view; });
    $$('.trip-nav [data-view]').forEach(button => {
      if (button.dataset.view === view) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    if (changeHash && location.hash !== '#' + next) history.pushState(null,'','#' + next);
    if (changed) window.scrollTo({top:0,behavior:'instant'});
    if (view === 'notes') loadMap();
    if (view === 'ideas') renderIdeas();
  }
  function route() {
    const hash = location.hash.slice(1);
    const aliases = {s0:'notes',s1:'notes',s2:'notes',sx:'notes',sm:'notes',s3:'itinerary',sp:'prep',s4:'notes',s5:'board'};
    showView(aliases[hash] || hash || 'itinerary', false);
  }
  function changeDay(day) {
    state.day = day;
    persist();
    renderPlanner();
  }
  function conflict(activity, dayId) {
    const n = Number(dayId);
    if (activity.id === 'freiburg' && n > 1223) return 'マーケットは12/23で終了';
    if (activity.id === 'strasbourg' && n > 1224) return 'マーケットは12/24で終了';
    if (activity.id === 'xmas' && n >= 1225) return 'マーケットの開催期間外';
    if (activity.id === 'illuminarium' && [1224,1225].includes(n)) return 'この日は休みの旅メモあり';
    if (activity.id === 'lindt' && [1225,1226].includes(n)) return 'この日は休館の旅メモあり';
    if (activity.id === 'kunsthaus' && n === 1225) return 'この日は休館の旅メモあり';
    if (activity.id === 'rietberg' && [1224,1225].includes(n)) return 'この日は休館の旅メモあり';
    if (['souvenir','shop-first'].includes(activity.id) && n >= 1225) return '一般店は休業。駅・空港を確認';
    if (activity.id === 'rhine' && n >= 1224) return '遊覧船は運休。見学は可能';
    if (['fondue','thai','cafe'].includes(activity.id) && [1225,1226].includes(n)) return '祝日の営業・予約を確認';
    return '';
  }
  function renderPlanner() {
    const focused = rememberFocus();
    $('#day-tabs').innerHTML = D.days.map((day,index) => `<button class="day-tab${day.holiday ? ' is-holiday' : ''}" id="tab-${day.id}" role="tab" aria-controls="day-content" aria-selected="${state.day === day.id}" tabindex="${state.day === day.id ? '0' : '-1'}" data-day="${day.id}" aria-label="${label(day)} ${dayHints[index]} ${number(state.plan[day.id].length)}件"><span class="day-dow">${day.dow}</span><span class="day-number">${day.id.slice(2)}</span><span class="day-caption">${dayHints[index]}</span><span class="day-dot"${state.plan[day.id].length ? '' : ' style="visibility:hidden"'}></span></button>`).join('');
    const index = D.days.findIndex(day => day.id === state.day);
    const day = D.days[index];
    $('#day-number').textContent = state.day.slice(2);
    $('#day-weekday').textContent = day.dow + '曜日';
    $('#day-title').textContent = dayLabels[index];
    $('#day-content').setAttribute('aria-labelledby','tab-' + day.id);
    $('#day-alert-text').textContent = shortNotes[index];
    const source = state.dirtyPlan ? '自分の下書き' : state.planSource === 'shared' ? (receivedSharedPlan ? 'ふたりの共有版' : '保存した共有版') : 'これからつくる旅程';
    $('#day-version').innerHTML = icon(state.dirtyPlan ? 'pencil' : 'bookmark') + escapeHTML(source);
    $('#save-status').innerHTML = icon(storageOK ? 'save' : 'circle-alert') + (storageOK ? (state.dirtyPlan ? 'この端末に下書き保存済み' : state.planSource === 'shared' ? (receivedSharedPlan ? '掲示板から共有版を読み込み' : '保存した共有版を表示') : '編集はこの端末に保存') : '保存できません。コピーを残してください');
    const dinnerSuggestion = day.id === '1224' && !state.plan[day.id].some(entry => entry.id === 'echo-xmas') ? getActivity('echo-xmas') : null;
    $('#empty-day').hidden = state.plan[state.day].length > 0 || !!dinnerSuggestion;
    $('#schedule-list').innerHTML = state.plan[state.day].map((entry,index) => {
      const activity = getActivity(entry.id);
      const warning = conflict(activity,state.day);
      return `<li class="schedule-item" data-entry="${index}"><span class="schedule-icon">${icon(activityIcon(activity))}</span><div class="schedule-copy"><h3>${escapeHTML(title(activity))}</h3><p>${escapeHTML(shortMetas[entry.id] || activity.meta || '自分たちの予定')}</p>${warning ? `<span class="schedule-warning">${icon('circle-alert')}${escapeHTML(warning)}</span>` : ''}${entry.note ? `<p>${icon('pencil')} ${escapeHTML(entry.note)}</p>` : ''}</div>${entry.time ? `<span class="schedule-time">${escapeHTML(entry.time)}</span>` : ''}<div class="schedule-tools"><span class="icon-button grip" draggable="true" data-drag="${index}" aria-hidden="true" title="ドラッグで並べ替え">${icon('grip-vertical')}</span><button class="icon-button" data-entry-id="${escapeHTML(entry.id)}" data-edit="${index}" aria-label="${escapeHTML(title(activity))}の詳細・編集">${icon('more-horizontal')}</button></div></li>`;
    }).join('') + (dinnerSuggestion ? `<li class="schedule-item"><span class="schedule-icon">${icon('utensils')}</span><div class="schedule-copy"><h3>${escapeHTML(title(dinnerSuggestion))}</h3><p>夕食候補・未予約</p><p>${escapeHTML(dinnerSuggestion.meta)}</p></div><div class="schedule-tools"><button class="icon-button" data-activity="${dinnerSuggestion.id}" aria-label="eCHoの夕食候補の詳細">${icon('more-horizontal')}</button></div></li>` : '');
    renderDecisions();
    renderPrint();
    restoreFocus(focused);
  }
  function renderDecisions() {
    const items = ['dinner25','dinner26','railpass'].filter(id => !state.prep[id]);
    const shortTitles = {dinner25:'25日の夕食',dinner26:'26日の夕食',railpass:'鉄道パス'};
    $('#next-decisions').innerHTML = items.length ? items.map(id => `<button class="decision-link" data-prep-info="${id}" aria-label="${PREP_TITLES[id]}"><span>${shortTitles[id]}</span>${icon('arrow-up-right')}</button>`).join('') : `<p class="tiny">急ぎの手配はチェック済み。</p>`;
  }
  function renderPrep() {
    const all = D.prep.flatMap(group => group.items);
    const count = all.filter(item => state.prep[item.id]).length;
    $('#prep-count').innerHTML = `${number(count)} <small>/ ${number(all.length)}</small>`;
    $('#prep-progress-label').textContent = count === all.length ? '旅じたく、できました。' : `あと${number(all.length-count)}個で、旅じたく完了。`;
    $('#prep-meter').setAttribute('aria-valuenow',String(count));
    $('#prep-meter').setAttribute('aria-valuemax',String(all.length));
    $('#prep-fill').style.width = `${Math.round(count / all.length * 100)}%`;
    $('#prep-state-label').textContent = state.dirtyPrep ? 'この端末の下書き。進み具合は「共有」から。' : state.prepSource === 'shared' ? (receivedSharedPrep ? '掲示板から読み込んだ、ふたりの進み具合。' : '保存した共有版の進み具合を表示しています。') : 'チェックはこの端末に保存。進み具合も共有できます。';
    const groupNames = {done:'予約できたもの',decide:'先に決めたいこと',arrange:'出発までに',last:'出発の直前に'};
    $('#prep-groups').innerHTML = D.prep.map(group => `<section class="prep-category"><h2>${groupNames[group.id]}<small>${number(group.items.filter(item => state.prep[item.id]).length)} / ${number(group.items.length)}</small></h2>${group.items.map(item => `<div class="check-row"><label class="check-label"><input type="checkbox" data-check="${item.id}"${state.prep[item.id] ? ' checked' : ''}><span>${escapeHTML(PREP_TITLES[item.id] || item.name)}</span></label><button class="icon-button" data-prep-info="${item.id}" aria-label="${escapeHTML(PREP_TITLES[item.id] || item.name)}のメモ">${icon('circle-help')}</button></div>`).join('')}</section>`).join('');
    renderDecisions();
  }
  function filterCategory(activity) {
    if (['rigi','rigi-walk','pilatus','titlis','uetli'].includes(activity.id)) return 'mountain';
    if (['cafe','fondue','thai'].includes(activity.id)) return 'food';
    return 'town';
  }
  function toggleFavorite(id) {
    if (state.favorites.includes(id)) state.favorites = state.favorites.filter(value => value !== id);
    else state.favorites.push(id);
    persist();
    renderIdeas();
    toast(state.favorites.includes(id) ? 'この端末の「保存した場所」に追加' : '保存した場所から外しました');
  }
  function renderIdeas() {
    const focused = rememberFocus();
    const featured = [
      {id:'rigi',kicker:'SWITZERLAND',description:'山の上へ、途中下車しながら。',visual:'<img src="assets/rigi.jpg" alt="リギ山の雪景色と登山鉄道" width="2048" height="1264" loading="lazy">'},
      {id:'freiburg',kicker:'GERMANY',description:'ドイツのマーケットへ。12/23まで。',visual:`<div class="country-art"><small>CHRISTMAS MARKET</small><span class="country-code" aria-hidden="true">DE</span>${icon('gift')}</div>`},
      {id:'strasbourg',kicker:'FRANCE',description:'もうひとつの国へ。12/24まで。',visual:`<div class="country-art france"><small>CAPITALE DE NOËL</small><span class="country-code" aria-hidden="true">FR</span>${icon('building-2')}</div>`}
    ];
    $('#featured-places').innerHTML = featured.map(place => {
      const activity = getActivity(place.id);
      return `<article class="place-card"><button class="icon-button place-save" data-favorite="${place.id}" aria-label="${escapeHTML(title(activity))}を保存" aria-pressed="${state.favorites.includes(place.id)}">${icon('heart')}</button><div class="place-visual">${place.visual}</div><div class="place-card-body"><span class="place-kicker">${icon('map-pin')}${place.kicker}</span><h2>${escapeHTML(title(activity))}</h2><p>${place.description}</p></div><div class="place-card-footer"><button class="text-button" data-activity="${place.id}">旅のメモ${icon('arrow-up-right')}</button><button class="icon-button" data-add-activity="${place.id}" aria-label="${escapeHTML(title(activity))}を旅程へ追加">${icon('plus')}</button></div></article>`;
    }).join('');
    const filters = [['all','すべて','compass'],['mountain','山','mountain'],['town','街','building-2'],['food','食べる','utensils'],['saved','保存','heart']];
    $('#idea-filters').innerHTML = filters.map(([id,text,ico]) => `<button class="filter-chip" data-filter="${id}" aria-pressed="${ideaFilter === id}">${icon(ico)}${text}</button>`).join('');
    const search = $('#idea-search').value.trim().toLocaleLowerCase('ja-JP');
    const filtered = activities().filter(activity => (ideaFilter === 'all' || (ideaFilter === 'saved' ? state.favorites.includes(activity.id) : filterCategory(activity) === ideaFilter)) && (!search || `${activity.name} ${shortNames[activity.id] || ''} ${activity.meta}`.toLocaleLowerCase('ja-JP').includes(search)));
    const visible = showAllIdeas || ideaFilter !== 'all' || search ? filtered : filtered.slice(0,8);
    $('#activity-grid').innerHTML = visible.length ? visible.map(activity => activityCard(activity)).join('') : '<p class="list-empty">' + (ideaFilter === 'saved' ? '気になった場所のハートを押して、保存しよう。' : '見つかりません。別の名前でさがしてみて。') + '</p>';
    $('#more-ideas').hidden = visible.length === filtered.length;
    restoreFocus(focused);
  }
  function activityCard(activity, selectedDay) {
    const added = selectedDay && state.plan[selectedDay].some(entry => entry.id === activity.id);
    const warning = selectedDay ? conflict(activity,selectedDay) : '';
    return `<div class="activity-card"><span class="schedule-icon">${icon(activityIcon(activity))}</span><div class="activity-info"><button class="activity-info-button" data-activity="${escapeHTML(activity.id)}"><span class="activity-name">${escapeHTML(title(activity))}</span><span class="activity-meta">${escapeHTML(shortMetas[activity.id] || activity.meta)}</span>${warning ? `<span class="schedule-warning">${icon('circle-alert')}${escapeHTML(warning)}</span>` : ''}</button></div><button class="icon-button" data-${selectedDay ? 'pick' : 'add-activity'}="${escapeHTML(activity.id)}" aria-label="${escapeHTML(title(activity))}を${selectedDay ? 'この日に' : '旅程へ'}追加"${added ? ' disabled' : ''}>${icon(added ? 'check' : 'plus')}</button></div>`;
  }
  function openDialog(name, html, wide = false) {
    const dialog = $('#trip-dialog');
    if (!dialog.open) dialogReturnFocus = rememberFocus();
    $('#dialog-title').textContent = name;
    $('#dialog-content').innerHTML = html;
    dialog.classList.toggle('wide',wide);
    if (!dialog.open) dialog.showModal();
    hydrate(dialog);
    dialog.scrollTop = 0;
    $('#dialog-close').focus({preventScroll:true});
  }
  function closeDialog() { $('#trip-dialog').close(); }
  function dayOptions(selected) { return D.days.map(day => `<option value="${day.id}"${day.id === selected ? ' selected' : ''}>${label(day)}${day.holiday ? '・祝日' : ''}</option>`).join(''); }
  function addEntry(id, dayId, time = '', note = '') {
    if (state.plan[dayId].some(entry => entry.id === id)) { toast('この日の旅程に入っています'); return false; }
    state.plan[dayId].push({id,time,note});
    commitPlan();
    toast(`${D.days.find(day => day.id === dayId).label}に追加しました`);
    return true;
  }
  function openAdd(selectedDay = state.day, initialSearch = '') {
    openDialog('この日に、何をしよう？', `<label class="dialog-field" for="add-day"><span>追加する日</span><select id="add-day">${dayOptions(selectedDay)}</select></label><div class="dialog-search"><label class="search-field"><span class="sr-only">予定の候補を検索</span>${icon('search')}<input type="search" id="add-search" placeholder="行きたい場所をさがす" autocomplete="off"></label></div><p class="sr-only" role="status" id="add-status"></p><div class="dialog-activity-list" id="add-list"></div><div class="dialog-actions"><button class="button secondary" data-action="custom">${icon('pencil')}自分たちの予定をつくる</button></div>`);
    $('#add-search').value = initialSearch;
    const render = () => {
      const search = $('#add-search').value.trim().toLocaleLowerCase('ja-JP');
      const items = activities().filter(activity => `${activity.name} ${shortNames[activity.id] || ''}`.toLocaleLowerCase('ja-JP').includes(search));
      $('#add-list').innerHTML = items.length ? items.map(activity => activityCard(activity,$('#add-day').value)).join('') : '<p class="list-empty">候補がありません。「自分たちの予定」で追加できます。</p>';
    };
    $('#add-search').addEventListener('input',render);
    $('#add-day').addEventListener('change',render);
    $('#add-list').addEventListener('click',event => {
      const button = event.target.closest('[data-pick]');
      if (!button) return;
      addEntry(button.dataset.pick,$('#add-day').value);
      render();
      $('#add-status').textContent = title(getActivity(button.dataset.pick)) + 'を追加しました';
      $(`[data-activity="${CSS.escape(button.dataset.pick)}"]`,$('#add-list'))?.focus({preventScroll:true});
    });
    render();
  }
  function showActivity(id) {
    const activity = getActivity(id);
    if (!activity) return;
    const addContext = $('#add-day') ? {day:$('#add-day').value,search:$('#add-search').value} : null;
    openDialog(title(activity), `<p class="dialog-sub">${escapeHTML(activity.group)}</p><p>${escapeHTML(activity.meta)}</p>${activity.note ? `<p class="dialog-note">${escapeHTML(activity.note.replace(/^⚠\s*/,''))}</p>` : ''}${activity.url ? `<a class="text-button" href="${escapeHTML(activity.url)}" target="_blank" rel="noopener noreferrer">公式の開催情報${icon('arrow-up-right')}</a>` : ''}<label class="dialog-field" style="margin-top:20px"><span>旅程に入れる日</span><select id="activity-day">${dayOptions(addContext?.day || state.day)}</select></label><p class="dialog-note" id="activity-warning" hidden></p><div class="dialog-actions">${addContext ? '<button class="button secondary" id="activity-back">候補に戻る</button>' : ''}${['rigi','rigi-walk','pilatus','titlis'].includes(id) ? '<button class="button secondary" data-reference="mountains">山の行き方</button>' : ''}<button class="button" id="activity-add">${icon('plus')}この日に追加</button></div>`);
    const update = () => {
      const warning = conflict(activity,$('#activity-day').value);
      $('#activity-warning').textContent = warning;
      $('#activity-warning').hidden = !warning;
      const added = state.plan[$('#activity-day').value].some(entry => entry.id === id);
      $('#activity-add').disabled = added;
      $('#activity-add').innerHTML = icon(added ? 'check' : 'plus') + (added ? '追加済み' : 'この日に追加');
    };
    $('#activity-back')?.addEventListener('click',() => openAdd(addContext.day,addContext.search));
    $('#activity-day').addEventListener('change',update);
    $('#activity-add').addEventListener('click',() => { addEntry(id,$('#activity-day').value); update(); });
    update();
  }
  function openCustom() {
    const selected = $('#add-day')?.value || $('#activity-day')?.value || state.day;
    openDialog('自分たちの予定', `<form id="custom-form"><label class="dialog-field"><span>何をする？</span><input id="custom-name" name="name" maxlength="80" required placeholder="例：パンを買って、おうちで朝ごはん" autocomplete="off"></label><div class="field-grid"><label class="dialog-field"><span>日付</span><select id="custom-day">${dayOptions(selected)}</select></label><label class="dialog-field"><span>時間（任意）</span><input id="custom-time" type="time" aria-label="予定の時間"></label></div><label class="dialog-field"><span>種類</span><select id="custom-icon"><option value="bookmark">メモ</option><option value="coffee">カフェ</option><option value="utensils">食事</option><option value="train-front">移動</option><option value="mountain">山</option><option value="shopping-bag">買い物</option><option value="house">おうち</option></select></label><label class="dialog-field"><span>ひとこと（任意）</span><textarea id="custom-note" maxlength="160" placeholder="待ち合わせや、気になること"></textarea></label><div class="dialog-actions"><button type="submit" class="button">${icon('plus')}旅程に追加</button></div></form>`);
    $('#custom-name').focus({preventScroll:true});
    $('#custom-form').addEventListener('submit',event => {
      event.preventDefault();
      const name = $('#custom-name').value.trim();
      if (!name) { $('#custom-name').focus(); return; }
      const id = 'custom-' + crypto.randomUUID();
      const day = $('#custom-day').value;
      const time = $('#custom-time').value;
      const note = $('#custom-note').value.trim();
      state.custom.push({id,name,meta:'自分たちの予定',group:'自分たちの予定',icon:$('#custom-icon').value});
      addEntry(id,day,time,note);
      changeDay(day);
      closeDialog();
      showView('itinerary');
      $('#planner-heading').scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  function editEntry(index) {
    const sourceDay = state.day;
    const entry = state.plan[sourceDay][index];
    if (!entry) return;
    const activity = getActivity(entry.id);
    const warning = conflict(activity,sourceDay);
    openDialog(title(activity), `<p class="dialog-sub">${escapeHTML(activity.meta)}</p>${warning ? `<p class="dialog-note">${escapeHTML(warning)}</p>` : ''}<form id="edit-form"><div class="field-grid"><label class="dialog-field"><span>日付</span><select id="edit-day">${dayOptions(sourceDay)}</select></label><label class="dialog-field"><span>時間（任意）</span><input type="time" id="edit-time" value="${escapeHTML(entry.time)}"></label></div><label class="dialog-field"><span>ひとこと</span><textarea id="edit-note" maxlength="160">${escapeHTML(entry.note)}</textarea></label><div class="edit-order"><button type="button" class="button" id="move-up"${index === 0 ? ' disabled' : ''}>${icon('arrow-up')}前へ</button><button type="button" class="button" id="move-down"${index === state.plan[sourceDay].length-1 ? ' disabled' : ''}>${icon('arrow-down')}後ろへ</button></div><p class="dialog-error" id="edit-error" role="alert"></p><div class="dialog-actions"><button type="button" class="button danger" id="delete-entry">${icon('trash-2')}外す</button><button type="submit" class="button">${icon('check')}保存</button></div></form>`);
    function saveEdits() {
      const targetDay = $('#edit-day').value;
      if (targetDay !== sourceDay && state.plan[targetDay].some(item => item.id === entry.id)) { $('#edit-error').textContent = '移動先の日に、同じ予定が入っています。別の日を選んでください。'; return false; }
      entry.time = $('#edit-time').value;
      entry.note = $('#edit-note').value.trim();
      if (targetDay !== sourceDay) { state.plan[sourceDay].splice(index,1); state.plan[targetDay].push(entry); state.day = targetDay; }
      return true;
    }
    $('#edit-form').addEventListener('submit',event => { event.preventDefault(); if (!saveEdits()) return; commitPlan(); closeDialog(); toast('予定を保存しました'); });
    for (const [selector,direction] of [['#move-up',-1],['#move-down',1]]) $(selector).addEventListener('click',() => {
      if ($('#edit-day').value !== sourceDay) { $('#edit-error').textContent = '日付を変えたときは「保存」で移動してください。'; return; }
      if (!saveEdits()) return;
      const list = state.plan[sourceDay];
      [list[index],list[index+direction]] = [list[index+direction],list[index]];
      commitPlan();
      closeDialog();
      toast('順番を変えました');
      $(`[data-edit="${index+direction}"]`)?.focus();
    });
    $('#delete-entry').addEventListener('click',() => {
      const before = clone(state.plan);
      state.plan[sourceDay].splice(index,1);
      commitPlan();
      closeDialog();
      toast('旅程から外しました',() => { state.plan = before; commitPlan(); });
    });
  }
  function planText() {
    const lines = ['【ふたりの旅程】','2026/12/21〜27｜Vineyard 71'];
    for (const day of D.days) {
      lines.push('',label(day));
      if (!state.plan[day.id].length) lines.push('・未定');
      for (const entry of state.plan[day.id]) {
        lines.push('・' + (entry.time ? entry.time + ' ' : '') + getActivity(entry.id).name);
        if (entry.note) lines.push('  メモ：' + entry.note.replace(/\n/g,' ／ '));
      }
    }
    return lines.join('\n');
  }
  function prepText() {
    const lines = ['【旅行準備チェックリスト】'];
    for (const group of D.prep) for (const item of group.items) lines.push((state.prep[item.id] ? '☑ ' : '☐ ') + item.name);
    return lines.join('\n');
  }
  function share(kind) {
    const text = kind === 'plan' ? planText() : prepText();
    openDialog(kind === 'plan' ? 'ふたりに旅程を共有' : '準備の進み具合を共有', `<p class="dialog-sub">このあと掲示板で「投稿する」を押すと共有されます。</p><div class="share-preview">${escapeHTML(text)}</div><p class="dialog-error" id="share-error" role="alert"></p><div class="dialog-actions"><button class="button secondary" id="share-copy">${icon('copy')}コピー</button><button class="button" id="prepare-share">${icon('messages-square')}掲示板に下書き</button></div>`);
    $('#share-copy').addEventListener('click',() => copyText(text));
    $('#prepare-share').addEventListener('click',() => {
      if (text.length > 2000) { $('#share-error').textContent = '共有文が2,000文字を超えています。予定やひとことを短くしてください。コピーは使えます。'; return; }
      const composer = $('#msg-body');
      if (composer.value.trim() && composer.value.trim() !== text.trim()) {
        openDialog('書きかけのメッセージがあります', '<p>掲示板の下書きを残して、旅程を末尾に追加できます。</p><p class="dialog-error" id="append-error" role="alert"></p><div class="dialog-actions"><button class="button secondary" data-action="close-dialog">戻る</button><button class="button" id="append-share">末尾に追加する</button></div>');
        $('#append-share').addEventListener('click',() => {
          const combined = composer.value + '\n\n' + text;
          if (combined.length > 2000) { $('#append-error').textContent = '下書きと合わせて2,000文字を超えています。先に掲示板の文章を投稿してください。'; return; }
          composer.value = combined;
          finish();
        });
      } else { composer.value = text; finish(); }
      function finish() {
        composer.dispatchEvent(new Event('input',{bubbles:true}));
        closeDialog();
        showView('board');
        $('#board-form').scrollIntoView({block:'center',behavior:'instant'});
        composer.focus({preventScroll:true});
        toast('下書きを入れました。「投稿する」で共有できます');
      }
    });
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast('コピーしました'); }
    catch {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('aria-label','コピーする旅程');
      field.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
      ($('#trip-dialog').open ? $('#dialog-content') : document.body).append(field);
      field.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* Present a selectable copy on failure. */ }
      field.remove();
      if (copied) toast('コピーしました');
      else openDialog('テキストを選んでコピー',`<label class="dialog-field"><span>コピーする内容</span><textarea rows="12" readonly>${escapeHTML(text)}</textarea></label>`);
    }
  }
  function openOverview() {
    openDialog('7日間、ひとめぐり。', `<div class="overview-list">${D.days.map(day => `<article class="overview-day"><h3>${label(day)}<button data-overview-day="${day.id}">この日を開く ${icon('arrow-up-right')}</button></h3><p>${state.plan[day.id].length ? state.plan[day.id].map(entry => `${entry.time ? escapeHTML(entry.time) + ' ' : ''}${escapeHTML(title(getActivity(entry.id)))}`).join(' → ') : 'まだ未定。'}</p></article>`).join('')}</div><div class="dialog-actions">${sharedPlanSnapshot && state.dirtyPlan ? '<button class="button secondary" data-action="restore-shared">共有版を開く</button>' : ''}<button class="button secondary" data-action="print">${icon('printer')}印刷・PDF</button><button class="button secondary" data-action="preset">${icon('notebook-pen')}おすすめを下書きに</button></div>`);
  }
  function usePreset() {
    openDialog('おすすめから、旅程をつくる', '<p>今の旅程を、おすすめのたたき台に入れ替えます。共有版は投稿するまで変わりません。</p><p class="dialog-note">12/22はリギ山の案。天候と、行きたい国を見ながら調整してね。</p><div class="dialog-actions"><button class="button secondary" data-action="close-dialog">戻る</button><button class="button" id="use-preset">たたき台を入れる</button></div>');
    $('#use-preset').addEventListener('click',() => {
      const before = clone(state.plan);
      state.plan = Object.fromEntries(D.days.map(day => [day.id,(D.preset[day.id] || []).map(id => ({id,time:'',note:''}))]));
      commitPlan();
      closeDialog();
      toast('おすすめを下書きにしました',() => { state.plan = before; commitPlan(); });
    });
  }
  function showPrepInfo(id) {
    const item = D.prep.flatMap(group => group.items).find(item => item.id === id);
    if (!item) return;
    openDialog(PREP_TITLES[id] || item.name, `<p>${escapeHTML(item.note || item.name)}</p>${['dinner25','dinner25tel','dinner26'].includes(id) ? '<p class="dialog-sub" style="margin-top:16px">以前の比較メモです。料金・営業日は予約前に確認。</p>' : ''}<div class="dialog-actions"><button class="button" id="prep-info-toggle">${icon(state.prep[id] ? 'undo-2' : 'check')}${state.prep[id] ? '未完了に戻す' : 'できた'}</button></div>`);
    $('#prep-info-toggle').addEventListener('click',() => { state.prep[id] = !state.prep[id]; state.dirtyPrep = true; persist(); renderPrep(); closeDialog(); toast(state.prep[id] ? 'ひとつ、準備できました' : '未完了に戻しました'); });
  }
  function flightTicket(direction, legs, transfer) {
    return `<article class="flight-ticket"><h3>${icon('plane')}${direction}</h3>${legs.map((leg,index) => `${index ? `<div class="flight-transfer">${icon('clock')}${transfer}</div>` : ''}<div class="flight-ref"><span>${leg.date} · ${leg.flight}</span><span>現地時刻</span></div><div class="flight-leg"><div class="flight-airport">${leg.from}<span>${leg.fromName}</span><div class="flight-time">${leg.dep}</div></div>${icon('arrow-right')}<div class="flight-airport">${leg.to}<span>${leg.toName}</span><div class="flight-time">${leg.arr}</div></div></div>`).join('')}</article>`;
  }
  function showReference(kind) {
    const names = {flights:'予約チケット',stay:'今回のおうち',shops:'おうちの近くのお店',holidays:'クリスマスのメモ',mountains:'山の行き方'};
    if (kind === 'flights') {
      const outbound = [{date:'12/21（月）',flight:'QR813',from:'HND',fromName:'東京・羽田',dep:'00:25',to:'DOH',toName:'ドーハ',arr:'07:05'},{date:'12/21（月）',flight:'QR095',from:'DOH',fromName:'ドーハ',dep:'09:10',to:'ZRH',toName:'チューリッヒ',arr:'13:50'}];
      const inbound = [{date:'12/27（日）',flight:'QR096',from:'ZRH',fromName:'チューリッヒ',dep:'15:15',to:'DOH',toName:'ドーハ',arr:'23:10'},{date:'12/28（月）',flight:'QR812',from:'DOH',fromName:'ドーハ',dep:'07:25',to:'HND',toName:'東京・羽田',arr:'22:55'}];
      openDialog(names[kind], `<p class="dialog-sub">カタール航空・HIS手配 ／ 12/4の最終旅程</p>${flightTicket('行き',outbound,'ドーハで乗り継ぎ 2時間05分')}${flightTicket('帰り',inbound,'ドーハで一晩 · 翌朝へ 8時間15分')}<p class="dialog-note">集合：12/20（日）22:25 ／ 羽田 第3ターミナル<br>帰国日：12/27 11:00までにチェックアウト、13時頃に宿を出発。</p><p class="tiny">航空券・宿はカード1で支払い済み。宿は6泊・2名 ¥165,852。</p>`);
      return;
    }
    if (!window.TRIP_REFERENCES[kind]) return;
    openDialog(names[kind], `${kind === 'holidays' || kind === 'mountains' || kind === 'shops' ? '<p class="dialog-sub">以前の旅メモ。営業・料金・運行は出発前に公式サイトで確認。</p>' : ''}<div class="reference-body">${window.TRIP_REFERENCES[kind]}</div>`,true);
  }
  function showDayInfo() {
    const day = D.days.find(day => day.id === state.day);
    const dinner = day.id === '1224' ? getActivity('echo-xmas') : null;
    const dinnerDetails = dinner ? `<p><strong>${escapeHTML(dinner.name)}</strong><br>${escapeHTML(dinner.meta)}</p><p>${escapeHTML(dinner.note)}</p><p><a class="text-button" href="${escapeHTML(dinner.url)}" target="_blank" rel="noopener noreferrer">公式メニュー・予約</a></p>` : '';
    openDialog(label(day) + 'のメモ', `<p>${escapeHTML(day.note.replace(/🎄\s*/g,''))}</p>${dinnerDetails}<p class="dialog-sub" style="margin-top:16px">既存の営業メモは11/22時点。出発前に公式情報を確認。</p><div class="dialog-actions"><button class="button secondary" data-reference="holidays">クリスマスの詳細</button></div>`);
  }
  function renderPrint() {
    $('#print-itinerary').innerHTML = `<h1>スイスへ、ふたりで。</h1><p>2026/12/21〜27 · Vineyard 71 · ${state.dirtyPlan ? 'この端末の下書き' : state.planSource === 'shared' ? '掲示板の共有版' : '旅程作成中'}<br>羽田：12/21 00:25発 ／ チューリッヒ：12/21 13:50着<br>チューリッヒ：12/27 15:15発 ／ 羽田：12/28 22:55着<br>宿：Weinbergstrasse 68, 8006 Zürich · 入室15:00〜／退室11:00まで</p>${D.days.map(day => `<article class="print-day"><h2>${label(day)}${day.holiday ? '・祝日' : ''}</h2>${state.plan[day.id].length ? `<ol>${state.plan[day.id].map(entry => `<li>${escapeHTML(entry.time)} ${escapeHTML(getActivity(entry.id).name)}${entry.note ? '<br>' + escapeHTML(entry.note) : ''}${conflict(getActivity(entry.id),day.id) ? '<br>※ ' + escapeHTML(conflict(getActivity(entry.id),day.id)) : ''}</li>`).join('')}</ol>` : '<p>未定</p>'}</article>`).join('')}`;
  }
  function parseSharedPlan(body) {
    if (!body.includes('【ふたりの旅程】') && !/12\/2[1-7][^\n]*[：:]/.test(body)) return null;
    const plan = blankPlan();
    const custom = [];
    const daysFound = new Set();
    let currentDay = null;
    let lastEntry = null;
    const lookup = name => {
      let activity = activities().find(item => item.name === name || title(item) === name);
      if (!activity) activity = custom.find(item => item.name === name);
      if (!activity) {
        let hash = 0;
        for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
        activity = {id:'custom-shared-' + (hash >>> 0).toString(36),name:name.slice(0,80),group:'自分たちの予定',meta:'共有された予定',icon:'bookmark'};
        custom.push(activity);
      }
      return activity;
    };
    function addLine(text) {
      const match = text.match(/^(?:(\d{2}:\d{2})\s+)?(.+)$/);
      if (!match || !currentDay || match[2].trim() === '未定') { lastEntry = null; return; }
      const activity = lookup(match[2].trim());
      if (plan[currentDay].some(entry => entry.id === activity.id)) return;
      lastEntry = {id:activity.id,time:match[1] || '',note:''};
      plan[currentDay].push(lastEntry);
    }
    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim();
      const match = line.match(/^12\/(2[1-7])(?:（[月火水木金土日]）|\([月火水木金土日]\))?(?:\s*[：:](.*))?$/);
      if (match) {
        currentDay = '12' + match[1];
        daysFound.add(currentDay);
        lastEntry = null;
        if (match[2]) match[2].split(' → ').forEach(addLine);
      } else if (currentDay && /^[・•]/.test(line)) addLine(line.slice(1).trim());
      else if (currentDay && lastEntry && /^メモ[：:]/.test(line)) lastEntry.note = line.replace(/^メモ[：:]\s*/,'').slice(0,160);
    }
    return daysFound.size === 7 ? {plan,custom} : null;
  }
  function parseSharedPrep(body) {
    if (!body.includes('【旅行準備チェックリスト】')) return null;
    const result = {};
    for (const line of body.split('\n')) {
      const match = line.trim().match(/^([☑☐])\s+(.+)$/);
      if (!match) continue;
      const item = D.prep.flatMap(group => group.items).find(item => item.name === match[2]);
      if (item) result[item.id] = match[1] === '☑';
    }
    return Object.keys(result).length === Object.keys(defaultPrep()).length ? result : null;
  }
  function mergeCustom(custom) { for (const activity of custom) if (!getActivity(activity.id)) state.custom.push(activity); }
  function acceptPlan(incoming) {
    receivedSharedPlan = true;
    mergeCustom(incoming.custom);
    state.plan = clone(incoming.plan);
    state.planSource = 'shared';
    state.dirtyPlan = false;
    state.basePlan = incoming.signature;
    pendingPlan = null;
    $('#plan-update').hidden = true;
    persist();
    renderPlanner();
  }
  function acceptPrep(incoming) {
    receivedSharedPrep = true;
    state.prep = clone(incoming.prep);
    state.prepSource = 'shared';
    state.dirtyPrep = false;
    state.basePrep = incoming.signature;
    pendingPrep = null;
    $('#prep-update').hidden = true;
    persist();
    renderPrep();
  }
  function readSharedBoard() {
    const messages = $$('#msg-list .msg');
    let latestPlan;
    let latestPrep;
    for (const message of messages) {
      const body = $('.msg-body',message)?.textContent || '';
      const signature = ($('.msg-time',message)?.textContent || '') + '\n' + body;
      const parsedPlan = parseSharedPlan(body);
      const parsedPrep = parseSharedPrep(body);
      if (parsedPlan) latestPlan = {...parsedPlan,signature,body};
      if (parsedPrep) latestPrep = {prep:parsedPrep,signature,body};
    }
    if (latestPlan && latestPlan.signature !== lastPlanSignature) {
      sharedPlanSnapshot = latestPlan;
      lastPlanSignature = latestPlan.signature;
      const same = JSON.stringify(latestPlan.plan) === JSON.stringify(state.plan);
      if (!state.dirtyPlan || same || latestPlan.body.trim() === planText().trim()) acceptPlan(latestPlan);
      else if (latestPlan.signature !== state.basePlan) { pendingPlan = latestPlan; $('#plan-update').hidden = false; }
    }
    if (latestPrep && latestPrep.signature !== lastPrepSignature) {
      lastPrepSignature = latestPrep.signature;
      const same = JSON.stringify(latestPrep.prep) === JSON.stringify(state.prep);
      if (!state.dirtyPrep || same) acceptPrep(latestPrep);
      else if (latestPrep.signature !== state.basePrep) { pendingPrep = latestPrep; $('#prep-update').hidden = false; }
    }
  }
  function loadMap() {
    if (map) { requestAnimationFrame(() => map.invalidateSize()); return; }
    if (mapLoading) return;
    mapLoading = true;
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.append(css);
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onerror = () => { mapLoading = false; $('#map-fallback').firstElementChild.textContent = '地図を読み込めません。Googleマップで開けます。'; };
    script.onload = () => {
      if (!window.L) return;
      map = window.L.map('map',{scrollWheelZoom:false});
      const tile = window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
      tile.once('load',() => { $('#map-fallback').hidden = true; });
      tile.on('tileerror',() => { $('#map-fallback').hidden = false; $('#map-fallback').firstElementChild.textContent = '地図の画像を読み込めません。Googleマップで開けます。'; });
      const pins = [
        [47.38272,8.54385,'Vineyard 71','おうち · Weinbergstrasse 68','H'],
        [47.37820,8.54030,'チューリッヒ中央駅','ShopVille','S'],
        [47.38606,8.54869,'Migros Rigiplatz','スーパー',''],
        [47.38406,8.54805,'Coop Rigiplatz','スーパー',''],
        [47.38459,8.54270,'Bäckerei Stocker','ベーカリー',''],
        [47.38300,8.54358,"Klara’s kitchen",'おうちと同じ建物',''],
        [47.37998,8.54327,'Zentral Thai','レストラン',''],
        [47.37918,8.54446,'Kleine Freiheit','カフェ','']
      ];
      for (const [lat,lon,name,note,initial] of pins) {
        const mark = window.L.divIcon({className:'notebook-map-pin',html:`<span style="background:${initial === 'H' ? '#174c37' : '#faf9f5'};color:${initial === 'H' ? '#fff' : '#174c37'};border:2px solid #174c37;border-radius:50%;width:28px;height:28px;display:grid;place-items:center;font:600 12px system-ui">${initial || '·'}</span>`,iconSize:[28,28],iconAnchor:[14,14]});
        window.L.marker([lat,lon],{icon:mark,title:name,alt:name}).addTo(map).bindPopup(`<b>${name}</b><br>${note}`);
      }
      map.fitBounds(window.L.latLngBounds(pins.map(pin => [pin[0],pin[1]])),{padding:[28,28]});
      mapLoading = false;
    };
    document.head.append(script);
  }

  document.addEventListener('click',event => {
    const target = event.target.closest('button, a');
    if (!target) return;
    if (target.dataset.view) {
      showView(target.dataset.view);
      if (target.dataset.view === 'itinerary' && target.closest('.trip-nav')) $('#planner-heading').scrollIntoView({block:'start',behavior:'instant'});
      return;
    }
    if (target.dataset.day) { changeDay(target.dataset.day); return; }
    if (target.dataset.reference) { showReference(target.dataset.reference); return; }
    if (target.dataset.activity) { showActivity(target.dataset.activity); return; }
    if (target.dataset.addActivity) { showActivity(target.dataset.addActivity); return; }
    if (target.dataset.edit != null) { editEntry(Number(target.dataset.edit)); return; }
    if (target.dataset.favorite) { toggleFavorite(target.dataset.favorite); return; }
    if (target.dataset.prepInfo) { showPrepInfo(target.dataset.prepInfo); return; }
    if (target.dataset.filter) { ideaFilter = target.dataset.filter; renderIdeas(); return; }
    if (target.dataset.overviewDay) { changeDay(target.dataset.overviewDay); closeDialog(); showView('itinerary'); $('#planner-heading').scrollIntoView({block:'start',behavior:'instant'}); return; }
    const action = target.dataset.action;
    if (action === 'add') openAdd();
    if (action === 'custom') openCustom();
    if (action === 'overview') openOverview();
    if (action === 'day-info') showDayInfo();
    if (action === 'copy-plan') copyText(planText());
    if (action === 'share-plan') share('plan');
    if (action === 'share-prep') share('prep');
    if (action === 'preset') usePreset();
    if (action === 'restore-shared' && sharedPlanSnapshot) {
      const before = clone(state.plan);
      acceptPlan(sharedPlanSnapshot);
      closeDialog();
      toast('共有版を開きました',() => { state.plan = before; commitPlan(); });
    }
    if (action === 'close-dialog') closeDialog();
    if (action === 'print') { closeDialog(); renderPrint(); window.print(); }
    if (action === 'credits') openDialog('このしおりの素材', '<p>アイコン：Lucide 1.87.0（ISC / 一部Feather由来のMIT）。</p><p class="dialog-sub">写真は、もとの共有ページに掲載されていたものを引き継いでいます。</p><a class="text-button" href="assets/icons/LICENSE" target="_blank" rel="noopener">アイコンのライセンス</a><a class="text-button" href="https://lucide.dev/license" target="_blank" rel="noopener noreferrer">公式の利用条件</a>');
  });
  $('#day-tabs').addEventListener('keydown',event => {
    const currentIndex = D.days.findIndex(day => day.id === state.day);
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % 7;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex + 6) % 7;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = 6;
    if (nextIndex != null) { event.preventDefault(); changeDay(D.days[nextIndex].id); $('#tab-' + state.day).focus(); }
  });
  $('#prep-groups').addEventListener('change',event => {
    const id = event.target.dataset.check;
    if (!id) return;
    state.prep[id] = event.target.checked;
    state.dirtyPrep = true;
    persist();
    renderPrep();
    $(`[data-check="${id}"]`).focus({preventScroll:true});
  });
  $('#idea-search').addEventListener('input',renderIdeas);
  $('#more-ideas').addEventListener('click',() => {
    const firstNew = $$('#activity-grid .activity-card').length;
    showAllIdeas = true;
    renderIdeas();
    $$('#activity-grid .activity-info-button')[firstNew]?.focus();
  });
  $('#dialog-close').addEventListener('click',closeDialog);
  $('#trip-dialog').addEventListener('close',() => {
    if (!restoreFocus(dialogReturnFocus) && typeof dialogReturnFocus === 'string' && dialogReturnFocus.startsWith('[data-entry-id=')) $('[data-action="add"]').focus({preventScroll:true});
  });
  $('#trip-dialog').addEventListener('click',event => { if (event.target === $('#trip-dialog') && event.offsetX >= 0 && event.offsetY >= 0) { const rect = $('#trip-dialog').getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog(); } });
  $('#load-shared-plan').addEventListener('click',() => {
    if (!pendingPlan) return;
    const before = clone(state.plan);
    acceptPlan(pendingPlan);
    toast('共有版を開きました',() => { state.plan = before; commitPlan(); });
  });
  $('#load-shared-prep').addEventListener('click',() => {
    if (!pendingPrep) return;
    const before = clone(state.prep);
    acceptPrep(pendingPrep);
    toast('共有された進み具合を開きました',() => { state.prep = before; state.dirtyPrep = true; persist(); renderPrep(); });
  });
  $('#schedule-list').addEventListener('dragstart',event => {
    const handle = event.target.closest('[data-drag]');
    if (!handle) return;
    dragEntry = Number(handle.dataset.drag);
    event.dataTransfer.setData('text/plain',String(dragEntry));
    event.dataTransfer.effectAllowed = 'move';
    handle.closest('.schedule-item').classList.add('is-dragging');
  });
  $('#schedule-list').addEventListener('dragover',event => {
    const item = event.target.closest('[data-entry]');
    if (!item || dragEntry == null) return;
    event.preventDefault();
    $$('.drag-over').forEach(element => element.classList.remove('drag-over'));
    item.classList.add('drag-over');
  });
  $('#schedule-list').addEventListener('drop',event => {
    const item = event.target.closest('[data-entry]');
    if (!item || dragEntry == null) return;
    event.preventDefault();
    const target = Number(item.dataset.entry);
    const list = state.plan[state.day];
    const [entry] = list.splice(dragEntry,1);
    list.splice(target,0,entry);
    dragEntry = null;
    commitPlan();
    toast('順番を変えました');
  });
  $('#schedule-list').addEventListener('dragend',() => { dragEntry = null; $$('.is-dragging,.drag-over').forEach(element => element.classList.remove('is-dragging','drag-over')); });
  window.addEventListener('hashchange',route);
  window.addEventListener('popstate',route);
  window.addEventListener('beforeprint',renderPrint);
  window.addEventListener('storage',event => {
    if (event.key !== KEY || !event.newValue) return;
    toast('別のタブで下書きが更新されました。更新ボタンで読み直せます');
  });
  new MutationObserver(readSharedBoard).observe($('#msg-list'),{childList:true});
  hydrate();
  renderPlanner();
  renderPrep();
  renderIdeas();
  route();
  $('#storage-warning').hidden = storageOK;
})();
