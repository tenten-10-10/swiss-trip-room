(() => {
  'use strict';
  // Add one record per expense. For foreign payments, leave jpy null until
  // the yen amount is known. A credit is a separate record with negative jpy.
  const entries = [
    {category:'lodging', name:'Airbnb 宿代', payer:'S', jpy:173000},
    {category:'lodging', name:'Vポイント充当', payer:'S', jpy:-56000},
    {category:'airfare', name:'航空券', payer:'S', jpy:327000},
  ];
  const categories = [
    ['lodging','宿泊'], ['airfare','航空券'], ['rail','鉄道・交通'],
    ['food','飲食'], ['activities','観光・入場料'], ['other','その他'],
  ];
  const yen = new Intl.NumberFormat('ja-JP',{style:'currency',currency:'JPY'});
  const amount = value => value < 0 ? '−' + yen.format(-value) : yen.format(value);
  const sum = rows => rows.reduce((total,row) => total + (row.jpy ?? 0),0);
  const el = (tag,copy,cls) => {
    const node = document.createElement(tag);
    if (copy != null) node.textContent = copy;
    if (cls) node.className = cls;
    return node;
  };
  document.querySelector('#expense-total').textContent = amount(sum(entries));
  for (const payer of ['S','H']) {
    document.querySelector('#expense-' + payer.toLowerCase()).textContent = amount(sum(entries.filter(row => row.payer === payer)));
  }
  const pending = entries.filter(row => row.jpy == null);
  if (pending.length) {
    const message = document.querySelector('#expense-pending');
    message.textContent = '円額未確定：' + pending.length + '件（合計には未反映）';
    message.hidden = false;
  }
  const root = document.querySelector('#expense-groups');
  for (const [id,name] of categories) {
    const rows = entries.filter(row => row.category === id);
    const section = el('section',null,'expense-group');
    const header = el('header');
    header.append(el('h2',name),el('span',!rows.length ? '記録なし' : rows.every(row => row.jpy == null) ? '円額未確定' : amount(sum(rows))));
    section.append(header);
    if (rows.length) {
      const list = el('ul');
      for (const row of rows) {
        const item = el('li');
        const description = el('div');
        description.append(el('strong',row.name),el('span',[row.date,row.payer,row.foreign].filter(Boolean).join(' · '),'expense-meta'));
        item.append(description,el('span',row.jpy != null ? amount(row.jpy) : '円額未確定','expense-amount'));
        list.append(item);
      }
      section.append(list);
    }
    root.append(section);
  }
})();
