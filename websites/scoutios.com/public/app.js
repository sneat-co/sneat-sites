(function () {
  var samples = [
    {
      input: {
        source: "forum-thread",
        depth: 2,
        ancestor_context: "Discussion: Scaling AI-assisted development workflows",
        text: "Managing ten coding agent sessions across git worktrees is exhausting. I have no single place to see which branch is stuck.",
        stream_mode: "shared_public_collection"
      },
      output: {
        status: "illustrative_concept",
        recognition: {
          "ai-agent-efficiency": "match",
          "git-worktree-management": "match",
          "customer-pain-point": "match",
          "existing-workaround": "uncertain",
          "seeking-solution": "match",
          "valuable-idea": "no_match"
        },
        delivered_to: ["PainSpotter (pain sighting)", "Riposter (qualified reply candidate)"]
      },
      subscription: "Matched Composable Rule: (ai-agent-efficiency OR git-worktree-management) AND (customer-pain-point OR seeking-solution)"
    },
    {
      input: {
        source: "engineering-essay",
        depth: 0,
        ancestor_context: "Essay closing note on software leverage",
        text: "AI made generating code cheap, which silently turned structured project context into the scarcest bottleneck in engineering.",
        stream_mode: "shared_public_collection"
      },
      output: {
        status: "illustrative_concept",
        recognition: {
          "spec-driven-development": "match",
          "valuable-idea": "match",
          "non-obvious-insight": "match",
          "customer-pain-point": "uncertain",
          "seeking-solution": "no_match"
        },
        delivered_to: ["WorthyThoughts (idea digest candidate)"]
      },
      subscription: "Matched Epistemic Rule: (valuable-idea AND non-obvious-insight) — bypassed topic keyword filter via discourse pre-filter"
    },
    {
      input: {
        source: "tenant-BYOD-feedback",
        depth: 1,
        ancestor_context: "Isolated Space subscription (BYOK private classifier)",
        text: "Is anyone paying for a clean workflow to monitor competitor pricing drift without setting up brittle scrapers?",
        stream_mode: "tenant_isolated_space"
      },
      output: {
        status: "illustrative_concept",
        recognition: {
          "purchase-intent": "match",
          "asking-question": "match",
          "custom:competitor-pricing-watch": "match"
        },
        isolation: "Private prompt & verdict isolated from shared global learning",
        delivered_to: ["Tenant's own PainSpotter workspace (Space-scoped)", "Tenant Webhook"]
      },
      subscription: "Matched Tenant Rule: (purchase-intent AND custom:competitor-pricing-watch) [BYOK routed]"
    }
  ];

  var consolePanel = document.getElementById('scoutiosConsole');
  var inEl = document.getElementById('scoutiosInputCode');
  var outEl = document.getElementById('scoutiosOutputCode');
  var subEl = document.getElementById('scoutiosSubBanner');
  var btns = Array.prototype.slice.call(document.querySelectorAll('.sample-btn'));

  function render(idx) {
    var s = samples[idx] || samples[0];
    if (consolePanel) consolePanel.setAttribute('aria-labelledby', 'sample-tab-' + idx);
    if (inEl) inEl.textContent = JSON.stringify(s.input, null, 2);
    if (outEl) outEl.textContent = JSON.stringify(s.output, null, 2);
    if (subEl) subEl.textContent = s.subscription;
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
