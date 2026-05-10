// ========================================
// نظام الرواتب الذكي - حساب دقيق مع التأخير والخروج المبكر
// ========================================

const SalaryModule = {
    // ============================================
    // حساب أيام العمل في فترة (مع استثناء العطل والعطلات الرسمية)
    // ============================================
    calculateWorkDays(year, month, hireDate = null) {
        const settings = DataManager.getSettings();
        const weekendDays = settings.weekendDays || [5, 6];
        const holidays = DataManager.getHolidays().map(h => h.date);
        const launchDate = settings.systemActivated ? settings.systemLaunchDate : null;

        const lastDay = new Date(year, month, 0).getDate();
        const monthEnd = new Date(year, month - 1, lastDay);
        const today = new Date();
        const isCurrentMonth = today.getFullYear() === year && (today.getMonth() + 1) === month;

        if (!settings.systemActivated || !launchDate) {
            return { workDays: 0, dates: [], startDay: 0, endDay: 0, lastDay, notActivated: true };
        }

        // 🔴 لا نحتسب الأيام المستقبلية في الشهر الجاري
        const endDay = isCurrentMonth ? today.getDate() : lastDay;

        // 🔴 احترام تاريخ التفعيل الرسمي وتاريخ التعيين معاً
        let startDay = 1;
        const boundaries = [launchDate, hireDate].filter(Boolean);
        for (const boundary of boundaries) {
            const dt = new Date(boundary);
            if (dt > monthEnd) {
                return { workDays: 0, dates: [], startDay: 0, endDay: 0, lastDay, notActivated: false };
            }
            if (dt.getFullYear() === year && (dt.getMonth() + 1) === month) {
                startDay = Math.max(startDay, dt.getDate());
            }
        }

        if (startDay > endDay) {
            return { workDays: 0, dates: [], startDay: 0, endDay: 0, lastDay, notActivated: false };
        }

        let workDays = 0;
        const workDates = [];
        for (let d = startDay; d <= endDay; d++) {
            const date = new Date(year, month - 1, d);
            const dow = date.getDay();
            const dateStr = App.formatDateInput(date);
            if (weekendDays.includes(dow)) continue;
            if (holidays.includes(dateStr)) continue;
            workDays++;
            workDates.push(dateStr);
        }
        return { workDays, dates: workDates, startDay, endDay, lastDay, notActivated: false, launchDate };
    },

    // ============================================
    // حساب يوم واحد لموظف (دخول/خروج/تأخير/خروج مبكر)
    // ============================================
    analyzeDay(employee, dateStr, attendance, settings) {
        const records = attendance.filter(a => a.employeeId === employee.id && a.date === dateStr);
        const checkin = records.filter(r => r.type === 'checkin').sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))[0];
        const checkout = records.filter(r => r.type === 'checkout').sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];

        // التحقق من الإجازة المعتمدة
        const onLeave = DataManager.getLeaves().some(l =>
            l.employeeId === employee.id && l.status === 'approved'
            && dateStr >= l.fromDate && dateStr <= l.toDate
        );

        if (onLeave) {
            return { status: 'leave', dayValue: 1, lateMinutes: 0, earlyMinutes: 0, duration: 0, checkin: null, checkout: null };
        }

        if (!checkin && !checkout) {
            return { status: 'absent', dayValue: 0, lateMinutes: 0, earlyMinutes: 0, duration: 0, checkin: null, checkout: null };
        }

        // إذا فيه دخول فقط (بدون خروج)
        if (checkin && !checkout) {
            const dayValue = settings.halfDayOnMissingCheckout ? 0.5 : 1;
            return {
                status: 'partial', dayValue, lateMinutes: this.calculateLate(checkin.timestamp, settings),
                earlyMinutes: 0, duration: 0, checkin: checkin.timestamp, checkout: null
            };
        }

        // دخول + خروج: حساب التأخير والخروج المبكر
        const late = this.calculateLate(checkin.timestamp, settings);
        const early = this.calculateEarlyLeave(checkout.timestamp, settings);

        // المدة الفعلية بالدقائق
        const duration = (new Date(checkout.timestamp) - new Date(checkin.timestamp)) / 60000;

        // قيمة اليوم: 1 - (نسبة الخصم بسبب التأخير + الخروج المبكر)
        const expectedShiftMinutes = this.getExpectedShiftMinutes(settings);
        const lostMinutes = late + early;
        let dayValue = 1 - (lostMinutes / expectedShiftMinutes);
        dayValue = Math.max(0, Math.min(1, dayValue));

        let status = 'present';
        if (late > settings.graceMinutes) status = 'late';
        if (early > 0) status = (status === 'late') ? 'late_early' : 'early_leave';

        return { status, dayValue, lateMinutes: late, earlyMinutes: early, duration, checkin: checkin.timestamp, checkout: checkout.timestamp };
    },

    // حساب دقائق التأخير (بعد فترة السماح)
    calculateLate(checkinTime, settings) {
        const ci = new Date(checkinTime);
        const [h, m] = settings.checkinTime.split(':').map(Number);
        const expected = new Date(ci); expected.setHours(h, m, 0, 0);
        const diff = (ci - expected) / 60000;
        if (diff <= settings.graceMinutes) return 0;
        return Math.round(diff - settings.graceMinutes);
    },

    // حساب دقائق الخروج المبكر
    calculateEarlyLeave(checkoutTime, settings) {
        const co = new Date(checkoutTime);
        const [h, m] = settings.checkoutTime.split(':').map(Number);
        const expected = new Date(co); expected.setHours(h, m, 0, 0);
        const diff = (expected - co) / 60000;
        if (diff <= 0) return 0;
        return Math.round(diff);
    },

    // مدة الوردية المتوقعة بالدقائق
    getExpectedShiftMinutes(settings) {
        const [h1, m1] = settings.checkinTime.split(':').map(Number);
        const [h2, m2] = settings.checkoutTime.split(':').map(Number);
        return Math.max(60, (h2 * 60 + m2) - (h1 * 60 + m1));
    },

    // ============================================
    // الحساب الكامل للراتب
    // ============================================
    calculateMonthlySalary(employee, year, month) {
        const settings = DataManager.getSettings();
        const baseSalary = employee.baseSalary || settings.baseSalary;
        const work = this.calculateWorkDays(year, month, employee.hireDate);

        if (work.workDays === 0) {
            return {
                employee, baseSalary, workDays: 0, presentDays: 0, absentDays: 0, leaveDays: 0,
                lateMinutes: 0, earlyMinutes: 0, deduction: 0, netSalary: baseSalary,
                dailyRate: 0, daysDetail: [], absentDates: [], hireDate: employee.hireDate,
                totalDuration: 0
            };
        }

        const dailyRate = baseSalary / work.workDays;
        const attendance = DataManager.getAttendance();

        let presentDaysValue = 0;  // مجموع قيم الأيام (مع الكسور)
        let presentDaysCount = 0;  // عدد الأيام الحاضرة فعلياً
        let leaveDays = 0;
        let totalLate = 0, totalEarly = 0, totalDuration = 0;
        const daysDetail = [];
        const absentDates = [];

        for (const dateStr of work.dates) {
            const day = this.analyzeDay(employee, dateStr, attendance, settings);
            daysDetail.push({ date: dateStr, ...day });

            if (day.status === 'leave') { leaveDays++; presentDaysValue += 1; }
            else if (day.status === 'absent') { absentDates.push(dateStr); }
            else {
                presentDaysCount++;
                presentDaysValue += day.dayValue;
                totalLate += day.lateMinutes;
                totalEarly += day.earlyMinutes;
                totalDuration += day.duration;
            }
        }

        const absentDays = absentDates.length;
        const fullPresent = presentDaysValue; // قد تكون كسرية بسبب التأخير
        const deduction = (work.workDays - fullPresent) * dailyRate;
        const netSalary = Math.max(0, baseSalary - deduction);

        return {
            employee, baseSalary,
            workDays: work.workDays,
            presentDays: presentDaysCount,
            presentDaysValue: fullPresent.toFixed(2),
            absentDays, leaveDays,
            lateMinutes: totalLate,
            earlyMinutes: totalEarly,
            deduction, netSalary, dailyRate,
            daysDetail, absentDates,
            hireDate: employee.hireDate,
            hireDateInMonth: employee.hireDate &&
                new Date(employee.hireDate).getFullYear() === year &&
                (new Date(employee.hireDate).getMonth() + 1) === month,
            totalDuration: totalDuration.toFixed(0),
            workStartDay: work.startDay,
            workEndDay: work.endDay
        };
    },

    // ============================================
    // عرض جدول الرواتب
    // ============================================
    renderSalariesTable() {
        const monthInput = document.getElementById('salaryMonth')?.value;
        if (!monthInput) {
            App.showToast('بيانات ناقصة', 'يرجى اختيار الشهر', 'error');
            return;
        }
        const [year, month] = monthInput.split('-').map(Number);
        const employees = DataManager.getActiveEmployees();
        const settings = DataManager.getSettings();
        const baseInfo = this.calculateWorkDays(year, month);
        const tbody = document.getElementById('salariesTableBody');
        const defaultSalaryEl = document.getElementById('defaultSalaryDisplay');
        if (defaultSalaryEl) defaultSalaryEl.textContent = `${settings.baseSalary.toFixed(2)} ${settings.currency}`;

        if (baseInfo.notActivated) {
            document.getElementById('workDaysCount').textContent = '—';
            document.getElementById('dailyDeduction').textContent = '—';
            if (tbody) {
                tbody.innerHTML = `<tr><td colspan="9" class="empty-row"><div class="empty-state"><i class="fas fa-power-off"></i><p>لم يبدأ الاستخدام الرسمي للنظام بعد. فعّل النظام من صفحة الإعدادات أولاً.</p></div></td></tr>`;
            }
            App.showToast('التفعيل مطلوب', 'فعّل الاستخدام الرسمي للنظام أولاً قبل احتساب الرواتب', 'warning');
            return;
        }

        document.getElementById('workDaysCount').textContent = `${baseInfo.workDays} يوم`;
        const baseDailyRate = settings.baseSalary / Math.max(1, baseInfo.workDays);
        document.getElementById('dailyDeduction').textContent = `${baseDailyRate.toFixed(2)} ${settings.currency}`;

        if (employees.length === 0) {
            tbody.innerHTML = `<tr><td colspan="9" class="empty-row"><div class="empty-state"><i class="fas fa-folder-open"></i><p>لا يوجد موظفون نشطون</p></div></td></tr>`;
            return;
        }

        const results = employees.map(emp => this.calculateMonthlySalary(emp, year, month));

        // الإجماليات
        const totals = results.reduce((acc, r) => {
            acc.baseSalary += r.baseSalary;
            acc.deduction += r.deduction;
            acc.netSalary += r.netSalary;
            acc.presentDays += r.presentDays;
            acc.absentDays += r.absentDays;
            return acc;
        }, { baseSalary: 0, deduction: 0, netSalary: 0, presentDays: 0, absentDays: 0 });

        tbody.innerHTML = results.map((r, i) => {
            const dept = DEPARTMENTS[r.employee.department];
            const hireBadge = r.hireDateInMonth ? `<br><small class="hire-badge">📅 تم التعيين في ${r.hireDate}</small>` : '';
            const lateInfo = r.lateMinutes > 0 ? `<br><small class="late-info">⏰ تأخير: ${r.lateMinutes} د</small>` : '';
            return `
                <tr>
                    <td>${i + 1}</td>
                    <td><strong>${r.employee.name}</strong>${hireBadge}<br><small>${r.employee.number}</small></td>
                    <td><span class="dept-tag ${r.employee.department}">${dept?.nameShort || ''}</span></td>
                    <td><strong style="color:var(--success-color)">${r.presentDays}</strong>${lateInfo}</td>
                    <td><strong style="color:var(--danger-color)">${r.absentDays}</strong></td>
                    <td><strong style="color:var(--info-color)">${r.leaveDays}</strong></td>
                    <td>${r.baseSalary.toFixed(2)}</td>
                    <td style="color:var(--danger-color)">-${r.deduction.toFixed(2)}</td>
                    <td><strong style="color:var(--primary-color);font-size:15px">${r.netSalary.toFixed(2)}</strong></td>
                </tr>
            `;
        }).join('') + `
            <tr class="totals-row">
                <td colspan="3"><strong>الإجماليات</strong></td>
                <td><strong>${totals.presentDays}</strong></td>
                <td><strong>${totals.absentDays}</strong></td>
                <td>—</td>
                <td><strong>${totals.baseSalary.toFixed(2)}</strong></td>
                <td><strong style="color:var(--danger-color)">-${totals.deduction.toFixed(2)}</strong></td>
                <td><strong style="color:var(--primary-color);font-size:16px">${totals.netSalary.toFixed(2)}</strong></td>
            </tr>
        `;

        App.showToast('تم الاحتساب', `تم احتساب رواتب ${employees.length} موظف`, 'success');
    }
};
