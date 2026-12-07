(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AgencyEstimatorCalculator = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function formatCurrency(amount, symbol) {
    var safeSymbol = symbol || '£';
    var rounded = Math.round(Number(amount) || 0);
    var sign = rounded < 0 ? '-' : '';
    var abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + safeSymbol + abs;
  }

  function getApplicableOptions(config, projectTypeId) {
    if (!config || !Array.isArray(config.options)) {
      return [];
    }
    return config.options.filter(function (opt) {
      return !Array.isArray(opt.appliesTo) || opt.appliesTo.indexOf(projectTypeId) !== -1;
    });
  }

  function calculateEstimate(config, selection) {
    if (!config || typeof config !== 'object') {
      throw new Error('Pricing configuration is required.');
    }
    if (!selection || typeof selection !== 'object') {
      throw new Error('Selection is required.');
    }

    var projectType = (config.projectTypes || []).find(function (p) {
      return p.id === selection.projectTypeId;
    });
    if (!projectType) {
      throw new Error('Invalid project type: ' + selection.projectTypeId);
    }

    var scope = (projectType.scopes || []).find(function (s) {
      return s.id === selection.scopeId;
    });
    if (!scope) {
      throw new Error('Invalid scope "' + selection.scopeId + '" for project type "' + projectType.id + '"');
    }

    var timeline = (config.timelines || []).find(function (t) {
      return t.id === selection.timelineId;
    });
    if (!timeline) {
      throw new Error('Invalid timeline: ' + selection.timelineId);
    }

    var applicableOptions = getApplicableOptions(config, projectType.id);
    var requestedOptionIds = Array.isArray(selection.optionIds) ? selection.optionIds : [];
    var seen = {};
    var selectedOptions = [];

    requestedOptionIds.forEach(function (optId) {
      if (seen[optId]) {
        return;
      }
      seen[optId] = true;
      var match = applicableOptions.find(function (o) {
        return o.id === optId;
      });
      if (!match) {
        throw new Error('Option "' + optId + '" is not valid for project type "' + projectType.id + '"');
      }
      selectedOptions.push(match);
    });

    var basePrice = Number(projectType.basePrice) || 0;
    var scopePrice = Number(scope.price) || 0;
    var optionsTotal = selectedOptions.reduce(function (sum, opt) {
      return sum + (Number(opt.price) || 0);
    }, 0);

    var subtotal = basePrice + scopePrice + optionsTotal;
    var multiplier = Number(timeline.multiplier);
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      throw new Error('Invalid timeline multiplier for: ' + timeline.id);
    }

    var estimatedMid = Math.round(subtotal * multiplier);
    var timelineAdjustment = estimatedMid - subtotal;

    var spreadPercent = Number(config.rangeSpreadPercent);
    var spread = Number.isFinite(spreadPercent) && spreadPercent >= 0 ? spreadPercent / 100 : 0.1;
    var step = Number(config.roundingStep) > 0 ? Number(config.roundingStep) : 50;

    var minPrice = Math.max(step, basePrice, Math.floor((estimatedMid * (1 - spread)) / step) * step);
    var maxPrice = Math.ceil((estimatedMid * (1 + spread)) / step) * step;
    if (maxPrice < minPrice) {
      maxPrice = minPrice;
    }

    var currencySymbol = (config.agency && config.agency.currencySymbol) || '£';
    var currency = (config.agency && config.agency.currency) || 'GBP';
    var agencyName = (config.agency && config.agency.name) || 'Agency';

    return {
      agencyName: agencyName,
      currency: currency,
      currencySymbol: currencySymbol,
      projectType: {
        id: projectType.id,
        name: projectType.name,
        billingModel: projectType.billingModel,
        billingLabel: projectType.billingLabel
      },
      scope: {
        id: scope.id,
        label: scope.label,
        price: scopePrice
      },
      selectedOptions: selectedOptions.map(function (o) {
        return { id: o.id, label: o.label, price: Number(o.price) || 0 };
      }),
      timeline: {
        id: timeline.id,
        label: timeline.label,
        multiplier: multiplier
      },
      basePrice: basePrice,
      scopePrice: scopePrice,
      optionsTotal: optionsTotal,
      subtotal: subtotal,
      timelineAdjustment: timelineAdjustment,
      estimatedMid: estimatedMid,
      minPrice: minPrice,
      maxPrice: maxPrice
    };
  }

  function formatSummary(estimate) {
    var sym = estimate.currencySymbol;
    var lines = [
      estimate.agencyName + ' — Project Estimate (Demo)',
      '========================================',
      'Project type: ' + estimate.projectType.name + ' (' + estimate.projectType.billingLabel + ')',
      'Scope: ' + estimate.scope.label,
      'Options: ' + (estimate.selectedOptions.length > 0
        ? estimate.selectedOptions.map(function (o) { return o.label; }).join(', ')
        : 'None'),
      'Timeline: ' + estimate.timeline.label,
      '',
      'Estimated range: ' + formatCurrency(estimate.minPrice, sym) + ' – ' + formatCurrency(estimate.maxPrice, sym) + ' (' + estimate.projectType.billingLabel + ')',
      '',
      'Breakdown:',
      '- Base (' + estimate.projectType.name + '): ' + formatCurrency(estimate.basePrice, sym),
      '- Scope (' + estimate.scope.label + '): ' + formatCurrency(estimate.scopePrice, sym)
    ];

    estimate.selectedOptions.forEach(function (opt) {
      lines.push('- Option (' + opt.label + '): ' + formatCurrency(opt.price, sym));
    });

    if (estimate.timelineAdjustment !== 0) {
      lines.push('- Timeline adjustment (' + estimate.timeline.label + '): +' + formatCurrency(estimate.timelineAdjustment, sym));
    }

    lines.push('');
    lines.push('Note: Indicative estimate generated from pricing.json (fictitious demo prices).');
    return lines.join('\n');
  }

  return {
    formatCurrency: formatCurrency,
    getApplicableOptions: getApplicableOptions,
    calculateEstimate: calculateEstimate,
    formatSummary: formatSummary
  };
});
