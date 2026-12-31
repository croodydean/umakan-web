/* Options on a dish (choices and extras), shared by the shop page and UMakan Ops.
   Saved in menu_items.options; the database checks the same rules (_valid_options).

   The form being typed is a list of { name, type, choices: [{ name, price }] } with prices as text.
   The page keeps it in its sheet state, so a live refresh never clears it. */
const MenuOptions = (() => {
  const MAX_GROUPS = 3, MAX_CHOICES = 8, MAX_NAME = 30, MAX_PRICE = 50;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tidy = s => String(s ?? '').trim().replace(/\s+/g, ' ');
  const blank = () => ({ name: '', price: '' });

  const toForm = options => (options || []).map(g => ({ name: g.name, type: g.type,
    choices: g.choices.map(c => ({ name: c.name, price: Number(c.price) ? Number(c.price).toFixed(2) : '' })) }));

  // { options } ready to save, or { error } in words.
  function fromForm(form) {
    const options = [], groups = new Set();
    for (const g of form) {
      const name = tidy(g.name), rows = g.choices.map(c => ({ name: tidy(c.name), price: tidy(c.price) })).filter(c => c.name || c.price);
      if (!name && !rows.length) continue;
      if (!name) return { error: 'Give each group a name, e.g. Spice or Extras.' };
      if (name.length > MAX_NAME) return { error: `“${name}” is too long. Use up to ${MAX_NAME} letters.` };
      if (groups.has(name.toLowerCase())) return { error: `“${name}” is there twice. Give each group its own name.` };
      groups.add(name.toLowerCase());
      const first = g.choices[0];
      if (g.type === 'one' && rows.length && !tidy(first.name) && !tidy(first.price))
        return { error: `${name}: fill in the first choice. It’s the free one buyers get unless they pick another.` };
      const choices = [], seen = new Set();
      for (const [i, c] of rows.entries()) {
        if (!c.name) return { error: `${name}: give the choice at RM${c.price} a name.` };
        if (c.name.length > MAX_NAME) return { error: `${name}: “${c.name}” is too long. Use up to ${MAX_NAME} letters.` };
        if (seen.has(c.name.toLowerCase())) return { error: `${name}: “${c.name}” is there twice.` };
        seen.add(c.name.toLowerCase());
        const free = g.type === 'one' && i === 0;   // the first of a pick-one group is the free default
        if (!free && c.price && !(/^\d+(\.\d{1,2})?$/.test(c.price) && Number(c.price) <= MAX_PRICE))
          return { error: `${name}: the price of “${c.name}” must be between RM0.00 and RM50.00.` };
        choices.push({ name: c.name, price: free ? 0 : Number(c.price || 0) });
      }
      if (g.type === 'one' && choices.length < 2) return { error: `${name}: add at least 2 choices for buyers to pick from.` };
      if (!choices.length) return { error: `${name}: add at least one choice.` };
      options.push({ name, type: g.type, choices });
    }
    return { options };
  }

  function edit(form, action, g, c, value) {
    const group = form[g];
    if (action === 'addGroup' && form.length < MAX_GROUPS) form.push({ name: '', type: 'one', choices: [blank(), blank()] });
    if (action === 'removeGroup') form.splice(g, 1);
    if (action === 'addChoice' && group.choices.length < MAX_CHOICES) group.choices.push(blank());
    if (action === 'removeChoice') group.choices.splice(c, 1);
    if (action === 'groupName') group.name = value;
    if (action === 'type') group.type = value;
    if (action === 'choiceName') group.choices[c].name = value;
    if (action === 'price') group.choices[c].price = value;
  }

  const summary = options => (options || []).map(g => g.name).join(', ');

  const editor = form => `<div class="opts">${form.map((g, i) => {
    const label = esc(tidy(g.name) || 'group ' + (i + 1));
    return `<fieldset><div class="opt-row">
        <div class="input"><input id="f-opt-g-${i}" data-opt="groupName" data-g="${i}" maxlength="${MAX_NAME}" placeholder="${g.type === 'one' ? 'e.g. Spice' : 'e.g. Extras'}" value="${esc(g.name)}" aria-label="Name of group ${i + 1}" style="font-weight:700"></div>
        <button class="iconbtn del" type="button" data-opt="removeGroup" data-g="${i}" aria-label="Remove ${label}">×</button></div>
      <div class="input"><select id="f-opt-t-${i}" data-opt="type" data-g="${i}" aria-label="How buyers choose in ${label}">
        <option value="one"${g.type === 'one' ? ' selected' : ''}>Buyers pick one</option><option value="any"${g.type === 'any' ? ' selected' : ''}>Buyers add any they like</option></select></div>
      ${g.choices.map((c, j) => `<div class="opt-row">
        <div class="input"><input id="f-opt-c-${i}-${j}" data-opt="choiceName" data-g="${i}" data-c="${j}" maxlength="${MAX_NAME}" placeholder="Choice ${j + 1}" value="${esc(c.name)}" aria-label="Choice ${j + 1} in ${label}"></div>
        ${g.type === 'one' && j === 0 ? '<span class="small muted opt-free">Free, already picked</span>'
          : `<label class="input opt-price"><span class="small muted">+RM</span><input id="f-opt-p-${i}-${j}" data-opt="price" data-g="${i}" data-c="${j}" class="num" inputmode="decimal" placeholder="0.00" value="${esc(c.price)}" aria-label="Extra price of choice ${j + 1} in ${label}"></label>`}
        <button class="iconbtn del" type="button" data-opt="removeChoice" data-g="${i}" data-c="${j}" aria-label="Remove choice ${j + 1} from ${label}">×</button></div>`).join('')}
      ${g.choices.length < MAX_CHOICES ? `<button class="opt-add" type="button" data-opt="addChoice" data-g="${i}">+ Add a choice</button>` : ''}</fieldset>`; }).join('')}
    ${form.length < MAX_GROUPS ? '<button class="opt-add" type="button" data-opt="addGroup">+ Add a group</button>' : ''}</div>`;

  // The whole sheet: s is { kind: 'options', id, form, err }.
  const sheet = (s, dish) => `<div class="sheet-bg"><form class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t" data-form="options" data-stop="1" novalidate>
    <h2 id="sh-t">Options for ${esc(dish)}</h2>
    <p class="muted small">For example Spice: Normal or Less spicy. Extra prices are added to the dish’s price, and UMakan’s charge applies to them too.</p>
    ${editor(s.form)}
    ${s.err ? `<p class="err" role="alert">${esc(s.err)}</p>` : ''}
    <button class="btn block" type="submit">Save options</button>
    <button class="btn ghost block" type="button" data-act="closeSheet">Cancel</button></form></div>`;

  // Typing and buttons in the sheet. getForm() is the open form (or null); render() redraws the page.
  function listen(getForm, render) {
    const run = e => {
      const el = e.target.closest?.('[data-opt]'), form = el && getForm();
      if (!form) return;
      const a = el.dataset.opt, button = el.tagName === 'BUTTON';
      if (button !== (e.type === 'click')) return;
      const g = Number(el.dataset.g), c = Number(el.dataset.c);
      if (button) document.activeElement?.blur();   // or render() would put its text back into a row that has moved
      edit(form, a, g, c, el.value);
      if (!button && a !== 'type') return;   // typing: keep the page as it is
      render();
      const focus = a === 'addGroup' ? `f-opt-g-${form.length - 1}` : a === 'addChoice' ? `f-opt-c-${g}-${form[g].choices.length - 1}` : null;
      if (focus) document.getElementById(focus)?.focus();
    };
    document.addEventListener('click', run);
    document.addEventListener('input', run);
    const css = document.createElement('style');
    css.textContent = `.sheet-bg{overflow-y:auto;grid-template-columns:minmax(0,1fr)}.opts{display:flex;flex-direction:column;gap:12px}
      .opts fieldset{border:1px solid var(--line);border-radius:14px;padding:12px;margin:0;min-width:0;display:flex;flex-direction:column;gap:8px}
      .opt-row{display:flex;gap:8px;align-items:center}.opt-row>.input:first-child{flex:1;min-width:0}.opts .input input{min-width:0;width:100%}
      .opt-row>.opt-price,.opt-free{flex:0 0 112px;min-width:0}.opt-free{text-align:center}.opts .iconbtn{flex:none}
      .opt-add{background:none;border:0;padding:10px 4px;font:inherit;font-weight:600;color:var(--navy,inherit);text-align:left;cursor:pointer}
      .item .optline{grid-column:1/-1;justify-self:start;background:none;border:0;padding:4px 0;font:inherit;font-size:14px;font-weight:600;color:var(--navy,inherit);text-align:left;text-decoration:underline;text-underline-offset:3px;cursor:pointer}`;
    document.head.appendChild(css);
  }

  // The button under a dish on the menu page.
  const button = it => `<button class="optline" type="button" data-act="options" data-v="${it.id}" aria-label="Options for ${esc(it.name)}">${it.options?.length ? 'Options: ' + esc(summary(it.options)) : '+ Add options'}</button>`;

  return { toForm, fromForm, edit, summary, editor, sheet, button, listen };
})();
if (typeof module !== 'undefined') module.exports = MenuOptions;
