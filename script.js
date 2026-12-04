// =========================================================================
    // COLUMN DEFINITIONS (BLUE A-P + ORANGE Q-X)
    // =========================================================================
    // SHEET LAYOUT: headers drive the Studio table, the export and next year's import
    // =========================================================================
    const FIELD_DEFS = [
      { key: 'userId', names: ['User ID', 'UserID'], width: 12, sticky: true, mono: true, isNumber: true },
      { key: 'firmName', names: ['User Name: (Firm Name)', 'Firm Name', 'User Name'], width: 28 },
      { key: 'tradeBusiness', names: ['Trade / Business'], width: 24 },
      { key: 'contactPerson', names: ['Contact Person'], width: 20 },
      { key: 'natureOfBusiness', names: ['Nature of Business'], width: 20 },
      { key: 'dealerName', names: ['Dealer Name'], width: 22 },
      { key: 'tradeType', names: ['Trade Type / (Organizational Status)', 'Trade Type'], width: 24 },
      { key: 'mobile1', names: ['Mobile1', 'Mobile 1'], width: 15, mono: true, isNumber: true },
      { key: 'mobile2', names: ['Mobile2', 'Mobile 2'], width: 15, mono: true, isNumber: true },
      { key: 'email1', names: ['Email 1'], width: 24 },
      { key: 'email2', names: ['Email 2'], width: 24 },
      { key: 'city', names: ['City'], width: 16 },
      { key: 'state', names: ['State'], width: 18 },
      { key: 'issuedDate', names: ['License Issued Date', 'Issued Date'], width: 16, isDate: true, mono: true },
      { key: 'lastActiveDate', names: ['Last Active Date'], width: 16, isDate: true, mono: true },
      { key: 'licenseType', names: ['License Type'], width: 24 },
      { key: 'expiryDate', names: ['License Expiry Date', 'Expiry Date'], width: 17, isDate: true, mono: true },
      { key: 'daysLeft', names: ['=TODAY()', 'Days Left'], width: 13, mono: true },
      { key: 'newExpiryDate', names: ['New Expiry Date'], width: 16, isDate: true, mono: true },
      { key: 'lastFollowUp', names: ['Last Follow up'], width: 15, isDate: true, mono: true },
      { key: 'nextFollow', names: ['Next Follow', 'Next Follow up'], width: 15, isDate: true, mono: true },
      { key: 'renewedStatus', names: ['Renewd Status', 'Renewed Status'], width: 18, isStatus: true },
      { key: 'bottleneck', names: ['Bottleneck', 'Bottle neck'], width: 22 },
      { key: 'feedback', names: ['Feedback'], width: 42, isFeedback: true },
      { key: 'lastPaymentDetails', names: ['Last Payment Details'], width: 26 },
      { key: 'orangeStatus', names: ['STATUS'], width: 14 },
      { key: 'lastRenewalAmount', names: ['Last Renewal amount'], width: 18, mono: true },
      { key: 'renewalManager', names: ['Renewal Manager'], width: 18 }
    ];

    const DEFAULT_HEADERS = [
      'User ID', 'User Name: (Firm Name)', 'Trade / Business', 'Contact Person', 'Nature of Business',
      'Dealer Name', 'Trade Type / (Organizational Status)', 'Mobile1', 'Mobile2', 'Email 1', 'Email 2',
      'City', 'State', 'License Issued Date', 'Last Active Date', 'License Expiry Date', '=TODAY()',
      'New Expiry Date', 'Last Follow up', 'Next Follow', 'Renewd Status', 'Bottleneck', 'Feedback',
      'Renewal Manager'
    ];

    // Today's date as shown in the sheet's column Q heading, e.g. 4-Dec-26
    const todayHeader = () => {
      const [dd, mmm, yyyy] = formatDisplayDate(new Date()).split('-');
      return `${Number(dd)}-${mmm}-${yyyy.slice(2)}`;
    };

    const headerKey = h => String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    function buildColumns(headers) {
      const defs = headers.map(label => FIELD_DEFS.find(f => f.names.some(n => headerKey(n) === headerKey(label))));
      // Follow-up (orange) columns start at the days column, or else at New Expiry Date
      let split = defs.findIndex(f => f && (f.key === 'daysLeft' || f.key === 'newExpiryDate'));
      if (split < 0) split = headers.length;
      return headers.map((label, i) => ({
        width: 18,
        ...defs[i],
        key: defs[i] ? defs[i].key : `x:${headerKey(label)}`,
        label,
        group: i < split ? 'blue' : 'orange'
      }));
    }

    const RENEWAL_ALL_COLUMNS = buildColumns(DEFAULT_HEADERS);
    const OLD_ALL_COLUMNS = buildColumns(DEFAULT_HEADERS);

    const FOCUS_KEYS = new Set([
      'userId', 'firmName', 'mobile1', 'city', 'expiryDate',
      'daysLeft', 'renewedStatus', 'bottleneck', 'feedback', 'renewalManager'
    ]);

    // =========================================================================
    // PERSISTENT ADMIN CONFIG (API URL, ADMIN PASSWORD, RENEWAL MANAGERS)
    // =========================================================================
    const CONFIG_STORAGE_KEY = 'rrs_admin_config_v1';

    // PASTE YOUR APPS SCRIPT WEB APP URL BETWEEN THE QUOTES (it ends with /exec).
    // Every browser and user will then use it. Note: anyone who can see this file can see the URL.
    const SHARED_GSHEET_URL = 'https://script.google.com/macros/s/AKfycbwJgwZYhlqQNWVe7nNTpuWGb6EmiTRv0Kk6zn1EZw2arQdh_dwYm2pkjtucGIQ_MCVE/exec';

    function loadAdminConfig() {
      const defaults = {
        adminPassword: 'admin123',
        gsheetUrl: SHARED_GSHEET_URL,
        managers: [
          { name: 'Anchal', pin: '1234' },
          { name: 'Pooja', pin: '1234' }
        ]
      };
      try {
        const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          years: parsed.years || null,
          adminPassword: parsed.adminPassword || defaults.adminPassword,
          gsheetUrl: (typeof parsed.gsheetUrl === 'string' && parsed.gsheetUrl.trim()) ? parsed.gsheetUrl.trim() : SHARED_GSHEET_URL,
          managers: Array.isArray(parsed.managers) && parsed.managers.length > 0 ? parsed.managers : defaults.managers
        };
      } catch {
        return defaults;
      }
    }

    function saveAdminConfig() {
      try {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(state.config));
      } catch (e) {
        console.warn('Could not persist config:', e);
      }
    }

    // =========================================================================
    // APPLICATION STATE
    // =========================================================================
    const initialConfig = loadAdminConfig();
    const state = {
      config: initialConfig,
      auth: {
        isLoggedIn: false,
        role: null,        // 'admin' | 'manager'
        username: null
      },
      controlPanelRows: [],
      controlPanelSheetName: '',
      oldOrangeMap: new Map(),      // Orange data from uploaded Old Sheet tab(s)
      renewalOrangeMap: new Map(),  // Orange data from uploaded Renewal 2026 tab(s)
      orangeMap: new Map(),         // Combined lookup map (Old Sheet + Renewal 2026)
      orangeSheetsUsed: [],
      refRows: [],
      renewalRows: [],
      oldRows: [],
      studioRenewalRows: null,      // Isolated Studio export rows (protected from GSheet sync)
      studioOldRows: null,
      qHeaders: { renewal: '', old: '' }, // header text of column Q in each sheet
      sheetYear: null, // year of the renewal tab currently loaded from Google Sheet
      reconciled: false,
      activeTab: 'renewal', // 'renewal' | 'old'
      viewMode: 'all',      // 'all' | 'focus'
      matchFilter: 'all',   // 'all' | 'matched' | 'unmatched'
      searchQuery: '',
      currentPage: 1,
      pageSize: 50,

      // Team Working Portal State
      working: {
        isOpen: false,
        manager: null,
        gsheetUrl: initialConfig.gsheetUrl || '',
        parent: 'renewal',    // 'renewal' | 'old' | 'mine'
        child: 'all',
        expandedParents: { renewal: true, old: true, mine: true },
        searchQuery: '',
        currentPage: 1,
        pageSize: 50,
        updatedCount: 0,
        editingSheet: null,
        editingRecord: null
      }
    };

    // =========================================================================
    // DOM REFERENCES
    // =========================================================================
    const el = {
      loadingOverlay: document.getElementById('loadingOverlay'),
      loadingTitle: document.getElementById('loadingTitle'),
      loadingSub: document.getElementById('loadingSub'),
      toastContainer: document.getElementById('toastContainer'),
      studioStepNav: document.getElementById('studioStepNav'),
      stepPill1: document.getElementById('stepPill1'),
      stepPill2: document.getElementById('stepPill2'),
      stepPill3: document.getElementById('stepPill3'),
      navRoleBadge: document.getElementById('navRoleBadge'),
      navRoleText: document.getElementById('navRoleText'),
      btnAdminSettings: document.getElementById('btnAdminSettings'),
      btnGoToWorking: document.getElementById('btnGoToWorking'),
      btnDownload: document.getElementById('btnDownload'),
      btnReset: document.getElementById('btnReset'),
      btnGlobalLogout: document.getElementById('btnGlobalLogout'),
      studioView: document.getElementById('studioView'),

      // Upload Card 1
      dropZone1: document.getElementById('dropZone1'),
      fileInput1: document.getElementById('fileInput1'),
      loadedFile1: document.getElementById('loadedFile1'),
      file1Name: document.getElementById('file1Name'),
      file1Sheet: document.getElementById('file1Sheet'),
      file1Rows: document.getElementById('file1Rows'),
      badgeFile1: document.getElementById('badgeFile1'),
      btnChangeFile1: document.getElementById('btnChangeFile1'),

      // Upload Card 2
      dropZone2: document.getElementById('dropZone2'),
      fileInput2: document.getElementById('fileInput2'),
      loadedFile2: document.getElementById('loadedFile2'),
      file2Name: document.getElementById('file2Name'),
      file2Tabs: document.getElementById('file2Tabs'),
      file2Ids: document.getElementById('file2Ids'),
      badgeFile2: document.getElementById('badgeFile2'),
      btnChangeFile2: document.getElementById('btnChangeFile2'),

      // Filter Controls
      targetYear: document.getElementById('targetYear'),
      renewalStatusFilter: document.getElementById('renewalStatusFilter'),
      renewalSortOrder: document.getElementById('renewalSortOrder'),
      oldStartYear: document.getElementById('oldStartYear'),
      oldEndYear: document.getElementById('oldEndYear'),
      oldStatusFilter: document.getElementById('oldStatusFilter'),
      oldSortOrder: document.getElementById('oldSortOrder'),
      chkFetchOld: document.getElementById('chkFetchOld'),
      chkExcludeConverted: document.getElementById('chkExcludeConverted'),
      liveStatusDot: document.getElementById('liveStatusDot'),
      liveStatusText: document.getElementById('liveStatusText'),
      btnProcess: document.getElementById('btnProcess'),

      // KPIs
      kpiStrip: document.getElementById('kpiStrip'),
      kpiTotalCP: document.getElementById('kpiTotalCP'),
      kpiRenewalCount: document.getElementById('kpiRenewalCount'),
      kpiRenewalSub: document.getElementById('kpiRenewalSub'),
      kpiOldCount: document.getElementById('kpiOldCount'),
      kpiOldSub: document.getElementById('kpiOldSub'),
      kpiMatchedCount: document.getElementById('kpiMatchedCount'),
      kpiMatchPct: document.getElementById('kpiMatchPct'),
      kpiMatchBar: document.getElementById('kpiMatchBar'),

      // Studio Data Table
      tabRenewal: document.getElementById('tabRenewal'),
      tabOld: document.getElementById('tabOld'),
      tabRenewalBadge: document.getElementById('tabRenewalBadge'),
      tabOldBadge: document.getElementById('tabOldBadge'),
      btnViewAll: document.getElementById('btnViewAll'),
      btnViewFocus: document.getElementById('btnViewFocus'),
      searchInput: document.getElementById('searchInput'),
      tab1InfoBadge: document.getElementById('tab1InfoBadge'),
      matchFilterGroup: document.getElementById('matchFilterGroup'),
      tableHead: document.getElementById('tableHead'),
      tableBody: document.getElementById('tableBody'),
      previewCountInfo: document.getElementById('previewCountInfo'),
      btnFirstPage: document.getElementById('btnFirstPage'),
      btnPrevPage: document.getElementById('btnPrevPage'),
      btnNextPage: document.getElementById('btnNextPage'),
      pageNumbers: document.getElementById('pageNumbers'),

      // Feedback Modal
      feedbackModal: document.getElementById('feedbackModal'),
      modalUserId: document.getElementById('modalUserId'),
      modalStatusBadge: document.getElementById('modalStatusBadge'),
      modalFirmName: document.getElementById('modalFirmName'),
      modalManager: document.getElementById('modalManager'),
      modalLastFollow: document.getElementById('modalLastFollow'),
      modalNextFollow: document.getElementById('modalNextFollow'),
      modalBottleneck: document.getElementById('modalBottleneck'),
      modalFeedbackBody: document.getElementById('modalFeedbackBody'),
      btnCloseModal: document.getElementById('btnCloseModal'),
      btnCloseModalFooter: document.getElementById('btnCloseModalFooter'),

      // Team Working Portal Elements
      workingView: document.getElementById('workingView'),
      workingLoginScreen: document.getElementById('workingLoginScreen'),
      workingLoginForm: document.getElementById('workingLoginForm'),
      loginManagerSelect: document.getElementById('loginManagerSelect'),
      loginPinInput: document.getElementById('loginPinInput'),
      workingDashboard: document.getElementById('workingDashboard'),
      workingSidebar: document.getElementById('workingSidebar'),
      mobileSidebarBackdrop: document.getElementById('mobileSidebarBackdrop'),
      btnOpenMobileSidebar: document.getElementById('btnOpenMobileSidebar'),
      btnCloseMobileSidebar: document.getElementById('btnCloseMobileSidebar'),
      sidebarManagerAvatar: document.getElementById('sidebarManagerAvatar'),
      sidebarManagerName: document.getElementById('sidebarManagerName'),
      workingSidebarNav: document.getElementById('workingSidebarNav'),
      sidebarSyncDot: document.getElementById('sidebarSyncDot'),
      sidebarSyncLabel: document.getElementById('sidebarSyncLabel'),
      btnOpenGsheetModal: document.getElementById('btnOpenGsheetModal'),
      sidebarFooterBtnRow: document.getElementById('sidebarFooterBtnRow'),
      btnBackToStudio: document.getElementById('btnBackToStudio'),
      btnWorkingLogout: document.getElementById('btnWorkingLogout'),
      workingBreadcrumbParent: document.getElementById('workingBreadcrumbParent'),
      workingBreadcrumbChild: document.getElementById('workingBreadcrumbChild'),
      workingSectionTitle: document.getElementById('workingSectionTitle'),
      gsheetStatusPill: document.getElementById('gsheetStatusPill'),
      workStatTotal: document.getElementById('workStatTotal'),
      workStatConverted: document.getElementById('workStatConverted'),
      workStatInterested: document.getElementById('workStatInterested'),
      workStatUpdated: document.getElementById('workStatUpdated'),
      workingSearchInput: document.getElementById('workingSearchInput'),
      workingTableHead: document.getElementById('workingTableHead'),
      workingTableBody: document.getElementById('workingTableBody'),
      workingCountInfo: document.getElementById('workingCountInfo'),
      btnWorkPrev: document.getElementById('btnWorkPrev'),
      btnWorkNext: document.getElementById('btnWorkNext'),
      workPageBadge: document.getElementById('workPageBadge'),

      // Pop-up Orange Update Modal
      updateOrangeModal: document.getElementById('updateOrangeModal'),
      editModalSheetBadge: document.getElementById('editModalSheetBadge'),
      editModalUserId: document.getElementById('editModalUserId'),
      editModalFirmName: document.getElementById('editModalFirmName'),
      editModalMeta: document.getElementById('editModalMeta'),
      editNewExpiry: document.getElementById('editNewExpiry'),
      editLastFollow: document.getElementById('editLastFollow'),
      editNextFollow: document.getElementById('editNextFollow'),
      editRenewedStatus: document.getElementById('editRenewedStatus'),
      editBottleneck: document.getElementById('editBottleneck'),
      editRenewalManager: document.getElementById('editRenewalManager'),
      editOldExtraFields: document.getElementById('editOldExtraFields'),
      editLastPayment: document.getElementById('editLastPayment'),
      editOrangeStatus: document.getElementById('editOrangeStatus'),
      editLastAmount: document.getElementById('editLastAmount'),
      editQuickNote: document.getElementById('editQuickNote'),
      btnAppendNote: document.getElementById('btnAppendNote'),
      editFeedback: document.getElementById('editFeedback'),
      editQLabel: document.getElementById('editQLabel'),
      editQValue: document.getElementById('editQValue'),
      btnCloseEditModal: document.getElementById('btnCloseEditModal'),
      btnCancelEditModal: document.getElementById('btnCancelEditModal'),
      btnSaveOrangeUpdate: document.getElementById('btnSaveOrangeUpdate'),

      // Google Sheet Setup Modal
      gsheetSetupModal: document.getElementById('gsheetSetupModal'),
      modalGsheetUrlInput: document.getElementById('modalGsheetUrlInput'),
      btnTestGsheetUrl: document.getElementById('btnTestGsheetUrl'),
      btnSaveGsheetUrl: document.getElementById('btnSaveGsheetUrl'),
      btnCopyAppsScript: document.getElementById('btnCopyAppsScript'),
      appsScriptCodeBox: document.getElementById('appsScriptCodeBox'),
      btnDownloadStandaloneHtml: document.getElementById('btnDownloadStandaloneHtml'),
      btnCloseGsheetModal: document.getElementById('btnCloseGsheetModal'),
      btnCloseGsheetModalFooter: document.getElementById('btnCloseGsheetModalFooter'),

      // Admin Settings Modal
      adminSettingsModal: document.getElementById('adminSettingsModal'),
      btnCloseAdminSettings: document.getElementById('btnCloseAdminSettings'),
      btnCloseAdminSettingsFooter: document.getElementById('btnCloseAdminSettingsFooter'),
      adminApiUrlInput: document.getElementById('adminApiUrlInput'),
      btnAdminTestApi: document.getElementById('btnAdminTestApi'),
      btnAdminSaveApi: document.getElementById('btnAdminSaveApi'),
      btnAdminDownloadApp: document.getElementById('btnAdminDownloadApp'),
      btnOpenGsheetCodeFromAdmin: document.getElementById('btnOpenGsheetCodeFromAdmin'),
      adminManagersList: document.getElementById('adminManagersList'),
      newManagerName: document.getElementById('newManagerName'),
      newManagerPin: document.getElementById('newManagerPin'),
      btnAddManager: document.getElementById('btnAddManager'),
      adminCurrentPwd: document.getElementById('adminCurrentPwd'),
      adminNewPwd: document.getElementById('adminNewPwd'),
      btnAdminSavePwd: document.getElementById('btnAdminSavePwd')
    };

    // =========================================================================
    // UTILITY HELPERS
    // =========================================================================
    function setLoading(show, title = 'Processing...', sub = 'Please wait while we process your request.') {
      if (show) {
        el.loadingTitle.textContent = title;
        el.loadingSub.textContent = sub;
        el.loadingOverlay.classList.remove('hidden');
      } else {
        el.loadingOverlay.classList.add('hidden');
      }
    }

    function testGsheetUrlInNewTab(rawUrl) {
      const check = validateGsheetUrl(rawUrl);
      if (!check.ok) {
        showToast(check.error, 'error');
        return;
      }
      const sep = check.url.includes('?') ? '&' : '?';
      window.open(`${check.url}${sep}callback=testSync`, '_blank', 'noopener');
      showToast('Opened URL in a new tab. You should see testSync({"ok":true,...}).', 'info');
    }

    async function downloadStandaloneHtml() {
      try {
        for (const name of ['index.html', 'style.css', 'script.js']) {
          const res = await fetch(name, { cache: 'no-store' });
          if (!res.ok) throw new Error(name);
          saveAs(await res.blob(), name);
        }
        showToast('Downloaded index.html, style.css and script.js. Keep all three in one folder.', 'success');
      } catch {
        showToast('Download works only on the live website. Locally, copy index.html, style.css and script.js together.', 'warning');
      }
    }

    function showToast(message, type = 'info') {
      const styles = {
        success: 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200',
        error: 'bg-rose-950/95 border-rose-500/40 text-rose-200',
        warning: 'bg-amber-950/95 border-amber-500/40 text-amber-200',
        info: 'bg-slate-900/95 border-cyan-500/40 text-cyan-100'
      };
      const dot = {
        success: 'bg-emerald-400',
        error: 'bg-rose-400',
        warning: 'bg-amber-400',
        info: 'bg-cyan-400'
      };
      const toast = document.createElement('div');
      toast.className = `pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl text-xs font-medium backdrop-blur-md animate-fade-up ${styles[type] || styles.info}`;
      toast.innerHTML = `<span class="w-2 h-2 rounded-full shrink-0 ${dot[type] || dot.info}"></span><span class="leading-snug">${escapeHtml(message)}</span>`;
      el.toastContainer.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.25s ease';
        setTimeout(() => toast.remove(), 260);
      }, 3600);
    }

    function escapeHtml(val) {
      if (val === null || val === undefined) return '';
      return String(val)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function normId(val) {
      if (val === null || val === undefined) return '';
      return String(val).trim().replace(/\.0+$/, '');
    }

    function normHeader(h) {
      return String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    // Pure UTC Midnight Date Parser to prevent -5:30 IST timezone shifts
    function parseExcelDate(val) {
      if (val === null || val === undefined || val === '') return null;
      if (val instanceof Date && !isNaN(val.getTime())) {
        return new Date(Date.UTC(val.getFullYear(), val.getMonth(), val.getDate()));
      }
      if (typeof val === 'number' && val > 20000 && val < 90000) {
        const utcDays = Math.floor(val - 25569);
        const ms = utcDays * 86400 * 1000;
        const d = new Date(ms);
        return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      }
      const str = String(val).trim();
      if (!str) return null;

      // Timestamps from Google Sheet (e.g. 2027-01-14T18:30:00.000Z) must be read in local time
      if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
        const ts = new Date(str);
        if (!isNaN(ts.getTime())) return new Date(Date.UTC(ts.getFullYear(), ts.getMonth(), ts.getDate()));
      }

      // Handle DD/MM/YYYY or DD-MM-YYYY
      const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
      if (dmy) {
        let day = parseInt(dmy[1], 10);
        let mon = parseInt(dmy[2], 10) - 1;
        let yr = parseInt(dmy[3], 10);
        if (yr < 100) yr += 2000;
        if (mon >= 0 && mon <= 11 && day >= 1 && day <= 31) {
          return new Date(Date.UTC(yr, mon, day));
        }
      }

      // Handle YYYY-MM-DD
      const ymd = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      if (ymd) {
        return new Date(Date.UTC(parseInt(ymd[1], 10), parseInt(ymd[2], 10) - 1, parseInt(ymd[3], 10)));
      }

      const parsed = new Date(str);
      if (!isNaN(parsed.getTime())) {
        return new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()));
      }
      return null;
    }

    function formatDisplayDate(val) {
      const d = parseExcelDate(val);
      if (!d) return val ? String(val) : '';
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mmm = months[d.getUTCMonth()];
      const yyyy = d.getUTCFullYear();
      return `${dd}-${mmm}-${yyyy}`;
    }

    function formatInputDate(val) {
      const d = parseExcelDate(val);
      if (!d) return '';
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }

    function computeDaysLeft(expiryVal) {
      const exp = parseExcelDate(expiryVal);
      if (!exp) return '';
      const now = new Date();
      const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      const diff = Math.round((todayUtc - exp.getTime()) / 86400000);
      return diff;
    }

    function updateStepPills(step) {
      const activeCls = 'flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 transition-all';
      const doneCls = 'flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 transition-all';
      const idleCls = 'flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-slate-400 border border-transparent transition-all';

      el.stepPill1.className = step === 1 ? activeCls : doneCls;
      el.stepPill2.className = step === 2 ? activeCls : (step > 2 ? doneCls : idleCls);
      el.stepPill3.className = step === 3 ? activeCls : idleCls;
    }

    function getStatusBadgeHtml(status) {
      const s = String(status || '').trim();
      if (!s) return '<span class="text-slate-600">—</span>';
      const low = s.toLowerCase();
      let cls = 'bg-slate-800 text-slate-300 border-slate-700';
      if (low === 'converted') cls = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      else if (low === 'interested') cls = 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
      else if (low === 'on hold') cls = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      else if (low === 'not interested') cls = 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      else if (low === 'yet to be called') cls = 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${cls}">${escapeHtml(s)}</span>`;
    }

    // =========================================================================
    // FILE 1: CONTROL PANEL (USER DETAILS) PARSER
    // =========================================================================
    async function parseControlPanelFile(file) {
      setLoading(true, 'Reading Control Panel...', file.name);
      try {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array', cellDates: false });

        // Auto-detect 'User' sheet or first non-warning sheet
        let targetSheet = wb.SheetNames.find(n => n.trim().toLowerCase() === 'user')
          || wb.SheetNames.find(n => !n.toLowerCase().includes('evaluation warning'))
          || wb.SheetNames[0];

        const ws = wb.Sheets[targetSheet];
        const raw = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        if (!raw || raw.length < 2) {
          throw new Error('Selected sheet appears to be empty.');
        }

        const headerRow = raw[0];
        const colIdx = {};
        headerRow.forEach((h, i) => {
          const nh = normHeader(h);
          if (nh) colIdx[nh] = i;
        });

        const getVal = (row, aliases, fallbackIdx = -1) => {
          for (const a of aliases) {
            const k = normHeader(a);
            if (colIdx[k] !== undefined) return row[colIdx[k]];
          }
          return fallbackIdx >= 0 && fallbackIdx < row.length ? row[fallbackIdx] : '';
        };

        const cleaned = [];
        for (let r = 1; r < raw.length; r++) {
          const row = raw[r];
          if (!row || row.every(c => c === '' || c === null || c === undefined)) continue;

          // Skip numeric index row 2 (1, 2, 3, 4...)
          if (r === 1 && String(row[0]).trim() === '1' && String(row[1]).trim() === '2') {
            continue;
          }

          const uid = normId(getVal(row, ['User ID', 'UserID', 'ID'], 0));
          if (!uid) continue;

          const expDate = parseExcelDate(getVal(row, ['License Expiry Date', 'Expiry Date'], 26));
          const issuedDate = parseExcelDate(getVal(row, ['License Issued Date', 'Issued Date'], 21));
          const lastActiveDate = parseExcelDate(getVal(row, ['Last Active Date'], 22));

          cleaned.push({
            userId: uid,
            firmName: String(getVal(row, ['User Name: (Firm Name)', 'User Name: (Firm Name', 'Firm Name', 'User Name'], 1) || '').trim(),
            tradeBusiness: String(getVal(row, ['Trade / Business', 'Trade / Business ', 'Trade Business'], 2) || '').trim(),
            natureOfBusiness: String(getVal(row, ['Nature of Business'], 3) || '').trim(),
            tradeType: String(getVal(row, ['Trade Type / (Organizational Status)', 'Trade Type'], 4) || '').trim(),
            contactPerson: String(getVal(row, ['Contact Person'], 7) || '').trim(),
            mobile1: normId(getVal(row, ['Mobile1', 'Mobile 1'], 8)),
            mobile2: normId(getVal(row, ['Mobile2', 'Mobile 2'], 9)),
            email1: String(getVal(row, ['Email 1', 'Email1'], 10) || '').trim(),
            email2: String(getVal(row, ['Email 2', 'Email2'], 11) || '').trim(),
            city: String(getVal(row, ['City'], 13) || '').trim(),
            state: String(getVal(row, ['State'], 14) || '').trim(),
            dealerName: String(getVal(row, ['Dealer Name'], 17) || '').trim(),
            issuedDate,
            lastActiveDate,
            licenseType: String(getVal(row, ['License Type'], 25) || '').trim(),
            expiryDate: expDate,
            expiryYear: expDate ? expDate.getUTCFullYear() : null,
            cpStatus: String(getVal(row, ['Status'], 29) || '').trim()
          });
        }

        state.controlPanelRows = cleaned;
        state.controlPanelSheetName = targetSheet;

        el.file1Name.textContent = file.name;
        el.file1Sheet.textContent = targetSheet;
        el.file1Rows.textContent = cleaned.length.toLocaleString();
        el.dropZone1.classList.add('hidden');
        el.loadedFile1.classList.remove('hidden');
        el.badgeFile1.textContent = 'Loaded';
        el.badgeFile1.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';

        el.liveStatusDot.className = 'w-2 h-2 rounded-full bg-cyan-400';
        el.liveStatusText.textContent = `Loaded ${cleaned.length.toLocaleString()} Control Panel rows. Configure filters & click Run Reconciliation.`;
        updateStepPills(2);
        showToast(`Loaded ${cleaned.length.toLocaleString()} rows from "${targetSheet}".`, 'success');
      } catch (err) {
        console.error(err);
        showToast(`Failed to parse Control Panel file: ${err.message}`, 'error');
      } finally {
        setLoading(false);
      }
    }

    // =========================================================================
    // FILE 2: SALES RENEWAL REFERENCE PARSER (OLD SHEET + RENEWAL 2026 ORANGE MAPS)
    // =========================================================================
    function mergeIntoOrangeMap(targetMap, uid, entry) {
      if (!targetMap.has(uid)) {
        targetMap.set(uid, { ...entry });
      } else {
        const existing = targetMap.get(uid);
        Object.keys(entry).forEach(k => {
          const val = entry[k];
          const isEmpty = existing[k] === '' || existing[k] === null || existing[k] === undefined;
          if (isEmpty && val !== '' && val !== null && val !== undefined) {
            existing[k] = val;
          }
        });
      }
    }

    async function parseReferenceFile(file) {
      setLoading(true, 'Indexing Reference Sheet...', file.name);
      try {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array', cellDates: false });

        const prevYearStr = String((parseInt(el.targetYear.value, 10) || 2027) - 1);
        const oldOrangeMap = new Map();
        const renewalOrangeMap = new Map();
        const combinedMap = new Map();
        const tabsUsed = [];

        for (const sname of wb.SheetNames) {
          const low = sname.toLowerCase();
          if (low.includes('message') || low.includes('evaluation')) continue;

          const ws = wb.Sheets[sname];
          const raw = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
          if (!raw || raw.length < 2) continue;

          const headerRow = raw[0];
          const colIdx = {};
          headerRow.forEach((h, i) => {
            const nh = normHeader(h);
            if (nh) colIdx[nh] = i;
          });

          if (colIdx[normHeader('User ID')] === undefined && colIdx['userid'] === undefined) {
            continue;
          }
          tabsUsed.push(sname);

          const getVal = (row, aliases) => {
            for (const a of aliases) {
              const k = normHeader(a);
              if (colIdx[k] !== undefined) return row[colIdx[k]];
            }
            return '';
          };

          // Identify whether this tab is Old Sheet or Renewal 2026 (previous year)
          const isOldTab = low.includes('old');
          const isRenewalPrevTab = !isOldTab && (low.includes(prevYearStr) || low.includes('renewal'));

          for (let r = 1; r < raw.length; r++) {
            const row = raw[r];
            if (!row) continue;

            const uid = normId(getVal(row, ['User ID', 'UserID']));
            if (!uid) continue;

            const entry = {
              newExpiryDate: parseExcelDate(getVal(row, ['New Expiry Date'])),
              lastFollowUp: parseExcelDate(getVal(row, ['Last Follow up', 'Last Follow Up'])),
              nextFollow: parseExcelDate(getVal(row, ['Next Follow', 'Next Follow up'])),
              renewedStatus: String(getVal(row, ['Renewd Status', 'Renewed Status']) || '').trim(),
              bottleneck: String(getVal(row, ['Bottleneck', 'Bottle neck']) || '').trim(),
              feedback: String(getVal(row, ['Feedback']) || '').trim(),
              lastPaymentDetails: String(getVal(row, ['Last Payment Details']) || '').trim(),
              orangeStatus: String(getVal(row, ['STATUS']) || '').trim(),
              lastRenewalAmount: getVal(row, ['Last Renewal amount', 'Last Renewal Amount']),
              renewalManager: String(getVal(row, ['Renewal Manager', 'Renewal Manager ']) || '').trim()
            };

            if (isRenewalPrevTab) {
              mergeIntoOrangeMap(renewalOrangeMap, uid, entry);
            } else {
              // Old Sheet tabs (and any generic non-renewal fallback tabs)
              mergeIntoOrangeMap(oldOrangeMap, uid, entry);
            }
          }
        }

        // Build combined summary count for badge display
        oldOrangeMap.forEach((val, uid) => combinedMap.set(uid, { ...val }));
        renewalOrangeMap.forEach((val, uid) => {
          const base = combinedMap.get(uid) || {};
          const merged = { ...base };
          Object.keys(val).forEach(k => {
            if (val[k] !== '' && val[k] !== null && val[k] !== undefined) merged[k] = val[k];
          });
          combinedMap.set(uid, merged);
        });

        state.oldOrangeMap = oldOrangeMap;
        state.renewalOrangeMap = renewalOrangeMap;
        state.orangeMap = combinedMap;
        state.orangeSheetsUsed = tabsUsed;

        el.file2Name.textContent = file.name;
        el.file2Tabs.textContent = tabsUsed.join(', ') || 'None';
        el.file2Ids.textContent = combinedMap.size.toLocaleString();
        el.dropZone2.classList.add('hidden');
        el.loadedFile2.classList.remove('hidden');
        el.badgeFile2.textContent = 'Indexed';
        el.badgeFile2.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30';

        showToast(`Indexed ${oldOrangeMap.size.toLocaleString()} Old Sheet IDs & ${renewalOrangeMap.size.toLocaleString()} Renewal ${prevYearStr} IDs from ${tabsUsed.length} tab(s).`, 'success');
      } catch (err) {
        console.error(err);
        showToast(`Failed to parse Reference file: ${err.message}`, 'error');
      } finally {
        setLoading(false);
      }
    }

    // =========================================================================
    // RECONCILIATION ENGINE
    // =========================================================================
    function runReconciliation() {
      if (state.controlPanelRows.length === 0) {
        showToast('Please upload your Control Panel Excel file first.', 'warning');
        return;
      }

      setLoading(true, 'Running Reconciliation...', `Filtering ${studioYears().year} Renewal & Old ${studioYears().start}–${studioYears().end} Sheets`);
      setTimeout(() => {
        try {
          const targetYear = parseInt(el.targetYear.value, 10) || 2027;
          const renewalStatus = el.renewalStatusFilter.value;
          const renewalSort = el.renewalSortOrder.value;

          const oldStart = parseInt(el.oldStartYear.value, 10) || 2018;
          const oldEnd = parseInt(el.oldEndYear.value, 10) || 2026;
          const oldStatus = el.oldStatusFilter.value;
          const oldSort = el.oldSortOrder.value;
          const fetchOrange = el.chkFetchOld.checked;
          const excludeConverted = el.chkExcludeConverted ? el.chkExcludeConverted.checked : false;

          const renewalList = [];
          const oldList = [];
          let matchedOldCount = 0;

          const blankRow = Object.fromEntries(OLD_ALL_COLUMNS.map(c => [c.key, c.isDate ? null : '']));

          for (const cp of state.controlPanelRows) {
            if (!cp.expiryYear) continue;

            // TAB 1: Renewal 2027 Sheet (No change — Blue from User Details, Orange strictly blank)
            const matchesRenewalYear = cp.expiryYear === targetYear;
            const matchesRenewalStatus = renewalStatus === 'ALL'
              || cp.cpStatus.toLowerCase() === renewalStatus.toLowerCase();

            if (matchesRenewalYear && matchesRenewalStatus) {
              renewalList.push({
                ...cp,
                daysLeft: '',
                newExpiryDate: null,
                lastFollowUp: null,
                nextFollow: null,
                renewedStatus: '',
                bottleneck: '',
                feedback: '',
                renewalManager: '',
                _orangeMatched: false
              });
            }

            // TAB 2: Old Sheet (Strictly filtered from User Details 2018–2026)
            // 1. All Blue data comes from User Details (cp)
            // 2. Orange data fetched by matching Col A (User ID) from uploaded Old Sheet first
            // 3. Then Orange data from uploaded Renewal 2026 sheet added/applied by matching Col A (User ID)
            const matchesOldYear = cp.expiryYear >= oldStart && cp.expiryYear <= oldEnd;
            const matchesOldStatus = oldStatus === 'ALL'
              || cp.cpStatus.toLowerCase() === oldStatus.toLowerCase();

            if (matchesOldYear && matchesOldStatus) {
              const orangeMerged = {};
              let isMatched = false;

              if (fetchOrange) {
                const fromOldTab = state.oldOrangeMap.get(cp.userId);
                const fromRenewal2026Tab = state.renewalOrangeMap.get(cp.userId);

                if (fromOldTab) {
                  isMatched = true;
                  Object.keys(fromOldTab).forEach(k => {
                    const v = fromOldTab[k];
                    if (v !== '' && v !== null && v !== undefined) orangeMerged[k] = v;
                  });
                }
                if (fromRenewal2026Tab) {
                  isMatched = true;
                  Object.keys(fromRenewal2026Tab).forEach(k => {
                    const v = fromRenewal2026Tab[k];
                    if (v !== '' && v !== null && v !== undefined) orangeMerged[k] = v;
                  });
                }
              }

              // Optional Exclude Converted toggle
              if (excludeConverted && String(orangeMerged.renewedStatus || '').trim().toLowerCase() === 'converted') {
                continue;
              }

              if (isMatched) matchedOldCount++;

              oldList.push({
                ...blankRow,
                ...cp,           // All Blue columns strictly from User Details
                ...orangeMerged, // Orange columns from Old Sheet + Renewal 2026 matched on Col A User ID
                daysLeft: computeDaysLeft(cp.expiryDate),
                _orangeMatched: isMatched
              });
            }
          }

          // Sort both sheets by expiryDate
          const sortByExpiry = (order) => (a, b) => {
            const ta = a.expiryDate instanceof Date ? a.expiryDate.getTime() : 0;
            const tb = b.expiryDate instanceof Date ? b.expiryDate.getTime() : 0;
            return order === 'asc' ? ta - tb : tb - ta;
          };
          renewalList.sort(sortByExpiry(renewalSort));
          oldList.sort(sortByExpiry(oldSort));

          state.renewalRows = renewalList;
          state.oldRows = oldList;
          state.studioRenewalRows = renewalList;
          state.studioOldRows = oldList;
          state.reconciled = true;
          state.currentPage = 1;

          // Update KPIs
          el.kpiStrip.classList.remove('hidden');
          el.kpiStrip.classList.add('grid');
          el.kpiTotalCP.textContent = state.controlPanelRows.length.toLocaleString();
          el.kpiRenewalCount.textContent = renewalList.length.toLocaleString();
          el.kpiRenewalSub.textContent = `Year ${targetYear} • ${renewalStatus === 'ALL' ? 'All Statuses' : renewalStatus}`;
          el.kpiOldCount.textContent = oldList.length.toLocaleString();
          el.kpiOldSub.textContent = `${oldStart}–${oldEnd} • ${oldStatus === 'ALL' ? 'All Statuses' : oldStatus}`;
          el.kpiMatchedCount.textContent = matchedOldCount.toLocaleString();

          const pct = oldList.length > 0 ? Math.round((matchedOldCount / oldList.length) * 100) : 0;
          el.kpiMatchPct.textContent = `${pct}%`;
          el.kpiMatchBar.style.width = `${pct}%`;

          el.tabRenewalBadge.textContent = renewalList.length.toLocaleString();
          el.tabOldBadge.textContent = oldList.length.toLocaleString();
          el.btnDownload.disabled = false;

          el.liveStatusDot.className = 'w-2 h-2 rounded-full bg-emerald-400';
          el.liveStatusText.textContent = `Reconciliation complete: ${renewalList.length.toLocaleString()} Renewal ${targetYear} rows & ${oldList.length.toLocaleString()} Old rows (${pct}% Orange matched).`;

          updateStepPills(3);
          renderWorkspace();
          showToast('Reconciliation completed successfully!', 'success');
        } catch (err) {
          console.error(err);
          showToast(`Reconciliation error: ${err.message}`, 'error');
        } finally {
          setLoading(false);
        }
      }, 60);
    }

    // =========================================================================
    // STUDIO DATA TABLE RENDERING & PAGINATION
    // =========================================================================
    function getFilteredStudioRows() {
      const source = state.activeTab === 'renewal'
        ? (state.studioRenewalRows || state.renewalRows)
        : (state.studioOldRows || state.oldRows);
      const q = state.searchQuery.trim().toLowerCase();

      return source.filter(row => {
        if (state.activeTab === 'old') {
          if (state.matchFilter === 'matched' && !row._orangeMatched) return false;
          if (state.matchFilter === 'unmatched' && row._orangeMatched) return false;
        }
        if (!q) return true;
        return (
          (row.userId && row.userId.toLowerCase().includes(q)) ||
          (row.firmName && row.firmName.toLowerCase().includes(q)) ||
          (row.mobile1 && row.mobile1.toLowerCase().includes(q)) ||
          (row.city && row.city.toLowerCase().includes(q)) ||
          (row.dealerName && row.dealerName.toLowerCase().includes(q)) ||
          (row.feedback && row.feedback.toLowerCase().includes(q)) ||
          (row.renewalManager && row.renewalManager.toLowerCase().includes(q))
        );
      });
    }

    function renderWorkspace() {
      // Tab button active styles
      const activeTabCls = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-2';
      const idleTabCls = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-slate-400 hover:text-white border border-transparent flex items-center gap-2';

      el.tabRenewal.className = state.activeTab === 'renewal' ? activeTabCls : idleTabCls;
      el.tabOld.className = state.activeTab === 'old' ? activeTabCls : idleTabCls;

      el.tab1InfoBadge.classList.toggle('hidden', state.activeTab !== 'renewal');
      el.matchFilterGroup.classList.toggle('hidden', state.activeTab !== 'old');

      // Columns
      const allCols = state.activeTab === 'renewal' ? RENEWAL_ALL_COLUMNS : OLD_ALL_COLUMNS;
      const cols = state.viewMode === 'focus'
        ? allCols.filter(c => FOCUS_KEYS.has(c.key))
        : allCols;

      // Render Header
      el.tableHead.innerHTML = `<tr>${cols.map(col => {
        const isBlue = col.group === 'blue';
        const bg = isBlue ? 'bg-[#112038] text-sky-200 border-b-2 border-sky-500/40' : 'bg-[#2a1f0d] text-amber-200 border-b-2 border-amber-500/40';
        const sticky = col.sticky ? 'sticky-col' : '';
        return `<th class="px-3.5 py-3 font-semibold whitespace-nowrap ${bg} ${sticky}">${escapeHtml(col.key === 'daysLeft' && col.label.startsWith('=') ? todayHeader() : col.label)}</th>`;
      }).join('')}</tr>`;

      const filtered = getFilteredStudioRows();
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
      if (state.currentPage > totalPages) state.currentPage = totalPages;

      const startIdx = (state.currentPage - 1) * state.pageSize;
      const pageRows = filtered.slice(startIdx, startIdx + state.pageSize);

      if (pageRows.length === 0) {
        el.tableBody.innerHTML = `<tr><td colspan="${cols.length}" class="px-6 py-14 text-center text-slate-500">No matching records found.</td></tr>`;
      } else {
        el.tableBody.innerHTML = pageRows.map((row, idx) => {
          const rowBg = idx % 2 === 0 ? 'bg-[#0b1120]' : 'bg-[#0e1526]';
          return `<tr class="${rowBg} hover:bg-slate-800/50 transition-colors">${cols.map(col => {
            const rawVal = row[col.key];
            const sticky = col.sticky ? `sticky-col ${rowBg} font-bold text-sky-300` : '';
            const mono = col.mono ? 'font-mono' : '';
            if (col.isStatus) {
              return `<td class="px-3.5 py-2.5 whitespace-nowrap">${getStatusBadgeHtml(rawVal)}</td>`;
            }
            if (col.isFeedback) {
              const txt = String(rawVal || '').trim();
              if (!txt) return `<td class="px-3.5 py-2.5 text-slate-600">—</td>`;
              return `<td class="px-3.5 py-2.5 max-w-[260px]">
                <button type="button" data-fb-idx="${startIdx + idx}" class="text-left group cursor-pointer w-full">
                  <p class="line-clamp-2 text-slate-300 group-hover:text-cyan-300 transition-colors">${escapeHtml(txt)}</p>
                </button>
              </td>`;
            }
            const displayVal = col.isDate ? formatDisplayDate(rawVal) : (rawVal !== null && rawVal !== undefined && rawVal !== '' ? String(rawVal) : '');
            return `<td class="px-3.5 py-2.5 whitespace-nowrap ${sticky} ${mono} ${displayVal ? 'text-slate-200' : 'text-slate-600'}">${displayVal ? escapeHtml(displayVal) : '—'}</td>`;
          }).join('')}</tr>`;
        }).join('');

        // Bind Feedback Detail Modal triggers
        el.tableBody.querySelectorAll('[data-fb-idx]').forEach(btn => {
          btn.addEventListener('click', () => {
            const rIdx = parseInt(btn.getAttribute('data-fb-idx'), 10);
            if (filtered[rIdx]) openFeedbackModal(filtered[rIdx]);
          });
        });
      }

      const endIdx = Math.min(startIdx + state.pageSize, total);
      el.previewCountInfo.textContent = total === 0
        ? 'Showing 0–0 of 0 rows'
        : `Showing ${(startIdx + 1).toLocaleString()}–${endIdx.toLocaleString()} of ${total.toLocaleString()} rows`;

      renderPagination(totalPages);
    }

    function renderPagination(totalPages) {
      el.btnFirstPage.disabled = state.currentPage <= 1;
      el.btnPrevPage.disabled = state.currentPage <= 1;
      el.btnNextPage.disabled = state.currentPage >= totalPages;

      const pages = [];
      const maxVisible = 5;
      let start = Math.max(1, state.currentPage - 2);
      let end = Math.min(totalPages, start + maxVisible - 1);
      if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);

      for (let p = start; p <= end; p++) pages.push(p);

      el.pageNumbers.innerHTML = pages.map(p => {
        const active = p === state.currentPage
          ? 'bg-cyan-500 text-slate-950 font-bold'
          : 'bg-[#1e293b] text-slate-300 hover:bg-slate-700';
        return `<button type="button" data-page="${p}" class="w-7 h-7 rounded-lg text-xs font-mono transition-colors cursor-pointer ${active}">${p}</button>`;
      }).join('');

      el.pageNumbers.querySelectorAll('[data-page]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.currentPage = parseInt(btn.getAttribute('data-page'), 10);
          renderWorkspace();
        });
      });
    }

    function openFeedbackModal(row) {
      el.modalUserId.textContent = `ID: ${row.userId}`;
      el.modalStatusBadge.textContent = row.renewedStatus || 'Feedback History';
      el.modalFirmName.textContent = row.firmName || 'Unknown Firm';
      el.modalManager.textContent = row.renewalManager || '—';
      el.modalLastFollow.textContent = formatDisplayDate(row.lastFollowUp) || '—';
      el.modalNextFollow.textContent = formatDisplayDate(row.nextFollow) || '—';
      el.modalBottleneck.textContent = row.bottleneck || '—';
      el.modalFeedbackBody.textContent = row.feedback || 'No feedback recorded.';
      el.feedbackModal.classList.remove('hidden');
    }

    function closeFeedbackModal() {
      el.feedbackModal.classList.add('hidden');
    }

    // =========================================================================
    // STYLED EXCELJS EXPORT WITH EXACT DROPDOWN VALIDATIONS
    // =========================================================================
    async function exportStyledExcel() {
      if (!state.reconciled) {
        showToast('Please run reconciliation before exporting.', 'warning');
        return;
      }

      setLoading(true, 'Generating Styled Workbook...', 'Applying headers, date formats & dropdown validations');
      try {
        const wb = new ExcelJS.Workbook();
        wb.creator = 'Renewal Reconciliation Studio';
        wb.created = new Date();

        const managerList = state.config.managers.map(m => m.name).join(',') || 'Anchal,Pooja';

        const validations = {
          renewedStatus: {
            type: 'list',
            allowBlank: true,
            formulae: ['"Yet to be called,On Hold,Interested,Not Interested,Converted"'],
            showInputMessage: true,
            promptTitle: 'Renewd Status',
            prompt: 'Select status from the dropdown list.',
            showErrorMessage: false
          },
          bottleneck: {
            type: 'list',
            allowBlank: true,
            formulae: ['"Pricing Issue,Technical Problem,Using another software,Wrong No.,Call Himself,Not Picked / Reachable,Client Busy,Other,support issue."'],
            showInputMessage: true,
            promptTitle: 'Bottleneck',
            prompt: 'Select bottleneck reason.',
            showErrorMessage: false
          },
          renewalManager: {
            type: 'list',
            allowBlank: true,
            formulae: [`"${managerList}"`],
            showInputMessage: true,
            promptTitle: 'Renewal Manager',
            prompt: 'Select the assigned Renewal Manager.',
            showErrorMessage: false
          }
        };

        const buildSheet = (sheetName, rows, columns, blueHex, orangeHex, liveDays) => {
          const ws = wb.addWorksheet(sheetName, {
            views: [{ state: 'frozen', ySplit: 1 }]
          });

          ws.columns = columns.map(c => ({
            header: c.label,
            key: c.key,
            width: c.width || 16
          }));

          columns.forEach((c, i) => {
            if (!c.label.startsWith('=')) return;
            const cell = ws.getRow(1).getCell(i + 1);
            // Live formula, with today's date stored so every viewer shows it at once
            cell.value = { formula: c.label.slice(1), result: parseExcelDate(new Date()) };
            cell.numFmt = 'd-mmm-yy';
          });
          const letter = key => {
            const i = columns.findIndex(c => c.key === key);
            return i < 0 ? '' : ws.getColumn(i + 1).letter;
          };
          const daysCol = letter('daysLeft');
          const expiryCol = letter('expiryDate');
          const daysHeader = columns.find(c => c.key === 'daysLeft');

          // Style Header Row
          const hdrRow = ws.getRow(1);
          hdrRow.height = 28;
          hdrRow.eachCell((cell, colNumber) => {
            const colDef = columns[colNumber - 1];
            const fillHex = colDef.group === 'blue' ? blueHex : orangeHex;
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: fillHex }
            };
            cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF000000' } };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            cell.border = {
              top: { style: 'thin', color: { argb: 'FF94A3B8' } },
              left: { style: 'thin', color: { argb: 'FF94A3B8' } },
              bottom: { style: 'medium', color: { argb: 'FF475569' } },
              right: { style: 'thin', color: { argb: 'FF94A3B8' } }
            };
          });

          // Find validation column indices (1-based)
          const statusColIdx = columns.findIndex(c => c.key === 'renewedStatus') + 1;
          const bottleneckColIdx = columns.findIndex(c => c.key === 'bottleneck') + 1;
          const managerColIdx = columns.findIndex(c => c.key === 'renewalManager') + 1;

          // Add Data Rows
          rows.forEach((r) => {
            const rowObj = {};
            columns.forEach(c => {
              const val = r[c.key];
              if (c.isDate) {
                rowObj[c.key] = val instanceof Date ? val : (typeof val === 'string' ? val : (parseExcelDate(val) || ''));
              } else {
                rowObj[c.key] = val !== null && val !== undefined ? val : '';
                if (c.isNumber && /^[1-9]\d{0,14}$/.test(String(rowObj[c.key]))) rowObj[c.key] = Number(rowObj[c.key]);
              }
            });

            const addedRow = ws.addRow(rowObj);
            // Old Sheet days column stays a live formula: =$Q$1-P2
            if (liveDays && daysHeader?.label.startsWith('=') && expiryCol && r.expiryDate instanceof Date) {
              const cell = addedRow.getCell(daysCol);
              cell.value = { formula: `$${daysCol}$1-${expiryCol}${addedRow.number}` };
              cell.numFmt = '0';
            }
            addedRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
              const colDef = columns[colNumber - 1];
              cell.font = { name: 'Calibri', size: 10 };
              if (colDef.isDate && cell.value instanceof Date) {
                cell.numFmt = 'dd-mmm-yyyy';
                cell.alignment = { vertical: 'top', horizontal: 'center' };
              } else if (colDef.isFeedback) {
                cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
              } else {
                cell.alignment = { vertical: 'top', horizontal: 'left' };
              }
            });

            ['newExpiryDate', 'lastFollowUp', 'nextFollow'].forEach(k => {
              if (!letter(k)) return;
              const cell = addedRow.getCell(letter(k));
              cell.numFmt = 'dd-mmm-yyyy';
              cell.dataValidation = { type: 'date', operator: 'greaterThan', allowBlank: true, formulae: [new Date(Date.UTC(1900, 0, 1))] };
            });

            // Apply Dropdown Validations
            if (statusColIdx > 0) addedRow.getCell(statusColIdx).dataValidation = validations.renewedStatus;
            if (bottleneckColIdx > 0) addedRow.getCell(bottleneckColIdx).dataValidation = validations.bottleneck;
            if (managerColIdx > 0) addedRow.getCell(managerColIdx).dataValidation = validations.renewalManager;
          });

          // AutoFilter on Header Row
          ws.autoFilter = {
            from: { row: 1, column: 1 },
            to: { row: 1, column: columns.length }
          };
        };

        const targetYear = parseInt(el.targetYear.value, 10) || 2027;
        const exportRenewal = state.studioRenewalRows || state.renewalRows;
        const exportOld = state.studioOldRows || state.oldRows;

        buildSheet(`Renewal ${targetYear} Sheet`, exportRenewal, RENEWAL_ALL_COLUMNS, 'FFB8D4EF', 'FFFFC000', false);
        buildSheet('Old Sheet', exportOld, OLD_ALL_COLUMNS, 'FFB8D4EF', 'FFFFC000', true);

        const buf = await wb.xlsx.writeBuffer();
        const blob = new Blob([buf], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
        saveAs(blob, `Renewal_${targetYear}_Reconciled.xlsx`);
        showToast(`Exported Renewal_${targetYear}_Reconciled.xlsx (Renewal: ${exportRenewal.length} | Old: ${exportOld.length})`, 'success');
      } catch (err) {
        console.error(err);
        showToast(`Excel export failed: ${err.message}`, 'error');
      } finally {
        setLoading(false);
      }
    }

    // =========================================================================
    // ROLE-BASED ACCESS CONTROL, DYNAMIC MANAGERS & ADMIN SETTINGS
    // =========================================================================
    function syncManagersAcrossUI() {
      const managers = state.config.managers;

      // 1. Login Page Account Dropdown
      const prevLoginVal = el.loginManagerSelect.value;
      el.loginManagerSelect.innerHTML =
        `<option value="__ADMIN__">Admin (Full Studio &amp; Settings Access)</option>` +
        managers.map(m => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.name)} (Renewal Manager)</option>`).join('');
      if ([...el.loginManagerSelect.options].some(o => o.value === prevLoginVal)) {
        el.loginManagerSelect.value = prevLoginVal;
      }

      // 2. Pop-up Orange Editor Renewal Manager Dropdown
      const prevEditVal = el.editRenewalManager.value;
      el.editRenewalManager.innerHTML =
        `<option value="">-- Select Manager --</option>` +
        managers.map(m => `<option value="${escapeHtml(m.name)}">${escapeHtml(m.name)}</option>`).join('');
      if ([...el.editRenewalManager.options].some(o => o.value === prevEditVal)) {
        el.editRenewalManager.value = prevEditVal;
      }

      // 3. Admin Settings Manager List
      renderAdminManagersList();
    }

    function renderAdminManagersList() {
      const managers = state.config.managers;
      if (managers.length === 0) {
        el.adminManagersList.innerHTML = '<p class="text-[11px] text-slate-500">No Renewal Managers added yet.</p>';
        return;
      }
      el.adminManagersList.innerHTML = managers.map((m, idx) => `
        <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#090d16] border hairline">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold text-xs flex items-center justify-center shrink-0">${escapeHtml(m.name.charAt(0).toUpperCase())}</span>
            <span class="text-xs font-semibold text-white truncate">${escapeHtml(m.name)}</span>
          </div>
          <div class="flex items-center gap-2">
            <input type="password" data-mgr-pin="${idx}" placeholder="New PIN" title="Set New Manager PIN" class="w-24 px-2 py-1 rounded-lg bg-[#131c2e] border hairline font-mono text-[11px] text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400" />
            <button type="button" data-save-mgr-pin="${idx}" class="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 cursor-pointer">Save PIN</button>
            <button type="button" data-remove-mgr="${idx}" class="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] font-semibold text-rose-300 cursor-pointer">Remove</button>
          </div>
        </div>
      `).join('');

      el.adminManagersList.querySelectorAll('[data-save-mgr-pin]').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = parseInt(btn.getAttribute('data-save-mgr-pin'), 10);
          const input = el.adminManagersList.querySelector(`[data-mgr-pin="${i}"]`);
          const newPin = (input?.value || '').trim();
          if (!newPin) {
            showToast('Please enter a new PIN.', 'warning');
            return;
          }
          state.config.managers[i].pin = newPin;
          saveAdminConfig();
          if (input) input.value = '';
          showToast(`Updated PIN for ${state.config.managers[i].name}.`, 'success');
        });
      });

      el.adminManagersList.querySelectorAll('[data-remove-mgr]').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = parseInt(btn.getAttribute('data-remove-mgr'), 10);
          if (state.config.managers.length <= 1) {
            showToast('At least one Renewal Manager must remain.', 'warning');
            return;
          }
          const removed = state.config.managers.splice(i, 1)[0];
          saveAdminConfig();
          syncManagersAcrossUI();
          if (state.auth.isLoggedIn && state.working.isOpen) renderWorkingPortal();
          showToast(`Removed manager "${removed.name}" from UI & validations.`, 'info');
        });
      });
    }

    function openAdminSettingsModal() {
      if (state.auth.role !== 'admin') {
        showToast('Admin access required.', 'error');
        return;
      }
      el.adminApiUrlInput.value = state.config.gsheetUrl || '';
      el.adminCurrentPwd.value = '';
      el.adminNewPwd.value = '';
      renderAdminManagersList();
      el.adminSettingsModal.classList.remove('hidden');
    }

    function closeAdminSettingsModal() {
      el.adminSettingsModal.classList.add('hidden');
    }

    // Login is kept in sessionStorage: survives refresh, ends on Logout or tab close.
    const SESSION_KEY = 'rrs_session_v1';

    function saveSession() {
      try {
        if (!state.auth.isLoggedIn) {
          sessionStorage.removeItem(SESSION_KEY);
          return;
        }
        const { isOpen, parent, child } = state.working;
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({
          role: state.auth.role, username: state.auth.username, isOpen, parent, child
        }));
      } catch (e) {
        console.warn('Could not persist session:', e);
      }
    }

    function restoreSession() {
      try {
        const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
        if (!saved) return false;
        const isAdmin = saved.role === 'admin';
        if (!isAdmin && !(saved.role === 'manager' && state.config.managers.some(m => m.name === saved.username))) return false;
        const name = isAdmin ? 'Admin' : saved.username;
        state.auth = { isLoggedIn: true, role: saved.role, username: name };
        state.working.manager = name;
        state.working.isOpen = isAdmin ? !!saved.isOpen : true;
        state.working.parent = saved.parent || 'renewal';
        state.working.child = saved.child || 'all';
        el.sidebarManagerName.textContent = name;
        el.sidebarManagerAvatar.textContent = name.charAt(0).toUpperCase();
        return true;
      } catch {
        return false;
      }
    }

    function applyRoleUI() {
      saveSession();
      const { isLoggedIn, role, username } = state.auth;
      const isAdmin = isLoggedIn && role === 'admin';
      const isManager = isLoggedIn && role === 'manager';

      // Top Navbar Visibility
      el.studioStepNav.className = isAdmin && !state.working.isOpen
        ? 'hidden lg:flex items-center gap-1.5 bg-[#0f172a] border hairline rounded-full px-2 py-1'
        : 'hidden';

      el.navRoleBadge.classList.toggle('hidden', !isLoggedIn);
      if (isLoggedIn) {
        el.navRoleText.textContent = isAdmin ? 'Admin' : `${username} • Manager`;
      }

      el.btnAdminSettings.classList.toggle('hidden', !isAdmin);
      el.btnGoToWorking.classList.toggle('hidden', !isAdmin);
      el.btnReset.classList.toggle('hidden', !isAdmin || state.working.isOpen);
      el.btnDownload.classList.toggle('hidden', !isAdmin);
      el.btnGlobalLogout.classList.toggle('hidden', !isLoggedIn);

      // Sidebar Admin-Only Controls
      el.btnOpenGsheetModal.classList.toggle('hidden', !isAdmin);
      el.btnBackToStudio.classList.toggle('hidden', !isAdmin);
      el.sidebarFooterBtnRow.className = isAdmin ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2';

      // Main Views
      if (!isLoggedIn) {
        el.studioView.classList.add('hidden');
        el.workingView.classList.remove('hidden');
        el.workingLoginScreen.classList.remove('hidden');
        el.workingDashboard.classList.add('hidden');
      } else if (isManager) {
        state.working.isOpen = true;
        el.studioView.classList.add('hidden');
        el.workingView.classList.remove('hidden');
        el.workingLoginScreen.classList.add('hidden');
        el.workingDashboard.classList.remove('hidden');
        renderWorkingPortal();
      } else if (isAdmin) {
        el.workingLoginScreen.classList.add('hidden');
        if (state.working.isOpen) {
          el.studioView.classList.add('hidden');
          el.workingView.classList.remove('hidden');
          el.workingDashboard.classList.remove('hidden');
          el.btnGoToWorking.innerHTML = '<span>&larr; Studio View</span>';
          renderWorkingPortal();
        } else {
          el.workingView.classList.add('hidden');
          el.workingDashboard.classList.add('hidden');
          el.studioView.classList.remove('hidden');
          el.btnGoToWorking.innerHTML = `
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>Go to Working</span>
          `;
          if (state.reconciled) renderWorkspace();
        }
      }
      syncNow();
    }

    function performLogout() {
      state.auth.isLoggedIn = false;
      state.auth.role = null;
      state.auth.username = null;
      state.working.isOpen = false;
      state.working.manager = null;
      el.loginPinInput.value = '';
      closeAdminSettingsModal();
      closeGsheetModal();
      closeEditOrangeModal();
      applyRoleUI();
      showToast('Logged out successfully.', 'info');
    }

    // =========================================================================
    // TEAM WORKING PORTAL — PARENT/CHILD SIDEBAR, POP-UP EDITOR & GOOGLE SHEET
    // =========================================================================
    function openWorkingPortal() {
      if (!state.auth.isLoggedIn) return;
      state.working.isOpen = true;
      applyRoleUI();
    }

    function closeWorkingPortal() {
      if (state.auth.role !== 'admin') return;
      state.working.isOpen = false;
      applyRoleUI();
    }

    function validateGsheetUrl(rawUrl) {
      const url = String(rawUrl || '').trim();
      if (!url) {
        return { ok: false, error: 'Google Sheet Web App URL is not set.' };
      }
      if (!/^https?:\/\//i.test(url)) {
        return {
          ok: false,
          error: 'Invalid URL: You pasted an ID instead of a Web App URL. Paste the full "https://script.google.com/macros/s/.../exec" URL from Apps Script → Deploy → Web App.'
        };
      }
      try {
        const parsed = new URL(url);
        if (parsed.hostname.includes('docs.google.com')) {
          return {
            ok: false,
            error: 'Please paste the deployed Apps Script Web App URL (https://script.google.com/macros/s/.../exec), not the Google Sheet link.'
          };
        }
        return { ok: true, url: parsed.toString() };
      } catch {
        return {
          ok: false,
          error: 'Invalid URL format. Expected "https://script.google.com/macros/s/.../exec".'
        };
      }
    }

    // Labels follow the selected years. In the Working Portal they follow the sheet actually loaded.
    function studioYears() {
      const year = parseInt(el.targetYear.value, 10) || 2027;
      return {
        year,
        start: parseInt(el.oldStartYear.value, 10) || 2018,
        end: parseInt(el.oldEndYear.value, 10) || year - 1
      };
    }

    function portalYears() {
      const connected = validateGsheetUrl(state.working.gsheetUrl).ok;
      const year = (connected && state.sheetYear) || studioYears().year;
      const chosen = state.config.years;
      return { year, start: chosen?.start || 2018, end: chosen?.end || year - 1 };
    }

    const renewalLabel = y => `Renewal ${y.year} Sheet`;
    const oldLabel = y => `Old Sheet (${y.start}–${y.end})`;

    function applyYearLabels() {
      const y = studioYears();
      const text = { renewal: renewalLabel(y), old: oldLabel(y), rows: `Renewal ${y.year} Rows` };
      document.querySelectorAll('[data-year-label]').forEach(n => { n.textContent = text[n.dataset.yearLabel]; });
      if (!state.reconciled) {
        el.kpiRenewalSub.textContent = `Year ${y.year} • Relevant`;
        el.kpiOldSub.textContent = `${y.start}–${y.end} • All Statuses`;
      }
    }

    function onYearChange(e) {
      if (e.target === el.targetYear) el.oldEndYear.value = studioYears().year - 1;
      const y = studioYears();
      state.config.years = { target: y.year, start: y.start, end: y.end };
      saveAdminConfig();
      applyYearLabels();
      if (state.reconciled) showToast('Years changed. Click Run Reconciliation to refresh the data.', 'info');
    }

    function updateGsheetStatusUI() {
      const connected = validateGsheetUrl(state.working.gsheetUrl).ok;
      el.sidebarSyncDot.className = `w-2 h-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`;
      el.sidebarSyncLabel.textContent = connected ? 'Google Sheet Connected' : 'Google Sheet API Setup';
      el.gsheetStatusPill.className = connected
        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-semibold text-emerald-300'
        : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] font-semibold text-amber-300';
      el.gsheetStatusPill.innerHTML = connected
        ? '<span class="w-2 h-2 rounded-full bg-emerald-400"></span><span>Google Sheet Live Sync</span>'
        : '<span class="w-2 h-2 rounded-full bg-amber-400"></span><span>Session Mode (Not Connected)</span>';
      if (connected && sync.status) setSyncStatus(sync.status.text, sync.status.ok);
    }

    function isTodayDate(val) {
      const d = parseExcelDate(val);
      if (!d) return false;
      const now = new Date();
      return d.getUTCFullYear() === now.getFullYear()
        && d.getUTCMonth() === now.getMonth()
        && d.getUTCDate() === now.getDate();
    }

    function filterByChild(rows, childKey) {
      if (childKey === 'all') return rows;
      if (childKey === 'yet') return rows.filter(r => !r.renewedStatus || r.renewedStatus.toLowerCase() === 'yet to be called');
      if (childKey === 'interested') return rows.filter(r => (r.renewedStatus || '').toLowerCase() === 'interested');
      if (childKey === 'hold') return rows.filter(r => (r.renewedStatus || '').toLowerCase() === 'on hold');
      if (childKey === 'converted') return rows.filter(r => (r.renewedStatus || '').toLowerCase() === 'converted');
      if (childKey === 'not_interested') return rows.filter(r => (r.renewedStatus || '').toLowerCase() === 'not interested');
      if (childKey === 'today') return rows.filter(r => isTodayDate(r.nextFollow));
      return rows;
    }

    function getWorkingDataset() {
      const { parent, child, manager } = state.working;
      let sheetType = 'renewal';
      let base = [];

      if (parent === 'renewal') {
        sheetType = 'renewal';
        base = filterByChild(state.renewalRows, child);
      } else if (parent === 'old') {
        sheetType = 'old';
        base = filterByChild(state.oldRows, child);
      } else if (parent === 'mine') {
        const mgrLow = (manager || '').toLowerCase();
        if (child === 'mine_old') {
          sheetType = 'old';
          base = state.oldRows.filter(r => (r.renewalManager || '').toLowerCase() === mgrLow);
        } else {
          sheetType = 'renewal';
          base = state.renewalRows.filter(r => (r.renewalManager || '').toLowerCase() === mgrLow);
        }
      }

      const q = state.working.searchQuery.trim().toLowerCase();
      const filtered = !q ? base : base.filter(r => (
        (r.userId && r.userId.toLowerCase().includes(q)) ||
        (r.firmName && r.firmName.toLowerCase().includes(q)) ||
        (r.mobile1 && r.mobile1.toLowerCase().includes(q)) ||
        (r.city && r.city.toLowerCase().includes(q)) ||
        (r.feedback && r.feedback.toLowerCase().includes(q)) ||
        (r.renewalManager && r.renewalManager.toLowerCase().includes(q))
      ));

      return { sheetType, rows: filtered };
    }

    function renderWorkingSidebar() {
      const mgrLow = (state.working.manager || '').toLowerCase();
      const mineRenewalCount = state.renewalRows.filter(r => (r.renewalManager || '').toLowerCase() === mgrLow).length;
      const mineOldCount = state.oldRows.filter(r => (r.renewalManager || '').toLowerCase() === mgrLow).length;

      const buildChildren = (rows) => [
        { key: 'all', label: 'All Records', count: rows.length },
        { key: 'yet', label: 'Yet to be called', count: filterByChild(rows, 'yet').length },
        { key: 'interested', label: 'Interested', count: filterByChild(rows, 'interested').length },
        { key: 'hold', label: 'On Hold', count: filterByChild(rows, 'hold').length },
        { key: 'converted', label: 'Converted', count: filterByChild(rows, 'converted').length },
        { key: 'not_interested', label: 'Not Interested', count: filterByChild(rows, 'not_interested').length },
        { key: 'today', label: "Today's Follow-ups", count: filterByChild(rows, 'today').length }
      ];

      const groups = [
        {
          key: 'renewal',
          label: renewalLabel(portalYears()),
          dot: 'bg-cyan-400',
          children: buildChildren(state.renewalRows)
        },
        {
          key: 'old',
          label: oldLabel(portalYears()),
          dot: 'bg-indigo-400',
          children: buildChildren(state.oldRows)
        },
        {
          key: 'mine',
          label: `My Work (${state.working.manager || 'Team'})`,
          dot: 'bg-amber-400',
          children: [
            { key: 'mine_renewal', label: `My Renewal ${portalYears().year}`, count: mineRenewalCount },
            { key: 'mine_old', label: 'My Old Sheet', count: mineOldCount }
          ]
        }
      ];

      el.workingSidebarNav.innerHTML = groups.map(g => {
        const expanded = state.working.expandedParents[g.key];
        const childrenHtml = expanded ? `<div class="mt-1 ml-3 pl-3 border-l border-slate-800 space-y-0.5">
          ${g.children.map(ch => {
            const isActive = state.working.parent === g.key && state.working.child === ch.key;
            const cls = isActive
              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 font-semibold'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border-transparent';
            return `<button type="button" data-nav-parent="${g.key}" data-nav-child="${ch.key}" data-parent-label="${escapeHtml(g.label)}" data-child-label="${escapeHtml(ch.label)}" class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${cls}">
              <span class="truncate">${escapeHtml(ch.label)}</span>
              <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#090d16] text-slate-300">${ch.count}</span>
            </button>`;
          }).join('')}
        </div>` : '';

        return `<div class="rounded-xl bg-[#0f172a]/70 border hairline p-1.5">
          <button type="button" data-toggle-parent="${g.key}" class="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-bold text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer">
            <span class="flex items-center gap-2 truncate">
              <span class="w-2 h-2 rounded-full ${g.dot} shrink-0"></span>
              <span class="truncate">${escapeHtml(g.label)}</span>
            </span>
            <svg class="w-3.5 h-3.5 text-slate-400 transition-transform ${expanded ? 'rotate-90' : ''}" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
          </button>
          ${childrenHtml}
        </div>`;
      }).join('');

      el.workingSidebarNav.querySelectorAll('[data-toggle-parent]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-toggle-parent');
          state.working.expandedParents[k] = !state.working.expandedParents[k];
          renderWorkingSidebar();
        });
      });

      el.workingSidebarNav.querySelectorAll('[data-nav-child]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.working.parent = btn.getAttribute('data-nav-parent');
          state.working.child = btn.getAttribute('data-nav-child');
          state.working.currentPage = 1;
          el.workingBreadcrumbParent.textContent = btn.getAttribute('data-parent-label');
          el.workingBreadcrumbChild.textContent = btn.getAttribute('data-child-label');
          el.workingSectionTitle.textContent = `${btn.getAttribute('data-parent-label')} — ${btn.getAttribute('data-child-label')}`;
          closeMobileSidebar();
          renderWorkingPortal();
        });
      });
    }

    function renderWorkingPortal() {
      saveSession();
      updateGsheetStatusUI();
      renderWorkingSidebar();
      const active = el.workingSidebarNav.querySelector(`[data-nav-parent="${state.working.parent}"][data-nav-child="${state.working.child}"]`);
      if (active) {
        el.workingBreadcrumbParent.textContent = active.dataset.parentLabel;
        el.workingBreadcrumbChild.textContent = active.dataset.childLabel;
        el.workingSectionTitle.textContent = `${active.dataset.parentLabel} — ${active.dataset.childLabel}`;
      }

      const { sheetType, rows } = getWorkingDataset();

      // Update Quick Stats
      el.workStatTotal.textContent = rows.length.toLocaleString();
      el.workStatConverted.textContent = rows.filter(r => (r.renewedStatus || '').toLowerCase() === 'converted').length.toLocaleString();
      el.workStatInterested.textContent = rows.filter(r => (r.renewedStatus || '').toLowerCase() === 'interested').length.toLocaleString();
      el.workStatUpdated.textContent = state.working.updatedCount.toLocaleString();

      const cols = [
        { key: '_action', label: 'Action', group: 'action', sticky: true },
        { key: 'userId', label: 'User ID', group: 'blue', mono: true },
        { key: 'firmName', label: 'Firm Name', group: 'blue' },
        { key: 'mobile1', label: 'Mobile1', group: 'blue', mono: true },
        { key: 'city', label: 'City', group: 'blue' },
        { key: 'expiryDate', label: 'Expiry Date', group: 'blue', isDate: true, mono: true },
        { key: 'renewedStatus', label: 'Renewd Status', group: 'orange', isStatus: true },
        { key: 'bottleneck', label: 'Bottleneck', group: 'orange' },
        { key: 'lastFollowUp', label: 'Last Follow up', group: 'orange', isDate: true, mono: true },
        { key: 'nextFollow', label: 'Next Follow', group: 'orange', isDate: true, mono: true },
        { key: 'renewalManager', label: 'Renewal Manager', group: 'orange' },
        { key: 'feedback', label: 'Feedback', group: 'orange', isFeedback: true }
      ];

      el.workingTableHead.innerHTML = `<tr>${cols.map(c => {
        const bg = c.group === 'orange'
          ? 'bg-[#2a1f0d] text-amber-200 border-b-2 border-amber-500/40'
          : (c.group === 'action' ? 'bg-[#131c2e] text-cyan-300 border-b-2 border-cyan-500/40 sticky-col' : 'bg-[#112038] text-sky-200 border-b-2 border-sky-500/40');
        return `<th class="px-3 py-3 font-semibold whitespace-nowrap ${bg}">${escapeHtml(c.label)}</th>`;
      }).join('')}</tr>`;

      const total = rows.length;
      const totalPages = Math.max(1, Math.ceil(total / state.working.pageSize));
      if (state.working.currentPage > totalPages) state.working.currentPage = totalPages;

      const startIdx = (state.working.currentPage - 1) * state.working.pageSize;
      const pageRows = rows.slice(startIdx, startIdx + state.working.pageSize);

      if (pageRows.length === 0) {
        el.workingTableBody.innerHTML = `<tr><td colspan="${cols.length}" class="px-6 py-14 text-center text-slate-500">
          No records in this view. Rows sync automatically from the connected Google Sheet.
        </td></tr>`;
      } else {
        el.workingTableBody.innerHTML = pageRows.map((row, idx) => {
          const rowBg = idx % 2 === 0 ? 'bg-[#0b1120]' : 'bg-[#0e1526]';
          return `<tr class="${rowBg} hover:bg-slate-800/50 transition-colors">${cols.map(c => {
            if (c.key === '_action') {
              return `<td class="px-3 py-2 sticky-col ${rowBg}">
                <button type="button" data-edit-row="${startIdx + idx}" class="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/35 text-[11px] font-bold text-amber-300 whitespace-nowrap cursor-pointer">
                  Edit
                </button>
              </td>`;
            }
            const val = row[c.key];
            if (c.isStatus) return `<td class="px-3 py-2 whitespace-nowrap">${getStatusBadgeHtml(val)}</td>`;
            if (c.isFeedback) {
              const txt = String(val || '').trim();
              return `<td class="px-3 py-2 max-w-[240px]">
                <button type="button" data-edit-row="${startIdx + idx}" class="text-left w-full cursor-pointer group">
                  <p class="line-clamp-2 ${txt ? 'text-slate-300 group-hover:text-amber-300' : 'text-slate-600 italic'}">${txt ? escapeHtml(txt) : 'Click to add feedback...'}</p>
                </button>
              </td>`;
            }
            const disp = c.isDate ? formatDisplayDate(val) : (val ? String(val) : '');
            return `<td class="px-3 py-2 whitespace-nowrap ${c.mono ? 'font-mono' : ''} ${disp ? 'text-slate-200' : 'text-slate-600'}">${disp ? escapeHtml(disp) : '—'}</td>`;
          }).join('')}</tr>`;
        }).join('');

        el.workingTableBody.querySelectorAll('[data-edit-row]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.getAttribute('data-edit-row'), 10);
            if (rows[idx]) openEditOrangeModal(sheetType, rows[idx]);
          });
        });
      }

      const endIdx = Math.min(startIdx + state.working.pageSize, total);
      el.workingCountInfo.textContent = total === 0
        ? 'Showing 0–0 of 0 rows'
        : `Showing ${(startIdx + 1).toLocaleString()}–${endIdx.toLocaleString()} of ${total.toLocaleString()} rows`;
      el.workPageBadge.textContent = `Page ${state.working.currentPage} / ${totalPages}`;
      el.btnWorkPrev.disabled = state.working.currentPage <= 1;
      el.btnWorkNext.disabled = state.working.currentPage >= totalPages;
    }

    function openEditOrangeModal(sheetType, record) {
      state.working.editingSheet = sheetType;
      state.working.editingRecord = record;

      el.editModalSheetBadge.textContent = sheetType === 'renewal' ? renewalLabel(portalYears()) : oldLabel(portalYears());
      el.editModalUserId.textContent = `ID: ${record.userId}`;
      el.editModalFirmName.textContent = record.firmName || 'Unknown Firm';
      el.editModalMeta.textContent = `${record.mobile1 || 'No Mobile'} • ${record.city || 'No City'} • Expiry: ${formatDisplayDate(record.expiryDate) || '—'}`;

      el.editNewExpiry.value = formatInputDate(record.newExpiryDate);
      el.editLastFollow.value = formatInputDate(record.lastFollowUp);
      el.editNextFollow.value = formatInputDate(record.nextFollow);
      el.editRenewedStatus.value = record.renewedStatus || '';
      el.editBottleneck.value = record.bottleneck || '';

      const isKnownManager = state.config.managers.some(m => m.name === state.working.manager);
      const defaultMgr = isKnownManager ? state.working.manager : '';
      el.editRenewalManager.value = record.renewalManager || defaultMgr;
      el.editFeedback.value = record.feedback || '';
      el.editQuickNote.value = '';

      // Saved call history is permanent for managers; only Admin may correct it.
      el.editFeedback.readOnly = state.auth.role !== 'admin';

      const qHeader = state.qHeaders[sheetType];
      el.editQLabel.textContent = qHeader ? `Daily Entry: ${qHeader} (Column Q)` : 'Column Q (waiting for sync)';
      el.editQValue.value = record.qValue || '';
      el.editQValue.disabled = !qHeader;

      const hasPaymentCols = [record.lastPaymentDetails, record.orangeStatus, record.lastRenewalAmount].some(Boolean)
        || OLD_ALL_COLUMNS.some(c => c.key === 'lastPaymentDetails');
      el.editLastPayment.value = el.editOrangeStatus.value = el.editLastAmount.value = '';
      if (sheetType === 'old' && hasPaymentCols) {
        el.editOldExtraFields.classList.remove('hidden');
        el.editOldExtraFields.classList.add('grid');
        el.editLastPayment.value = record.lastPaymentDetails || '';
        el.editOrangeStatus.value = record.orangeStatus || '';
        el.editLastAmount.value = record.lastRenewalAmount !== undefined && record.lastRenewalAmount !== null ? String(record.lastRenewalAmount) : '';
      } else {
        el.editOldExtraFields.classList.add('hidden');
        el.editOldExtraFields.classList.remove('grid');
      }

      el.updateOrangeModal.classList.remove('hidden');
    }

    function closeEditOrangeModal() {
      el.updateOrangeModal.classList.add('hidden');
      state.working.editingRecord = null;
    }

    async function saveOrangeUpdate() {
      const rec = state.working.editingRecord;
      const sheetType = state.working.editingSheet;
      if (!rec) return;

      if (sync.saving) return;
      const before = { ...rec };

      // A note typed but not yet appended is added automatically, so it is never lost.
      appendQuickNote();

      const qHeader = state.qHeaders[sheetType];
      const qValue = el.editQValue.value.trim();
      const qChanged = !!qHeader && qValue !== String(rec.qValue || '').trim();
      if (qChanged) {
        rec.qValue = qValue;
      }

      rec.newExpiryDate = parseExcelDate(el.editNewExpiry.value);
      rec.lastFollowUp = parseExcelDate(el.editLastFollow.value);
      rec.nextFollow = parseExcelDate(el.editNextFollow.value);
      rec.renewedStatus = el.editRenewedStatus.value;
      rec.bottleneck = el.editBottleneck.value;
      rec.renewalManager = el.editRenewalManager.value;
      rec.feedback = el.editFeedback.value.trim();

      if (sheetType === 'old' && !el.editOldExtraFields.classList.contains('hidden')) {
        rec.lastPaymentDetails = el.editLastPayment.value.trim();
        rec.orangeStatus = el.editOrangeStatus.value.trim();
        rec.lastRenewalAmount = el.editLastAmount.value.trim();
      }

      state.working.updatedCount++;

      // Sync to Google Sheet if Web App URL is configured and valid
      if (state.working.gsheetUrl) {
        const check = validateGsheetUrl(state.working.gsheetUrl);
        if (!check.ok) {
          showToast(`Saved locally. Sync skipped — ${check.error}`, 'warning');
          closeEditOrangeModal();
          renderWorkingPortal();
          return;
        }
        sync.saving = true;
        sync.editVersion++;
        setLoading(true, 'Syncing to Google Sheet...', `Updating User ID ${rec.userId}`);
        try {
          const sheetName = sheetType === 'renewal'
            ? `Renewal ${portalYears().year} Sheet`
            : 'Old Sheet';

          const updates = {
            'New Expiry Date': formatDisplayDate(rec.newExpiryDate),
            'Last Follow up': formatDisplayDate(rec.lastFollowUp),
            'Next Follow': formatDisplayDate(rec.nextFollow),
            'Renewd Status': rec.renewedStatus,
            'Bottleneck': rec.bottleneck,
            'Feedback': rec.feedback,
            'Renewal Manager': rec.renewalManager
          };
          if (sheetType === 'old') {
            // Sent only when changed, so sheets without these columns give no warning
            [['Last Payment Details', 'lastPaymentDetails'], ['STATUS', 'orangeStatus'], ['Last Renewal amount', 'lastRenewalAmount']]
              .forEach(([header, key]) => {
                if (String(rec[key] ?? '') !== String(before[key] ?? '')) updates[header] = rec[key];
              });
          }

          const payload = { sheetName, userId: rec.userId, updates };
          if (qChanged) payload.columnQ = qValue; // written by position: the Q heading changes daily
          let result = null;

          // 1. Try verified CORS POST first (reads real Apps Script JSON response)
          try {
            const res = await fetch(check.url, {
              method: 'POST',
              redirect: 'follow',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            result = await res.json();
          } catch (postErr) {
            // 2. Automatic JSONP GET fallback (works reliably in any Chrome profile where Pull Sheet works)
            const sep = check.url.includes('?') ? '&' : '?';
            const jsonpUrl = `${check.url}${sep}action=update&payload=${encodeURIComponent(JSON.stringify(payload))}`;
            result = await fetchJsonp(jsonpUrl, 20000);
          }

          if (!result || result.ok === false) {
            throw new Error(result?.error || 'Google Sheet did not confirm the update.');
          }
          // An old deployment answers an update with the full sheet data and writes nothing.
          if (!result.row) {
            throw new Error('Your deployed Apps Script is an old version and cannot save. Paste the new code, then Deploy → Manage deployments → Edit → New version.');
          }
          const written = result.updatedCols || [];
          if (written.length === 0) {
            throw new Error('No matching column headers found in the sheet.');
          }

          const expected = Object.keys(updates).concat(qChanged ? ['Column Q'] : []);
          const missing = expected.filter(k => !written.includes(k));
          if (missing.length) {
            showToast(`Row ${result.row} saved, but these were not written in "${result.sheet}" (column missing or cell has a formula): ${missing.join(', ')}`, 'warning');
          } else {
            showToast(`Synced User ID ${rec.userId} to "${result.sheet || sheetName}" (Row ${result.row})!`, 'success');
          }
        } catch (err) {
          console.warn('Google Sheet sync error:', err);
          Object.assign(rec, before);
          state.working.updatedCount--;
          showToast(`Not saved to Google Sheet: ${err.message} Your entry is still in the popup, click Save to retry.`, 'error');
          return;
        } finally {
          sync.saving = false;
          setLoading(false);
        }
        writeCache();
      } else {
        showToast(`Updated User ID ${rec.userId} in live session.`, 'success');
      }

      closeEditOrangeModal();
      renderWorkingPortal();
    }

    function fetchJsonp(url, timeoutMs = 20000) {
      return new Promise((resolve, reject) => {
        const cbName = `__gsheet_cb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
        const sep = url.includes('?') ? '&' : '?';
        const script = document.createElement('script');
        let settled = false;

        const cleanup = () => {
          if (script.parentNode) script.parentNode.removeChild(script);
          try { delete window[cbName]; } catch { window[cbName] = undefined; }
        };

        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(new Error('Timed out (20s). Re-deploy Apps Script as a NEW VERSION with "Anyone", or open the downloaded .html file in Chrome.'));
        }, timeoutMs);

        window[cbName] = (payload) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          cleanup();
          resolve(payload);
        };

        script.onerror = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          cleanup();
          reject(new Error('Blocked by browser/preview sandbox or old Apps Script version. Click "Test URL" in Admin Settings or open the downloaded .html file in Chrome.'));
        };

        script.src = `${url}${sep}callback=${cbName}`;
        document.body.appendChild(script);
      });
    }

    // =========================================================================
    // AUTOMATIC SYNC (cached copy shows instantly, sheet refreshes in background)
    // =========================================================================
    const sync = { busy: false, saving: false, editVersion: 0, sig: '', applied: null, url: '' };
    const DATE_FIELDS = ['issuedDate', 'lastActiveDate', 'expiryDate', 'newExpiryDate', 'lastFollowUp', 'nextFollow'];

    function cacheStore(mode, run) {
      return new Promise(resolve => {
        try {
          const open = indexedDB.open('rrs_cache', 1);
          open.onupgradeneeded = () => open.result.createObjectStore('sheet');
          open.onerror = () => resolve(null);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('sheet', mode);
            const req = run(tx.objectStore('sheet'));
            tx.oncomplete = () => { db.close(); resolve(req.result ?? null); };
            tx.onerror = tx.onabort = () => { db.close(); resolve(null); };
          };
        } catch {
          resolve(null);
        }
      });
    }

    function writeCache() {
      const { renewalRows, oldRows, qHeaders, sheetYear } = state;
      cacheStore('readwrite', st => st.put({ url: state.working.gsheetUrl, renewalRows, oldRows, qHeaders, sheetYear }, 'latest'));
    }

    async function loadCache() {
      const c = await cacheStore('readonly', st => st.get('latest'));
      if (!c || c.url !== state.working.gsheetUrl || state.renewalRows.length || state.oldRows.length) return;
      c.renewalRows.concat(c.oldRows).forEach(r => DATE_FIELDS.forEach(k => { if (r[k]) r[k] = new Date(r[k]); }));
      state.renewalRows = c.renewalRows;
      state.oldRows = c.oldRows;
      state.qHeaders = c.qHeaders;
      state.sheetYear = c.sheetYear || null;
      sync.url = c.url;
    }

    function setSyncStatus(text, ok = true) {
      el.gsheetStatusPill.textContent = text;
      el.sidebarSyncDot.className = `w-2 h-2 rounded-full ${ok ? 'bg-emerald-400' : 'bg-amber-400'}`;
      sync.status = { text, ok };
    }

    // Never replace rows while someone is editing or saving, or if an edit happened mid-download
    function canApply(version) {
      return !sync.saving && !state.working.editingRecord && version === sync.editVersion;
    }

    async function syncNow() {
      const check = validateGsheetUrl(state.working.gsheetUrl);
      if (!check.ok || !state.auth.isLoggedIn || !state.working.isOpen) return;
      if (sync.busy || sync.saving || state.working.editingRecord) return;

      sync.busy = true;
      const version = sync.editVersion;
      const url = state.working.gsheetUrl;
      if (sync.url && sync.url !== url) {
        state.renewalRows = [];
        state.oldRows = [];
        sync.url = '';
        renderWorkingPortal();
      }
      const firstLoad = !state.renewalRows.length && !state.oldRows.length;
      if (firstLoad) setLoading(true, 'Loading Google Sheet...', 'First time only. Later updates happen in the background.');
      setSyncStatus('Syncing...');
      try {
        // Ask for the admin's selected year; without a selection the script returns the latest year
        const target = parseInt(state.config.years?.target, 10);
        const pullUrl = target ? `${check.url}${check.url.includes('?') ? '&' : '?'}year=${target}` : check.url;
        let data = null;
        try {
          const res = await fetch(pullUrl, { method: 'GET', redirect: 'follow' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          data = await res.json();
        } catch (fetchErr) {
          // Automatic JSONP fallback when CORS / sandboxed iframe blocks fetch()
          data = await fetchJsonp(pullUrl, 60000);
        }
        if (!data || data.ok === false) {
          throw new Error(data?.error || 'Apps Script returned an invalid response.');
        }
        if (!canApply(version) || url !== state.working.gsheetUrl) return;

        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const sig = JSON.stringify(data);
        if (sig !== sync.sig || state.renewalRows !== sync.applied) {
          const mapIncoming = (arr = []) => arr.map(raw => {
            const byHeader = {};
            Object.keys(raw).forEach(k => { byHeader[normHeader(k)] = raw[k]; });
            const pick = (...names) => {
              for (const n of names) {
                const v = byHeader[normHeader(n)];
                if (v !== undefined && v !== '') return v;
              }
              return '';
            };
            const qRaw = String(raw.__columnQ ?? '');
            return {
              qValue: /^\d{4}-\d{2}-\d{2}/.test(qRaw) ? formatDisplayDate(qRaw) : qRaw,
              userId: normId(pick('User ID')),
              firmName: pick('User Name: (Firm Name)'),
              tradeBusiness: pick('Trade / Business'),
              contactPerson: pick('Contact Person'),
              natureOfBusiness: pick('Nature of Business'),
              dealerName: pick('Dealer Name'),
              tradeType: pick('Trade Type / (Organizational Status)'),
              mobile1: normId(pick('Mobile1')),
              mobile2: normId(pick('Mobile2')),
              email1: pick('Email 1'),
              email2: pick('Email 2'),
              city: pick('City'),
              state: pick('State'),
              issuedDate: parseExcelDate(pick('License Issued Date')),
              lastActiveDate: parseExcelDate(pick('Last Active Date')),
              licenseType: pick('License Type'),
              expiryDate: parseExcelDate(pick('License Expiry Date')),
              daysLeft: pick('Days Left'),
              newExpiryDate: parseExcelDate(pick('New Expiry Date')),
              lastFollowUp: parseExcelDate(pick('Last Follow up', 'Last Follow Up')),
              nextFollow: parseExcelDate(pick('Next Follow', 'Next Follow up')),
              renewedStatus: pick('Renewd Status', 'Renewed Status'),
              bottleneck: pick('Bottleneck', 'Bottle neck'),
              feedback: pick('Feedback'),
              lastPaymentDetails: pick('Last Payment Details'),
              orangeStatus: pick('STATUS'),
              lastRenewalAmount: pick('Last Renewal amount'),
              renewalManager: pick('Renewal Manager'),
              _orangeMatched: true
            };
          }).filter(r => r.userId);

          state.qHeaders = { renewal: data.qHeaders?.renewal || '', old: data.qHeaders?.old || '' };
          if (Array.isArray(data.renewal)) state.renewalRows = mapIncoming(data.renewal);
          if (Array.isArray(data.old)) state.oldRows = mapIncoming(data.old);
          state.sheetYear = data.renewalYear || 2027; // older script always reads 2027
          state.reconciled = true;
          sync.sig = sig;
          sync.applied = state.renewalRows;
          sync.url = url;
          writeCache();
          if (state.working.isOpen && state.auth.isLoggedIn) renderWorkingPortal();
        }
        setSyncStatus(`Auto Sync On • ${time}`);
      } catch (err) {
        console.warn('Google Sheet sync warning:', err);
        if (firstLoad || /not found/i.test(err.message)) showToast(`Google Sheet sync blocked: ${err.message}`, 'error');
        setSyncStatus('Sync failed • retrying', false);
      } finally {
        sync.busy = false;
        if (firstLoad) setLoading(false);
      }
    }

    function openGsheetModal() {
      if (state.auth.role !== 'admin') {
        showToast('Only Admin can configure the Google Sheet API.', 'error');
        return;
      }
      el.modalGsheetUrlInput.value = state.config.gsheetUrl || '';
      el.gsheetSetupModal.classList.remove('hidden');
    }

    function closeGsheetModal() {
      el.gsheetSetupModal.classList.add('hidden');
    }

    function openMobileSidebar() {
      el.workingSidebar.classList.remove('-translate-x-full');
      el.mobileSidebarBackdrop.classList.remove('hidden');
    }

    function closeMobileSidebar() {
      el.workingSidebar.classList.add('-translate-x-full');
      el.mobileSidebarBackdrop.classList.add('hidden');
    }

    // =========================================================================
    // EVENT LISTENERS — STUDIO, UPLOAD, FILTERS & EXPORT
    // =========================================================================
    function wireDropzone(zoneEl, inputEl, onFile) {
      zoneEl.addEventListener('click', () => inputEl.click());
      inputEl.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          onFile(e.target.files[0]);
          inputEl.value = '';
        }
      });
      zoneEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        zoneEl.classList.add('border-cyan-400', 'bg-cyan-500/10');
      });
      zoneEl.addEventListener('dragleave', () => {
        zoneEl.classList.remove('border-cyan-400', 'bg-cyan-500/10');
      });
      zoneEl.addEventListener('drop', (e) => {
        e.preventDefault();
        zoneEl.classList.remove('border-cyan-400', 'bg-cyan-500/10');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          onFile(e.dataTransfer.files[0]);
        }
      });
    }

    wireDropzone(el.dropZone1, el.fileInput1, parseControlPanelFile);
    wireDropzone(el.dropZone2, el.fileInput2, parseReferenceFile);

    el.btnChangeFile1.addEventListener('click', () => el.fileInput1.click());
    el.btnChangeFile2.addEventListener('click', () => el.fileInput2.click());

    el.btnProcess.addEventListener('click', runReconciliation);
    if (el.chkExcludeConverted) {
      el.chkExcludeConverted.addEventListener('change', () => {
        if (state.reconciled) runReconciliation();
      });
    }
    el.btnDownload.addEventListener('click', exportStyledExcel);

    el.btnReset.addEventListener('click', () => {
      state.controlPanelRows = [];
      state.oldOrangeMap = new Map();
      state.renewalOrangeMap = new Map();
      state.orangeMap = new Map();
      state.refRows = [];
      state.renewalRows = [];
      state.oldRows = [];
      state.studioRenewalRows = null;
      state.studioOldRows = null;
      state.reconciled = false;
      state.searchQuery = '';
      state.currentPage = 1;
      el.searchInput.value = '';
      el.dropZone1.classList.remove('hidden');
      el.loadedFile1.classList.add('hidden');
      el.dropZone2.classList.remove('hidden');
      el.loadedFile2.classList.add('hidden');
      el.badgeFile1.textContent = 'Primary Source';
      el.badgeFile1.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#1e293b] text-slate-400 border hairline';
      el.badgeFile2.textContent = 'Orange Lookup';
      el.badgeFile2.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#1e293b] text-slate-400 border hairline';
      el.kpiStrip.classList.add('hidden');
      el.kpiStrip.classList.remove('grid');
      el.btnDownload.disabled = true;
      el.tabRenewalBadge.textContent = '0';
      el.tabOldBadge.textContent = '0';
      el.liveStatusDot.className = 'w-2 h-2 rounded-full bg-slate-500';
      el.liveStatusText.textContent = 'Upload your Control Panel workbook to begin reconciliation.';
      updateStepPills(1);
      renderWorkspace();
      showToast('Workspace reset.', 'info');
    });

    el.tabRenewal.addEventListener('click', () => {
      state.activeTab = 'renewal';
      state.currentPage = 1;
      renderWorkspace();
    });

    el.tabOld.addEventListener('click', () => {
      state.activeTab = 'old';
      state.currentPage = 1;
      renderWorkspace();
    });

    el.btnViewAll.addEventListener('click', () => {
      state.viewMode = 'all';
      el.btnViewAll.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1e293b] text-white transition-colors cursor-pointer';
      el.btnViewFocus.className = 'px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer';
      renderWorkspace();
    });

    el.btnViewFocus.addEventListener('click', () => {
      state.viewMode = 'focus';
      el.btnViewFocus.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1e293b] text-white transition-colors cursor-pointer';
      el.btnViewAll.className = 'px-3 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer';
      renderWorkspace();
    });

    document.querySelectorAll('.match-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        state.matchFilter = pill.getAttribute('data-match-filter');
        state.currentPage = 1;
        document.querySelectorAll('.match-pill').forEach(p => {
          const active = p === pill;
          p.className = active
            ? 'match-pill px-3 py-1 rounded-lg text-xs font-semibold bg-[#1e293b] text-white cursor-pointer'
            : 'match-pill px-3 py-1 rounded-lg text-xs font-medium text-slate-400 hover:text-white cursor-pointer';
        });
        renderWorkspace();
      });
    });

    el.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      state.currentPage = 1;
      renderWorkspace();
    });

    el.btnFirstPage.addEventListener('click', () => { state.currentPage = 1; renderWorkspace(); });
    el.btnPrevPage.addEventListener('click', () => { if (state.currentPage > 1) { state.currentPage--; renderWorkspace(); } });
    el.btnNextPage.addEventListener('click', () => { state.currentPage++; renderWorkspace(); });

    el.btnCloseModal.addEventListener('click', closeFeedbackModal);
    el.btnCloseModalFooter.addEventListener('click', closeFeedbackModal);
    el.feedbackModal.addEventListener('click', (e) => {
      if (e.target === el.feedbackModal) closeFeedbackModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!el.feedbackModal.classList.contains('hidden')) closeFeedbackModal();
        if (!el.gsheetSetupModal.classList.contains('hidden')) closeGsheetModal();
        if (!el.adminSettingsModal.classList.contains('hidden')) closeAdminSettingsModal();
      }
    });

    // =========================================================================
    // EVENT LISTENERS — AUTH, ADMIN SETTINGS & TEAM WORKING PORTAL
    // =========================================================================
    el.btnGoToWorking.addEventListener('click', () => {
      if (state.auth.role !== 'admin') return;
      if (state.working.isOpen) closeWorkingPortal();
      else openWorkingPortal();
    });
    el.btnBackToStudio.addEventListener('click', closeWorkingPortal);
    el.btnGlobalLogout.addEventListener('click', performLogout);
    el.btnWorkingLogout.addEventListener('click', performLogout);

    el.workingLoginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const selected = el.loginManagerSelect.value;
      const enteredPwd = el.loginPinInput.value.trim();

      if (selected === '__ADMIN__') {
        if (enteredPwd !== state.config.adminPassword) {
          showToast('Invalid Admin password.', 'error');
          return;
        }
        state.auth = { isLoggedIn: true, role: 'admin', username: 'Admin' };
        state.working.manager = 'Admin';
        state.working.isOpen = false;
        el.sidebarManagerName.textContent = 'Admin';
        el.sidebarManagerAvatar.textContent = 'A';
        el.loginPinInput.value = '';
        applyRoleUI();
        showToast('Welcome Admin! Full Studio & Settings access unlocked.', 'success');
      } else {
        const mgrObj = state.config.managers.find(m => m.name === selected);
        if (!mgrObj || enteredPwd !== mgrObj.pin) {
          showToast('Invalid Renewal Manager PIN.', 'error');
          return;
        }
        state.auth = { isLoggedIn: true, role: 'manager', username: mgrObj.name };
        state.working.manager = mgrObj.name;
        state.working.isOpen = true;
        el.sidebarManagerName.textContent = mgrObj.name;
        el.sidebarManagerAvatar.textContent = mgrObj.name.charAt(0).toUpperCase();
        el.loginPinInput.value = '';
        applyRoleUI();
        showToast(`Welcome, ${mgrObj.name}! Opened your Renewal Working Portal.`, 'success');
      }
    });

    el.btnAdminSettings.addEventListener('click', openAdminSettingsModal);
    el.btnCloseAdminSettings.addEventListener('click', closeAdminSettingsModal);
    el.btnCloseAdminSettingsFooter.addEventListener('click', closeAdminSettingsModal);
    el.adminSettingsModal.addEventListener('click', (e) => {
      if (e.target === el.adminSettingsModal) closeAdminSettingsModal();
    });

    el.btnAdminSaveApi.addEventListener('click', () => {
      const url = el.adminApiUrlInput.value.trim();
      if (url) {
        const check = validateGsheetUrl(url);
        if (!check.ok) {
          showToast(check.error, 'error');
          return;
        }
      }
      state.config.gsheetUrl = url;
      state.working.gsheetUrl = url;
      saveAdminConfig();
      updateGsheetStatusUI();
      syncNow();
      showToast(url ? 'Google Sheet API URL saved & connected!' : 'Google Sheet API URL cleared.', url ? 'success' : 'info');
    });

    el.btnAdminTestApi.addEventListener('click', () => testGsheetUrlInNewTab(el.adminApiUrlInput.value));
    el.btnAdminDownloadApp.addEventListener('click', downloadStandaloneHtml);
    el.btnOpenGsheetCodeFromAdmin.addEventListener('click', () => {
      closeAdminSettingsModal();
      openGsheetModal();
    });
    el.btnTestGsheetUrl.addEventListener('click', () => testGsheetUrlInNewTab(el.modalGsheetUrlInput.value));
    el.btnDownloadStandaloneHtml.addEventListener('click', downloadStandaloneHtml);

    el.btnAddManager.addEventListener('click', () => {
      const name = el.newManagerName.value.trim();
      const pin = el.newManagerPin.value.trim();
      if (!name) {
        showToast('Please enter a Renewal Manager name.', 'warning');
        return;
      }
      if (!pin) {
        showToast('Please set an access PIN for the new manager.', 'warning');
        return;
      }
      if (name.toLowerCase() === 'admin' || state.config.managers.some(m => m.name.toLowerCase() === name.toLowerCase())) {
        showToast('A manager with this name already exists.', 'warning');
        return;
      }
      state.config.managers.push({ name, pin });
      saveAdminConfig();
      el.newManagerName.value = '';
      el.newManagerPin.value = '';
      syncManagersAcrossUI();
      if (state.working.isOpen) renderWorkingPortal();
      showToast(`Added Renewal Manager "${name}"! Login & UI updated automatically.`, 'success');
    });

    el.btnAdminSavePwd.addEventListener('click', () => {
      const cur = el.adminCurrentPwd.value.trim();
      const next = el.adminNewPwd.value.trim();
      if (cur !== state.config.adminPassword) {
        showToast('Current Admin password is incorrect.', 'error');
        return;
      }
      if (next.length < 4) {
        showToast('New Admin password must be at least 4 characters.', 'warning');
        return;
      }
      state.config.adminPassword = next;
      saveAdminConfig();
      el.adminCurrentPwd.value = '';
      el.adminNewPwd.value = '';
      showToast('Admin password updated successfully!', 'success');
    });

    el.workingSearchInput.addEventListener('input', (e) => {
      state.working.searchQuery = e.target.value;
      state.working.currentPage = 1;
      renderWorkingPortal();
    });

    el.btnWorkPrev.addEventListener('click', () => {
      if (state.working.currentPage > 1) {
        state.working.currentPage--;
        renderWorkingPortal();
      }
    });
    el.btnWorkNext.addEventListener('click', () => {
      state.working.currentPage++;
      renderWorkingPortal();
    });

    function appendQuickNote() {
      const note = el.editQuickNote.value.trim();
      if (!note) return;
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const now = new Date();
      const stamp = `*${String(now.getDate()).padStart(2, '0')} ${months[now.getMonth()]} (${state.working.manager || 'Team'}): ${note}`;
      el.editFeedback.value = el.editFeedback.value.trim()
        ? `${el.editFeedback.value.trim()}\n${stamp}`
        : stamp;
      el.editQuickNote.value = '';
    }

    el.btnAppendNote.addEventListener('click', appendQuickNote);

    el.btnSaveOrangeUpdate.addEventListener('click', saveOrangeUpdate);
    el.btnCloseEditModal.addEventListener('click', closeEditOrangeModal);
    el.btnCancelEditModal.addEventListener('click', closeEditOrangeModal);

    el.btnOpenGsheetModal.addEventListener('click', openGsheetModal);
    el.btnCloseGsheetModal.addEventListener('click', closeGsheetModal);
    el.btnCloseGsheetModalFooter.addEventListener('click', closeGsheetModal);
    el.gsheetSetupModal.addEventListener('click', (e) => {
      if (e.target === el.gsheetSetupModal) closeGsheetModal();
    });

    el.btnSaveGsheetUrl.addEventListener('click', () => {
      if (state.auth.role !== 'admin') return;
      const url = el.modalGsheetUrlInput.value.trim();
      if (url) {
        const check = validateGsheetUrl(url);
        if (!check.ok) {
          showToast(check.error, 'error');
          return;
        }
      }
      state.config.gsheetUrl = url;
      state.working.gsheetUrl = url;
      saveAdminConfig();
      updateGsheetStatusUI();
      closeGsheetModal();
      syncNow();
      showToast(url ? 'Google Sheet Web App connected for live auto-sync!' : 'Disconnected Google Sheet URL.', url ? 'success' : 'info');
    });

    el.btnCopyAppsScript.addEventListener('click', () => {
      el.appsScriptCodeBox.select();
      document.execCommand('copy');
      showToast('Google Apps Script code copied to clipboard!', 'success');
    });

    // Auto sync: every 60s, and whenever the user returns to the tab or comes back online
    setInterval(() => { if (!document.hidden) syncNow(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); });
    window.addEventListener('online', () => syncNow());

    el.btnOpenMobileSidebar.addEventListener('click', openMobileSidebar);
    el.btnCloseMobileSidebar.addEventListener('click', closeMobileSidebar);
    el.mobileSidebarBackdrop.addEventListener('click', closeMobileSidebar);

    // Initialize Dynamic Managers & Auth Gate on Startup
    if (initialConfig.years) {
      el.targetYear.value = initialConfig.years.target;
      el.oldStartYear.value = initialConfig.years.start;
      el.oldEndYear.value = initialConfig.years.end;
    }
    [el.targetYear, el.oldStartYear, el.oldEndYear].forEach(i => i.addEventListener('input', onYearChange));
    applyYearLabels();

    loadCache().then(() => {
      syncManagersAcrossUI();
      const sessionRestored = restoreSession();
      applyRoleUI();
      if (sessionRestored && state.working.isOpen) {
        const active = el.workingSidebarNav.querySelector(`[data-nav-parent="${state.working.parent}"][data-nav-child="${state.working.child}"]`);
        if (active) active.click();
      }
    });

    // Keep every open tab on the latest settings, so an old tab cannot overwrite the saved API URL
    window.addEventListener('storage', (e) => {
      if (e.key !== CONFIG_STORAGE_KEY || !e.newValue) return;
      Object.assign(state.config, loadAdminConfig());
      state.working.gsheetUrl = state.config.gsheetUrl;
      updateGsheetStatusUI();
    });
    // Ask the browser not to auto-delete saved settings
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
