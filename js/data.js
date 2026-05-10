// ========================================
// ملف البيانات الأساسية - الأقسام والوظائف
// مدير البيانات (localStorage + IndexedDB)
// ========================================

const DEPARTMENTS = {
    accounting: {
        id: 'accounting',
        name: 'قسم المحاسبة والمالية',
        nameShort: 'المحاسبة والمالية',
        icon: 'fa-calculator',
        description: 'القسم المسؤول عن إدارة الشؤون المالية والمحاسبية للشركة',
        jobs: [
            { id: 'monthly_budgets', name: 'الميزانيات الشهرية', icon: 'fa-file-invoice-dollar',
              description: 'إعداد ومتابعة الميزانيات الشهرية للشركة',
              tasks: ['إعداد الميزانية التقديرية الشهرية لكل قسم','متابعة المصروفات الفعلية ومقارنتها بالميزانية','تحليل الانحرافات وتقديم التوصيات','إعداد تقارير شهرية مفصلة','مراجعة طلبات الصرف'],
              requirements: ['بكالوريوس محاسبة أو مالية','إتقان Excel على مستوى متقدم','مهارات تحليلية','دقة عالية في العمل'] },
            { id: 'cash_flow', name: 'قائمة التدفقات المالية', icon: 'fa-chart-line',
              description: 'إعداد ومتابعة قائمة التدفقات النقدية',
              tasks: ['تتبع التدفقات النقدية الداخلة والخارجة','إعداد قائمة التدفقات النقدية','تصنيف التدفقات','التنبؤ بالتدفقات المستقبلية','إدارة العلاقات مع البنوك'],
              requirements: ['خبرة في القوائم المالية','فهم السيولة النقدية','مهارات تنبؤ مالي','إعداد تقارير'] },
            { id: 'financial_position', name: 'قائمة المركز المالي', icon: 'fa-balance-scale',
              description: 'إعداد قائمة المركز المالي',
              tasks: ['إعداد قائمة المركز المالي','تصنيف الأصول','تصنيف الالتزامات','حساب حقوق الملكية','مطابقة الأرصدة','إجراء التسويات الجردية'],
              requirements: ['خبرة 3 سنوات','فهم IFRS','مهارات تدقيق','الالتزام بالمواعيد'] },
            { id: 'financial_ratios', name: 'النسب المالية للشركة', icon: 'fa-percentage',
              description: 'حساب وتحليل النسب المالية',
              tasks: ['حساب نسب السيولة','حساب نسب الربحية','حساب نسب النشاط','حساب نسب المديونية','إعداد تقارير تحليلية','مقارنة الأداء','تقديم التوصيات'],
              requirements: ['تحليل مالي متقدم','فهم المؤشرات','أدوات التحليل','عرض النتائج'] }
        ]
    },
    sales: {
        id: 'sales', name: 'قسم المبيعات والتسويق', nameShort: 'المبيعات والتسويق', icon: 'fa-bullhorn',
        description: 'القسم المسؤول عن المبيعات والترويج وتطوير قنوات البيع',
        jobs: [
            { id: 'daily_monthly_sales', name: 'المبيعات اليومية والشهرية', icon: 'fa-cash-register',
              description: 'متابعة وتحقيق أهداف المبيعات',
              tasks: ['تنفيذ عمليات البيع','تسجيل الفواتير','تحقيق المستهدفات','إعداد تقارير المبيعات','تحليل البيانات','متابعة المنتجات'],
              requirements: ['مهارات بيع','أنظمة POS','تواصل وتفاوض','الالتزام بالأهداف'] },
            { id: 'marketing_plans', name: 'الخطط التسويقية', icon: 'fa-bullseye',
              description: 'وضع وتنفيذ الخطط التسويقية',
              tasks: ['إعداد الخطط الشهرية','تحديد الجمهور المستهدف','دراسة المنافسين','وضع الميزانيات','قياس الفعالية'],
              requirements: ['شهادة تسويق','إعداد الخطط','مهارات تحليلية','متابعة الاتجاهات'] },
            { id: 'visual_merchandising', name: 'الترويج البصري', icon: 'fa-store',
              description: 'تنسيق العرض البصري للمنتجات',
              tasks: ['تصميم الفترينات','ترتيب المنتجات','تطبيق المعايير الحديثة','تحديث العروض','استخدام الإضاءة','تصميم اللافتات'],
              requirements: ['حس فني','خبرة عرض','إبداع','مهارات يدوية'] },
            { id: 'ecommerce', name: 'البيع الإلكتروني', icon: 'fa-shopping-cart',
              description: 'إدارة المبيعات عبر المنصات الإلكترونية',
              tasks: ['إدارة المتجر الإلكتروني','رفع صور المنتجات','متابعة الطلبات','التنسيق مع الشحن','الرد على العملاء'],
              requirements: ['خبرة منصات','إجادة الإنترنت','تواصل كتابي','إدارة طلبات'] },
            { id: 'digital_marketing', name: 'التسويق الإلكتروني', icon: 'fa-hashtag',
              description: 'إدارة الحملات التسويقية الرقمية',
              tasks: ['إدارة وسائل التواصل','إنشاء محتوى','إطلاق حملات إعلانية','تحسين SEO','تحليل الأداء'],
              requirements: ['إتقان الأدوات الرقمية','خبرة الحملات','كتابة محتوى','تحليلات Google'] }
        ]
    },
    warehouse: {
        id: 'warehouse', name: 'قسم المستودع والمخزون', nameShort: 'المستودع والمخزون', icon: 'fa-warehouse',
        description: 'القسم المسؤول عن إدارة المخزون والمستودعات',
        jobs: [
            { id: 'available_products', name: 'المنتجات المتوفرة وكمياتها', icon: 'fa-boxes',
              description: 'متابعة المنتجات المتوفرة',
              tasks: ['جرد دوري','تسجيل الكميات','متابعة الحدود','إعداد التقارير','التنبيه عند النقص','تنظيم المنتجات'],
              requirements: ['خبرة جرد','دقة عالية','أنظمة المخزون','مهارات تنظيمية'] },
            { id: 'fast_slow_movement', name: 'منتجات سريعة وبطيئة الحركة', icon: 'fa-tachometer-alt',
              description: 'تحليل حركة المنتجات',
              tasks: ['تحليل الحركة','تصنيف المنتجات','تحديد الراكد','تقديم التوصيات','اقتراح العروض','إعداد التقارير'],
              requirements: ['مهارات تحليلية','فهم السوق','إجادة Excel','تقديم التوصيات'] },
            { id: 'receive_store', name: 'استلام بضائع جديدة وتخزينها', icon: 'fa-truck-loading',
              description: 'استلام البضائع وتخزينها',
              tasks: ['استلام البضائع','فحص الجودة','تسجيل البضائع','تخزينها','تطبيق FIFO','الاحتفاظ بسجل'],
              requirements: ['لياقة بدنية','دقة في الفحص','تنظيم المستودعات','عمل ضمن فريق'] },
            { id: 'expiring_products', name: 'منتجات قريبة الانتهاء', icon: 'fa-hourglass-half',
              description: 'متابعة المنتجات قريبة الانتهاء',
              tasks: ['فحص الصلاحيات','إعداد قائمة','التنبيه المبكر','التنسيق مع المبيعات','اقتراح خصومات'],
              requirements: ['دقة في التواريخ','مهارات تنظيمية','اتخاذ قرارات','فهم السلامة'] },
            { id: 'damaged_products', name: 'منتجات تالفة جزئياً وكلياً', icon: 'fa-exclamation-triangle',
              description: 'إدارة المنتجات التالفة',
              tasks: ['فحص دوري','تصنيف التلف','الفصل','تحديد الأسباب','إعداد تقارير'],
              requirements: ['خبرة فحص','دقة في التقييم','تفاوض','الالتزام بالسلامة'] }
        ]
    },
    customer: {
        id: 'customer', name: 'قسم خدمة الزبائن', nameShort: 'خدمة الزبائن', icon: 'fa-headset',
        description: 'القسم المسؤول عن تقديم خدمة متميزة للزبائن',
        jobs: [
            { id: 'welcome_customers', name: 'استقبال الزبائن والترحيب', icon: 'fa-handshake',
              description: 'استقبال الزبائن وتقديم تجربة شراء',
              tasks: ['الاستقبال بابتسامة','تقديم المساعدة','الإجابة على الاستفسارات','توجيه الزبائن','تقديم النصح'],
              requirements: ['تواصل ممتاز','صبر','مظهر لائق','اللغتين'] },
            { id: 'returns_management', name: 'إدارة المرتجعات', icon: 'fa-undo-alt',
              description: 'معالجة طلبات الإرجاع',
              tasks: ['استقبال الطلبات','فحص المنتجات','مراجعة الفواتير','معالجة العمليات','إصدار القسائم'],
              requirements: ['حل المشكلات','الصبر والدبلوماسية','فهم السياسات','اتخاذ قرارات'] },
            { id: 'complaints_handling', name: 'الرد على الطلبات والشكاوى', icon: 'fa-comments',
              description: 'استقبال الشكاوى ومعالجتها',
              tasks: ['استقبال الشكاوى','الاستماع الجيد','الرد على الاستفسارات','متابعة الحلول','تسجيل الشكاوى'],
              requirements: ['هدوء أعصاب','تواصل وحل النزاعات','لباقة','تعاطف'] },
            { id: 'vip_customers', name: 'متابعة الزبائن المميزين', icon: 'fa-crown',
              description: 'إدارة العلاقة مع الزبائن المميزين',
              tasks: ['تحديد الزبائن','إنشاء قاعدة بيانات','تقديم خدمات حصرية','التواصل المنتظم','برامج ولاء'],
              requirements: ['بناء العلاقات','ذاكرة جيدة','إدارة قواعد البيانات','الخصوصية'] }
        ]
    },
    hr: {
        id: 'hr', name: 'قسم التوظيف والموارد البشرية', nameShort: 'الموارد البشرية HR', icon: 'fa-user-tie',
        description: 'القسم المسؤول عن إدارة شؤون الموظفين والتوظيف',
        jobs: [
            { id: 'recruitment', name: 'استقبال طلبات التوظيف', icon: 'fa-file-signature',
              description: 'استقبال وتقييم طلبات التوظيف',
              tasks: ['الإعلان عن الوظائف','استقبال السير الذاتية','الفلترة','إعداد قائمة المرشحين','إجراء الاتصالات'],
              requirements: ['تقييم السير','مواقع التوظيف','تنظيم وأرشفة','الموضوعية'] },
            { id: 'interviews', name: 'تحديد وإجراء المقابلات', icon: 'fa-comments-dollar',
              description: 'تنظيم وإجراء مقابلات التوظيف',
              tasks: ['تحديد المواعيد','إعداد الأسئلة','إجراء المقابلات','تقييم المرشحين','إعداد التقارير'],
              requirements: ['خبرة المقابلات','قراءة الشخصيات','الموضوعية','اكتشاف المواهب'] },
            { id: 'salaries_calc', name: 'احتساب الرواتب', icon: 'fa-money-check-alt',
              description: 'احتساب وإعداد رواتب الموظفين',
              tasks: ['احتساب الرواتب','متابعة البصمات','احتساب الحضور والغياب','حساب الخصومات','إعداد الكشوف'],
              requirements: ['دقة عالية','فهم القوانين','إجادة البرامج','السرية'] },
            { id: 'deductions_bonuses', name: 'الخصومات والمكافآت', icon: 'fa-gift',
              description: 'إدارة نظام الخصومات والمكافآت',
              tasks: ['وضع النظام','احتساب الخصومات','تقدير المكافآت','إعداد القرارات','إبلاغ الموظفين'],
              requirements: ['فهم القوانين','الموضوعية','إدارة الموارد','حالات حساسة'] }
        ]
    }
};

// ========================================
// IndexedDB Manager - للبيانات الكبيرة (الصور + بصمات الوجه)
// ========================================
const IDB = {
    DB_NAME: 'TA_OKRAMA_DB',
    DB_VERSION: 2,
    db: null,

    async open() {
        if (this.db) return this.db;
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(this.DB_NAME, this.DB_VERSION);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains('faces')) {
                    db.createObjectStore('faces', { keyPath: 'employeeId' });
                }
                if (!db.objectStoreNames.contains('photos')) {
                    db.createObjectStore('photos', { keyPath: 'employeeId' });
                }
                if (!db.objectStoreNames.contains('backups')) {
                    db.createObjectStore('backups', { keyPath: 'date' });
                }
            };
            req.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
            req.onerror = (e) => reject(e.target.error);
        });
    },

    async put(store, value) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readwrite');
            const req = tx.objectStore(store).put(value);
            req.onsuccess = () => resolve(true);
            req.onerror = (e) => reject(e.target.error);
        });
    },

    async get(store, key) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readonly');
            const req = tx.objectStore(store).get(key);
            req.onsuccess = (e) => resolve(e.target.result);
            req.onerror = (e) => reject(e.target.error);
        });
    },

    async getAll(store) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readonly');
            const req = tx.objectStore(store).getAll();
            req.onsuccess = (e) => resolve(e.target.result || []);
            req.onerror = (e) => reject(e.target.error);
        });
    },

    async delete(store, key) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readwrite');
            const req = tx.objectStore(store).delete(key);
            req.onsuccess = () => resolve(true);
            req.onerror = (e) => reject(e.target.error);
        });
    },

    async clear(store) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readwrite');
            const req = tx.objectStore(store).clear();
            req.onsuccess = () => resolve(true);
            req.onerror = (e) => reject(e.target.error);
        });
    }
};

// ========================================
// مدير البيانات الرئيسي
// ========================================
const DataManager = {
    KEYS: {
        EMPLOYEES: 'ta_okrama_employees',
        ATTENDANCE: 'ta_okrama_attendance',
        SETTINGS: 'ta_okrama_settings',
        FACES_LEGACY: 'ta_okrama_faces',     // قديم — للهجرة فقط
        LEAVES: 'ta_okrama_leaves',
        HOLIDAYS: 'ta_okrama_holidays',
        USERS: 'ta_okrama_users',
        SESSION: 'ta_okrama_session',
        AUDIT: 'ta_okrama_audit',
        VERSION: 'ta_okrama_version',
        THEME: 'ta_okrama_theme'
    },

    CURRENT_VERSION: 2,

    // ----- الإعدادات الافتراضية -----
    defaultSettings() {
        return {
            checkinTime: '08:00',
            checkoutTime: '12:00',
            baseSalary: 500,
            currency: 'دينار',
            graceMinutes: 15,            // فترة السماح للتأخير
            halfDayOnMissingCheckout: true, // دخول بدون خروج = نصف يوم
            weekendDays: [5, 6],         // الجمعة والسبت افتراضياً
            annualLeaveBalance: 21,
            companyName: 'T&A عكرمة',
            checkoutReminderTime: '12:30',
            lateAlertTime: '08:30',
            soundEnabled: true,
            faceThreshold: 0.5,
            systemActivated: false,
            systemLaunchDate: null
        };
    },

    // ----- الموظفون -----
    getEmployees() {
        const data = localStorage.getItem(this.KEYS.EMPLOYEES);
        return data ? JSON.parse(data) : [];
    },
    saveEmployees(list) { localStorage.setItem(this.KEYS.EMPLOYEES, JSON.stringify(list)); },
    getEmployee(id) { return this.getEmployees().find(e => e.id === id); },
    getActiveEmployees() { return this.getEmployees().filter(e => e.isActive !== false); },

    addEmployee(emp) {
        const list = this.getEmployees();
        emp.id = 'emp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        emp.createdAt = new Date().toISOString();
        emp.isActive = true;
        emp.baseSalary = emp.baseSalary || this.getSettings().baseSalary;
        emp.leaveBalance = emp.leaveBalance ?? this.getSettings().annualLeaveBalance;
        list.push(emp);
        this.saveEmployees(list);
        return emp;
    },

    updateEmployee(id, data) {
        const list = this.getEmployees();
        const i = list.findIndex(e => e.id === id);
        if (i !== -1) {
            list[i] = { ...list[i], ...data, updatedAt: new Date().toISOString() };
            this.saveEmployees(list);
            return list[i];
        }
        return null;
    },

    deactivateEmployee(id) {
        return this.updateEmployee(id, { isActive: false, deactivatedAt: new Date().toISOString() });
    },
    activateEmployee(id) {
        return this.updateEmployee(id, { isActive: true });
    },

    // ----- الحضور -----
    getAttendance() {
        const data = localStorage.getItem(this.KEYS.ATTENDANCE);
        return data ? JSON.parse(data) : [];
    },
    saveAttendance(arr) { localStorage.setItem(this.KEYS.ATTENDANCE, JSON.stringify(arr)); },
    addAttendance(rec) {
        const list = this.getAttendance();
        rec.id = 'att_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        list.push(rec);
        this.saveAttendance(list);
        return rec;
    },
    updateAttendance(id, data) {
        const list = this.getAttendance();
        const i = list.findIndex(a => a.id === id);
        if (i !== -1) { list[i] = { ...list[i], ...data }; this.saveAttendance(list); return list[i]; }
        return null;
    },
    deleteAttendance(id) {
        const list = this.getAttendance().filter(a => a.id !== id);
        this.saveAttendance(list);
    },
    clearAttendance() { localStorage.removeItem(this.KEYS.ATTENDANCE); },

    // ----- بصمات الوجه (IndexedDB) -----
    async saveFace(employeeId, descriptors) {
        // descriptors = مصفوفة من Float32Array (5 لقطات)
        const arr = descriptors.map(d => Array.from(d));
        await IDB.put('faces', { employeeId, descriptors: arr, savedAt: new Date().toISOString() });
    },
    async getFace(employeeId) {
        const rec = await IDB.get('faces', employeeId);
        if (!rec) return null;
        return rec.descriptors.map(d => new Float32Array(d));
    },
    async getAllFaces() {
        return await IDB.getAll('faces');
    },
    async deleteFace(employeeId) { await IDB.delete('faces', employeeId); },

    // ----- صور الموظفين (IndexedDB كـ base64) -----
    async savePhoto(employeeId, base64) {
        await IDB.put('photos', { employeeId, base64, savedAt: new Date().toISOString() });
    },
    async getPhoto(employeeId) {
        const rec = await IDB.get('photos', employeeId);
        return rec ? rec.base64 : null;
    },
    async deletePhoto(employeeId) { await IDB.delete('photos', employeeId); },

    // ----- الإعدادات -----
    getSettings() {
        const data = localStorage.getItem(this.KEYS.SETTINGS);
        return data ? { ...this.defaultSettings(), ...JSON.parse(data) } : this.defaultSettings();
    },
    saveSettings(s) { localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify(s)); },
    isSystemActivated() {
        const settings = this.getSettings();
        return !!(settings.systemActivated && settings.systemLaunchDate);
    },
    getSystemLaunchDate() {
        const settings = this.getSettings();
        return this.isSystemActivated() ? settings.systemLaunchDate : null;
    },

    // ----- الإجازات -----
    getLeaves() {
        const d = localStorage.getItem(this.KEYS.LEAVES);
        return d ? JSON.parse(d) : [];
    },
    saveLeaves(l) { localStorage.setItem(this.KEYS.LEAVES, JSON.stringify(l)); },
    addLeave(leave) {
        const list = this.getLeaves();
        leave.id = 'lv_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        leave.createdAt = new Date().toISOString();
        leave.status = leave.status || 'pending';
        list.push(leave);
        this.saveLeaves(list);
        return leave;
    },
    updateLeave(id, data) {
        const list = this.getLeaves();
        const i = list.findIndex(l => l.id === id);
        if (i !== -1) { list[i] = { ...list[i], ...data }; this.saveLeaves(list); return list[i]; }
        return null;
    },
    deleteLeave(id) {
        const list = this.getLeaves().filter(l => l.id !== id);
        this.saveLeaves(list);
    },

    // ----- العطلات الرسمية -----
    getHolidays() {
        const d = localStorage.getItem(this.KEYS.HOLIDAYS);
        return d ? JSON.parse(d) : [];
    },
    saveHolidays(h) { localStorage.setItem(this.KEYS.HOLIDAYS, JSON.stringify(h)); },
    addHoliday(h) {
        const list = this.getHolidays();
        h.id = 'hd_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        list.push(h);
        this.saveHolidays(list);
        return h;
    },
    deleteHoliday(id) {
        const list = this.getHolidays().filter(h => h.id !== id);
        this.saveHolidays(list);
    },
    isHoliday(dateStr) {
        return this.getHolidays().some(h => h.date === dateStr);
    },

    // ----- المستخدمون والمصادقة -----
    getUsers() {
        const d = localStorage.getItem(this.KEYS.USERS);
        return d ? JSON.parse(d) : [];
    },
    saveUsers(u) { localStorage.setItem(this.KEYS.USERS, JSON.stringify(u)); },
    addUser(user) {
        const list = this.getUsers();
        user.id = 'usr_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        user.createdAt = new Date().toISOString();
        list.push(user);
        this.saveUsers(list);
        return user;
    },
    updateUser(id, data) {
        const list = this.getUsers();
        const i = list.findIndex(u => u.id === id);
        if (i !== -1) { list[i] = { ...list[i], ...data }; this.saveUsers(list); return list[i]; }
        return null;
    },

    getSession() {
        const d = sessionStorage.getItem(this.KEYS.SESSION);
        return d ? JSON.parse(d) : null;
    },
    setSession(user) {
        sessionStorage.setItem(this.KEYS.SESSION, JSON.stringify({
            id: user.id, username: user.username, role: user.role, fullName: user.fullName,
            loginAt: new Date().toISOString()
        }));
    },
    clearSession() { sessionStorage.removeItem(this.KEYS.SESSION); },

    // ----- سجل التدقيق -----
    getAuditLog() {
        const d = localStorage.getItem(this.KEYS.AUDIT);
        return d ? JSON.parse(d) : [];
    },
    saveAuditLog(arr) { localStorage.setItem(this.KEYS.AUDIT, JSON.stringify(arr)); },
    addAudit(entry) {
        const list = this.getAuditLog();
        const session = this.getSession();
        list.push({
            id: 'aud_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            timestamp: new Date().toISOString(),
            user: session?.username || 'system',
            userFullName: session?.fullName || '',
            ...entry
        });
        // الاحتفاظ بآخر 1000 سجل فقط
        if (list.length > 1000) list.splice(0, list.length - 1000);
        this.saveAuditLog(list);
    },

    // ----- مسح كلي -----
    async clearAll() {
        Object.values(this.KEYS).forEach(k => {
            if (k !== this.KEYS.SESSION) localStorage.removeItem(k);
        });
        await IDB.clear('faces');
        await IDB.clear('photos');
        await IDB.clear('backups');
    },

    // ----- حساب حجم localStorage -----
    getStorageSize() {
        let total = 0;
        for (let k in localStorage) {
            if (localStorage.hasOwnProperty(k)) {
                total += (localStorage[k].length + k.length) * 2;
            }
        }
        return total; // بالبايت
    },

    // ----- Migration من V1 إلى V2 -----
    async migrate() {
        const currentVer = parseInt(localStorage.getItem(this.KEYS.VERSION) || '1');
        if (currentVer >= this.CURRENT_VERSION) return;

        console.log('🔄 بدء ترحيل البيانات من الإصدار', currentVer, 'إلى', this.CURRENT_VERSION);

        // 1- ترحيل الموظفين: إضافة isActive و baseSalary و leaveBalance
        const emps = this.getEmployees();
        emps.forEach(e => {
            if (e.isActive === undefined) e.isActive = true;
            if (e.baseSalary === undefined) e.baseSalary = this.getSettings().baseSalary;
            if (e.leaveBalance === undefined) e.leaveBalance = 21;
        });
        this.saveEmployees(emps);

        // 2- ترحيل بصمات الوجه من localStorage إلى IndexedDB
        const oldFaces = localStorage.getItem(this.KEYS.FACES_LEGACY);
        if (oldFaces) {
            try {
                const faces = JSON.parse(oldFaces);
                for (const empId in faces) {
                    const desc = new Float32Array(faces[empId]);
                    await this.saveFace(empId, [desc]);
                }
                localStorage.removeItem(this.KEYS.FACES_LEGACY);
                console.log('✅ تم ترحيل', Object.keys(faces).length, 'بصمة وجه إلى IndexedDB');
            } catch (e) { console.error('فشل ترحيل البصمات:', e); }
        }

        // 2.5- تهيئة إعدادات التفعيل الرسمي إذا لم تكن موجودة
        const settings = this.getSettings();
        if (settings.systemActivated === undefined) settings.systemActivated = false;
        if (settings.systemLaunchDate === undefined) settings.systemLaunchDate = null;
        this.saveSettings(settings);

        // 3- إنشاء مدير افتراضي إذا لم يوجد
        if (this.getUsers().length === 0) {
            const hash = await Auth.hashPassword('admin123');
            this.addUser({
                username: 'admin',
                password: hash,
                role: 'admin',
                fullName: 'مدير النظام',
                mustChangePassword: true
            });
            console.log('✅ تم إنشاء حساب المدير: admin / admin123');
        }

        localStorage.setItem(this.KEYS.VERSION, String(this.CURRENT_VERSION));
        console.log('✅ اكتمل الترحيل بنجاح');
    }
};
