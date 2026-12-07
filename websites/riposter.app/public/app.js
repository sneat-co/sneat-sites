(function () {
  var strategies = [
    {
      draft: "The breakdown usually isn't the tool — it's keeping raw user sightings separate from canonical problems. If you give every issue one canonical ID and attach source links underneath it (instead of copying quotes into five docs), duplicate phrasing collapses naturally before anything reaches your issue tracker.",
      litmus: "Passes Zero-Promotion Test (Zero product mention)",
      perspectives: [
        "Author: Directly addresses multi-product deduplication without pitching.",
        "Thread visitors: Offers a reusable architectural pattern they can try today.",
        "Community veterans: Specific and practical — avoids generic advice.",
        "Moderators: Zero links, zero self-promotion, fully on-topic.",
        "Your Brand: Establishes domain authority cleanly."
      ]
    },
    {
      draft: "Out of curiosity, when duplicates fall through the cracks across your five products, is the bigger pain spotting that two forum threads describe the same bug, or deciding which ones actually represent repeat users versus one noisy thread? (Asking because we are researching this exact workflow.)",
      litmus: "Passes Give-Before-Ask & Disclosure Check",
      perspectives: [
        "Author: Invites reflection without steering toward a sales pitch.",
        "Thread visitors: Frames a real distinction between volume and unique voices.",
        "Community veterans: Transparent about research intent — non-deceptive.",
        "Moderators: Conversational, respectful, no external survey link.",
        "Your Brand: Gathers behavioural insight cleanly for product discovery."
      ]
    },
    {
      draft: "One pattern that helps at multi-product scale is separating raw sighting capture (tagged by unique contributor hash) from your canonical issue map. We have been designing tooling around this internally; happy to share the simple two-table schema we use if useful — no signup needed.",
      litmus: "Passes Value-First & Low-Pressure Check",
      perspectives: [
        "Author: Keeps help unconditional ('no signup needed').",
        "Thread visitors: Concrete schema mental model stands on its own.",
        "Community veterans: Discloses involvement honestly without link-dropping.",
        "Moderators: Low promotional pressure; respects community norms.",
        "Your Brand: Builds goodwill before inviting follow-up."
      ]
    }
  ];

  var panelEl = document.getElementById('riposterWorkbenchPanel');
  var draftEl = document.getElementById('riposterDraftText');
  var litmusEl = document.getElementById('riposterLitmus');
  var listEl = document.getElementById('riposterPerspectives');
  var btns = Array.prototype.slice.call(document.querySelectorAll('.strat-btn'));

  function render(idx) {
    var s = strategies[idx] || strategies[0];
    if (panelEl) panelEl.setAttribute('aria-labelledby', 'strat-tab-' + idx);
    if (draftEl) draftEl.textContent = s.draft;
    if (litmusEl) litmusEl.textContent = s.litmus;
    if (listEl) {
      listEl.innerHTML = '';
      s.perspectives.forEach(function (line) {
        var li = document.createElement('li');
        var parts = line.split(': ');
        var strong = document.createElement('strong');
        strong.textContent = parts[0] + ': ';
        li.appendChild(strong);
        li.appendChild(document.createTextNode(parts.slice(1).join(': ')));
        listEl.appendChild(li);
      });
    }
    btns.forEach(function (b, i) {
      var active = i === idx;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
      b.setAttribute('tabindex', active ? '0' : '-1');
    });
  }

  btns.forEach(function (btn, idx) {
    btn.addEventListener('click', function () { render(idx); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        var n = (idx + 1) % btns.length;
        btns[n].focus(); render(n);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        var p = (idx - 1 + btns.length) % btns.length;
        btns[p].focus(); render(p);
      }
    });
  });

  render(0);
})();
