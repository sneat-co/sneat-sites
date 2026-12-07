(function () {
  var dossiers = {
    discovery: {
      tabId: 'tab-discovery',
      idLabel: 'Mode A · Greenfield Opportunity Dossier (Illustrative Fictional Data)',
      title: 'Manual Invoice & PO Reconciliation in Multi-Site Trade Contractors',
      question: 'Research Question: Do regional electrical and plumbing contractors face an unaddressed gap between supplier PDF invoices and field job-costing tools?',
      cohort: 'Signal Type: Workflow Workaround',
      signal: 'Counter-Signals Check: Active',
      stage: 'Status: Pre-Validation Hypothesis',
      supporting: [
        'Forum & trade group threads describe exporting supplier CSVs every Friday into hand-built macro spreadsheets to flag price-book mismatches.',
        'Bookkeepers report double-entering line-item credits because generic OCR tools misread multi-page branch part numbers.',
        'Repeated questions ask whether lightweight job-costing add-ons exist without replacing existing payroll systems.'
      ],
      contradicting: [
        'Larger regional firms state their ERP add-on already solves 3-way matching once supplier EDI feeds are enabled.',
        'Several commenters abandoned standalone tools because wholesalers refused to maintain standardised CSV templates.'
      ],
      gaps: [
        'Switching barrier unknown: will small office managers adopt a standalone reconciler before tax year-end?',
        'Willingness-to-pay hypothesis unvalidated for 5–20 person crews without an existing cloud accounting bridge.'
      ],
      hypothesis: 'Falsifiable Next Hypothesis: Narrow target segment to 10–35 staff contractors on non-EDI wholesalers; test whether email-forwarded PDF discrepancy digests beat full ERP migration.'
    },
    prioritisation: {
      tabId: 'tab-prioritisation',
      idLabel: 'Mode B · Existing-Product Prioritisation Dossier (Illustrative Fictional Data)',
      title: 'Workspace Import Timeout vs. Custom Role Permissions',
      question: 'Product Decision: Which friction causes measurable Week-1 activation drop-off across multi-seat trial teams?',
      cohort: 'Cohort: Multi-Seat Trials',
      signal: 'Urgency: Onboarding Blocker',
      stage: 'Target: Product & UX Roadmap',
      supporting: [
        'Support conversations and review threads trace silent abandonment during large historical workspace imports that fail without progress state.',
        'Administrators invent manual 500-row CSV splitting scripts to bypass a hidden request timeout before inviting teammates.',
        'Post-cancellation notes link the import stall directly to missed internal rollout deadlines.'
      ],
      contradicting: [
        'Three vocal community forum posts request granular custom permission matrices, yet every requester had already completed onboarding cleanly.',
        'Power users asking for custom roles represent niche agency setups rather than blocked Week-1 trial teams.'
      ],
      gaps: [
        'Verify whether resumable chunked import recovery eliminates trial drop-off without requiring a full importer rewrite.',
        'Measure how many multi-seat renewals later hit the role-permission limit once Week-1 import succeeds.'
      ],
      hypothesis: 'Recommendation Ready for Review: Prioritise resumable import progress & retry feedback ahead of custom role matrices; track rationale and post-release signal changes in a decision dossier.'
    }
  };

  var panel = document.getElementById('dossier-panel');
  var idEl = document.getElementById('dossierId');
  var titleEl = document.getElementById('dossierTitle');
  var qEl = document.getElementById('dossierQuestion');
  var cohortEl = document.getElementById('metricCohort');
  var signalEl = document.getElementById('metricSignal');
  var stageEl = document.getElementById('metricStage');
  var supEl = document.getElementById('supportList');
  var conEl = document.getElementById('contraList');
  var gapEl = document.getElementById('gapsList');
  var hypEl = document.getElementById('hypothesisLine');
  var btns = Array.prototype.slice.call(document.querySelectorAll('.tab-btn'));

  function fillList(el, items) {
    if (!el) return;
    el.innerHTML = '';
    items.forEach(function (text) {
      var li = document.createElement('li');
      li.textContent = text;
      el.appendChild(li);
    });
  }

  function render(mode) {
    var d = dossiers[mode] || dossiers.discovery;
    if (panel) panel.setAttribute('aria-labelledby', d.tabId);
    if (idEl) idEl.textContent = d.idLabel;
    if (titleEl) titleEl.textContent = d.title;
    if (qEl) qEl.textContent = d.question;
    if (cohortEl) cohortEl.textContent = d.cohort;
    if (signalEl) signalEl.textContent = d.signal;
    if (stageEl) stageEl.textContent = d.stage;
    fillList(supEl, d.supporting);
    fillList(conEl, d.contradicting);
    fillList(gapEl, d.gaps);
    if (hypEl) hypEl.textContent = d.hypothesis;

    btns.forEach(function (b) {
      var active = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
      b.setAttribute('tabindex', active ? '0' : '-1');
    });
  }

  btns.forEach(function (btn, idx) {
    btn.addEventListener('click', function () {
      render(btn.getAttribute('data-mode'));
    });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        var nextIdx = (idx + 1) % btns.length;
        btns[nextIdx].focus();
        render(btns[nextIdx].getAttribute('data-mode'));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        var prevIdx = (idx - 1 + btns.length) % btns.length;
        btns[prevIdx].focus();
        render(btns[prevIdx].getAttribute('data-mode'));
      }
    });
  });

  render('discovery');
})();
