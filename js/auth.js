// ========================================
// نظام المصادقة والصلاحيات (SHA-256 + Roles)
// ========================================

const Auth = {
    ROLES: {
        admin: { label: 'مدير', icon: 'fa-user-shield', color: '#135D66' },
        supervisor: { label: 'مشرف', icon: 'fa-user-tie', color: '#3B82F6' },
        employee: { label: 'موظف', icon: 'fa-user', color: '#77B0AA' }
    },

    // الصلاحيات المرتبطة بكل دور
    PERMISSIONS: {
        admin: ['*'], // كل شيء
        supervisor: [
            'dashboard.view', 'attendance.view', 'attendance.create',
            'employees.view', 'departments.view', 'reports.view',
            'reports.export', 'leaves.view', 'leaves.approve',
            'holidays.view', 'audit.view'
        ],
        employee: [
            'dashboard.view', 'attendance.view', 'attendance.create',
            'departments.view', 'leaves.view', 'leaves.create'
        ]
    },

    // ========== SHA-256 Hashing ==========
    async hashPassword(password) {
        const enc = new TextEncoder();
        const data = enc.encode(password + '_TA_OKRAMA_SALT_2024');
        const hash = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(hash))
            .map(b => b.toString(16).padStart(2, '0')).join('');
    },

    // ========== تسجيل الدخول ==========
    async login(username, password) {
        const users = DataManager.getUsers();
        const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());
        if (!user) return { success: false, message: 'اسم المستخدم غير موجود' };

        const hash = await this.hashPassword(password);
        if (user.password !== hash) {
            DataManager.addAudit({
                action: 'login_failed', target: username,
                details: 'محاولة دخول فاشلة'
            });
            return { success: false, message: 'كلمة المرور غير صحيحة' };
        }

        DataManager.setSession(user);
        DataManager.addAudit({
            action: 'login_success', target: username,
            details: `تسجيل دخول للمستخدم ${user.fullName}`
        });

        return {
            success: true, user, mustChangePassword: !!user.mustChangePassword
        };
    },

    // ========== تسجيل الخروج ==========
    logout() {
        const session = DataManager.getSession();
        if (session) {
            DataManager.addAudit({
                action: 'logout', target: session.username,
                details: 'تسجيل خروج'
            });
        }
        DataManager.clearSession();
        location.reload();
    },

    // ========== تغيير كلمة المرور ==========
    async changePassword(userId, oldPassword, newPassword) {
        const user = DataManager.getUsers().find(u => u.id === userId);
        if (!user) return { success: false, message: 'المستخدم غير موجود' };

        const oldHash = await this.hashPassword(oldPassword);
        if (user.password !== oldHash) {
            return { success: false, message: 'كلمة المرور القديمة غير صحيحة' };
        }
        if (newPassword.length < 6) {
            return { success: false, message: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' };
        }

        const newHash = await this.hashPassword(newPassword);
        DataManager.updateUser(userId, { password: newHash, mustChangePassword: false });
        DataManager.addAudit({
            action: 'password_changed', target: user.username,
            details: 'تم تغيير كلمة المرور'
        });
        return { success: true };
    },

    // ========== التحقق من تأكيد كلمة المرور ==========
    async verifyPassword(password) {
        const session = DataManager.getSession();
        if (!session) return false;
        const user = DataManager.getUsers().find(u => u.id === session.id);
        if (!user) return false;
        const hash = await this.hashPassword(password);
        return user.password === hash;
    },

    // ========== التحقق من الصلاحية ==========
    can(permission) {
        const session = DataManager.getSession();
        if (!session) return false;
        const perms = this.PERMISSIONS[session.role] || [];
        return perms.includes('*') || perms.includes(permission);
    },

    // ========== التحقق من الدور ==========
    isAdmin() {
        const s = DataManager.getSession();
        return s && s.role === 'admin';
    },

    isSupervisor() {
        const s = DataManager.getSession();
        return s && (s.role === 'admin' || s.role === 'supervisor');
    },

    // ========== متطلب الدخول ==========
    requireLogin() {
        const session = DataManager.getSession();
        if (!session) {
            this.showLoginScreen();
            return false;
        }
        return true;
    },

    // ========== عرض شاشة الدخول ==========
    showLoginScreen() {
        document.getElementById('loginScreen').classList.add('active');
        document.getElementById('appContainer').style.display = 'none';
    },

    hideLoginScreen() {
        document.getElementById('loginScreen').classList.remove('active');
        document.getElementById('appContainer').style.display = 'block';
    },

    // ========== تطبيق الصلاحيات على واجهة المستخدم ==========
    applyPermissions() {
        const session = DataManager.getSession();
        if (!session) return;

        // إخفاء/إظهار عناصر القائمة الجانبية حسب الصلاحيات
        const pagePerms = {
            'dashboard': 'dashboard.view',
            'attendance': 'attendance.view',
            'employees': 'employees.view',
            'departments': 'departments.view',
            'reports': 'reports.view',
            'salaries': 'salaries.view',
            'leaves': 'leaves.view',
            'holidays': 'holidays.view',
            'audit': 'audit.view',
            'settings': 'settings.view'
        };

        document.querySelectorAll('.sidebar-menu li[data-page]').forEach(li => {
            const page = li.dataset.page;
            const perm = pagePerms[page];
            if (perm && !this.can(perm)) {
                li.style.display = 'none';
            } else {
                li.style.display = '';
            }
        });

        // إخفاء العناصر التي تتطلب صلاحية مدير
        document.querySelectorAll('[data-require-admin]').forEach(el => {
            el.style.display = this.isAdmin() ? '' : 'none';
        });

        // إخفاء العناصر التي تتطلب صلاحية مشرف
        document.querySelectorAll('[data-require-supervisor]').forEach(el => {
            el.style.display = this.isSupervisor() ? '' : 'none';
        });

        // عرض اسم المستخدم وصورة دوره
        const userInfoEl = document.querySelector('.user-info strong');
        const userRoleEl = document.querySelector('.user-info small');
        const userAvatarIcon = document.querySelector('.user-avatar i');
        if (userInfoEl) userInfoEl.textContent = session.fullName || session.username;
        if (userRoleEl) userRoleEl.textContent = this.ROLES[session.role]?.label || '';
        if (userAvatarIcon) userAvatarIcon.className = `fas ${this.ROLES[session.role]?.icon || 'fa-user'}`;
    },

    // ========== تأكيد بكلمة المرور لعملية حساسة ==========
    async confirmWithPassword(title, message, callback) {
        const modal = document.getElementById('passwordConfirmModal');
        if (!modal) return;
        document.getElementById('pwdConfirmTitle').textContent = title;
        document.getElementById('pwdConfirmMessage').textContent = message;
        document.getElementById('pwdConfirmInput').value = '';
        document.getElementById('pwdConfirmError').textContent = '';
        App.openModal('passwordConfirmModal');

        const okBtn = document.getElementById('pwdConfirmOk');
        const cancelBtn = document.getElementById('pwdConfirmCancel');

        const cleanup = () => {
            okBtn.replaceWith(okBtn.cloneNode(true));
            cancelBtn.replaceWith(cancelBtn.cloneNode(true));
        };

        document.getElementById('pwdConfirmOk').onclick = async () => {
            const pwd = document.getElementById('pwdConfirmInput').value;
            if (!pwd) {
                document.getElementById('pwdConfirmError').textContent = 'يرجى إدخال كلمة المرور';
                return;
            }
            const valid = await this.verifyPassword(pwd);
            if (!valid) {
                document.getElementById('pwdConfirmError').textContent = 'كلمة المرور غير صحيحة';
                return;
            }
            App.closeModal('passwordConfirmModal');
            cleanup();
            callback();
        };
        document.getElementById('pwdConfirmCancel').onclick = () => {
            App.closeModal('passwordConfirmModal');
            cleanup();
        };
    }
};
