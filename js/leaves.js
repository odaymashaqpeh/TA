// ========================================
// نظام إدارة الإجازات
// ========================================

const LeavesModule = {
    LEAVE_TYPES: {
        annual: { label: 'سنوية', icon: 'fa-umbrella-beach', color: '#3B82F6', deductFromBalance: true, paid: true },
        sick: { label: 'مرضية', icon: 'fa-notes-medical', color: '#EF4444', deductFromBalance: false, paid: true },
        emergency: { label: 'طارئة', icon: 'fa-exclamation-circle', color: '#F59E0B', deductFromBalance: true, paid: true },
        maternity: { label: 'أمومة', icon: 'fa-baby', color: '#EC4899', deductFromBalance: false, paid: true },
        unpaid: { label: 'بدون راتب', icon: 'fa-money-bill-wave', color: '#6B7280', deductFromBalance: false, paid: false }
    },

    init() {
        document.getElementById('addLeaveBtn')?.addEventListener('click', () => this.openLeaveModal());
        document.getElementById('saveLeaveBtn')?.addEventListener('click', () => this.saveLeave());
        document.getElementById('leaveFilterStatus')?.addEventListener('change', () => this.renderLeavesList());
        document.getElementById('leaveFilterEmployee')?.addEventListener('change', () => this.renderLeavesList());
    },

    openLeaveModal(leave = null) {
        const form = document.getElementById('leaveForm');
        form.reset();
        document.getElementById('leaveId').value = '';

        // تعبئة قائمة الموظفين
        const empSelect = document.getElementById('leaveEmployee');
        const employees = DataManager.getActiveEmployees();
        empSelect.innerHTML = '<option value="">-- اختر الموظف --</option>' +
            employees.map(e => `<option value="${e.id}">${e.name} (${e.number})</option>`).join('');

        // تعبئة أنواع الإجازات
        const typeSelect = document.getElementById('leaveType');
        typeSelect.innerHTML = Object.entries(this.LEAVE_TYPES)
            .map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');

        if (leave) {
            document.getElementById('leaveId').value = leave.id;
            document.getElementById('leaveEmployee').value = leave.employeeId;
            document.getElementById('leaveType').value = leave.type;
            document.getElementById('leaveFromDate').value = leave.fromDate;
            document.getElementById('leaveToDate').value = leave.toDate;
            document.getElementById('leaveReason').value = leave.reason || '';
        }
        App.openModal('leaveModal');
    },

    saveLeave() {
        const id = document.getElementById('leaveId').value;
        const employeeId = document.getElementById('leaveEmployee').value;
        const type = document.getElementById('leaveType').value;
        const fromDate = document.getElementById('leaveFromDate').value;
        const toDate = document.getElementById('leaveToDate').value;
        const reason = document.getElementById('leaveReason').value.trim();

        if (!employeeId || !type || !fromDate || !toDate) {
            App.showToast('بيانات ناقصة', 'يرجى تعبئة جميع الحقول الإلزامية', 'error');
            return;
        }
        if (fromDate > toDate) {
            App.showToast('تواريخ غير صحيحة', 'تاريخ البداية يجب أن يكون قبل تاريخ النهاية', 'error');
            return;
        }

        const days = this.countDays(fromDate, toDate);
        const emp = DataManager.getEmployee(employeeId);

        // التحقق من رصيد الإجازات
        if (this.LEAVE_TYPES[type].deductFromBalance) {
            const used = this.getUsedAnnualLeaves(employeeId);
            const balance = (emp.leaveBalance || 21) - used;
            if (days > balance) {
                App.showToast('رصيد غير كافٍ', `الرصيد المتاح: ${balance} يوم — المطلوب: ${days} يوم`, 'error');
                return;
            }
        }

        const data = { employeeId, type, fromDate, toDate, reason, days };

        if (id) {
            DataManager.updateLeave(id, data);
            DataManager.addAudit({ action: 'leave_updated', target: emp.name, details: `تعديل طلب إجازة ${this.LEAVE_TYPES[type].label}` });
            App.showToast('تم التعديل', 'تم تعديل طلب الإجازة', 'success');
        } else {
            data.status = Auth.isSupervisor() ? 'approved' : 'pending';
            data.requestedBy = DataManager.getSession()?.username;
            if (data.status === 'approved') {
                data.approvedBy = DataManager.getSession()?.username;
                data.approvedAt = new Date().toISOString();
            }
            DataManager.addLeave(data);
            DataManager.addAudit({ action: 'leave_created', target: emp.name, details: `طلب إجازة ${this.LEAVE_TYPES[type].label} (${days} يوم)` });
            App.showToast('تم الحفظ', 'تم تسجيل طلب الإجازة', 'success');
        }

        App.closeModal('leaveModal');
        this.renderLeavesList();
    },

    countDays(from, to) {
        const a = new Date(from), b = new Date(to);
        return Math.round((b - a) / (1000 * 60 * 60 * 24)) + 1;
    },

    getUsedAnnualLeaves(employeeId) {
        const year = new Date().getFullYear();
        return DataManager.getLeaves()
            .filter(l => l.employeeId === employeeId && l.type === 'annual'
                && l.status === 'approved' && l.fromDate.startsWith(String(year)))
            .reduce((sum, l) => sum + (l.days || 0), 0);
    },

    approveLeave(id) {
        const leave = DataManager.getLeaves().find(l => l.id === id);
        if (!leave) return;
        const emp = DataManager.getEmployee(leave.employeeId);
        DataManager.updateLeave(id, {
            status: 'approved',
            approvedBy: DataManager.getSession()?.username,
            approvedAt: new Date().toISOString()
        });
        DataManager.addAudit({ action: 'leave_approved', target: emp?.name, details: `موافقة على إجازة ${this.LEAVE_TYPES[leave.type].label}` });
        App.showToast('تمت الموافقة', 'تم اعتماد طلب الإجازة', 'success');
        this.renderLeavesList();
    },

    rejectLeave(id) {
        const leave = DataManager.getLeaves().find(l => l.id === id);
        if (!leave) return;
        const emp = DataManager.getEmployee(leave.employeeId);
        DataManager.updateLeave(id, {
            status: 'rejected',
            rejectedBy: DataManager.getSession()?.username,
            rejectedAt: new Date().toISOString()
        });
        DataManager.addAudit({ action: 'leave_rejected', target: emp?.name, details: `رفض إجازة ${this.LEAVE_TYPES[leave.type].label}` });
        App.showToast('تم الرفض', 'تم رفض طلب الإجازة', 'warning');
        this.renderLeavesList();
    },

    deleteLeave(id) {
        const leave = DataManager.getLeaves().find(l => l.id === id);
        if (!leave) return;
        const emp = DataManager.getEmployee(leave.employeeId);
        App.confirmAction('حذف الإجازة', `هل تريد حذف طلب الإجازة لـ "${emp?.name}"؟`, () => {
            DataManager.deleteLeave(id);
            DataManager.addAudit({ action: 'leave_deleted', target: emp?.name, details: 'حذف طلب إجازة' });
            App.showToast('تم الحذف', 'تم حذف طلب الإجازة', 'success');
            this.renderLeavesList();
        });
    },

    renderLeavesList() {
        const container = document.getElementById('leavesContainer');
        if (!container) return;

        const filterStatus = document.getElementById('leaveFilterStatus')?.value || '';
        const filterEmp = document.getElementById('leaveFilterEmployee')?.value || '';

        let leaves = DataManager.getLeaves();
        if (filterStatus) leaves = leaves.filter(l => l.status === filterStatus);
        if (filterEmp) leaves = leaves.filter(l => l.employeeId === filterEmp);

        leaves = leaves.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        // تعبئة فلتر الموظفين
        const filterEmpSelect = document.getElementById('leaveFilterEmployee');
        if (filterEmpSelect && filterEmpSelect.options.length <= 1) {
            const employees = DataManager.getActiveEmployees();
            filterEmpSelect.innerHTML = '<option value="">كل الموظفين</option>' +
                employees.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
            if (filterEmp) filterEmpSelect.value = filterEmp;
        }

        if (leaves.length === 0) {
            container.innerHTML = `<div class="empty-state-card"><i class="fas fa-umbrella-beach"></i><h3>لا توجد طلبات إجازة</h3><p>لم يتم تسجيل أي إجازات بعد</p></div>`;
            return;
        }

        container.innerHTML = `
            <div class="leaves-list">
                ${leaves.map(l => {
                    const emp = DataManager.getEmployee(l.employeeId);
                    if (!emp) return '';
                    const tp = this.LEAVE_TYPES[l.type] || { label: l.type, icon: 'fa-calendar', color: '#666' };
                    const statusBadge = l.status === 'approved' ? '<span class="status-badge status-approved">معتمد</span>'
                        : l.status === 'rejected' ? '<span class="status-badge status-rejected">مرفوض</span>'
                        : '<span class="status-badge status-pending">قيد الانتظار</span>';
                    return `
                        <div class="leave-card">
                            <div class="leave-icon" style="background:${tp.color}"><i class="fas ${tp.icon}"></i></div>
                            <div class="leave-info">
                                <div class="leave-header">
                                    <strong>${emp.name}</strong>
                                    <span class="leave-type-tag" style="color:${tp.color}">${tp.label}</span>
                                    ${statusBadge}
                                </div>
                                <div class="leave-dates">
                                    <i class="fas fa-calendar-alt"></i> من ${l.fromDate} إلى ${l.toDate} (${l.days} يوم)
                                </div>
                                ${l.reason ? `<div class="leave-reason"><i class="fas fa-comment"></i> ${l.reason}</div>` : ''}
                            </div>
                            <div class="leave-actions">
                                ${l.status === 'pending' && Auth.isSupervisor() ? `
                                    <button class="btn-icon btn-icon-success" onclick="LeavesModule.approveLeave('${l.id}')" title="موافقة"><i class="fas fa-check"></i></button>
                                    <button class="btn-icon btn-icon-danger" onclick="LeavesModule.rejectLeave('${l.id}')" title="رفض"><i class="fas fa-times"></i></button>
                                ` : ''}
                                ${Auth.isAdmin() ? `
                                    <button class="btn-icon" onclick="LeavesModule.openLeaveModal(DataManager.getLeaves().find(x=>x.id==='${l.id}'))" title="تعديل"><i class="fas fa-edit"></i></button>
                                    <button class="btn-icon btn-icon-danger" onclick="LeavesModule.deleteLeave('${l.id}')" title="حذف"><i class="fas fa-trash"></i></button>
                                ` : ''}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    },

    // عرض رصيد الإجازات لكل موظف
    renderBalances() {
        const container = document.getElementById('leaveBalances');
        if (!container) return;
        const employees = DataManager.getActiveEmployees();
        if (employees.length === 0) {
            container.innerHTML = '<p class="text-center">لا يوجد موظفون</p>'; return;
        }
        container.innerHTML = employees.map(emp => {
            const used = this.getUsedAnnualLeaves(emp.id);
            const total = emp.leaveBalance || 21;
            const remaining = Math.max(0, total - used);
            const percent = (used / total * 100).toFixed(0);
            return `
                <div class="balance-item">
                    <div class="balance-header">
                        <strong>${emp.name}</strong>
                        <span>${remaining} / ${total} يوم متبقي</span>
                    </div>
                    <div class="balance-bar"><div class="balance-fill" style="width:${percent}%"></div></div>
                </div>
            `;
        }).join('');
    }
};
