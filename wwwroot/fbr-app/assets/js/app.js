/* FBR e-Invoicing Frontend - Pure HTML/CSS/JS/jQuery/Bootstrap */
(function ($) {
  'use strict';

  const STORAGE_KEYS = {
    users: 'fbr_users',
    currentUser: 'fbr_current_user',
    invoices: 'fbr_invoices'
  };

  function safeParse(json, fallback) {
    try { return JSON.parse(json); } catch { return fallback; }
  }

  const state = {
    users: safeParse(localStorage.getItem(STORAGE_KEYS.users), {}),
    currentUserId: localStorage.getItem(STORAGE_KEYS.currentUser) || null,
    invoices: safeParse(localStorage.getItem(STORAGE_KEYS.invoices), { sandbox: [], production: [] }),
    env: 'sandbox',
    activeInvoiceIndex: null
  };

  function persistUsers() { localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(state.users)); }
  function persistInvoices() { localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(state.invoices)); }

  function setCurrentUser(userId) {
    state.currentUserId = userId;
    localStorage.setItem(STORAGE_KEYS.currentUser, userId);
  }

  function getCurrentUser() {
    if (!state.currentUserId) return null;
    return state.users[state.currentUserId] || null;
  }

  function logout() {
    state.currentUserId = null;
    localStorage.removeItem(STORAGE_KEYS.currentUser);
    window.location.href = 'login.html';
  }

  function showAlert($container, type, message) {
    const html = [
      '<div class="alert alert-' + type + ' alert-dismissible fade show" role="alert">',
      message,
      '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>',
      '</div>'
    ].join('');
    $container.html(html);
  }

  function todayDateString() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function ensureSeedData() {
    // Seed demo invoice on first run for sandbox only
    const seededFlag = 'fbr_seeded_demo_v1';
    if (localStorage.getItem(seededFlag)) return;

    const demo = {
      header: {
        InvoiceType: 'Sale Invoice',
        InvoiceDate: todayDateString(),
        SellerId: '12345-1234567-1',
        SellerBusinessName: 'Demo Seller Pvt Ltd',
        SellerProvince: 'Punjab',
        SellerAddress: '1 Main Boulevard, Lahore',
        BuyerId: '35202-1234567-1',
        BuyerBusinessName: 'Demo Buyer Traders',
        BuyerProvince: 'Sindh',
        BuyerAddress: '2 Shahrah-e-Faisal, Karachi',
        BuyerRegistrationType: 'Registered',
        InvoiceRefNo: 'INV-' + Date.now(),
        ScenarioId: 'SC-001'
      },
      items: [
        {
          HSCode: '0101.21',
          ProductDescription: 'Sample Product A',
          Rate: '1500',
          UOM: 'PCS',
          Quantity: '2',
          TotalValues: '3000',
          ValueSalesExcludingST: '2800',
          FixedNotifiedOrRetailPrice: '1400'
        }
      ]
    };

    state.invoices.sandbox.push(demo);
    persistInvoices();
    localStorage.setItem(seededFlag, '1');
  }

  function requireAuth() {
    if (!state.currentUserId) {
      window.location.replace('login.html');
      return false;
    }
    return true;
  }

  function requireProfile() {
    const user = getCurrentUser();
    if (user && !user.profileComplete) {
      window.location.replace('profile.html');
      return false;
    }
    return true;
  }

  function bindCommonHeader() {
    $(document).on('click', '[data-action="logout"]', function (e) {
      e.preventDefault();
      logout();
    });
  }

  // Signup Page
  function initSignupPage() {
    const $form = $('#signupForm');
    const $alert = $('#signupAlert');

    // If already logged in, go to dashboard
    if (state.currentUserId) {
      window.location.replace('dashboard.html');
      return;
    }

    $form.on('submit', function (e) {
      e.preventDefault();
      const identifier = String($('#signup-identifier').val() || '').trim();
      const password = String($('#signup-password').val() || '').trim();

      if (!identifier || !password) {
        showAlert($alert, 'warning', 'Please enter NTN/CNIC and password.');
        return;
      }
      if (password.length < 6) {
        showAlert($alert, 'warning', 'Password must be at least 6 characters.');
        return;
      }
      if (state.users[identifier]) {
        showAlert($alert, 'danger', 'An account with this NTN/CNIC already exists.');
        return;
      }

      state.users[identifier] = { password: password, profile: {}, profileComplete: false };
      persistUsers();
      setCurrentUser(identifier);

      showAlert($alert, 'success', 'Account created successfully. Redirecting...');
      setTimeout(function () { window.location.href = 'profile.html'; }, 600);
    });
  }

  // Login Page
  function initLoginPage() {
    const $form = $('#loginForm');
    const $alert = $('#loginAlert');

    if (state.currentUserId) {
      window.location.replace('dashboard.html');
      return;
    }

    $form.on('submit', function (e) {
      e.preventDefault();
      const identifier = String($('#login-identifier').val() || '').trim();
      const password = String($('#login-password').val() || '').trim();

      const user = state.users[identifier];
      if (!user || user.password !== password) {
        showAlert($alert, 'danger', 'Invalid NTN/CNIC or password.');
        return;
      }

      setCurrentUser(identifier);
      showAlert($alert, 'success', 'Login successful. Redirecting...');
      setTimeout(function () { window.location.href = 'profile.html'; }, 400);
    });
  }

  // Profile Page
  function initProfilePage() {
    if (!requireAuth()) return;
    bindCommonHeader();

    const user = getCurrentUser();
    const profile = user && user.profile ? user.profile : {};

    // set max date for DOB
    $('#dob').attr('max', todayDateString());

    // prefill identifier and business name if available
    if (state.currentUserId) {
      $('#identifierReadonly').val(state.currentUserId);
    }

    // prefill profile
    $('#fullName').val(profile.fullName || '');
    $('#dob').val(profile.dob || '');
    $('#contact').val(profile.contact || '');
    $('#email').val(profile.email || '');
    $('#businessName').val(profile.businessName || '');
    $('#businessNature').val(profile.businessNature || '');
    $('#businessService').val(profile.businessService || '');
    $('#businessAddress').val(profile.businessAddress || '');
    $('#staticIp').val(profile.staticIp || '');

    $('#profileForm').on('submit', function (e) {
      e.preventDefault();

      const updated = {
        fullName: String($('#fullName').val() || '').trim(),
        dob: String($('#dob').val() || '').trim(),
        contact: String($('#contact').val() || '').trim(),
        email: String($('#email').val() || '').trim(),
        businessName: String($('#businessName').val() || '').trim(),
        businessNature: String($('#businessNature').val() || '').trim(),
        businessService: String($('#businessService').val() || '').trim(),
        businessAddress: String($('#businessAddress').val() || '').trim(),
        staticIp: String($('#staticIp').val() || '').trim()
      };

      // basic validation
      if (!updated.fullName || !updated.dob || !updated.contact || !updated.email || !updated.businessName || !updated.businessAddress) {
        showAlert($('#profileAlert'), 'warning', 'Please fill all required fields.');
        return;
      }

      state.users[state.currentUserId].profile = updated;
      state.users[state.currentUserId].profileComplete = true;
      persistUsers();

      showAlert($('#profileAlert'), 'success', 'Profile saved successfully. Redirecting to dashboard...');
      setTimeout(function () { window.location.href = 'dashboard.html'; }, 600);
    });
  }

  // Dashboard helpers
  function getEmptyItemRowHtml() {
    return [
      '<tr>',
      '<td><input type="text" class="form-control form-control-sm" name="HSCode" required></td>',
      '<td><input type="text" class="form-control form-control-sm" name="ProductDescription" required></td>',
      '<td><input type="number" step="0.01" class="form-control form-control-sm" name="Rate" required></td>',
      '<td><select class="form-select form-select-sm" name="UOM"><option>PCS</option><option>KG</option><option>LTR</option><option>MTR</option></select></td>',
      '<td><input type="number" step="0.01" class="form-control form-control-sm" name="Quantity" required></td>',
      '<td><input type="number" step="0.01" class="form-control form-control-sm" name="TotalValues" required></td>',
      '<td><input type="number" step="0.01" class="form-control form-control-sm" name="ValueSalesExcludingST" required></td>',
      '<td><input type="number" step="0.01" class="form-control form-control-sm" name="FixedNotifiedOrRetailPrice" required></td>',
      '<td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger remove-item">Remove</button></td>',
      '</tr>'
    ].join('');
  }

  function collectInvoiceFromForm($form) {
    const header = {
      InvoiceType: String($form.find('[name="InvoiceType"]').val() || '').trim(),
      InvoiceDate: String($form.find('[name="InvoiceDate"]').val() || '').trim(),
      SellerId: String($form.find('[name="SellerId"]').val() || '').trim(),
      SellerBusinessName: String($form.find('[name="SellerBusinessName"]').val() || '').trim(),
      SellerProvince: String($form.find('[name="SellerProvince"]').val() || '').trim(),
      SellerAddress: String($form.find('[name="SellerAddress"]').val() || '').trim(),
      BuyerId: String($form.find('[name="BuyerId"]').val() || '').trim(),
      BuyerBusinessName: String($form.find('[name="BuyerBusinessName"]').val() || '').trim(),
      BuyerProvince: String($form.find('[name="BuyerProvince"]').val() || '').trim(),
      BuyerAddress: String($form.find('[name="BuyerAddress"]').val() || '').trim(),
      BuyerRegistrationType: String($form.find('[name="BuyerRegistrationType"]').val() || '').trim(),
      InvoiceRefNo: String($form.find('[name="InvoiceRefNo"]').val() || '').trim(),
      ScenarioId: String($form.find('[name="ScenarioId"]').val() || '').trim()
    };

    const items = [];
    $form.find('table.items tbody tr').each(function () {
      const $row = $(this);
      const item = {
        HSCode: String($row.find('[name="HSCode"]').val() || '').trim(),
        ProductDescription: String($row.find('[name="ProductDescription"]').val() || '').trim(),
        Rate: String($row.find('[name="Rate"]').val() || '').trim(),
        UOM: String($row.find('[name="UOM"]').val() || '').trim(),
        Quantity: String($row.find('[name="Quantity"]').val() || '').trim(),
        TotalValues: String($row.find('[name="TotalValues"]').val() || '').trim(),
        ValueSalesExcludingST: String($row.find('[name="ValueSalesExcludingST"]').val() || '').trim(),
        FixedNotifiedOrRetailPrice: String($row.find('[name="FixedNotifiedOrRetailPrice"]').val() || '').trim()
      };
      items.push(item);
    });

    return { header: header, items: items };
  }

  function setInvoiceToForm($form, invoice) {
    $form.find('[name="InvoiceType"]').val(invoice.header.InvoiceType || '');
    $form.find('[name="InvoiceDate"]').val(invoice.header.InvoiceDate || '');
    $form.find('[name="SellerId"]').val(invoice.header.SellerId || '');
    $form.find('[name="SellerBusinessName"]').val(invoice.header.SellerBusinessName || '');
    $form.find('[name="SellerProvince"]').val(invoice.header.SellerProvince || '');
    $form.find('[name="SellerAddress"]').val(invoice.header.SellerAddress || '');
    $form.find('[name="BuyerId"]').val(invoice.header.BuyerId || '');
    $form.find('[name="BuyerBusinessName"]').val(invoice.header.BuyerBusinessName || '');
    $form.find('[name="BuyerProvince"]').val(invoice.header.BuyerProvince || '');
    $form.find('[name="BuyerAddress"]').val(invoice.header.BuyerAddress || '');
    $form.find('[name="BuyerRegistrationType"]').val(invoice.header.BuyerRegistrationType || '');
    $form.find('[name="InvoiceRefNo"]').val(invoice.header.InvoiceRefNo || '');
    $form.find('[name="ScenarioId"]').val(invoice.header.ScenarioId || '');

    const $tbody = $form.find('table.items tbody').empty();
    if (invoice.items && invoice.items.length) {
      invoice.items.forEach(function (it) {
        const $row = $(getEmptyItemRowHtml());
        $row.find('[name="HSCode"]').val(it.HSCode || '');
        $row.find('[name="ProductDescription"]').val(it.ProductDescription || '');
        $row.find('[name="Rate"]').val(it.Rate || '');
        $row.find('[name="UOM"]').val(it.UOM || 'PCS');
        $row.find('[name="Quantity"]').val(it.Quantity || '');
        $row.find('[name="TotalValues"]').val(it.TotalValues || '');
        $row.find('[name="ValueSalesExcludingST"]').val(it.ValueSalesExcludingST || '');
        $row.find('[name="FixedNotifiedOrRetailPrice"]').val(it.FixedNotifiedOrRetailPrice || '');
        $tbody.append($row);
      });
    } else {
      $tbody.append(getEmptyItemRowHtml());
    }
  }

  function clearInvoiceForm($form) {
    $form[0].reset();
    const $tbody = $form.find('table.items tbody').empty();
    $tbody.append(getEmptyItemRowHtml());
  }

  function renderInvoicesTable(env) {
    const rows = state.invoices[env] || [];
    const $tbody = $('#' + env + '-invoiceTable tbody');
    $tbody.empty();

    if (!rows.length) {
      $tbody.append('<tr><td colspan="5" class="text-center text-muted">No invoices yet.</td></tr>');
      return;
    }

    rows.forEach(function (inv, idx) {
      const tr = [
        '<tr>',
        '<td>' + (idx + 1) + '</td>',
        '<td>' + (inv.header.InvoiceType || '') + '</td>',
        '<td>' + (inv.header.InvoiceDate || '') + '</td>',
        '<td>' + (inv.header.ScenarioId || '') + '</td>',
        '<td class="text-end">',
        '<div class="btn-group btn-group-sm" role="group">',
        '<button type="button" class="btn btn-outline-secondary view-receipt" data-env="' + env + '" data-index="' + idx + '">View</button>',
        '<button type="button" class="btn btn-outline-primary reupload-invoice" data-env="' + env + '" data-index="' + idx + '">Reupload</button>',
        '</div>',
        '</td>',
        '</tr>'
      ].join('');
      $tbody.append(tr);
    });
  }

  function fillReceipt(invoice) {
    const h = invoice.header;
    const $root = $('#receiptRoot');

    $root.find('.r-InvoiceType').text(h.InvoiceType || '');
    $root.find('.r-InvoiceDate').text(h.InvoiceDate || '');
    $root.find('.r-SellerId').text(h.SellerId || '');
    $root.find('.r-SellerBusinessName').text(h.SellerBusinessName || '');
    $root.find('.r-SellerProvince').text(h.SellerProvince || '');
    $root.find('.r-SellerAddress').text(h.SellerAddress || '');
    $root.find('.r-BuyerId').text(h.BuyerId || '');
    $root.find('.r-BuyerBusinessName').text(h.BuyerBusinessName || '');
    $root.find('.r-BuyerProvince').text(h.BuyerProvince || '');
    $root.find('.r-BuyerAddress').text(h.BuyerAddress || '');
    $root.find('.r-BuyerRegistrationType').text(h.BuyerRegistrationType || '');
    $root.find('.r-InvoiceRefNo').text(h.InvoiceRefNo || '');
    $root.find('.r-ScenarioId').text(h.ScenarioId || '');

    const $tbody = $root.find('table.receipt-items tbody').empty();
    (invoice.items || []).forEach(function (it) {
      const tr = [
        '<tr>',
        '<td>' + (it.HSCode || '') + '</td>',
        '<td>' + (it.ProductDescription || '') + '</td>',
        '<td>' + (it.Rate || '') + '</td>',
        '<td>' + (it.UOM || '') + '</td>',
        '<td>' + (it.Quantity || '') + '</td>',
        '<td>' + (it.TotalValues || '') + '</td>',
        '<td>' + (it.ValueSalesExcludingST || '') + '</td>',
        '<td>' + (it.FixedNotifiedOrRetailPrice || '') + '</td>',
        '</tr>'
      ].join('');
      $tbody.append(tr);
    });
  }

  function openReceipt(env, index) {
    const invoice = state.invoices[env][index];
    state.activeInvoiceIndex = index;
    $('#receiptEnv').text(env === 'sandbox' ? 'Sandbox' : 'Production');
    fillReceipt(invoice);
    const modal = new bootstrap.Modal(document.getElementById('receiptModal'));
    modal.show();
  }

  function printReceipt() {
    const printContents = document.getElementById('printArea').innerHTML;
    const win = window.open('', '', 'width=1024,height=768');
    win.document.write('<html><head><title>Invoice Receipt</title>');
    win.document.write('<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">');
    win.document.write('<style>body{padding:24px;} .receipt-container{background:#fff;color:#000;padding:24px;border:1px solid #e9ecef;border-radius:6px;} .receipt-header{border-bottom:1px solid #e9ecef;margin-bottom:16px;padding-bottom:12px;} .receipt-footer{border-top:1px solid #e9ecef;margin-top:16px;padding-top:12px;display:flex;justify-content:space-between;align-items:center;} .receipt-code{font-family:ui-monospace,monospace;font-weight:600;letter-spacing:1px;}</style>');
    win.document.write('</head><body>');
    win.document.write(printContents);
    win.document.write('</body></html>');
    win.document.close();
    win.focus();
    // Delay to ensure styles apply
    setTimeout(function () { win.print(); win.close(); }, 300);
  }

  function downloadReceipt() {
    const html = [
      '<!DOCTYPE html><html><head><meta charset="utf-8"/>',
      '<title>Invoice Receipt</title>',
      '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">',
      '<style>body{padding:24px;} .receipt-container{background:#fff;color:#000;padding:24px;border:1px solid #e9ecef;border-radius:6px;} .receipt-header{border-bottom:1px solid #e9ecef;margin-bottom:16px;padding-bottom:12px;} .receipt-footer{border-top:1px solid #e9ecef;margin-top:16px;padding-top:12px;display:flex;justify-content:space-between;align-items:center;} .receipt-code{font-family:ui-monospace,monospace;font-weight:600;letter-spacing:1px;}</style>',
      '</head><body>',
      document.getElementById('printArea').innerHTML,
      '</body></html>'
    ].join('');

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'invoice-receipt.html';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 0);
  }

  function prefillSellerFromProfile($form) {
    const user = getCurrentUser();
    if (!user || !user.profile) return;
    $form.find('[name="SellerId"]').val(state.currentUserId);
    $form.find('[name="SellerBusinessName"]').val(user.profile.businessName || '');
    $form.find('[name="SellerProvince"]').val(user.profile.businessProvince || $form.find('[name="SellerProvince"]').val());
    $form.find('[name="SellerAddress"]').val(user.profile.businessAddress || '');
  }

  // Dashboard Page
  function initDashboardPage() {
    if (!requireAuth()) return;
    if (!requireProfile()) return;
    bindCommonHeader();
    ensureSeedData();

    // default date limits
    $('[name="InvoiceDate"]').attr('max', todayDateString());

    // determine current env by active tab
    state.env = 'sandbox';

    // Prefill seller fields from profile on both forms
    prefillSellerFromProfile($('#sandbox-invoiceForm'));
    prefillSellerFromProfile($('#production-invoiceForm'));

    // Initialize items table with one row in both forms
    ['sandbox', 'production'].forEach(function (env) {
      const $form = $('#' + env + '-invoiceForm');
      const $tbody = $form.find('table.items tbody');
      if ($tbody.children().length === 0) { $tbody.append(getEmptyItemRowHtml()); }
    });

    // Render initial tables
    renderInvoicesTable('sandbox');
    renderInvoicesTable('production');

    // Handle env tab shown
    $('a[data-bs-toggle="tab"][data-env]').on('shown.bs.tab', function (e) {
      const env = $(this).data('env');
      if (env) state.env = env;
    });

    // Add item buttons
    $(document).on('click', '.add-item', function () {
      const env = $(this).data('env');
      const $form = $('#' + env + '-invoiceForm');
      $form.find('table.items tbody').append(getEmptyItemRowHtml());
    });

    // Remove item
    $(document).on('click', '.remove-item', function () {
      const $tbody = $(this).closest('tbody');
      $(this).closest('tr').remove();
      if ($tbody.children().length === 0) {
        $tbody.append(getEmptyItemRowHtml());
      }
    });

    // Save invoice
    $(document).on('submit', '.invoice-form', function (e) {
      e.preventDefault();
      const $form = $(this);
      const env = $form.data('env');

      const invoice = collectInvoiceFromForm($form);
      // basic required fields
      if (!invoice.header.InvoiceType || !invoice.header.InvoiceDate || !invoice.header.SellerId || !invoice.header.BuyerId) {
        showAlert($form.find('.form-alert'), 'warning', 'Please fill all required fields (InvoiceType, InvoiceDate, Seller/Buyer NTN/CNIC).');
        return;
      }

      // update or add
      const target = state.invoices[env];
      const editingIndex = $form.data('editingIndex');
      if (editingIndex !== undefined && editingIndex !== null && editingIndex !== '') {
        target[Number(editingIndex)] = invoice;
        $form.removeData('editingIndex');
      } else {
        target.push(invoice);
      }

      persistInvoices();
      renderInvoicesTable(env);
      showAlert($form.find('.form-alert'), 'success', 'Invoice saved successfully.');
      clearInvoiceForm($form);
      prefillSellerFromProfile($form);

      // switch to View tab for this env
      $('a[href="#' + env + '-view"]').tab('show');
    });

    // View receipt
    $(document).on('click', '.view-receipt', function () {
      const env = $(this).data('env');
      const index = Number($(this).data('index'));
      openReceipt(env, index);
    });

    // Reupload (edit)
    $(document).on('click', '.reupload-invoice', function () {
      const env = $(this).data('env');
      const index = Number($(this).data('index'));
      const invoice = state.invoices[env][index];
      const $form = $('#' + env + '-invoiceForm');
      setInvoiceToForm($form, invoice);
      $form.data('editingIndex', index);
      $('a[href="#' + env + '-create"]').tab('show');
      $('html, body').animate({ scrollTop: $form.offset().top - 80 }, 200);
    });

    // Receipt actions
    $('#btnPrint').on('click', printReceipt);
    $('#btnDownload').on('click', downloadReceipt);
  }

  // Router
  function init() {
    const page = (document.body.getAttribute('data-page') || '').toLowerCase();
    switch (page) {
      case 'signup': return initSignupPage();
      case 'login': return initLoginPage();
      case 'profile': return initProfilePage();
      case 'dashboard': return initDashboardPage();
      default: break;
    }
  }

  $(init);

})(jQuery);
