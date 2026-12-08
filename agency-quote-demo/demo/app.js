(function () {
  'use strict';

  var calc = window.AgencyEstimatorCalculator;
  var STEPS = [
    { id: 1, label: 'Project type' },
    { id: 2, label: 'Scope' },
    { id: 3, label: 'Options' },
    { id: 4, label: 'Timeline' },
    { id: 5, label: 'Estimate' }
  ];

  var state = {
    config: null,
    step: 1,
    projectTypeId: null,
    scopeId: null,
    optionIds: [],
    timelineId: null
  };

  var els = {
    studioName: document.getElementById('studio-name'),
    studioTagline: document.getElementById('studio-tagline'),
    stepper: document.getElementById('stepper'),
    stepBody: document.getElementById('step-body'),
    stepFooter: document.getElementById('step-footer'),
    jsonPreview: document.getElementById('json-preview')
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (typeof text === 'string') {
      node.textContent = text;
    }
    return node;
  }

  function getSelectedProjectType() {
    if (!state.config || !state.projectTypeId) {
      return null;
    }
    return state.config.projectTypes.find(function (p) {
      return p.id === state.projectTypeId;
    }) || null;
  }

  function canAccessStep(stepNumber) {
    if (stepNumber === 1) return true;
    if (stepNumber === 2) return Boolean(state.projectTypeId);
    if (stepNumber === 3) return Boolean(state.projectTypeId && state.scopeId);
    if (stepNumber === 4) return Boolean(state.projectTypeId && state.scopeId);
    if (stepNumber === 5) return Boolean(state.projectTypeId && state.scopeId && state.timelineId);
    return false;
  }

  function getLiveEstimate() {
    if (!state.config || !state.projectTypeId || !state.scopeId) {
      return null;
    }
    var timelineId = state.timelineId || state.config.timelines[0].id;
    try {
      return calc.calculateEstimate(state.config, {
        projectTypeId: state.projectTypeId,
        scopeId: state.scopeId,
        optionIds: state.optionIds,
        timelineId: timelineId
      });
    } catch (_err) {
      return null;
    }
  }

  function renderStepper() {
    els.stepper.innerHTML = '';
    STEPS.forEach(function (stepDef) {
      var li = el('li');
      var btn = el('button');
      btn.type = 'button';

      var accessible = canAccessStep(stepDef.id);
      btn.disabled = !accessible;

      if (stepDef.id === state.step) {
        btn.setAttribute('aria-current', 'step');
      } else if (stepDef.id < state.step && accessible) {
        btn.classList.add('is-done');
      }

      var badge = el('span', 'step-badge', stepDef.id < state.step ? '✓' : String(stepDef.id));
      var label = el('span', 'step-label', stepDef.label);
      btn.appendChild(badge);
      btn.appendChild(label);

      btn.addEventListener('click', function () {
        if (canAccessStep(stepDef.id)) {
          state.step = stepDef.id;
          render();
        }
      });

      li.appendChild(btn);
      els.stepper.appendChild(li);
    });
  }

  function renderStep1(container) {
    var sym = state.config.agency.currencySymbol;
    container.appendChild(el('h2', 'step-title', '1. What type of project are you planning?'));
    container.appendChild(el('p', 'step-help', 'Select the primary service you need from ' + state.config.agency.name + '.'));

    var grid = el('div', 'choice-grid');
    state.config.projectTypes.forEach(function (pt) {
      var btn = el('button', 'choice-card' + (state.projectTypeId === pt.id ? ' is-selected' : ''));
      btn.type = 'button';
      btn.setAttribute('aria-pressed', state.projectTypeId === pt.id ? 'true' : 'false');

      var top = el('div', 'choice-top');
      top.appendChild(el('span', 'choice-title', pt.name));
      top.appendChild(el('span', 'choice-price', 'From ' + calc.formatCurrency(pt.basePrice, sym)));

      btn.appendChild(top);
      btn.appendChild(el('span', 'choice-meta', pt.billingLabel));
      btn.appendChild(el('span', 'choice-desc', pt.shortDescription));

      btn.addEventListener('click', function () {
        if (state.projectTypeId !== pt.id) {
          state.projectTypeId = pt.id;
          state.scopeId = pt.scopes[0] ? pt.scopes[0].id : null;
          state.optionIds = [];
          state.timelineId = state.config.timelines[0] ? state.config.timelines[0].id : null;
        }
        render();
      });

      grid.appendChild(btn);
    });

    container.appendChild(grid);
  }

  function renderStep2(container) {
    var pt = getSelectedProjectType();
    var sym = state.config.agency.currencySymbol;
    var isMonthly = String(pt.billingModel || '').toLowerCase() === 'monthly';

    container.appendChild(el('h2', 'step-title', '2. ' + pt.scopeLabel));
    container.appendChild(el('p', 'step-help', pt.scopeHelp));

    var list = el('div', 'choice-list');
    pt.scopes.forEach(function (sc) {
      var btn = el('button', 'choice-card' + (state.scopeId === sc.id ? ' is-selected' : ''));
      btn.type = 'button';
      btn.setAttribute('aria-pressed', state.scopeId === sc.id ? 'true' : 'false');

      var top = el('div', 'choice-top');
      top.appendChild(el('span', 'choice-title', sc.label));
      top.appendChild(el('span', 'choice-price', sc.price === 0 ? 'Included' : '+' + calc.formatCurrency(sc.price, sym) + (isMonthly ? ' /month' : '')));

      btn.appendChild(top);
      btn.appendChild(el('span', 'choice-desc', sc.description));

      btn.addEventListener('click', function () {
        state.scopeId = sc.id;
        render();
      });

      list.appendChild(btn);
    });

    container.appendChild(list);
  }

  function renderStep3(container) {
    var pt = getSelectedProjectType();
    var sym = state.config.agency.currencySymbol;
    var options = calc.getApplicableOptions(state.config, pt.id);

    container.appendChild(el('h2', 'step-title', '3. Optional add-ons'));
    container.appendChild(el('p', 'step-help', 'Select any extras you would like included (optional).'));

    var list = el('div', 'choice-list');
    var projectIsMonthly = String(pt.billingModel || '').toLowerCase() === 'monthly';
    options.forEach(function (opt) {
      var selected = state.optionIds.indexOf(opt.id) !== -1;
      var optIsMonthly = typeof opt.billingModel === 'string' && opt.billingModel.trim() !== ''
        ? opt.billingModel.toLowerCase() === 'monthly'
        : projectIsMonthly;
      var btn = el('button', 'choice-card' + (selected ? ' is-selected' : ''));
      btn.type = 'button';
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');

      var top = el('div', 'choice-top');
      top.appendChild(el('span', 'choice-title', (selected ? '✓ ' : '') + opt.label));
      top.appendChild(el('span', 'choice-price', '+' + calc.formatCurrency(opt.price, sym) + (optIsMonthly ? ' /month' : '')));

      btn.appendChild(top);
      btn.appendChild(el('span', 'choice-desc', opt.description));

      btn.addEventListener('click', function () {
        var idx = state.optionIds.indexOf(opt.id);
        if (idx === -1) {
          state.optionIds.push(opt.id);
        } else {
          state.optionIds.splice(idx, 1);
        }
        render();
      });

      list.appendChild(btn);
    });

    container.appendChild(list);
  }

  function renderStep4(container) {
    container.appendChild(el('h2', 'step-title', '4. Desired timeline'));
    container.appendChild(el('p', 'step-help', 'Tighter deadlines require dedicated sprint capacity.'));

    var list = el('div', 'choice-list');
    state.config.timelines.forEach(function (tl) {
      var selected = state.timelineId === tl.id;
      var btn = el('button', 'choice-card' + (selected ? ' is-selected' : ''));
      btn.type = 'button';
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');

      var top = el('div', 'choice-top');
      top.appendChild(el('span', 'choice-title', tl.label));
      var pct = Math.round((tl.multiplier - 1) * 100);
      top.appendChild(el('span', 'choice-price', pct === 0 ? 'Standard rate' : '+' + pct + '%'));

      btn.appendChild(top);
      btn.appendChild(el('span', 'choice-desc', tl.description));

      btn.addEventListener('click', function () {
        state.timelineId = tl.id;
        render();
      });

      list.appendChild(btn);
    });

    container.appendChild(list);
  }

  function copyTextToClipboard(text, onSuccess, onFailure) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(onSuccess, function () {
        fallbackCopy(text, onSuccess, onFailure);
      });
    } else {
      fallbackCopy(text, onSuccess, onFailure);
    }
  }

  function fallbackCopy(text, onSuccess, onFailure) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(area);
      if (ok) {
        onSuccess();
      } else {
        onFailure();
      }
    } catch (_err) {
      onFailure();
    }
  }

  function renderStep5(container) {
    var estimate = getLiveEstimate();
    if (!estimate) {
      container.appendChild(el('p', '', 'Please complete the previous steps to view your estimate.'));
      return;
    }

    var sym = estimate.currencySymbol;
    var rangeText = calc.formatEstimateRange(estimate);
    var billingMeta = estimate.billingSummary === 'mixed'
      ? estimate.projectType.name + ' • one-off + monthly'
      : estimate.projectType.name + ' • ' + estimate.projectType.billingLabel;

    var banner = el('div', 'result-banner');
    banner.appendChild(el('p', 'result-label', 'Indicative estimate'));
    banner.appendChild(el('p', 'result-range', rangeText));
    banner.appendChild(el('p', 'result-billing', billingMeta));
    container.appendChild(banner);

    var table = el('table', 'breakdown-table');
    var tbody = el('tbody');

    function addRow(label, value) {
      var tr = el('tr');
      tr.appendChild(el('td', '', label));
      tr.appendChild(el('td', '', value));
      tbody.appendChild(tr);
    }

    var projectSuffix = String(estimate.projectType.billingModel || '').toLowerCase() === 'monthly' ? ' /month' : '';
    addRow('Base — ' + estimate.projectType.name, calc.formatCurrency(estimate.basePrice, sym) + projectSuffix);
    addRow('Scope — ' + estimate.scope.label, calc.formatCurrency(estimate.scopePrice, sym) + projectSuffix);

    estimate.selectedOptions.forEach(function (opt) {
      var optSuffix = String(opt.billingModel || '').toLowerCase() === 'monthly' ? ' /month' : '';
      addRow('Option — ' + opt.label, calc.formatCurrency(opt.price, sym) + optSuffix);
    });

    if (estimate.timelineAdjustment !== 0) {
      if (estimate.oneOff && estimate.monthly) {
        var adjParts = [];
        if (estimate.oneOff.timelineAdjustment !== 0) {
          adjParts.push('+' + calc.formatCurrency(estimate.oneOff.timelineAdjustment, sym) + ' one-off');
        }
        if (estimate.monthly.timelineAdjustment !== 0) {
          adjParts.push('+' + calc.formatCurrency(estimate.monthly.timelineAdjustment, sym) + ' /month');
        }
        addRow('Timeline — ' + estimate.timeline.label, adjParts.join(' + '));
      } else {
        var adjSuffix = estimate.monthly ? ' /month' : '';
        addRow('Timeline — ' + estimate.timeline.label, '+' + calc.formatCurrency(estimate.timelineAdjustment, sym) + adjSuffix);
      }
    } else {
      addRow('Timeline — ' + estimate.timeline.label, 'Included');
    }

    table.appendChild(tbody);
    container.appendChild(table);

    var summaryText = calc.formatSummary(estimate);
    var summaryBox = el('div', 'summary-box');
    var summaryHeader = el('div', 'summary-header');
    summaryHeader.appendChild(el('h3', '', 'Copyable project summary'));

    var copyWrap = el('div', '');
    copyWrap.style.display = 'flex';
    copyWrap.style.alignItems = 'center';
    copyWrap.style.gap = '10px';

    var status = el('span', 'copy-status', '');
    status.setAttribute('aria-live', 'polite');

    var copyBtn = el('button', 'btn btn-primary', 'Copy summary');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', function () {
      copyTextToClipboard(
        summaryText,
        function () {
          status.textContent = 'Copied to clipboard';
          setTimeout(function () {
            status.textContent = '';
          }, 2500);
        },
        function () {
          status.textContent = 'Select and copy the text below';
        }
      );
    });

    copyWrap.appendChild(status);
    copyWrap.appendChild(copyBtn);
    summaryHeader.appendChild(copyWrap);
    summaryBox.appendChild(summaryHeader);

    var pre = el('pre', 'summary-text', summaryText);
    summaryBox.appendChild(pre);
    container.appendChild(summaryBox);
  }

  function renderFooter() {
    els.stepFooter.innerHTML = '';

    var live = getLiveEstimate();
    var liveBox = el('div', 'live-estimate');
    if (live && state.step < 5) {
      liveBox.appendChild(document.createTextNode('Current estimate: '));
      liveBox.appendChild(el('strong', '', calc.formatEstimateRange(live)));
    } else if (state.step === 1) {
      liveBox.textContent = 'Step 1 of 5';
    } else {
      liveBox.textContent = 'Calculated live from pricing.json';
    }
    els.stepFooter.appendChild(liveBox);

    var actions = el('div', 'step-actions');

    if (state.step > 1) {
      var backBtn = el('button', 'btn btn-secondary', 'Back');
      backBtn.type = 'button';
      backBtn.addEventListener('click', function () {
        state.step -= 1;
        render();
      });
      actions.appendChild(backBtn);
    }

    if (state.step < 5) {
      var nextLabel = state.step === 4 ? 'See estimate' : 'Next';
      var nextBtn = el('button', 'btn btn-primary', nextLabel);
      nextBtn.type = 'button';
      nextBtn.disabled = !canAccessStep(state.step + 1);
      nextBtn.addEventListener('click', function () {
        if (canAccessStep(state.step + 1)) {
          state.step += 1;
          render();
        }
      });
      actions.appendChild(nextBtn);
    } else {
      var restartBtn = el('button', 'btn btn-secondary', 'Start over');
      restartBtn.type = 'button';
      restartBtn.addEventListener('click', function () {
        state.step = 1;
        state.projectTypeId = state.config.projectTypes[0].id;
        state.scopeId = state.config.projectTypes[0].scopes[0].id;
        state.optionIds = [];
        state.timelineId = state.config.timelines[0].id;
        render();
      });
      actions.appendChild(restartBtn);
    }

    els.stepFooter.appendChild(actions);
  }

  function render() {
    renderStepper();
    els.stepBody.innerHTML = '';

    if (state.step === 1) renderStep1(els.stepBody);
    else if (state.step === 2) renderStep2(els.stepBody);
    else if (state.step === 3) renderStep3(els.stepBody);
    else if (state.step === 4) renderStep4(els.stepBody);
    else renderStep5(els.stepBody);

    renderFooter();
  }

  function showLoadError(message) {
    els.stepBody.innerHTML = '';
    var box = el('div', 'error-state');
    box.appendChild(el('strong', '', 'Unable to load pricing.json'));
    box.appendChild(el('p', '', message));
    els.stepBody.appendChild(box);
    els.stepFooter.innerHTML = '';
  }

  function init() {
    fetch('./pricing.json')
      .then(function (response) {
        if (!response.ok) {
          throw new Error('HTTP ' + response.status + ' while fetching ./pricing.json');
        }
        return response.json();
      })
      .then(function (config) {
        state.config = config;
        state.projectTypeId = config.projectTypes[0].id;
        state.scopeId = config.projectTypes[0].scopes[0].id;
        state.timelineId = config.timelines[0].id;

        if (els.studioName) {
          els.studioName.textContent = config.agency.name;
        }
        if (els.studioTagline) {
          els.studioTagline.textContent = config.agency.tagline;
        }
        if (els.jsonPreview) {
          els.jsonPreview.textContent = JSON.stringify(config, null, 2);
        }

        render();
      })
      .catch(function (err) {
        showLoadError(
          'This demo fetches ./pricing.json dynamically. Open it via a local or static web server (error: ' + err.message + ').'
        );
      });
  }

  init();
})();
