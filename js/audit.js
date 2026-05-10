// ========================================
// سجل التدقيق - عرض جميع العمليات الحساسة
// ========================================

const AuditModule = {
    ACTION_LABELS: {
        login_success: { label: 'تسجيل دخول', icon: 'fa-sign-in-alt', color: '#10B981' },
        login_failed: { label: 'دخول فاشل', icon: 'fa-times-circle', color: '#EF4444' },
        logout: { label: 'تسجيل خروج', icon: 'fa-sign-out-alt', color: '#6B7280' },
        password_changed: { label: 'تغيير كلمة المرور', icon: 'fa-key', color: '#3B82F6' },
        employee_added: { label: 'إضافة موظف', icon: 'fa-user-plus', color: '#10B981' },
        employee_updated: { label: 'تعديل موظف', icon: 'fa-user-edit', color: '#F59E0B' },
        employee_deactivated: { label: 'تعطيل موظف', icon: 'fa-user-slash', color: '#EF4444' },
        employee_activated: { label: 'تفعيل موظف', icon: 'fa-user-check', color: '#10B981' },
        face_registered: { label: 'تسجيل بصمة', icon: 'fa-fingerprint', color: '#3B82F6' },
        face_deleted: { label: 'حذف بصمة', icon: 'fa-fingerprint', color: '#EF4444' },
        attendance_checkin: { label: 'تسجيل دخول حضور', icon: 'fa-sign-in-alt', color: '#10B981' },
        attendance_checkout: { label: 'تسجيل خروج حضور', icon: 'fa-sign-out-alt', color: '#3B82F6' },
        attendance_manual_added: { label: 'إضافة سجل يدوي', icon: 'fa-edit', color: '#F59E0B' },
        attendance_manual_updated: { label: 'تعديل سجل يدوي', icon: 'fa-edit', color: '#F59E0B' },
        attendance_deleted: { label: 'حذف سجل حضور', icon: 'fa-trash', color: '#EF4444' },
        attendance_cleared: { label: 'مسح كل الحضور', icon: 'fa-eraser', color: '#EF4444' },
        attendance_bulk_present: { label: 'تسجيل الجميع حاضرين', icon: 'fa-users', color: '#F59E0B' },
        leave_created: { label: 'طلب إجازة', icon: 'fa-umbrella-beach', color: '#3B82F6' },
        leave_approved: { label: 'اعتماد إجازة', icon: 'fa-check-circle', color: '#10B981' },
        leave_rejected: { label: 'رفض إجازة', icon: 'fa-times-circle', color: '#EF4444' },
        leave_updated: { label: 'تعديل إجازة', icon: 'fa-edit', color: '#F59E0B' },
        leave_deleted: { label: 'حذف إجازة', icon: 'fa-trash', color: '#EF4444' },
        holiday_added: { label: 'إضافة عطلة', icon: 'fa-calendar-plus', color: '#10B981' },
        holiday_updated: { label: 'تعديل عطلة', icon: 'fa-edit', color: '#F59E0B' },
        holiday_deleted: { label: 'حذف عطلة', icon: 'fa-trash', color: '#EF4444' },
        settings_updated: { label: 'تحديث الإعدادات', icon: 'fa-cog', color: '#3B82F6' },
        data_cleared: { label: 'مسح بيانات النظام', icon: 'fa-exclamation-triangle', color: '#EF4444' },
        backup_exported: { label: 'تصدير نسخة احتياطية', icon: 'fa-download', color: '#10B981' },
        backup_imported: { label: 'استيراد نسخة احتياطية', icon: 'fa-upload', color: '#F59E0B' }
    },

    init() {
        document.getElementById('auditFilterAction')?.addEventListener('change', () => this.render());
        document.getElementById('auditFilterDate')?.addEventListener('change', () => this.render());
        document.getElementById('auditClearBtn')?.addEventListener('click', () => this.clearLog());
        document.getElementById('auditExportBtn')?.addEventListener('click', () => this.exportCSV());
    },

    render() {
        const container = document.getElementById('auditContainer');
        if (!container) return;

        const filterAction = document.getElementById('auditFilterAction')?.value || '';
        const filterDate = document.getElementById('auditFilterDate')?.value || '';

        // تعبئة فلتر العمليات
        const actionSelect = document.getElementById('auditFilterAction');
        if (actionSelect && actionSelect.options.length <= 1) {
            actionSelect.innerHTML = '<option value="">كل العمليات</option>' +
                Object.entries(this.ACTION_LABELS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
        }

        let logs = DataManager.getAuditLog();
        if (filterAction) logs = logs.filter(l => l.action === filterAction);
        if (filterDate) logs = logs.filter(l => l.timestamp.startsWith(filterDate));

        logs = logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 500);

        if (logs.length === 0) {
            container.innerHTML = `<div class="empty-state-card"><i class="fas fa-clipboard-list"></i><h3>لا توجد سجلات</h3><p>لم يتم تسجيل أي عمليات بعد</p></div>`;
            return;
        }

        container.innerHTML = `
            <div class="audit-stats">إجمالي السجلات: <strong>${DataManager.getAuditLog().length}</strong> — معروض: <strong>${logs.length}</strong></div>
            <div class="audit-list">
                ${logs.map(log => {
                    const meta = this.ACTION_LABELS[log.action] || { label: log.action, icon: 'fa-circle', color: '#666' };
                    const date = new Date(log.timestamp);
                    const dateStr = date.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
                    const timeStr = date.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
                    return `
                        <div class="audit-item">
                            <div class="audit-icon" style="background:${meta.color}"><i class="fas ${meta.icon}"></i></div>
                            <div class="audit-body">
                                <div class="audit-header">
                                    <strong>${meta.label}</strong>
                                    <span class="audit-time">${dateStr} - ${timeStr}</span>
                                </div>
                                <div class="audit-details">
                                    <span class="audit-user"><i class="fas fa-user"></i> ${log.userFullName || log.user}</span>
                                    ${log.target ? `<span class="audit-target"><i class="fas fa-bullseye"></i> ${log.target}</span>` : ''}
                                </div>
                                ${log.details ? `<div class="audit-desc">${log.details}</div>` : ''}
                                ${log.oldValue || log.newValue ? `
                                    <div class="audit-changes">
                                        ${log.oldValue ? `<div class="old"><i class="fas fa-history"></i> القديم: ${this.escape(log.oldValue)}</div>` : ''}
                                        ${log.newValue ? `<div class="new"><i class="fas fa-arrow-right"></i> الجديد: ${this.escape(log.newValue)}</div>` : ''}
                                    </div>` : ''}
                                ${log.reason ? `<div class="audit-reason"><i class="fas fa-comment"></i> السبب: ${log.reason}</div>` : ''}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    },

    escape(s) {
        if (typeof s === 'object') s = JSON.stringify(s);
        return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    },

    clearLog() {
        Auth.confirmWithPassword('مسح سجل التدقيق', 'هل تريد مسح كامل سجل التدقيق؟ هذه العملية لا يمكن التراجع عنها.', () => {
            DataManager.saveAuditLog([]);
            DataManager.addAudit({ action: 'audit_cleared', details: 'تم مسح سجل التدقيق' });
            App.showToast('تم المسح', 'تم مسح سجل التدقيق', 'success');
            this.render();
        });
    },

    exportCSV() {
        const logs = DataManager.getAuditLog();
        if (logs.length === 0) { App.showToast('لا توجد بيانات', 'لا يوجد سجلات لتصديرها', 'warning'); return; }

        let csv = '\ufeff';
        csv += 'التاريخ والوقت,المستخدم,العملية,الهدف,التفاصيل\n';
        logs.forEach(l => {
            const meta = this.ACTION_LABELS[l.action] || { label: l.action };
            const date = new Date(l.timestamp).toLocaleString('ar-EG');
            csv += `"${date}","${l.userFullName || l.user}","${meta.label}","${l.target || ''}","${(l.details || '').replace(/"/g, '""')}"\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `سجل_التدقيق_${App.formatDateInput(new Date())}.csv`;
        link.click();
        App.showToast('تم التصدير', 'تم تصدير سجل التدقيق', 'success');
    }
};
