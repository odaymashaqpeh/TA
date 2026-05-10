// ========================================
// نظام النسخ الاحتياطي - تصدير/استيراد JSON + Auto Backup
// ========================================

const BackupModule = {
    init() {
        document.getElementById('exportBackupBtn')?.addEventListener('click', () => this.exportBackup());
        document.getElementById('importBackupBtn')?.addEventListener('click', () => document.getElementById('importBackupFile').click());
        document.getElementById('importBackupFile')?.addEventListener('change', (e) => this.importBackup(e));
        this.checkStorage();
        // نسخ احتياطي تلقائي يومي
        this.scheduleAutoBackup();
    },

    // ============================================
    // تصدير نسخة احتياطية كاملة
    // ============================================
    async exportBackup() {
        const faces = await DataManager.getAllFaces();
        const photos = await IDB.getAll('photos');

        const backup = {
            version: DataManager.CURRENT_VERSION,
            exportedAt: new Date().toISOString(),
            exportedBy: DataManager.getSession()?.username || 'unknown',
            data: {
                employees: DataManager.getEmployees(),
                attendance: DataManager.getAttendance(),
                settings: DataManager.getSettings(),
                leaves: DataManager.getLeaves(),
                holidays: DataManager.getHolidays(),
                users: DataManager.getUsers(),
                audit: DataManager.getAuditLog(),
                faces: faces,
                photos: photos
            }
        };

        const json = JSON.stringify(backup, null, 2);
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        const ts = new Date().toISOString().replace(/[:.]/g, '-').substr(0, 19);
        link.download = `TA_Okrama_Backup_${ts}.json`;
        link.click();

        DataManager.addAudit({ action: 'backup_exported', details: `حجم: ${(blob.size / 1024).toFixed(1)} KB` });
        App.showToast('تم التصدير', `تم تصدير النسخة الاحتياطية (${(blob.size / 1024).toFixed(1)} KB)`, 'success');
    },

    // ============================================
    // استيراد نسخة احتياطية
    // ============================================
    importBackup(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const backup = JSON.parse(e.target.result);
                if (!this.validateBackup(backup)) {
                    App.showToast('ملف غير صالح', 'هذا الملف ليس نسخة احتياطية صحيحة', 'error');
                    return;
                }

                Auth.confirmWithPassword(
                    'استيراد نسخة احتياطية',
                    `سيتم استبدال جميع البيانات الحالية بالنسخة المؤرخة في ${backup.exportedAt}. هذه العملية لا يمكن التراجع عنها.`,
                    async () => {
                        await this.applyBackup(backup);
                        DataManager.addAudit({ action: 'backup_imported', details: `استيراد نسخة من ${backup.exportedAt}` });
                        App.showToast('تم الاستيراد', 'تم استيراد النسخة الاحتياطية بنجاح. سيتم إعادة تحميل النظام.', 'success');
                        setTimeout(() => location.reload(), 2000);
                    }
                );
            } catch (err) {
                console.error(err);
                App.showToast('خطأ', 'فشل قراءة الملف: ' + err.message, 'error');
            }
        };
        reader.readAsText(file);
        // إعادة ضبط input
        event.target.value = '';
    },

    validateBackup(backup) {
        return backup && backup.version && backup.data
            && Array.isArray(backup.data.employees)
            && Array.isArray(backup.data.attendance)
            && typeof backup.data.settings === 'object';
    },

    async applyBackup(backup) {
        const d = backup.data;
        DataManager.saveEmployees(d.employees || []);
        DataManager.saveAttendance(d.attendance || []);
        DataManager.saveSettings(d.settings || DataManager.defaultSettings());
        DataManager.saveLeaves(d.leaves || []);
        DataManager.saveHolidays(d.holidays || []);
        DataManager.saveUsers(d.users || []);
        DataManager.saveAuditLog(d.audit || []);
        localStorage.setItem(DataManager.KEYS.VERSION, String(backup.version || DataManager.CURRENT_VERSION));

        // استعادة البصمات
        await IDB.clear('faces');
        if (Array.isArray(d.faces)) {
            for (const f of d.faces) {
                await IDB.put('faces', f);
            }
        }

        // استعادة الصور
        await IDB.clear('photos');
        if (Array.isArray(d.photos)) {
            for (const p of d.photos) {
                await IDB.put('photos', p);
            }
        }
    },

    // ============================================
    // النسخ الاحتياطي التلقائي اليومي (IndexedDB)
    // ============================================
    async scheduleAutoBackup() {
        const today = App.formatDateInput(new Date());
        const last = localStorage.getItem('ta_okrama_last_auto_backup');
        if (last === today) return;

        try {
            const faces = await DataManager.getAllFaces();
            const backup = {
                date: today,
                createdAt: new Date().toISOString(),
                data: {
                    employees: DataManager.getEmployees(),
                    attendance: DataManager.getAttendance(),
                    settings: DataManager.getSettings(),
                    leaves: DataManager.getLeaves(),
                    holidays: DataManager.getHolidays(),
                    users: DataManager.getUsers(),
                    faces: faces
                }
            };
            await IDB.put('backups', backup);

            // الاحتفاظ بآخر 7 نسخ احتياطية فقط
            const allBackups = await IDB.getAll('backups');
            allBackups.sort((a, b) => a.date.localeCompare(b.date));
            while (allBackups.length > 7) {
                const oldest = allBackups.shift();
                await IDB.delete('backups', oldest.date);
            }

            localStorage.setItem('ta_okrama_last_auto_backup', today);
            console.log('✅ تم إنشاء نسخة احتياطية تلقائية ليوم', today);
        } catch (e) {
            console.error('فشل النسخ الاحتياطي التلقائي:', e);
        }
    },

    // ============================================
    // التحقق من حجم localStorage
    // ============================================
    checkStorage() {
        const size = DataManager.getStorageSize();
        const sizeMB = (size / 1024 / 1024).toFixed(2);
        const limit = 5; // 5 MB افتراضي للمتصفحات
        const percent = (size / (limit * 1024 * 1024)) * 100;

        const display = document.getElementById('storageInfo');
        if (display) {
            const color = percent > 80 ? '#EF4444' : percent > 50 ? '#F59E0B' : '#10B981';
            display.innerHTML = `
                <div class="storage-bar-wrap">
                    <div class="storage-info-text">
                        <i class="fas fa-database"></i>
                        <span>المساحة المستخدمة: <strong>${sizeMB} MB</strong> من ${limit} MB (${percent.toFixed(1)}%)</span>
                    </div>
                    <div class="storage-bar"><div class="storage-fill" style="width:${Math.min(100, percent)}%;background:${color}"></div></div>
                </div>
            `;
        }

        if (percent > 80) {
            App.showToast?.('تنبيه التخزين', `مساحة التخزين تقترب من الامتلاء (${percent.toFixed(0)}%) - قم بتصدير نسخة احتياطية وحذف البيانات القديمة`, 'warning');
        }
    },

    // ============================================
    // عرض النسخ التلقائية المتاحة
    // ============================================
    async listAutoBackups() {
        const container = document.getElementById('autoBackupsList');
        if (!container) return;
        const backups = await IDB.getAll('backups');
        if (backups.length === 0) {
            container.innerHTML = '<p class="text-center" style="color:#666">لا توجد نسخ احتياطية تلقائية بعد</p>';
            return;
        }
        backups.sort((a, b) => b.date.localeCompare(a.date));
        container.innerHTML = backups.map(b => {
            const created = new Date(b.createdAt).toLocaleString('ar-EG');
            return `
                <div class="auto-backup-item">
                    <i class="fas fa-archive"></i>
                    <div>
                        <strong>${b.date}</strong>
                        <small>${created}</small>
                    </div>
                    <button class="btn-icon btn-icon-success" onclick="BackupModule.restoreAutoBackup('${b.date}')" title="استعادة"><i class="fas fa-undo"></i></button>
                </div>
            `;
        }).join('');
    },

    async restoreAutoBackup(date) {
        Auth.confirmWithPassword('استعادة نسخة', `سيتم استبدال البيانات الحالية بنسخة ${date}`, async () => {
            const backup = await IDB.get('backups', date);
            if (!backup) { App.showToast('غير موجود', 'النسخة غير موجودة', 'error'); return; }
            await this.applyBackup({ version: DataManager.CURRENT_VERSION, data: backup.data });
            App.showToast('تمت الاستعادة', 'سيتم إعادة تحميل النظام', 'success');
            setTimeout(() => location.reload(), 1500);
        });
    }
};
