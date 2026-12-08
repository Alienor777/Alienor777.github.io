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

  function isMonthlyModel(billingModel) {
    return String(billingModel || '').toLowerCase() === 'monthly';
  }

  function resolveOptionBillingModel(option, projectBillingModel) {
    if (option && typeof option.billingModel === 'string' && option.billingModel.trim() !== '') {
      return isMonthlyModel(option.billingModel) ? 'monthly' : 'one-off';
    }
    return isMonthlyModel(projectBillingModel) ? 'monthly' : 'one-off';
  }

  function getApplicableOptions(config, projectTypeId) {
    if (!config || !Array.isArray(config.options)) {
      return [];
    }
    return config.options.filter(function (opt) {
      return !Array.isArray(opt.appliesTo) || opt.appliesTo.indexOf(projectTypeId) !== -1;
    });
  }

  function computeBucket(basePrice, scopePrice, optionsTotal, multiplier, spread, step) {
    var subtotal = basePrice + scopePrice + optionsTotal;
    if (subtotal <= 0) {
      return null;
    }

    var estimatedMid = Math.round(subtotal * multiplier);
    var timelineAdjustment = estimatedMid - subtotal;
    var floorPrice = basePrice > 0 ? basePrice : optionsTotal;

    var minPrice = Math.max(step, floorPrice, Math.floor((estimatedMid * (1 - spread)) / step) * step);
    var maxPrice = Math.ceil((estimatedMid * (1 + spread)) / step) * step;
    if (maxPrice < minPrice) {
      maxPrice = minPrice;
    }

    return {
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

  function formatEstimateRange(estimate) {
    var sym = estimate.currencySymbol || '£';
    if (estimate.oneOff && estimate.monthly) {
      return (
        formatCurrency(estimate.oneOff.minPrice, sym) +
        ' – ' +
        formatCurrency(estimate.oneOff.maxPrice, sym) +
        ' one-off + ' +
        formatCurrency(estimate.monthly.minPrice, sym) +
        ' – ' +
        formatCurrency(estimate.monthly.maxPrice, sym) +
        ' /month'
      );
    }
    if (estimate.monthly) {
      return (
        formatCurrency(estimate.monthly.minPrice, sym) +
        ' – ' +
        formatCurrency(estimate.monthly.maxPrice, sym) +
        ' /month'
      );
    }
    var minP = estimate.oneOff ? estimate.oneOff.minPrice : estimate.minPrice;
    var maxP = estimate.oneOff ? estimate.oneOff.maxPrice : estimate.maxPrice;
    return formatCurrency(minP, sym) + ' – ' + formatCurrency(maxP, sym);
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

    var multiplier = Number(timeline.multiplier);
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      throw new Error('Invalid timeline multiplier for: ' + timeline.id);
    }

    var spreadPercent = Number(config.rangeSpreadPercent);
    var spread = Number.isFinite(spreadPercent) && spreadPercent >= 0 ? spreadPercent / 100 : 0.1;
    var step = Number(config.roundingStep) > 0 ? Number(config.roundingStep) : 50;

    var projectIsMonthly = isMonthlyModel(projectType.billingModel);
    var basePrice = Number(projectType.basePrice) || 0;
    var scopePrice = Number(scope.price) || 0;

    var normalizedOptions = selectedOptions.map(function (o) {
      return {
        id: o.id,
        label: o.label,
        price: Number(o.price) || 0,
        billingModel: resolveOptionBillingModel(o, projectType.billingModel)
      };
    });

    var oneOffOptionsTotal = 0;
    var monthlyOptionsTotal = 0;
    normalizedOptions.forEach(function (opt) {
      if (opt.billingModel === 'monthly') {
        monthlyOptionsTotal += opt.price;
      } else {
        oneOffOptionsTotal += opt.price;
      }
    });

    var oneOff = computeBucket(
      projectIsMonthly ? 0 : basePrice,
      projectIsMonthly ? 0 : scopePrice,
      oneOffOptionsTotal,
      multiplier,
      spread,
      step
    );
    var monthly = computeBucket(
      projectIsMonthly ? basePrice : 0,
      projectIsMonthly ? scopePrice : 0,
      monthlyOptionsTotal,
      multiplier,
      spread,
      step
    );

    var optionsTotal = oneOffOptionsTotal + monthlyOptionsTotal;
    var subtotal = basePrice + scopePrice + optionsTotal;
    var estimatedMid = (oneOff ? oneOff.estimatedMid : 0) + (monthly ? monthly.estimatedMid : 0);
    var timelineAdjustment = (oneOff ? oneOff.timelineAdjustment : 0) + (monthly ? monthly.timelineAdjustment : 0);
    var minPrice = (oneOff ? oneOff.minPrice : 0) + (monthly ? monthly.minPrice : 0);
    var maxPrice = (oneOff ? oneOff.maxPrice : 0) + (monthly ? monthly.maxPrice : 0);

    var billingSummary = oneOff && monthly ? 'mixed' : (monthly ? 'monthly' : 'one-off');

    var currencySymbol = (config.agency && config.agency.currencySymbol) || '£';
    var currency = (config.agency && config.agency.currency) || 'GBP';
    var agencyName = (config.agency && config.agency.name) || 'Agency';

    var result = {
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
      selectedOptions: normalizedOptions,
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
      maxPrice: maxPrice,
      billingSummary: billingSummary,
      oneOff: oneOff,
      monthly: monthly
    };

    result.formattedRange = formatEstimateRange(result);
    return result;
  }

  function formatSummary(estimate) {
    var sym = estimate.currencySymbol;
    var projectIsMonthly = isMonthlyModel(estimate.projectType.billingModel);
    var projectSuffix = projectIsMonthly ? ' /month' : '';
    var rangeText = formatEstimateRange(estimate);
    var rangeLine = estimate.billingSummary === 'one-off'
      ? 'Estimated range: ' + rangeText + ' (' + estimate.projectType.billingLabel + ')'
      : 'Estimated range: ' + rangeText;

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
      rangeLine,
      '',
      'Breakdown:',
      '- Base (' + estimate.projectType.name + '): ' + formatCurrency(estimate.basePrice, sym) + projectSuffix,
      '- Scope (' + estimate.scope.label + '): ' + formatCurrency(estimate.scopePrice, sym) + projectSuffix
    ];

    estimate.selectedOptions.forEach(function (opt) {
      var optSuffix = isMonthlyModel(opt.billingModel) ? ' /month' : '';
      lines.push('- Option (' + opt.label + '): ' + formatCurrency(opt.price, sym) + optSuffix);
    });

    if (estimate.timelineAdjustment !== 0) {
      if (estimate.oneOff && estimate.monthly) {
        var adjParts = [];
        if (estimate.oneOff.timelineAdjustment !== 0) {
          adjParts.push('+' + formatCurrency(estimate.oneOff.timelineAdjustment, sym) + ' one-off');
        }
        if (estimate.monthly.timelineAdjustment !== 0) {
          adjParts.push('+' + formatCurrency(estimate.monthly.timelineAdjustment, sym) + ' /month');
        }
        lines.push('- Timeline adjustment (' + estimate.timeline.label + '): ' + adjParts.join(' + '));
      } else {
        var adjSuffix = estimate.monthly ? ' /month' : '';
        lines.push('- Timeline adjustment (' + estimate.timeline.label + '): +' + formatCurrency(estimate.timelineAdjustment, sym) + adjSuffix);
      }
    }

    lines.push('');
    lines.push('Note: Indicative estimate generated from pricing.json (fictitious demo prices).');
    return lines.join('\n');
  }

  return {
    formatCurrency: formatCurrency,
    formatEstimateRange: formatEstimateRange,
    getApplicableOptions: getApplicableOptions,
    calculateEstimate: calculateEstimate,
    formatSummary: formatSummary
  };
});
