/* ═══════════════════════════════════════════════════
   DISPLAY PAGE — display.js
   Paper Planner Redesign — Logic
   ═══════════════════════════════════════════════════ */

(function () {
  'use strict';

  const STORAGE_KEY = 'dailyPlannerPremium';
  const $ = (sel) => document.querySelector(sel);

  function todayISO() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function formatDate(iso) {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  }

  function hourLabel(h) {
    if (h === 0) return '12 AM';
    if (h < 12) return h + ' AM';
    if (h === 12) return '12 PM';
    return (h - 12) + ' PM';
  }

  /* ── Load Data ── */
  function loadData(dateISO) {
    const raw = localStorage.getItem(STORAGE_KEY + '_' + dateISO);
    if (raw) { try { return JSON.parse(raw); } catch { } }
    return null;
  }

  /* ── Render Generic List ── */
  function renderList(ulId, items) {
    const ul = $(ulId);
    if (!ul) return;
    ul.innerHTML = '';
    if (!items || !items.length) {
      ul.innerHTML = `
        <li class="d-empty">................................</li>
        <li class="d-empty">................................</li>
        <li class="d-empty">................................</li>
      `;
      return;
    }
    items.forEach(item => {
      const li = document.createElement('li');
      if (item.done) li.classList.add('d-done');

      const text = document.createElement('span');
      text.className = 'd-item-text';
      text.textContent = item.text || item.name || '';
      li.appendChild(text);

      if (item.time) {
        const time = document.createElement('span');
        time.className = 'd-item-time';
        time.textContent = ` (${item.time})`;
        li.appendChild(time);
      }
      ul.appendChild(li);
    });
  }

  /* ── Render Schedule (Dual Column) ── */
  function renderSchedule(schedule) {
    const body = $('#d-schedule-body');
    body.innerHTML = '';
    
    // Split 24 hours into two columns (0-11, 12-23)
    const col1 = document.createElement('div'); col1.className = 'sched-col';
    const col2 = document.createElement('div'); col2.className = 'sched-col';

    for (let h = 0; h < 24; h++) {
      const tasks = schedule[h] || schedule[String(h)] || [];
      const itemEl = document.createElement('div');
      itemEl.className = 'sched-item';
      
      const timeEl = document.createElement('span');
      timeEl.className = 'sched-time';
      timeEl.textContent = hourLabel(h);
      
      const textEl = document.createElement('span');
      textEl.className = 'sched-text';
      if (tasks.length) {
        textEl.textContent = tasks.map(t => t.text).join(', ');
        if (tasks.every(t => t.done)) itemEl.classList.add('done');
      } else {
        textEl.textContent = '................................'; // Decorative lines
        textEl.style.opacity = '0.2';
      }

      const statusEl = document.createElement('span');
      statusEl.className = 'sched-status';
      statusEl.textContent = tasks.length ? (tasks.every(t => t.done) ? '✓' : '○') : '';

      itemEl.append(timeEl, textEl, statusEl);
      if (h < 12) col1.appendChild(itemEl); else col2.appendChild(itemEl);
    }

    body.append(col1, col2);
  }

  /* ── Render Water ── */
  function renderWater(water) {
    const container = $('#d-water-glasses');
    container.innerHTML = '';
    const glasses = water || [false, false, false, false, false, false, false, false];
    glasses.forEach(f => {
      const el = document.createElement('span');
      el.className = 'p-glass ' + (f ? 'filled' : 'empty');
      el.textContent = '💧';
      container.appendChild(el);
    });
  }

  /* ── Render Expenses ── */
  function renderExpenses(expenses) {
    const tbody = $('#d-expense-tbody');
    tbody.innerHTML = '';
    if (!expenses || !expenses.length) {
      tbody.innerHTML = '<tr><td colspan="2" class="d-empty">No expenses</td></tr>';
      $('#d-expense-total').textContent = '₹0';
      return;
    }
    expenses.forEach(exp => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${exp.name || ''}</td><td style="text-align:right">₹${(parseFloat(exp.amount) || 0).toLocaleString('en-IN')}</td>`;
      tbody.appendChild(tr);
    });
    const total = expenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
    $('#d-expense-total').textContent = '₹' + total.toLocaleString('en-IN');
  }

  /* ── Render Ratings ── */
  function renderRatings(ratings) {
    const body = $('#d-rating-body');
    body.innerHTML = '';
    [{ key: 'productivity', label: 'Productivity' }, { key: 'mood', label: 'Mood' }, { key: 'health', label: 'Health' }].forEach(cat => {
      const row = document.createElement('div');
      row.className = 'rating-p-row';
      
      const label = document.createElement('span');
      label.className = 'rating-p-label';
      label.textContent = cat.label;
      
      const stars = document.createElement('div');
      stars.className = 'rating-p-stars';
      const val = (ratings && ratings[cat.key]) || 0;
      for (let i = 1; i <= 5; i++) {
        const s = document.createElement('span');
        s.className = 'rating-p-star ' + (i <= val ? 'on' : 'off');
        s.textContent = '★';
        stars.appendChild(s);
      }
      row.append(label, stars);
      body.appendChild(row);
    });
  }

  /* ── Render Comms ── */
  function renderComms(comms) {
    if (!comms) return;
    $('#d-comm-calls').textContent = (comms.calls || []).map(i => i.text).join(', ') || '—';
    $('#d-comm-emails').textContent = (comms.emails || []).map(i => i.text).join(', ') || '—';
    $('#d-comm-texts').textContent = (comms.texts || []).map(i => i.text).join(', ') || '—';
  }

  /* ── Render Notes (Styled) ── */
  function renderNotes(notes) {
    const container = $('#d-list-notes');
    if (!container) return;
    container.textContent = (notes || []).map(n => n.text).join('\n') || '';
  }

  /* ── Render All ── */
  function renderAll(data) {
    if (!data) {
      $('.planner-book').style.opacity = '0.3';
      return;
    }
    $('.planner-book').style.opacity = '1';

    renderSchedule(data.schedule || {});
    renderList('#d-list-priorities', data.priorities);
    renderList('#d-list-appointments', data.appointments);
    renderList('#d-list-personal', data.personal);
    renderList('#d-list-office', data.office);
    renderList('#d-list-bal-health', data['bal-health']);
    renderList('#d-list-bal-family', data['bal-family']);
    renderList('#d-list-bal-fun', data['bal-fun']);
    renderList('#d-list-bal-spiritual', data['bal-spiritual']);
    
    // Meals
    renderList('#d-list-meal-breakfast', data['meal-breakfast']);
    renderList('#d-list-meal-lunch', data['meal-lunch']);
    renderList('#d-list-meal-dinner', data['meal-dinner']);
    renderList('#d-list-meal-snacks', data['meal-snacks']);
    renderWater(data.water);
    renderNotes(data.notes);
    renderComms(data.comms);
    renderList('#d-list-tomorrow', data.tomorrow);
    renderExpenses(data.expenses);
    renderRatings(data.ratings);
  }

  /* ── Date Picker ── */
  const dp = $('#display-date-picker');
  function loadAndRender(dateISO) {
    $('#display-date').textContent = formatDate(dateISO);
    if ($('#display-date-label')) $('#display-date-label').textContent = formatDate(dateISO);
    dp.value = dateISO;
    const data = loadData(dateISO);
    renderAll(data);
  }
  dp.addEventListener('change', () => { if (dp.value) loadAndRender(dp.value); });

  /* ── Print ── */
  $('#btn-print').addEventListener('click', () => window.print());

  /* ── Init ── */
  loadAndRender(todayISO());
})();
