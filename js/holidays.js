// ========================================
// إدارة العطل الرسمية
// ========================================

const HolidaysModule = {
    init() {
        document.getElementById('addHolidayBtn')?.addEventListener('click', () => this.openModal());
        document.getElementById('saveHolidayBtn')?.addEventListener('click', () => this.saveHoliday());
    },

    openModal(holiday = null) {
        const form = document.getElementById('holidayForm');
        form?.reset();
        document.getElementById('holidayId').value = '';
        if (holiday) {
            document.getElementById('holidayId').value = holiday.id;
            document.getElementById('holidayName').value = holiday.name;
            document.getElementById('holidayDate').value = holiday.date;
        }
        App.openModal('holidayModal');
    },

    saveHoliday() {
        const id = document.getElementById('holidayId').value;
        const name = document.getElementById('holidayName').value.trim();
        const date = document.getElementById('holidayDate').value;
        if (!name || !date) {
            App.showToast('بيانات ناقصة', 'يرجى إدخال اسم العطلة والتاريخ', 'error');
            return;
        }
        // منع التكرار
        if (!id && DataManager.getHolidays().some(h => h.date === date)) {
            App.showToast('تكرار', 'يوجد عطلة مسجلة بنفس التاريخ', 'error');
            return;
        }

        if (id) {
            const holidays = DataManager.getHolidays();
            const i = holidays.findIndex(h => h.id === id);
            if (i !== -1) { holidays[i] = { ...holidays[i], name, date }; DataManager.saveHolidays(holidays); }
            DataManager.addAudit({ action: 'holiday_updated', target: name, details: `تعديل عطلة (${date})` });
            App.showToast('تم التعديل', 'تم تعديل العطلة', 'success');
        } else {
            DataManager.addHoliday({ name, date });
            DataManager.addAudit({ action: 'holiday_added', target: name, details: `إضافة عطلة بتاريخ ${date}` });
            App.showToast('تمت الإضافة', 'تم إضافة العطلة', 'success');
        }

        App.closeModal('holidayModal');
        this.renderList();
    },

    deleteHoliday(id) {
        const h = DataManager.getHolidays().find(x => x.id === id);
        if (!h) return;
        App.confirmAction('حذف العطلة', `هل تريد حذف العطلة "${h.name}"؟`, () => {
            DataManager.deleteHoliday(id);
            DataManager.addAudit({ action: 'holiday_deleted', target: h.name, details: `حذف عطلة (${h.date})` });
            App.showToast('تم الحذف', 'تم حذف العطلة', 'success');
            this.renderList();
        });
    },

    renderList() {
        const container = document.getElementById('holidaysContainer');
        if (!container) return;

        const holidays = DataManager.getHolidays().sort((a, b) => a.date.localeCompare(b.date));
        if (holidays.length === 0) {
            container.innerHTML = `<div class="empty-state-card"><i class="fas fa-calendar-day"></i><h3>لا توجد عطل رسمية</h3><p>قم بإضافة العطل والأعياد الرسمية</p></div>`;
            return;
        }

        container.innerHTML = `
            <div class="holidays-grid">
                ${holidays.map(h => {
                    const d = new Date(h.date);
                    const day = d.toLocaleDateString('ar-EG', { weekday: 'long' });
                    const formatted = d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
                    const isPast = h.date < App.formatDateInput(new Date());
                    return `
                        <div class="holiday-card ${isPast ? 'past' : ''}">
                            <div class="holiday-icon"><i class="fas fa-calendar-day"></i></div>
                            <div class="holiday-info">
                                <h4>${h.name}</h4>
                                <p><i class="fas fa-calendar"></i> ${formatted}</p>
                                <p class="holiday-day"><i class="fas fa-clock"></i> ${day}</p>
                            </div>
                            ${Auth.isAdmin() ? `
                                <div class="holiday-actions">
                                    <button class="btn-icon" onclick="HolidaysModule.openModal(DataManager.getHolidays().find(x=>x.id==='${h.id}'))" title="تعديل"><i class="fas fa-edit"></i></button>
                                    <button class="btn-icon btn-icon-danger" onclick="HolidaysModule.deleteHoliday('${h.id}')" title="حذف"><i class="fas fa-trash"></i></button>
                                </div>
                            ` : ''}
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }
};
