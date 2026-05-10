// ========================================
// التطبيق الرئيسي - الإصدار 2.0
// ========================================

const App = {
    currentPage: 'dashboard',
    confirmCallback: null,

    async init() {
        // 1- ترحيل البيانات
        try { await DataManager.migrate(); } catch (e) { console.error('Migration error:', e); }

        // 2- التحقق من الجلسة
        const session = DataManager.getSession();
        if (!session) {
            this.hideLoadingScreen();
            this.showLoginScreen();
            return;
        }

        // 3- التحقق من إجبار تغيير كلمة المرور
        const user = DataManager.getUsers().find(u => u.id === session.id);
        if (user?.mustChangePassword) {
            this.hideLoadingScreen();
            this.showChangePasswordModal(true);
            return;
        }

        // 4- تهيئة التطبيق
        this.bootstrapApp();
    },

    bootstrapApp() {
        this.hideLoadingScreen();
        document.getElementById('loginScreen')?.classList.remove('active');
        document.getElementById('appContainer').style.display = 'block';

        this.applyTheme();
        this.initSidebar();
        this.initClock();
        this.initNavigation();
        this.initModals();
        this.initEventListeners();
        this.initSettings();
        this.populateDepartmentSelects();
        Auth.applyPermissions();

        // تهيئة الوحدات الفرعية
        LeavesModule.init();
        HolidaysModule.init();
        AuditModule.init();
        ReportsModule.init();
        BackupModule.init();

        // تحميل البيانات
        this.loadDashboard();
        this.loadDepartments();

        // الإشعارات والتذكيرات
        this.checkReminders();
        setInterval(() => this.checkReminders(), 60 * 1000); // كل دقيقة
    },

    // ============================================
    // شاشة الدخول
    // ============================================
    showLoginScreen() {
        document.getElementById('loginScreen').classList.add('active');
        document.getElementById('appContainer').style.display = 'none';

        document.getElementById('loginBtn').onclick = () => this.handleLogin();
        document.getElementById('loginPassword').onkeypress = (e) => {
            if (e.key === 'Enter') this.handleLogin();
        };
    },

    async handleLogin() {
        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;
        const errorEl = document.getElementById('loginError');
        if (!username || !password) {
            errorEl.textContent = 'يرجى إدخال اسم المستخدم وكلمة المرور';
            return;
        }
        errorEl.textContent = '';
        document.getElementById('loginBtn').disabled = true;
        document.getElementById('loginBtn').innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الدخول...';

        const result = await Auth.login(username, password);

        document.getElementById('loginBtn').disabled = false;
        document.getElementById('loginBtn').innerHTML = '<i class="fas fa-sign-in-alt"></i> تسجيل الدخول';

        if (!result.success) {
            errorEl.textContent = result.message;
            return;
        }
        if (result.mustChangePassword) {
            document.getElementById('loginScreen')?.classList.remove('active');
            this.showChangePasswordModal(true);
        } else {
            this.bootstrapApp();
        }
    },

    showChangePasswordModal(force = false) {
        const modal = document.getElementById('changePasswordModal');
        if (!modal) return;
        document.getElementById('cpForceMsg').style.display = force ? 'block' : 'none';
        const closeBtn = document.querySelector('#changePasswordModal .modal-close');
        if (closeBtn) closeBtn.style.display = force ? 'none' : '';
        this.openModal('changePasswordModal');

        document.getElementById('cpSubmitBtn').onclick = async () => {
            const oldPwd = document.getElementById('cpOld').value;
            const newPwd = document.getElementById('cpNew').value;
            const confirmPwd = document.getElementById('cpConfirm').value;
            const errEl = document.getElementById('cpError');
            errEl.textContent = '';
            if (newPwd !== confirmPwd) { errEl.textContent = 'كلمات المرور غير متطابقة'; return; }
            const session = DataManager.getSession();
            const result = await Auth.changePassword(session.id, oldPwd, newPwd);
            if (!result.success) { errEl.textContent = result.message; return; }
            this.showToast('تم التغيير', 'تم تغيير كلمة المرور بنجاح', 'success');
            this.closeModal('changePasswordModal');
            if (force) {
                setTimeout(() => this.bootstrapApp(), 800);
            }
        };
    },

    hideLoadingScreen() {
        setTimeout(() => {
            const loader = document.getElementById('loadingScreen');
            if (loader) loader.classList.add('hidden');
        }, 1500);
    },

    // ============================================
    // الشريط الجانبي
    // ============================================
    initSidebar() {
        const sidebar = document.getElementById('sidebar');
        const menuBtn = document.getElementById('menuBtn');
        const sidebarToggle = document.getElementById('sidebarToggle');

        menuBtn?.addEventListener('click', () => sidebar.classList.add('active'));
        sidebarToggle?.addEventListener('click', () => sidebar.classList.remove('active'));
    },

    initClock() {
        const updateClock = () => {
            const now = new Date();
            const time = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
            const date = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
            const timeEl = document.getElementById('currentTime');
            const dateEl = document.getElementById('currentDate');
            if (timeEl) timeEl.textContent = time;
            if (dateEl) dateEl.textContent = date;
        };
        updateClock();
        setInterval(updateClock, 1000);
    },

    initNavigation() {
        document.querySelectorAll('.sidebar-menu li[data-page]').forEach(item => {
            item.addEventListener('click', () => {
                const page = item.dataset.page;
                this.navigateTo(page);
                if (window.innerWidth < 992) document.getElementById('sidebar').classList.remove('active');
            });
        });

        // البصمة السريعة - يفتح Modal
        document.getElementById('quickAttendanceBtn')?.addEventListener('click', () => this.openQuickAttendance());

        // تسجيل الخروج
        document.getElementById('logoutBtn')?.addEventListener('click', () => {
            this.confirmAction('تسجيل الخروج', 'هل تريد تسجيل الخروج من النظام؟', () => Auth.logout());
        });

        // تبديل الوضع الداكن
        document.getElementById('themeToggleBtn')?.addEventListener('click', () => this.toggleTheme());

        // تغيير كلمة المرور
        document.getElementById('changePasswordBtn')?.addEventListener('click', () => this.showChangePasswordModal(false));
    },

    navigateTo(page) {
        const pageTitles = {
dashboard: { title: 'لوحة التحكم', subtitle: 'نظرة عامة على نظام محاكاة الشركات' },
            attendance: { title: 'بصمة الحضور والانصراف', subtitle: 'سجل دخولك وخروجك ببصمة الوجه' },
            employees: { title: 'إدارة الموظفين', subtitle: 'إضافة وتعديل وتعطيل بيانات الموظفين' },
            departments: { title: 'الأقسام والوظائف', subtitle: 'استعراض الأقسام والوظائف والوصف الوظيفي' },
            reports: { title: 'تقارير الحضور', subtitle: 'تقارير مفصلة عن حضور الموظفين' },
            salaries: { title: 'الرواتب والخصومات', subtitle: 'احتساب الرواتب الشهرية' },
            leaves: { title: 'الإجازات', subtitle: 'إدارة طلبات الإجازات' },
            holidays: { title: 'العطل الرسمية', subtitle: 'إدارة العطل والأعياد الرسمية' },
            audit: { title: 'سجل التدقيق', subtitle: 'سجل جميع العمليات في النظام' },
            settings: { title: 'الإعدادات', subtitle: 'إعدادات النظام العامة' }
        };

        document.querySelectorAll('.sidebar-menu li').forEach(li => li.classList.remove('active'));
        document.querySelector(`.sidebar-menu li[data-page="${page}"]`)?.classList.add('active');

        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById(`page-${page}`)?.classList.add('active');

        if (pageTitles[page]) {
            document.getElementById('pageTitle').textContent = pageTitles[page].title;
            document.getElementById('pageSubtitle').textContent = pageTitles[page].subtitle;
        }
        this.currentPage = page;

        if (page === 'dashboard') { this.loadDashboard(); ReportsModule.renderDashboardCharts(); }
        if (page === 'employees') this.loadEmployees();
        if (page === 'departments') this.loadDepartments();
        if (page === 'attendance') this.loadTodayAttendance();
        if (page === 'salaries') this.initSalaryDefaults();
        if (page === 'reports') { this.initReportDefaults(); ReportsModule.renderCalendar(); }
        if (page === 'leaves') { LeavesModule.renderLeavesList(); LeavesModule.renderBalances(); }
        if (page === 'holidays') HolidaysModule.renderList();
        if (page === 'audit') AuditModule.render();
        if (page === 'settings') { this.initSettings(); BackupModule.checkStorage(); BackupModule.listAutoBackups(); }
    },

    // ============================================
    // النوافذ المنبثقة
    // ============================================
    initModals() {
        document.querySelectorAll('[data-modal]').forEach(btn => {
            btn.addEventListener('click', () => this.closeModal(btn.dataset.modal));
        });
        document.getElementById('modalOverlay')?.addEventListener('click', () => this.closeAllModals());
    },

    openModal(modalId) {
        document.getElementById('modalOverlay')?.classList.add('active');
        document.getElementById(modalId)?.classList.add('active');
    },

    closeModal(modalId) {
        document.getElementById(modalId)?.classList.remove('active');
        const anyOpen = document.querySelectorAll('.modal.active').length > 0;
        if (!anyOpen) document.getElementById('modalOverlay')?.classList.remove('active');
        if (modalId === 'faceRegisterModal' && window.FaceModule) FaceModule.stopRegisterCamera();
        if (modalId === 'quickAttendanceModal' && window.FaceModule) FaceModule.stopQuickCamera?.();
    },

    closeAllModals() {
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
        document.getElementById('modalOverlay')?.classList.remove('active');
        if (window.FaceModule) {
            FaceModule.stopRegisterCamera();
            FaceModule.stopQuickCamera?.();
        }
    },

    // ============================================
    // الوضع الداكن
    // ============================================
    applyTheme() {
        const theme = localStorage.getItem(DataManager.KEYS.THEME) || 'light';
        document.documentElement.setAttribute('data-theme', theme);
        const btn = document.getElementById('themeToggleBtn');
        if (btn) btn.innerHTML = theme === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    },
    toggleTheme() {
        const current = localStorage.getItem(DataManager.KEYS.THEME) || 'light';
        const next = current === 'light' ? 'dark' : 'light';
        localStorage.setItem(DataManager.KEYS.THEME, next);
        this.applyTheme();
    },

    // ============================================
    // التواريخ
    // ============================================
    formatDateInput(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    },

    initSettings() {
        const settings = DataManager.getSettings();
        this.setVal('checkinTime', settings.checkinTime);
        this.setVal('checkoutTime', settings.checkoutTime);
        this.setVal('baseSalary', settings.baseSalary);
        this.setVal('graceMinutes', settings.graceMinutes);
        this.setVal('annualLeaveBalance', settings.annualLeaveBalance);
        this.setVal('lateAlertTime', settings.lateAlertTime);
        this.setVal('checkoutReminderTime', settings.checkoutReminderTime);
        this.setVal('faceThreshold', settings.faceThreshold);
        const halfDay = document.getElementById('halfDayOnMissingCheckout');
        if (halfDay) halfDay.checked = settings.halfDayOnMissingCheckout;
        const sound = document.getElementById('soundEnabled');
        if (sound) sound.checked = settings.soundEnabled;
        this.updateSystemActivationUI();

        // Weekend checkboxes
        const days = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
        days.forEach((d, i) => {
            const el = document.getElementById(`weekend_${d}`);
            if (el) el.checked = settings.weekendDays.includes(i);
        });
    },

    setVal(id, val) { const el = document.getElementById(id); if (el) el.value = val; },

    updateSystemActivationUI() {
        const statusEl = document.getElementById('systemActivationStatus');
        const buttonEl = document.getElementById('activateSystemBtn');
        if (!statusEl || !buttonEl) return;

        const settings = DataManager.getSettings();
        if (settings.systemActivated && settings.systemLaunchDate) {
            statusEl.innerHTML = `
                <p><strong>الحالة:</strong> مفعّل رسمياً</p>
                <p><strong>تاريخ البدء الرسمي:</strong> ${settings.systemLaunchDate}</p>
                <p>من هذا التاريخ فقط يبدأ احتساب الغياب والرواتب والتنبيهات.</p>
            `;
            buttonEl.disabled = true;
            buttonEl.innerHTML = '<i class="fas fa-check-circle"></i> تم التفعيل نهائياً';
            buttonEl.classList.remove('btn-success');
            buttonEl.classList.add('btn-secondary');
        } else {
            statusEl.innerHTML = `
                <p><strong>الحالة:</strong> غير مفعّل بعد</p>
                <p>لن يتم احتساب الغياب أو الرواتب أو التنبيهات إلا بعد الضغط على زر البدء الرسمي.</p>
                <p>بمجرد التفعيل لا يمكن إيقاف النظام لاحقاً.</p>
            `;
            buttonEl.disabled = false;
            buttonEl.innerHTML = '<i class="fas fa-play"></i> بدء الاستخدام الرسمي الآن';
            buttonEl.classList.remove('btn-secondary');
            buttonEl.classList.add('btn-success');
        }
    },

    activateSystem() {
        const settings = DataManager.getSettings();
        if (settings.systemActivated && settings.systemLaunchDate) {
            this.updateSystemActivationUI();
            return;
        }

        this.confirmAction(
            'بدء الاستخدام الرسمي',
            'سيتم اعتماد تاريخ اليوم كبداية رسمية لاحتساب الغياب والرواتب والتنبيهات، ولا يمكن التراجع عن ذلك لاحقاً.',
            () => {
                const updatedSettings = {
                    ...DataManager.getSettings(),
                    systemActivated: true,
                    systemLaunchDate: this.formatDateInput(new Date())
                };
                DataManager.saveSettings(updatedSettings);
                DataManager.addAudit({
                    action: 'system_activated',
                    details: `بدء الاستخدام الرسمي للنظام بتاريخ ${updatedSettings.systemLaunchDate}`
                });
                this.updateSystemActivationUI();
                this.loadDashboard();
                this.showToast('تم التفعيل', `تم اعتماد ${updatedSettings.systemLaunchDate} كبداية رسمية للنظام`, 'success');
            }
        );
    },

    saveSettings() {
        const oldSettings = DataManager.getSettings();
        const days = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
        const weekendDays = [];
        days.forEach((d, i) => {
            if (document.getElementById(`weekend_${d}`)?.checked) weekendDays.push(i);
        });

        const settings = {
            ...oldSettings,
            checkinTime: document.getElementById('checkinTime').value,
            checkoutTime: document.getElementById('checkoutTime').value,
            baseSalary: parseFloat(document.getElementById('baseSalary').value) || 500,
            graceMinutes: parseInt(document.getElementById('graceMinutes').value) || 15,
            annualLeaveBalance: parseInt(document.getElementById('annualLeaveBalance').value) || 21,
            lateAlertTime: document.getElementById('lateAlertTime').value,
            checkoutReminderTime: document.getElementById('checkoutReminderTime').value,
            faceThreshold: parseFloat(document.getElementById('faceThreshold').value) || 0.5,
            halfDayOnMissingCheckout: document.getElementById('halfDayOnMissingCheckout').checked,
            soundEnabled: document.getElementById('soundEnabled').checked,
            weekendDays
        };
        DataManager.saveSettings(settings);
        DataManager.addAudit({ action: 'settings_updated', details: 'تحديث إعدادات النظام' });
        FaceModule.THRESHOLD = settings.faceThreshold;
        this.showToast('تم الحفظ', 'تم حفظ الإعدادات بنجاح', 'success');
    },

    initReportDefaults() {
        const today = new Date();
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
        const fromInput = document.getElementById('reportFromDate');
        const toInput = document.getElementById('reportToDate');
        if (fromInput && !fromInput.value) fromInput.value = this.formatDateInput(firstDay);
        if (toInput && !toInput.value) toInput.value = this.formatDateInput(today);
        const calMonth = document.getElementById('calendarMonth');
        if (calMonth && !calMonth.value) calMonth.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    },

    initSalaryDefaults() {
        const monthInput = document.getElementById('salaryMonth');
        if (monthInput && !monthInput.value) {
            const today = new Date();
            monthInput.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
        }
    },

    // ============================================
    // البحث الذكي وقوائم ديناميكية
    // ============================================
    populateDepartmentSelects() {
        const options = '<option value="">كل الأقسام</option>' +
            Object.values(DEPARTMENTS).map(d => `<option value="${d.id}">${d.nameShort}</option>`).join('');

        ['filterDepartment', 'reportDepartment'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = options;
        });

        const empDept = document.getElementById('employeeDepartment');
        if (empDept) {
            empDept.innerHTML = '<option value="">-- اختر القسم --</option>' +
                Object.values(DEPARTMENTS).map(d => `<option value="${d.id}">${d.nameShort}</option>`).join('');
        }
    }
};

// ============================================
// لوحة التحكم
// ============================================
Object.assign(App, {
    loadDashboard() {
        const employees = DataManager.getActiveEmployees();
        const allEmployees = DataManager.getEmployees();
        const attendance = DataManager.getAttendance();
        const settings = DataManager.getSettings();
        const today = this.formatDateInput(new Date());
        const todayRecords = attendance.filter(a => a.date === today);
        const presentIds = [...new Set(todayRecords.map(r => r.employeeId))];

        // إجازات اليوم
        const onLeave = DataManager.getLeaves().filter(l =>
            l.status === 'approved' && today >= l.fromDate && today <= l.toDate
        ).map(l => l.employeeId);

        const absentToday = settings.systemActivated ? Math.max(0, employees.length - presentIds.length - onLeave.length) : 0;

        document.getElementById('totalEmployees').textContent = employees.length;
        document.getElementById('presentToday').textContent = presentIds.length;
        document.getElementById('absentToday').textContent = absentToday;
        document.getElementById('totalDepartments').textContent = Object.keys(DEPARTMENTS).length;
        const onLeaveEl = document.getElementById('onLeaveToday');
        if (onLeaveEl) onLeaveEl.textContent = onLeave.length;
        const inactiveEl = document.getElementById('inactiveEmployees');
        if (inactiveEl) inactiveEl.textContent = allEmployees.length - employees.length;

        // آخر بصمات الحضور
        const recentEl = document.getElementById('recentAttendance');
        if (recentEl) {
            const recent = [...attendance].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 8);
            if (recent.length === 0) {
                recentEl.innerHTML = `<div class="empty-state"><i class="fas fa-inbox"></i><p>لا توجد بصمات مسجلة بعد</p></div>`;
            } else {
                recentEl.innerHTML = recent.map(rec => {
                    const emp = allEmployees.find(e => e.id === rec.employeeId);
                    if (!emp) return '';
                    const initials = emp.name.charAt(0);
                    const time = new Date(rec.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
                    const conf = rec.confidence ? ` <small class="conf-tag">${rec.confidence}%</small>` : '';
                    return `
                        <div class="recent-att-item">
                            <div class="recent-att-avatar">${initials}</div>
                            <div class="recent-att-info">
                                <strong>${emp.name}</strong>
                                <small>${DEPARTMENTS[emp.department]?.nameShort || ''}</small>
                            </div>
                            <div class="recent-att-time">
                                <div class="time-val">${time}${conf}</div>
                                <span class="type-val ${rec.type === 'checkin' ? 'in' : 'out'}">${rec.type === 'checkin' ? 'دخول' : 'خروج'}</span>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        // توزيع الأقسام
        const distEl = document.getElementById('deptDistribution');
        if (distEl) {
            if (employees.length === 0) {
                distEl.innerHTML = `<div class="empty-state"><i class="fas fa-users-slash"></i><p>لم تتم إضافة أي موظفين بعد</p></div>`;
            } else {
                const counts = {};
                Object.keys(DEPARTMENTS).forEach(d => counts[d] = 0);
                employees.forEach(e => { if (counts[e.department] !== undefined) counts[e.department]++; });
                const total = employees.length;
                distEl.innerHTML = Object.keys(DEPARTMENTS).map(d => {
                    const count = counts[d];
                    const percent = total > 0 ? (count / total * 100).toFixed(0) : 0;
                    return `
                        <div class="dept-dist-item">
                            <div class="dept-dist-header">
                                <strong>${DEPARTMENTS[d].nameShort}</strong>
                                <span>${count} موظف (${percent}%)</span>
                            </div>
                            <div class="dept-dist-bar">
                                <div class="dept-dist-fill ${d}" style="width: ${percent}%"></div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }
    }
});

// ============================================
// إدارة الموظفين (مع isActive و photo و baseSalary)
// ============================================
Object.assign(App, {
    initEventListeners() {
        document.getElementById('addEmployeeBtn')?.addEventListener('click', () => this.openEmployeeModal());
        document.getElementById('saveEmployeeBtn')?.addEventListener('click', () => this.saveEmployee());
        document.getElementById('employeeDepartment')?.addEventListener('change', (e) => this.updateJobsList(e.target.value));
        document.getElementById('employeeSearch')?.addEventListener('input', () => this.loadEmployees());
        document.getElementById('filterDepartment')?.addEventListener('change', () => this.loadEmployees());
        document.getElementById('filterStatus')?.addEventListener('change', () => this.loadEmployees());

        // رفع صورة الموظف
        document.getElementById('employeePhotoFile')?.addEventListener('change', (e) => this.handlePhotoUpload(e));

        // الإعدادات
        document.getElementById('saveSettingsBtn')?.addEventListener('click', () => this.saveSettings());
        document.getElementById('activateSystemBtn')?.addEventListener('click', () => this.activateSystem());

        document.getElementById('clearAttendanceBtn')?.addEventListener('click', () => {
            Auth.confirmWithPassword('مسح بصمات الحضور', 'هل أنت متأكد من مسح جميع بصمات الحضور؟', () => {
                DataManager.clearAttendance();
                DataManager.addAudit({ action: 'attendance_cleared', details: 'مسح كل سجلات الحضور' });
                this.showToast('تم المسح', 'تم مسح جميع بصمات الحضور', 'success');
                this.loadDashboard();
            });
        });

        document.getElementById('clearAllBtn')?.addEventListener('click', () => {
            Auth.confirmWithPassword('مسح جميع البيانات', 'هذه عملية خطيرة جداً وسيتم حذف كل البيانات. هل أنت متأكد؟', async () => {
                await DataManager.clearAll();
                DataManager.addAudit({ action: 'data_cleared', details: 'مسح جميع بيانات النظام' });
                this.showToast('تم المسح', 'تم مسح جميع البيانات', 'success');
                setTimeout(() => location.reload(), 1500);
            });
        });

        // تأكيد العمليات
        document.getElementById('confirmCancelBtn')?.addEventListener('click', () => {
            this.closeModal('confirmModal'); this.confirmCallback = null;
        });
        document.getElementById('confirmOkBtn')?.addEventListener('click', () => {
            if (this.confirmCallback) this.confirmCallback();
            this.closeModal('confirmModal'); this.confirmCallback = null;
        });

        // الرواتب
        document.getElementById('calculateSalariesBtn')?.addEventListener('click', () => SalaryModule.renderSalariesTable());

        // إضافة سجل حضور يدوي
        document.getElementById('manualAttendanceBtn')?.addEventListener('click', () => this.openManualAttendanceModal());
        document.getElementById('saveManualAttBtn')?.addEventListener('click', () => this.saveManualAttendance());

        // تسجيل خروج للجميع
        document.getElementById('bulkCheckoutBtn')?.addEventListener('click', () => this.bulkCheckout());

        // تسجيل الجميع كحاضرين
        document.getElementById('bulkPresentBtn')?.addEventListener('click', () => this.bulkPresent());

        // البحث في صفحة بصمات اليوم
        document.getElementById('todaySearchInput')?.addEventListener('input', () => this.loadTodayAttendance());
    },

    // رفع صورة الموظف
    async handlePhotoUpload(e) {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            this.showToast('حجم كبير', 'حجم الصورة كبير. الحد الأقصى 2MB', 'error'); return;
        }
        const compressed = await this.compressImage(file, 200, 200, 0.7);
        document.getElementById('employeePhotoPreview').src = compressed;
        document.getElementById('employeePhotoData').value = compressed;
    },

    compressImage(file, maxW, maxH, quality) {
        return new Promise((resolve) => {
            const img = new Image();
            const reader = new FileReader();
            reader.onload = (e) => {
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let { width, height } = img;
                    if (width > height) { if (width > maxW) { height *= maxW / width; width = maxW; } }
                    else { if (height > maxH) { width *= maxH / height; height = maxH; } }
                    canvas.width = width; canvas.height = height;
                    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    },

    async openEmployeeModal(employee = null) {
        const form = document.getElementById('employeeForm');
        form.reset();
        document.getElementById('employeeId').value = '';
        document.getElementById('employeePhotoData').value = '';
        document.getElementById('employeePhotoPreview').src = '';
        document.getElementById('employeePhotoPreview').style.display = 'none';

        if (employee) {
            document.getElementById('employeeModalTitle').innerHTML = '<i class="fas fa-user-edit"></i> تعديل بيانات الموظف';
            document.getElementById('employeeId').value = employee.id;
            document.getElementById('employeeName').value = employee.name;
            document.getElementById('employeeNumber').value = employee.number;
            document.getElementById('employeeDepartment').value = employee.department;
            this.updateJobsList(employee.department);
            setTimeout(() => { document.getElementById('employeeJob').value = employee.job; }, 50);
            document.getElementById('employeePhone').value = employee.phone || '';
            document.getElementById('employeeEmail').value = employee.email || '';
            document.getElementById('employeeHireDate').value = employee.hireDate || '';
            document.getElementById('employeeBaseSalary').value = employee.baseSalary || DataManager.getSettings().baseSalary;
            document.getElementById('employeeLeaveBalance').value = employee.leaveBalance || 21;

            // تحميل الصورة
            const photo = await DataManager.getPhoto(employee.id);
            if (photo) {
                document.getElementById('employeePhotoPreview').src = photo;
                document.getElementById('employeePhotoPreview').style.display = 'block';
                document.getElementById('employeePhotoData').value = photo;
            }
        } else {
            document.getElementById('employeeModalTitle').innerHTML = '<i class="fas fa-user-plus"></i> إضافة موظف جديد';
            document.getElementById('employeeBaseSalary').value = DataManager.getSettings().baseSalary;
            document.getElementById('employeeLeaveBalance').value = DataManager.getSettings().annualLeaveBalance;
            this.updateJobsList('');
        }
        this.openModal('employeeModal');
    },

    updateJobsList(deptId) {
        const jobSelect = document.getElementById('employeeJob');
        if (!jobSelect) return;
        jobSelect.innerHTML = '<option value="">-- اختر الوظيفة --</option>';
        if (deptId && DEPARTMENTS[deptId]) {
            DEPARTMENTS[deptId].jobs.forEach(job => {
                jobSelect.innerHTML += `<option value="${job.id}">${job.name}</option>`;
            });
        }
    },

    async saveEmployee() {
        const id = document.getElementById('employeeId').value;
        const name = document.getElementById('employeeName').value.trim();
        const number = document.getElementById('employeeNumber').value.trim();
        const department = document.getElementById('employeeDepartment').value;
        const job = document.getElementById('employeeJob').value;
        const phone = document.getElementById('employeePhone').value.trim();
        const email = document.getElementById('employeeEmail').value.trim();
        const hireDate = document.getElementById('employeeHireDate').value;
        const baseSalary = parseFloat(document.getElementById('employeeBaseSalary').value) || DataManager.getSettings().baseSalary;
        const leaveBalance = parseInt(document.getElementById('employeeLeaveBalance').value) || 21;
        const photoData = document.getElementById('employeePhotoData').value;

        if (!name || !number || !department || !job) {
            this.showToast('بيانات ناقصة', 'يرجى تعبئة جميع الحقول الإلزامية', 'error');
            return;
        }

        const employees = DataManager.getEmployees();
        const duplicate = employees.find(e => e.number === number && e.id !== id);
        if (duplicate) { this.showToast('رقم مكرر', 'الرقم الوظيفي مستخدم لموظف آخر', 'error'); return; }

        // تحذير من الأسماء المتشابهة
        const similar = employees.find(e => e.name.toLowerCase() === name.toLowerCase() && e.id !== id);
        if (similar && !id) {
            if (!confirm(`يوجد موظف بنفس الاسم "${name}" برقم وظيفي ${similar.number}. هل تريد المتابعة؟`)) return;
        }

        const data = { name, number, department, job, phone, email, hireDate, baseSalary, leaveBalance };

        if (id) {
            const old = DataManager.getEmployee(id);
            DataManager.updateEmployee(id, data);
            DataManager.addAudit({
                action: 'employee_updated', target: name,
                oldValue: `${old.name} - ${old.number}`, newValue: `${name} - ${number}`,
                details: 'تعديل بيانات موظف'
            });
            if (photoData) await DataManager.savePhoto(id, photoData);
            this.showToast('تم التعديل', 'تم تعديل بيانات الموظف', 'success');
        } else {
            const newEmp = DataManager.addEmployee(data);
            DataManager.addAudit({ action: 'employee_added', target: name, details: `إضافة موظف برقم ${number}` });
            if (photoData) await DataManager.savePhoto(newEmp.id, photoData);
            this.showToast('تمت الإضافة', 'تم إضافة الموظف', 'success');
        }

        this.closeModal('employeeModal');
        this.loadEmployees();
        this.loadDashboard();
        this.loadDepartments();
    },

    async loadEmployees() {
        const grid = document.getElementById('employeesGrid');
        if (!grid) return;

        let employees = DataManager.getEmployees();
        const search = (document.getElementById('employeeSearch')?.value || '').trim().toLowerCase();
        const filterDept = document.getElementById('filterDepartment')?.value;
        const filterStatus = document.getElementById('filterStatus')?.value;

        if (search) {
            employees = employees.filter(e => {
                const dept = DEPARTMENTS[e.department];
                const job = dept?.jobs.find(j => j.id === e.job);
                return e.name.toLowerCase().includes(search)
                    || e.number.toLowerCase().includes(search)
                    || (e.phone || '').toLowerCase().includes(search)
                    || (e.email || '').toLowerCase().includes(search)
                    || (dept?.nameShort || '').toLowerCase().includes(search)
                    || (job?.name || '').toLowerCase().includes(search);
            });
        }
        if (filterDept) employees = employees.filter(e => e.department === filterDept);
        if (filterStatus === 'active') employees = employees.filter(e => e.isActive !== false);
        if (filterStatus === 'inactive') employees = employees.filter(e => e.isActive === false);

        if (employees.length === 0) {
            grid.innerHTML = `<div class="empty-state-card"><i class="fas fa-users-slash"></i><h3>لا يوجد موظفون</h3><p>لا توجد نتائج للبحث</p></div>`;
            return;
        }

        // تحميل البصمات والصور
        const allFaces = await DataManager.getAllFaces();
        const facesMap = {};
        allFaces.forEach(f => facesMap[f.employeeId] = f);

        const photosMap = {};
        const allPhotos = await IDB.getAll('photos');
        allPhotos.forEach(p => photosMap[p.employeeId] = p.base64);

        grid.innerHTML = employees.map(emp => {
            const dept = DEPARTMENTS[emp.department];
            const job = dept?.jobs.find(j => j.id === emp.job);
            const hasFace = !!facesMap[emp.id];
            const photoUrl = photosMap[emp.id];
            const initials = emp.name.split(' ').map(n => n[0]).slice(0, 2).join('');
            const isActive = emp.isActive !== false;

            return `
                <div class="employee-card ${isActive ? '' : 'inactive'}" data-id="${emp.id}">
                    <div class="employee-card-header">
                        <span class="face-badge ${hasFace ? '' : 'no-face'}" title="${hasFace ? `بصمة مسجلة (${facesMap[emp.id].descriptors.length} لقطات)` : 'لا توجد بصمة'}">
                            <i class="fas fa-${hasFace ? 'check' : 'exclamation'}"></i>
                        </span>
                        ${!isActive ? '<span class="inactive-badge">معطّل</span>' : ''}
                        <div class="employee-avatar">
                            ${photoUrl ? `<img src="${photoUrl}" alt="${emp.name}">` : initials}
                        </div>
                        <h4>${emp.name}</h4>
                        <span class="emp-number">${emp.number}</span>
                    </div>
                    <div class="employee-card-body">
                        <div class="emp-info-row"><span class="label">القسم:</span><span class="dept-tag ${emp.department}">${dept?.nameShort || ''}</span></div>
                        <div class="emp-info-row"><span class="label">الوظيفة:</span><span class="value">${job?.name || ''}</span></div>
                        ${emp.phone ? `<div class="emp-info-row"><span class="label">الهاتف:</span><span class="value">${emp.phone}</span></div>` : ''}
                        ${emp.hireDate ? `<div class="emp-info-row"><span class="label">التعيين:</span><span class="value">${emp.hireDate}</span></div>` : ''}
                        <div class="emp-info-row"><span class="label">الراتب:</span><span class="value">${emp.baseSalary || DataManager.getSettings().baseSalary} د</span></div>
                    </div>
                    <div class="employee-card-footer">
                        ${isActive ? `
                            <button class="btn-icon btn-icon-success" onclick="App.registerFace('${emp.id}')" title="${hasFace ? 'إعادة تسجيل البصمة' : 'تسجيل البصمة'}">
                                <i class="fas fa-fingerprint"></i>
                            </button>
                            ${hasFace ? `<button class="btn-icon btn-icon-warning" onclick="FaceModule.deleteFace('${emp.id}')" title="حذف البصمة"><i class="fas fa-eraser"></i></button>` : ''}
                            <button class="btn-icon" onclick="App.editEmployee('${emp.id}')" title="تعديل"><i class="fas fa-edit"></i></button>
                            ${Auth.isAdmin() ? `<button class="btn-icon btn-icon-danger" onclick="App.deactivateEmployee('${emp.id}')" title="تعطيل"><i class="fas fa-user-slash"></i></button>` : ''}
                        ` : `
                            ${Auth.isAdmin() ? `<button class="btn-icon btn-icon-success" onclick="App.activateEmployee('${emp.id}')" title="إعادة التفعيل"><i class="fas fa-user-check"></i></button>` : ''}
                        `}
                    </div>
                </div>
            `;
        }).join('');
    },

    editEmployee(id) {
        const emp = DataManager.getEmployee(id);
        if (emp) this.openEmployeeModal(emp);
    },

    deactivateEmployee(id) {
        const emp = DataManager.getEmployee(id);
        if (!emp) return;
        Auth.confirmWithPassword('تعطيل الموظف', `سيتم تعطيل الموظف "${emp.name}". لن يتم حذف سجلات الحضور التاريخية. يمكنك إعادة التفعيل لاحقاً.`, () => {
            DataManager.deactivateEmployee(id);
            DataManager.addAudit({ action: 'employee_deactivated', target: emp.name, details: 'تعطيل الموظف' });
            this.showToast('تم التعطيل', 'تم تعطيل الموظف', 'success');
            this.loadEmployees();
            this.loadDashboard();
            this.loadDepartments();
        });
    },

    activateEmployee(id) {
        const emp = DataManager.getEmployee(id);
        if (!emp) return;
        DataManager.activateEmployee(id);
        DataManager.addAudit({ action: 'employee_activated', target: emp.name, details: 'إعادة تفعيل الموظف' });
        this.showToast('تم التفعيل', 'تم إعادة تفعيل الموظف', 'success');
        this.loadEmployees();
        this.loadDashboard();
        this.loadDepartments();
    },

    registerFace(empId) {
        if (window.FaceModule) FaceModule.openRegisterModal(empId);
    }
});

// ============================================
// الأقسام، الحضور اليومي، البصمة السريعة، التعديل اليدوي، التذكيرات
// ============================================
Object.assign(App, {
    // ========== الأقسام ==========
    loadDepartments() {
        const container = document.getElementById('departmentsContainer');
        if (!container) return;
        const employees = DataManager.getActiveEmployees();
        container.innerHTML = Object.values(DEPARTMENTS).map(dept => {
            const deptEmployees = employees.filter(e => e.department === dept.id);
            const employeesByJob = {};
            dept.jobs.forEach(j => employeesByJob[j.id] = []);
            deptEmployees.forEach(e => { if (employeesByJob[e.job]) employeesByJob[e.job].push(e); });

            return `
                <div class="department-section">
                    <div class="dept-header ${dept.id}">
                        <div class="dept-icon"><i class="fas ${dept.icon}"></i></div>
                        <div class="dept-title">
                            <h2>${dept.name}</h2>
                            <p>${dept.description}</p>
                        </div>
                        <div class="dept-stats">
                            <div class="dept-stat-item"><strong>${dept.jobs.length}</strong><span>الوظائف</span></div>
                            <div class="dept-stat-item"><strong>${deptEmployees.length}</strong><span>الموظفون</span></div>
                        </div>
                    </div>
                    <div class="dept-body">
                        <h3><i class="fas fa-briefcase"></i> الوظائف والمسؤوليات</h3>
                        <div class="jobs-grid">
                            ${dept.jobs.map(job => {
                                const jobEmps = employeesByJob[job.id] || [];
                                return `
                                <div class="job-card">
                                    <div class="job-card-header">
                                        <div class="job-icon"><i class="fas ${job.icon}"></i></div>
                                        <div class="job-info">
                                            <h4>${job.name}</h4>
                                            <p>${jobEmps.length} موظف</p>
                                        </div>
                                    </div>
                                    <div class="job-actions">
                                        <button class="btn-job" onclick="App.showJobDescription('${dept.id}', '${job.id}')">
                                            <i class="fas fa-file-alt"></i> الوصف الوظيفي
                                        </button>
                                    </div>
                                </div>`;
                            }).join('')}
                        </div>
                        <div class="dept-employees-section">
                            <h3><i class="fas fa-users"></i> موظفو القسم (${deptEmployees.length})</h3>
                            ${deptEmployees.length > 0 ? `
                                <div class="dept-employees-list">
                                    ${deptEmployees.map(emp => {
                                        const initials = emp.name.split(' ').map(n => n[0]).slice(0, 2).join('');
                                        const job = dept.jobs.find(j => j.id === emp.job);
                                        return `
                                            <div class="dept-employee-item">
                                                <div class="mini-avatar">${initials}</div>
                                                <div class="emp-data">
                                                    <strong>${emp.name}</strong>
                                                    <span>${job?.name || ''}</span>
                                                </div>
                                            </div>`;
                                    }).join('')}
                                </div>` : `<div class="no-employees-msg"><i class="fas fa-user-slash"></i> لم يتم إضافة موظفين لهذا القسم بعد</div>`}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    showJobDescription(deptId, jobId) {
        const dept = DEPARTMENTS[deptId];
        const job = dept?.jobs.find(j => j.id === jobId);
        if (!job) return;
        document.getElementById('jobDescContent').innerHTML = `
            <div class="job-desc-header">
                <i class="fas ${job.icon}"></i>
                <div><h2>${job.name}</h2><p>${job.description} - ${dept.nameShort}</p></div>
            </div>
            <div class="job-desc-section">
                <h4><i class="fas fa-tasks"></i> المهام والمسؤوليات</h4>
                <ul class="job-desc-list">${job.tasks.map(t => `<li><i class="fas fa-check-circle"></i><span>${t}</span></li>`).join('')}</ul>
            </div>
            <div class="job-desc-section">
                <h4><i class="fas fa-user-graduate"></i> المتطلبات والمؤهلات</h4>
                <ul class="job-desc-list">${job.requirements.map(r => `<li><i class="fas fa-star"></i><span>${r}</span></li>`).join('')}</ul>
            </div>
        `;
        this.openModal('jobDescModal');
    },

    // ========== بصمات اليوم (مع البحث + تفاصيل ساعات وتأخير) ==========
    loadTodayAttendance() {
        const list = document.getElementById('todayAttendance');
        if (!list) return;
        const today = this.formatDateInput(new Date());
        const settings = DataManager.getSettings();
        let records = DataManager.getAttendance().filter(a => a.date === today);
        const employees = DataManager.getEmployees();

        const search = (document.getElementById('todaySearchInput')?.value || '').trim().toLowerCase();
        if (search) {
            records = records.filter(r => {
                const e = employees.find(x => x.id === r.employeeId);
                return e && (e.name.toLowerCase().includes(search) || e.number.toLowerCase().includes(search));
            });
        }

        if (records.length === 0) {
            list.innerHTML = '<div class="empty-state-small"><p>لا توجد بصمات اليوم</p></div>';
            return;
        }

        list.innerHTML = records.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).map(r => {
            const emp = employees.find(e => e.id === r.employeeId);
            if (!emp) return '';
            const time = new Date(r.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
            let extra = '';
            if (r.type === 'checkin') {
                const late = SalaryModule.calculateLate(r.timestamp, settings);
                if (late > 0) extra = `<span class="late-tag">⏰ تأخير ${late}د</span>`;
            } else {
                const early = SalaryModule.calculateEarlyLeave(r.timestamp, settings);
                if (early > 0) extra = `<span class="early-tag">🚪 خروج مبكر ${early}د</span>`;
            }

            // حساب مدة العمل لو فيه دخول وخروج
            let duration = '';
            if (r.type === 'checkout') {
                const checkin = records.find(x => x.employeeId === r.employeeId && x.type === 'checkin');
                if (checkin) {
                    const dur = (new Date(r.timestamp) - new Date(checkin.timestamp)) / 60000;
                    const h = Math.floor(dur / 60), m = Math.round(dur % 60);
                    duration = `<span class="duration-tag">⏱️ ${h}س ${m}د</span>`;
                }
            }

            const conf = r.confidence ? `<span class="conf-tag-sm">${r.confidence}%</span>` : '';
            return `
                <div class="today-item">
                    <span class="name">${emp.name}</span>
                    <span class="time ${r.type === 'checkin' ? 'type-in' : 'type-out'}">
                        ${time} - ${r.type === 'checkin' ? 'دخول' : 'خروج'} ${conf}
                    </span>
                    ${extra}${duration}
                    ${Auth.isAdmin() ? `
                        <button class="btn-icon-mini" onclick="App.editAttendanceRecord('${r.id}')" title="تعديل"><i class="fas fa-edit"></i></button>
                        <button class="btn-icon-mini btn-danger-mini" onclick="App.deleteAttendanceRecord('${r.id}')" title="حذف"><i class="fas fa-trash"></i></button>
                    ` : ''}
                </div>
            `;
        }).join('');
    },

    // ========== البصمة السريعة - نفس نظام التصوير الموحّد لبطاقة الموظف ==========
    openQuickAttendance() {
        this.openModal('quickAttendanceModal');
        // تهيئة الحالة البدئية — الكاميرا لا تبدأ تلقائياً بل بعد الضغط على "تشغيل الكاميرا"
        if (window.FaceModule) {
            FaceModule.quickVideo = document.getElementById('quickVideo');
            FaceModule.updateQuickStatus?.('اضغط على "تشغيل الكاميرا" للبدء', 'info');
            const startBtn = document.getElementById('quickStartCamBtn');
            const stopBtn = document.getElementById('quickStopCamBtn');
            const capBtn = document.getElementById('quickCaptureBtn');
            if (startBtn) startBtn.disabled = false;
            if (stopBtn) stopBtn.disabled = true;
            if (capBtn) capBtn.disabled = true;
        }
    },

    // ========== التعديل اليدوي للحضور ==========
    openManualAttendanceModal(record = null) {
        if (!Auth.isAdmin()) { this.showToast('غير مسموح', 'هذه الميزة للمدير فقط', 'error'); return; }
        const form = document.getElementById('manualAttForm');
        form?.reset();
        document.getElementById('manualAttId').value = '';

        const empSelect = document.getElementById('manualAttEmployee');
        const employees = DataManager.getActiveEmployees();
        empSelect.innerHTML = '<option value="">-- اختر الموظف --</option>' +
            employees.map(e => `<option value="${e.id}">${e.name} (${e.number})</option>`).join('');

        if (record) {
            document.getElementById('manualAttId').value = record.id;
            document.getElementById('manualAttEmployee').value = record.employeeId;
            document.getElementById('manualAttType').value = record.type;
            document.getElementById('manualAttDate').value = record.date;
            const t = new Date(record.timestamp);
            document.getElementById('manualAttTime').value = `${String(t.getHours()).padStart(2,'0')}:${String(t.getMinutes()).padStart(2,'0')}`;
        } else {
            const now = new Date();
            document.getElementById('manualAttDate').value = this.formatDateInput(now);
            document.getElementById('manualAttTime').value = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        }
        this.openModal('manualAttModal');
    },

    saveManualAttendance() {
        const id = document.getElementById('manualAttId').value;
        const employeeId = document.getElementById('manualAttEmployee').value;
        const type = document.getElementById('manualAttType').value;
        const date = document.getElementById('manualAttDate').value;
        const time = document.getElementById('manualAttTime').value;
        const reason = document.getElementById('manualAttReason').value.trim();

        if (!employeeId || !type || !date || !time || !reason) {
            this.showToast('بيانات ناقصة', 'يرجى تعبئة جميع الحقول بما فيها سبب التعديل', 'error');
            return;
        }

        const [h, m] = time.split(':').map(Number);
        const ts = new Date(`${date}T${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:00`);
        const emp = DataManager.getEmployee(employeeId);
        const record = { employeeId, type, date, timestamp: ts.toISOString(), method: 'manual', reason };

        if (id) {
            const old = DataManager.getAttendance().find(a => a.id === id);
            DataManager.updateAttendance(id, record);
            DataManager.addAudit({
                action: 'attendance_manual_updated', target: emp.name,
                oldValue: `${old.type} - ${new Date(old.timestamp).toLocaleString('ar-EG')}`,
                newValue: `${type} - ${ts.toLocaleString('ar-EG')}`,
                reason, details: 'تعديل سجل حضور يدوياً'
            });
            this.showToast('تم التعديل', 'تم تعديل سجل الحضور', 'success');
        } else {
            DataManager.addAttendance(record);
            DataManager.addAudit({
                action: 'attendance_manual_added', target: emp.name,
                newValue: `${type} - ${ts.toLocaleString('ar-EG')}`,
                reason, details: 'إضافة سجل حضور يدوياً'
            });
            this.showToast('تمت الإضافة', 'تم إضافة سجل الحضور', 'success');
        }

        this.closeModal('manualAttModal');
        this.loadTodayAttendance();
        this.loadDashboard();
    },

    editAttendanceRecord(id) {
        const rec = DataManager.getAttendance().find(a => a.id === id);
        if (rec) this.openManualAttendanceModal(rec);
    },

    deleteAttendanceRecord(id) {
        const rec = DataManager.getAttendance().find(a => a.id === id);
        if (!rec) return;
        const emp = DataManager.getEmployee(rec.employeeId);
        Auth.confirmWithPassword('حذف السجل', `سيتم حذف سجل ${rec.type === 'checkin' ? 'الدخول' : 'الخروج'} للموظف "${emp?.name}"`, () => {
            DataManager.deleteAttendance(id);
            DataManager.addAudit({
                action: 'attendance_deleted', target: emp?.name,
                oldValue: `${rec.type} - ${new Date(rec.timestamp).toLocaleString('ar-EG')}`,
                details: 'حذف سجل حضور'
            });
            this.showToast('تم الحذف', 'تم حذف السجل', 'success');
            this.loadTodayAttendance();
            this.loadDashboard();
        });
    },

    // ========== تسجيل خروج للجميع ==========
    bulkCheckout() {
        if (!Auth.isAdmin()) return;
        Auth.confirmWithPassword('تسجيل خروج للجميع', 'سيتم تسجيل خروج لكل موظف لم يسجل خروجه اليوم. ادخل كلمة المرور للتأكيد.', () => {
            const today = this.formatDateInput(new Date());
            const records = DataManager.getAttendance().filter(a => a.date === today);
            const employees = DataManager.getActiveEmployees();
            const settings = DataManager.getSettings();
            const [h, m] = settings.checkoutTime.split(':').map(Number);
            const checkoutTime = new Date();
            checkoutTime.setHours(h, m, 0, 0);

            let count = 0;
            employees.forEach(emp => {
                const empRecs = records.filter(r => r.employeeId === emp.id);
                const hasIn = empRecs.some(r => r.type === 'checkin');
                const hasOut = empRecs.some(r => r.type === 'checkout');
                if (hasIn && !hasOut) {
                    DataManager.addAttendance({
                        employeeId: emp.id, type: 'checkout', date: today,
                        timestamp: checkoutTime.toISOString(), method: 'bulk_auto',
                        reason: 'تسجيل خروج تلقائي للموظفين الذين نسوا'
                    });
                    count++;
                }
            });
            DataManager.addAudit({ action: 'attendance_manual_added', details: `تسجيل خروج تلقائي لـ ${count} موظف` });
            this.showToast('تم التسجيل', `تم تسجيل خروج لـ ${count} موظف`, 'success');
            this.loadTodayAttendance();
            this.loadDashboard();
        });
    },

    // ========== تسجيل الجميع كحاضرين (طوارئ) ==========
    bulkPresent() {
        if (!Auth.isAdmin()) return;
        Auth.confirmWithPassword('تسجيل الجميع كحاضرين',
            'هذا إجراء طوارئ سيسجل جميع الموظفين النشطين كحاضرين اليوم. سيتم توثيق هذه العملية في سجل التدقيق.',
            () => {
                const today = this.formatDateInput(new Date());
                const employees = DataManager.getActiveEmployees();
                const settings = DataManager.getSettings();
                const [h1, m1] = settings.checkinTime.split(':').map(Number);
                const [h2, m2] = settings.checkoutTime.split(':').map(Number);
                const inTime = new Date(); inTime.setHours(h1, m1, 0, 0);
                const outTime = new Date(); outTime.setHours(h2, m2, 0, 0);

                let count = 0;
                employees.forEach(emp => {
                    const empRecs = DataManager.getAttendance().filter(a => a.employeeId === emp.id && a.date === today);
                    if (!empRecs.some(r => r.type === 'checkin')) {
                        DataManager.addAttendance({ employeeId: emp.id, type: 'checkin', date: today, timestamp: inTime.toISOString(), method: 'emergency_bulk', reason: 'تسجيل طوارئ' });
                        count++;
                    }
                    if (!empRecs.some(r => r.type === 'checkout')) {
                        DataManager.addAttendance({ employeeId: emp.id, type: 'checkout', date: today, timestamp: outTime.toISOString(), method: 'emergency_bulk', reason: 'تسجيل طوارئ' });
                    }
                });
                DataManager.addAudit({
                    action: 'attendance_bulk_present',
                    details: `تسجيل ${count} موظف كحاضرين (إجراء طوارئ)`,
                    reason: 'إجراء طوارئ من المدير'
                });
                this.showToast('تم التسجيل', `تم تسجيل ${count} موظف كحاضرين`, 'success');
                this.loadTodayAttendance();
                this.loadDashboard();
            });
    },

    // ========== التذكيرات والإشعارات ==========
    checkReminders() {
        const settings = DataManager.getSettings();
        if (!settings.systemActivated || !settings.systemLaunchDate) return;
        const now = new Date();
        const today = this.formatDateInput(now);
        const currentTime = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
        const lastReminderKey = 'ta_okrama_last_reminder';
        const lastReminder = JSON.parse(sessionStorage.getItem(lastReminderKey) || '{}');

        // تنبيه الموظفين المتأخرين
        if (currentTime >= settings.lateAlertTime && !lastReminder.lateChecked) {
            const employees = DataManager.getActiveEmployees();
            const todayRecs = DataManager.getAttendance().filter(a => a.date === today && a.type === 'checkin');
            const onLeave = DataManager.getLeaves().filter(l => l.status === 'approved' && today >= l.fromDate && today <= l.toDate).map(l => l.employeeId);
            const lateEmps = employees.filter(e => !todayRecs.some(r => r.employeeId === e.id) && !onLeave.includes(e.id));
            if (lateEmps.length > 0 && Auth.isSupervisor()) {
                this.showToast('موظفون متأخرون', `${lateEmps.length} موظف لم يسجلوا الدخول حتى الآن`, 'warning');
            }
            lastReminder.lateChecked = true;
        }

        // تنبيه نسيان الخروج
        if (currentTime >= settings.checkoutReminderTime && !lastReminder.checkoutChecked) {
            const employees = DataManager.getActiveEmployees();
            const recs = DataManager.getAttendance().filter(a => a.date === today);
            const forgotCheckout = employees.filter(e => {
                const r = recs.filter(x => x.employeeId === e.id);
                return r.some(x => x.type === 'checkin') && !r.some(x => x.type === 'checkout');
            });
            if (forgotCheckout.length > 0 && Auth.isSupervisor()) {
                this.showToast('تذكير الخروج', `${forgotCheckout.length} موظف لم يسجلوا الخروج بعد`, 'warning');
            }
            lastReminder.checkoutChecked = true;
        }

        // تنبيه نهاية الشهر (3 أيام قبل النهاية)
        const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        const daysToEnd = lastDay - now.getDate();
        if (daysToEnd === 3 && !lastReminder.endMonthChecked && Auth.isSupervisor()) {
            this.showToast('تذكير نهاية الشهر', 'باقي 3 أيام على نهاية الشهر — حان وقت احتساب الرواتب', 'info');
            lastReminder.endMonthChecked = true;
        }

        sessionStorage.setItem(lastReminderKey, JSON.stringify(lastReminder));
    },

    // ========== التأكيد والتنبيهات ==========
    confirmAction(title, message, callback) {
        document.getElementById('confirmTitle').innerHTML = `<i class="fas fa-question-circle"></i> ${title}`;
        document.getElementById('confirmMessage').textContent = message;
        this.confirmCallback = callback;
        this.openModal('confirmModal');
    },

    showToast(title, message, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        const icons = { success: 'check-circle', error: 'times-circle', warning: 'exclamation-triangle', info: 'info-circle' };
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <i class="fas fa-${icons[type] || 'info-circle'}"></i>
            <div class="toast-content"><strong>${title}</strong><p>${message}</p></div>
            <button class="toast-close"><i class="fas fa-times"></i></button>
        `;
        container.appendChild(toast);
        toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
        setTimeout(() => {
            toast.style.animation = 'slideInLeft 0.3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, 4500);
    }
});

window.App = App;
document.addEventListener('DOMContentLoaded', () => App.init());
