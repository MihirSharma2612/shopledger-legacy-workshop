var test = require('node:test');
var assert = require('node:assert/strict');

var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('billing applies the HSN slab to post-discount value', function () {
  var orderItems = [
    { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 1 }
  ];

  var totals = pricing.computeTotals(orderItems, '');

  assert.deepEqual({
    subtotal: totals.subtotal,
    discount: totals.discount,
    taxable: totals.taxable,
    tax: totals.tax,
    cgst: totals.cgst,
    sgst: totals.sgst,
    total: totals.total
  }, {
    subtotal: 100,
    discount: 0,
    taxable: 100,
    tax: 5,
    cgst: 2.5,
    sgst: 2.5,
    total: 105
  });
});

test('invoice uses the HSN slab when line has no gstRate', function () {
  var order = {
    id: 1,
    items: [
      { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 1 }
    ],
    coupon: ''
  };

  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: figures.subtotal,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    lineGstPercent: figures.rows[0].gstPercent,
    lineTax: figures.rows[0].lineTax
  }, {
    subtotal: 100,
    tax: 5,
    cgst: 2.5,
    sgst: 2.5,
    total: 105,
    lineGstPercent: 5,
    lineTax: 5
  });
});

test('invoice honors coupon cap and matches billing discount and tax', function () {
  var orderItems = [
    { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 5000, qty: 1 }
  ];
  var billed = pricing.computeTotals(orderItems, 'WHOLESALE15');
  var order = {
    id: 2,
    items: orderItems,
    coupon: 'WHOLESALE15',
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  };

  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    billedDiscount: billed.discount,
    billedTax: billed.tax,
    billedTotal: billed.total,
    invoiceDiscount: figures.discount,
    invoiceTax: figures.tax,
    invoiceTotal: figures.total
  }, {
    billedDiscount: 400,
    billedTax: 230,
    billedTotal: 4830,
    invoiceDiscount: 400,
    invoiceTax: 230,
    invoiceTotal: 4830
  });
});

test('GST reconciliation reports matching billed and invoice amount and tax', function () {
  var orderItems = [
    { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 5000, qty: 1 }
  ];
  var billed = pricing.computeTotals(orderItems, 'WHOLESALE15');
  var order = {
    id: 3,
    date: '28/11/2026',
    customer: 'In-memory customer',
    items: orderItems,
    coupon: 'WHOLESALE15',
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  };

  var reconciliation = reports.getGstReconciliation({ orders: [order] });

  assert.equal(reconciliation.totalChecked, 1);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.totalDelta, 0);
  assert.deepEqual({
    ledgerTax: reconciliation.rows[0].ledgerTax,
    invoiceTax: reconciliation.rows[0].invoiceTax,
    ledgerTotal: reconciliation.rows[0].ledgerTotal,
    invoiceTotal: reconciliation.rows[0].invoiceTotal,
    delta: reconciliation.rows[0].delta,
    matched: reconciliation.rows[0].matched
  }, {
    ledgerTax: 230,
    invoiceTax: 230,
    ledgerTotal: 4830,
    invoiceTotal: 4830,
    delta: 0,
    matched: true
  });
});

test('invoice GST breakdown and total match the billed order', function () {
  var orderItems = [
    { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 640, qty: 4 }
  ];
  var billed = pricing.computeTotals(orderItems, 'WHOLESALE15');
  var order = {
    id: 4,
    items: orderItems,
    coupon: 'WHOLESALE15',
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  };

  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    lineGstPercent: figures.rows[0].gstPercent,
    lineTax: figures.rows[0].lineTax
  }, {
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    cgst: billed.cgst,
    sgst: billed.sgst,
    total: billed.total,
    lineGstPercent: 5,
    lineTax: billed.lines[0].tax
  });
});
