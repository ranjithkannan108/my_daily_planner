/* ═══════════════════════════════════════════════════
   DAILY PLANNER — PREMIUM EDITION  ·  script.js
   Full CRUD via Java Servlet API + localStorage fallback
   ═══════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── STORAGE KEY ── */
  const STORAGE_KEY = 'dailyPlannerPremium';

  /* ── DEFAULT DATA ── */
  function createDefaultData() {
    return {
      date: todayISO(),
      schedule: {},
      priorities: [],
      appointments: [],
      personal: [],
      office: [],
      'meal-breakfast': [],
      'meal-lunch': [],
      'meal-dinner': [],
      'meal-snacks': [],
      'bal-health': [],
      'bal-family': [],
      'bal-fun': [],
      'bal-spiritual': [],
      water: [false, false, false, false, false, false, false, false],
      notes: [],
      comms: { calls: [], emails: [], texts: [] },
      commActiveTab: 'calls',
      tomorrow: [],
      expenses: [],
      ratings: { productivity: 0, mood: 0, health: 0 },
    };
  }

  /* ── STATE ── */
  let data = createDefaultData();
  let currentCommTab = 'calls';

  /* ── DOM HELPERS ── */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  const headerDate     = $('#header-date');
  const datePicker     = $('#date-picker');
  const btnReset       = $('#btn-reset-day');
  const btnSave        = $('#btn-save');
  const modalOverlay   = $('#modal-overlay');
  const modalTitle     = $('#modal-title');
  const modalBody      = $('#modal-body');
  const modalConfirm   = $('#modal-confirm');
  const modalCancel    = $('#modal-cancel');
  const modalClose     = $('#modal-close');
  const toastContainer = $('#toast-container');

  /* ═══════════════════════════════════════════════════
     UTILITIES
     ═══════════════════════════════════════════════════ */
  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }

  function formatDateDisplay(iso) {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }

  function hourLabel(h) {
    if (h === 0) return '12 AM';
    if (h < 12) return h + ' AM';
    if (h === 12) return '12 PM';
    return (h - 12) + ' PM';
  }

  /* ── TOAST ── */
  function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    toastContainer.appendChild(el);
    setTimeout(() => el.classList.add('fade-out'), 2200);
    setTimeout(() => el.remove(), 2500);
  }  function saveLocal() {
    data.commActiveTab = currentCommTab;
    localStorage.setItem(STORAGE_KEY + '_' + data.date, JSON.stringify(data));
  }


  function loadFromLocal(dateISO) {
    const raw = localStorage.getItem(STORAGE_KEY + '_' + dateISO);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const def = createDefaultData();
        data = { ...def, ...parsed, date: dateISO };
        if (!data.comms) data.comms = def.comms;
        if (!data.ratings) data.ratings = def.ratings;
      } catch { data = createDefaultData(); data.date = dateISO; }
    } else {
      data = createDefaultData();
      data.date = dateISO;
    }
    currentCommTab = data.commActiveTab || 'calls';
  }

  function load(dateISO) {
    loadFromLocal(dateISO);
    currentCommTab = data.commActiveTab || 'calls';
  }

  /* ═══════════════════════════════════════════════════
     MODAL SYSTEM
     ═══════════════════════════════════════════════════ */
  let modalCallback = null;

  function openModal(title, fields, defaults, cb) {
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    fields.forEach(f => {
      const div = document.createElement('div');
      div.className = 'modal-field';
      const label = document.createElement('label');
      label.textContent = f.label;
      div.appendChild(label);

      let input;
      if (f.type === 'textarea') {
        input = document.createElement('textarea');
      } else if (f.type === 'select') {
        input = document.createElement('select');
        (f.options || []).forEach(o => {
          const opt = document.createElement('option');
          opt.value = o.value; opt.textContent = o.text;
          input.appendChild(opt);
        });
      } else {
        input = document.createElement('input');
        input.type = f.type || 'text';
        if (f.placeholder) input.placeholder = f.placeholder;
      }
      input.id = 'modal-input-' + f.key;
      if (defaults && defaults[f.key] !== undefined) input.value = defaults[f.key];
      div.appendChild(input);
      modalBody.appendChild(div);
    });
    modalCallback = cb;
    modalOverlay.classList.remove('hidden');
    const firstInput = $('input, textarea, select', modalBody);
    if (firstInput) setTimeout(() => firstInput.focus(), 100);
  }

  function closeModal() {
    modalOverlay.classList.add('hidden');
    modalCallback = null;
  }

  function confirmModal() {
    const inputs = $$('input, textarea, select', modalBody);
    const values = {};
    inputs.forEach(inp => {
      const key = inp.id.replace('modal-input-', '');
      values[key] = inp.value.trim();
    });
    if (modalCallback) modalCallback(values);
    closeModal();
  }

  modalConfirm.addEventListener('click', confirmModal);
  modalCancel.addEventListener('click', closeModal);
  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !modalOverlay.classList.contains('hidden')) closeModal();
    if (e.key === 'Enter' && !modalOverlay.classList.contains('hidden')) {
      if (document.activeElement && document.activeElement.tagName === 'TEXTAREA') return;
      confirmModal();
    }
  });

  /* ═══════════════════════════════════════════════════
     RENDER: GENERIC TASK LIST
     ═══════════════════════════════════════════════════ */
  function renderTaskList(listId, sectionKey, items, opts = {}) {
    const ul = $(`#${listId}`);
    ul.innerHTML = '';
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'empty-state';
      li.textContent = opts.emptyText || 'No items yet. Click ＋ to add.';
      ul.appendChild(li);
      return;
    }
    items.forEach(item => {
      const li = document.createElement('li');
      if (item.done) li.classList.add('done');

      const textSpan = document.createElement('span');
      textSpan.className = 'task-text';
      textSpan.textContent = item.text || item.name || '';
      if (item.time) {
        const meta = document.createElement('span');
        meta.className = 'task-meta';
        meta.textContent = ` (${item.time})`;
        textSpan.appendChild(meta);
      }
      li.appendChild(textSpan);

      if (opts.tag) {
        const tag = document.createElement('span');
        tag.className = 'task-tag' + (opts.tagClass ? ' ' + opts.tagClass : '');
        tag.textContent = opts.tag;
        li.appendChild(tag);
      }

      const actions = document.createElement('span');
      actions.className = 'task-actions';

      /* Done */
      if (opts.hideDone !== true) {
        const doneBtn = document.createElement('button');
        doneBtn.className = 'task-btn done-btn';
        doneBtn.title = item.done ? 'Undo' : 'Done';
        doneBtn.textContent = item.done ? '↩' : '✓';
        doneBtn.addEventListener('click', () => {
          item.done = !item.done;
          saveLocal();
          renderAll();
          toast(item.done ? 'Marked as done' : 'Unmarked', 'success');
        });
        actions.appendChild(doneBtn);
      }

      /* Edit */
      const editBtn = document.createElement('button');
      editBtn.className = 'task-btn edit-btn';
      editBtn.title = 'Edit';
      editBtn.textContent = '✎';
      editBtn.addEventListener('click', () => {
        const fields = opts.fields || [{ key: 'text', label: 'Text', type: 'text' }];
        const defaults = {};
        fields.forEach(f => { defaults[f.key] = item[f.key] || ''; });
        openModal('Edit Item', fields, defaults, vals => {
          fields.forEach(f => { if (vals[f.key] !== undefined) item[f.key] = vals[f.key]; });
          saveLocal();
          renderAll();
          toast('Updated', 'success');
        });
      });
      actions.appendChild(editBtn);

      /* Delete */
      const delBtn = document.createElement('button');
      delBtn.className = 'task-btn del-btn';
      delBtn.title = 'Delete';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => {
        const arr = getListArray(sectionKey);
        const idx = arr.indexOf(item);
        if (idx > -1) arr.splice(idx, 1);
        saveLocal();
        renderAll();
        toast('Deleted', 'error');
      });
      actions.appendChild(delBtn);

      li.appendChild(actions);
      ul.appendChild(li);
    });
  }

  function getListArray(key) {
    if (key === 'comms') return data.comms[currentCommTab];
    return data[key];
  }

  /* ═══════════════════════════════════════════════════
     ADD BUTTON HANDLERS
     ═══════════════════════════════════════════════════ */
  const SECTION_CONFIG = {
    priorities:       { fields: [{ key: 'text', label: 'Priority', type: 'text', placeholder: 'e.g. Team meeting' }] },
    appointments:     { fields: [{ key: 'text', label: 'Appointment', type: 'text', placeholder: 'e.g. Doctor visit' }, { key: 'time', label: 'Time', type: 'time' }] },
    personal:         { fields: [{ key: 'text', label: 'Task', type: 'text', placeholder: 'e.g. Buy groceries' }] },
    office:           { fields: [{ key: 'text', label: 'Task', type: 'text', placeholder: 'e.g. Submit report' }] },
    'meal-breakfast': { fields: [{ key: 'text', label: 'Meal Item', type: 'text', placeholder: 'e.g. Oatmeal' }] },
    'meal-lunch':     { fields: [{ key: 'text', label: 'Meal Item', type: 'text', placeholder: 'e.g. Rice & dal' }] },
    'meal-dinner':    { fields: [{ key: 'text', label: 'Meal Item', type: 'text', placeholder: 'e.g. Pasta' }] },
    'meal-snacks':    { fields: [{ key: 'text', label: 'Snack', type: 'text', placeholder: 'e.g. Fruit bowl' }] },
    'bal-health':     { fields: [{ key: 'text', label: 'Activity', type: 'text', placeholder: 'e.g. 30 min jog' }] },
    'bal-family':     { fields: [{ key: 'text', label: 'Activity', type: 'text', placeholder: 'e.g. Call parents' }] },
    'bal-fun':        { fields: [{ key: 'text', label: 'Activity', type: 'text', placeholder: 'e.g. Sketch' }] },
    'bal-spiritual':  { fields: [{ key: 'text', label: 'Activity', type: 'text', placeholder: 'e.g. Meditate 10m' }] },
    notes:            { fields: [{ key: 'text', label: 'Note', type: 'textarea', placeholder: 'Write your note...' }] },
    comms:            { fields: [{ key: 'text', label: 'Details', type: 'text', placeholder: 'e.g. Call John about project' }] },
    tomorrow:         { fields: [{ key: 'text', label: 'Note', type: 'text', placeholder: 'Plan for tomorrow...' }] },
    expenses:         { fields: [{ key: 'name', label: 'Expense Name', type: 'text', placeholder: 'e.g. Coffee' }, { key: 'amount', label: 'Amount (₹)', type: 'number', placeholder: '0' }] },
  };

  document.addEventListener('click', e => {
    const addBtn = e.target.closest('[data-section]');
    if (!addBtn) return;
    const section = addBtn.dataset.section;
    const cfg = SECTION_CONFIG[section];
    if (!cfg) return;

    openModal('Add Item', cfg.fields, {}, vals => {
      const first = vals[cfg.fields[0].key];
      if (!first) { toast('Please enter a value', 'error'); return; }

      const item = { id: uid(), done: false };
      cfg.fields.forEach(f => { item[f.key] = vals[f.key] || ''; });

      if (section === 'comms') {
        data.comms[currentCommTab].push(item);
      } else if (section === 'expenses') {
        item.amount = parseFloat(item.amount) || 0;
        data.expenses.push(item);
      } else {
        if (!data[section]) data[section] = [];
        data[section].push(item);
      }
      saveLocal();
      renderAll();
      toast('Added!', 'success');
    });
  });

  /* ═══════════════════════════════════════════════════
     RENDER: 24-HOUR SCHEDULE
     ═══════════════════════════════════════════════════ */
  function renderSchedule() {
    const container = $('#schedule-timeline');
    container.innerHTML = '';
    for (let h = 0; h < 24; h++) {
      const slot = document.createElement('div');
      slot.className = 'time-slot';

      const label = document.createElement('div');
      label.className = 'time-label';
      label.textContent = hourLabel(h);

      const content = document.createElement('div');
      content.className = 'time-content';

      const taskContainer = document.createElement('div');
      taskContainer.className = 'time-task-container';

      if (!data.schedule[h]) data.schedule[h] = [];
      const tasks = data.schedule[h];

      tasks.forEach((task, idx) => {
        const row = document.createElement('div');
        row.className = 'time-task-row' + (task.done ? ' done' : '');

        const text = document.createElement('span');
        text.className = 'task-text';
        text.textContent = task.text;

        const actions = document.createElement('span');
        actions.className = 'task-actions';
        actions.style.opacity = '1';

        const doneBtn = document.createElement('button');
        doneBtn.className = 'task-btn done-btn';
        doneBtn.title = task.done ? 'Undo' : 'Done';
        doneBtn.textContent = task.done ? '↩' : '✓';
        doneBtn.addEventListener('click', () => {
          task.done = !task.done;
          saveLocal(); renderAll();
        });
        actions.appendChild(doneBtn);

        const editBtn = document.createElement('button');
        editBtn.className = 'task-btn edit-btn';
        editBtn.title = 'Edit';
        editBtn.textContent = '✎';
        editBtn.addEventListener('click', () => {
          openModal('Edit Task', [{ key: 'text', label: 'Task', type: 'text' }], { text: task.text }, vals => {
            if (vals.text) {
              task.text = vals.text;
              saveLocal(); renderAll(); toast('Updated', 'success');
            }
          });
        });
        actions.appendChild(editBtn);

        const delBtn = document.createElement('button');
        delBtn.className = 'task-btn del-btn';
        delBtn.title = 'Delete';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', () => {
          tasks.splice(idx, 1);
          saveLocal(); renderAll(); toast('Deleted', 'error');
        });
        actions.appendChild(delBtn);

        row.appendChild(text);
        row.appendChild(actions);
        taskContainer.appendChild(row);
      });

      const addBtn = document.createElement('button');
      addBtn.className = 'time-add-btn';
      addBtn.textContent = '＋';
      addBtn.addEventListener('click', () => {
        openModal(`Add Task — ${hourLabel(h)}`, [{ key: 'text', label: 'Task', type: 'text', placeholder: 'What to do?' }], {}, vals => {
          if (!vals.text) return;
          const newTask = { id: uid(), text: vals.text, done: false };
          tasks.push(newTask);
          saveLocal(); renderAll(); toast('Task added!', 'success');
        });
      });

      taskContainer.appendChild(addBtn);
      content.appendChild(taskContainer);
      slot.appendChild(label);
      slot.appendChild(content);
      container.appendChild(slot);
    }
  }

  /* ═══════════════════════════════════════════════════
     RENDER: WATER TRACKER
     ═══════════════════════════════════════════════════ */
  function renderWater() {
    const container = $('#water-glasses');
    container.innerHTML = '';
    data.water.forEach((filled, i) => {
      const glass = document.createElement('button');
      glass.className = 'water-glass' + (filled ? ' filled' : '');
      glass.textContent = filled ? '💧' : '🥛';
      glass.addEventListener('click', () => {
        data.water[i] = !data.water[i];
        saveLocal(); renderWater(); updateProgress();
      });
      container.appendChild(glass);
    });

    const count = data.water.filter(Boolean).length;
    $('#water-count').textContent = count + '/8';
    const offset = 264 - (264 * count / 8);
    $('#water-ring-fill').style.strokeDashoffset = offset;
  }

  $('#btn-water-reset').addEventListener('click', async () => {
    data.water = [false, false, false, false, false, false, false, false];
    for (let i = 0; i < 8; i++) {
      if (useServer) await apiCall('POST', '/water', { date: data.date, index: i, filled: false });
    }
    saveLocal(); renderWater(); updateProgress();
    toast('Water tracker reset', 'info');
  });

  /* ═══════════════════════════════════════════════════
     RENDER: EXPENSES
     ═══════════════════════════════════════════════════ */
  function renderExpenses() {
    const tbody = $('#expense-tbody');
    tbody.innerHTML = '';
    if (!data.expenses.length) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="3" class="empty-state">No expenses yet.</td>';
      tbody.appendChild(tr);
    } else {
      data.expenses.forEach((exp, idx) => {
        const tr = document.createElement('tr');

        const tdName = document.createElement('td');
        tdName.textContent = exp.name || '';

        const tdAmt = document.createElement('td');
        tdAmt.textContent = '₹' + (parseFloat(exp.amount) || 0).toLocaleString('en-IN');

        const tdActions = document.createElement('td');
        const actions = document.createElement('span');
        actions.className = 'task-actions';
        actions.style.opacity = '1';

        const editBtn = document.createElement('button');
        editBtn.className = 'task-btn edit-btn';
        editBtn.title = 'Edit';
        editBtn.textContent = '✎';
        editBtn.addEventListener('click', () => {
          openModal('Edit Expense',
            [{ key: 'name', label: 'Name', type: 'text' }, { key: 'amount', label: 'Amount (₹)', type: 'number' }],
            { name: exp.name, amount: exp.amount },
            vals => {
              exp.name = vals.name;
              exp.amount = parseFloat(vals.amount) || 0;
              saveLocal(); renderAll(); toast('Updated', 'success');
            }
          );
        });
        actions.appendChild(editBtn);

        const delBtn = document.createElement('button');
        delBtn.className = 'task-btn del-btn';
        delBtn.title = 'Delete';
        delBtn.textContent = '✕';
        delBtn.addEventListener('click', () => {
          data.expenses.splice(idx, 1);
          saveLocal(); renderAll(); toast('Deleted', 'error');
        });
        actions.appendChild(delBtn);

        tdActions.appendChild(actions);
        tr.append(tdName, tdAmt, tdActions);
        tbody.appendChild(tr);
      });
    }

    const total = data.expenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
    $('#expense-total').innerHTML = '<strong>₹' + total.toLocaleString('en-IN') + '</strong>';
  }

  /* ═══════════════════════════════════════════════════
     RENDER: RATING
     ═══════════════════════════════════════════════════ */
  function renderRatings() {
    ['productivity', 'mood', 'health'].forEach(cat => {
      const container = $(`.rating-stars[data-cat="${cat}"]`);
      container.innerHTML = '';
      for (let i = 1; i <= 5; i++) {
        const btn = document.createElement('button');
        btn.className = 'star-btn' + (data.ratings[cat] >= i ? ' active' : '');
        btn.textContent = '★';
        btn.addEventListener('click', () => {
          data.ratings[cat] = (data.ratings[cat] === i) ? 0 : i;
          saveLocal(); renderRatings(); updateProgress();
        });
        container.appendChild(btn);
      }
    });
  }

  $('#btn-rating-reset').addEventListener('click', () => {
    data.ratings = { productivity: 0, mood: 0, health: 0 };
    saveLocal(); renderRatings(); updateProgress();
    toast('Ratings reset', 'info');
  });

  /* ═══════════════════════════════════════════════════
     RENDER: COMMUNICATION TABS
     ═══════════════════════════════════════════════════ */
  function renderComms() {
    $$('.comm-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.commTab === currentCommTab);
    });
    const items = data.comms[currentCommTab] || [];
    renderTaskList('list-comms', 'comms', items, {
      fields: [{ key: 'text', label: 'Details', type: 'text' }],
    });
  }

  $$('.comm-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentCommTab = tab.dataset.commTab;
      data.commActiveTab = currentCommTab;
      saveLocal();
      renderComms();
    });
  });

  /* ═══════════════════════════════════════════════════
     PROGRESS BAR UPDATE
     ═══════════════════════════════════════════════════ */
  function updateProgress() {
    let total = 0, doneCount = 0;
    const taskKeys = ['priorities', 'appointments', 'personal', 'office',
      'meal-breakfast', 'meal-lunch', 'meal-dinner', 'meal-snacks',
      'bal-health', 'bal-family', 'bal-fun', 'bal-spiritual', 'tomorrow'];
    taskKeys.forEach(key => {
      (data[key] || []).forEach(item => { total++; if (item.done) doneCount++; });
    });
    for (let h = 0; h < 24; h++) {
      (data.schedule[h] || []).forEach(t => { total++; if (t.done) doneCount++; });
    }
    ['calls', 'emails', 'texts'].forEach(k => {
      (data.comms[k] || []).forEach(item => { total++; if (item.done) doneCount++; });
    });

    const taskPct = total ? Math.round(doneCount / total * 100) : 0;
    $('#prog-tasks').style.width = taskPct + '%';
    $('#prog-tasks-pct').textContent = taskPct + '%';

    const waterCount = data.water.filter(Boolean).length;
    const waterPct = Math.round(waterCount / 8 * 100);
    $('#prog-water').style.width = waterPct + '%';
    $('#prog-water-pct').textContent = waterPct + '%';

    const ratingSum = data.ratings.productivity + data.ratings.mood + data.ratings.health;
    const ratingPct = Math.round(ratingSum / 15 * 100);
    $('#prog-rating').style.width = ratingPct + '%';
    $('#prog-rating-pct').textContent = ratingPct + '%';
  }

  /* ═══════════════════════════════════════════════════
     RENDER ALL
     ═══════════════════════════════════════════════════ */
  function renderAll() {
    renderSchedule();
    renderTaskList('list-priorities', 'priorities', data.priorities, {
      fields: [{ key: 'text', label: 'Priority', type: 'text' }],
    });
    renderTaskList('list-appointments', 'appointments', data.appointments, {
      fields: [{ key: 'text', label: 'Appointment', type: 'text' }, { key: 'time', label: 'Time', type: 'time' }],
    });
    renderTaskList('list-personal', 'personal', data.personal, {
      fields: [{ key: 'text', label: 'Task', type: 'text' }],
    });
    renderTaskList('list-office', 'office', data.office, {
      tag: 'Office', tagClass: 'office',
      fields: [{ key: 'text', label: 'Task', type: 'text' }],
    });
    ['meal-breakfast', 'meal-lunch', 'meal-dinner', 'meal-snacks'].forEach(key => {
      renderTaskList('list-' + key, key, data[key], {
        fields: [{ key: 'text', label: 'Meal Item', type: 'text' }],
        emptyText: 'Add a meal item.',
      });
    });
    ['bal-health', 'bal-family', 'bal-fun', 'bal-spiritual'].forEach(key => {
      renderTaskList('list-' + key, key, data[key], {
        fields: [{ key: 'text', label: 'Activity', type: 'text' }],
        emptyText: 'Add an activity.',
      });
    });
    renderWater();
    renderTaskList('list-notes', 'notes', data.notes, {
      hideDone: true,
      fields: [{ key: 'text', label: 'Note', type: 'textarea' }],
      emptyText: 'No notes yet.',
    });
    renderComms();
    renderTaskList('list-tomorrow', 'tomorrow', data.tomorrow, {
      hideDone: true,
      fields: [{ key: 'text', label: 'Note', type: 'text' }],
      emptyText: 'Plan your tomorrow.',
    });
    renderExpenses();
    renderRatings();
    updateProgress();
  }

  /* ═══════════════════════════════════════════════════
     HEADER: DATE & ACTIONS
     ═══════════════════════════════════════════════════ */
  function setDate(iso) {
    data.date = iso;
    headerDate.textContent = formatDateDisplay(iso);
    datePicker.value = iso;
  }

  datePicker.addEventListener('change', () => {
    const newDate = datePicker.value;
    if (newDate) {
      saveLocal();
      load(newDate);
      setDate(newDate);
      renderAll();
      toast('Loaded: ' + formatDateDisplay(newDate), 'info');
    }
  });

  btnReset.addEventListener('click', () => {
    if (confirm('Reset all data for this day?')) {
      const dateISO = data.date;
      data = createDefaultData();
      data.date = dateISO;
      saveLocal();
      renderAll();
      toast('Day reset', 'info');
    }
  });

  btnSave.addEventListener('click', () => {
    saveLocal();
    toast('Saved!', 'success');
  });

  /* ═══════════════════════════════════════════════════
     INIT
     ═══════════════════════════════════════════════════ */
  function init() {
    const today = todayISO();
    load(today);
    setDate(today);
    renderAll();
    toast('Using local storage', 'info');
  }

  init();
})();
