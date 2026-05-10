// ========================================
// نظام التقارير المتقدمة (Calendar View + Charts + PDF)
// ========================================

const ReportsModule = {
    init() {
        document.getElementById('generateReportBtn')?.addEventListener('click', () => this.generateReport());
        document.getElementById('exportReportCsvBtn')?.addEventListener('click', () => this.exportCSV());
        document.getElementById('exportReportPdfBtn')?.addEventListener('click', () => this.exportPDF());
        document.getElementById('printReportBtn')?.addEventListener('click', () => window.print());
        document.getElementById('calendarMonth')?.addEventListener('change', () => this.renderCalendar());
        document.getElementById('calendarEmployee')?.addEventListener('change', () => this.renderCalendar());
    },

    // ============================================
    // التقرير الشهري الرئيسي مع الإجماليات
    // ============================================
    generateReport() {
        const fromDate = document.getElementById('reportFromDate').value;
        const toDate = document.getElementById('reportToDate').value;
        const dept = document.getElementById('reportDepartment').value;

        if (!fromDate || !toDate) {
            App.showToast('بيانات ناقصة', 'يرجى تحديد الفترة الزمنية', 'error');
            return;
        }

        const employees = DataManager.getEmployees();
        const settings = DataManager.getSettings();
        const allAttendance = DataManager.getAttendance().filter(a => a.date >= fromDate && a.date <= toDate);

        // تجميع حسب الموظف واليوم
        const grouped = {};
        allAttendance.forEach(rec => {
            const emp = employees.find(e => e.id === rec.employeeId);
            if (!emp) return;
            if (dept && emp.department !== dept) return;
            const key = `${rec.employeeId}_${rec.date}`;
            if (!grouped[key]) grouped[key] = { employee: emp, date: rec.date, checkin: null, checkout: null };
            if (rec.type === 'checkin' && (!grouped[key].checkin || new Date(rec.timestamp) < new Date(grouped[key].checkin))) {
                grouped[key].checkin = rec.timestamp;
            }
            if (rec.type === 'checkout' && (!grouped[key].checkout || new Date(rec.timestamp) > new Date(grouped[key].checkout))) {
                grouped[key].checkout = rec.timestamp;
            }
        });

        const rows = Object.values(grouped).sort((a, b) => {
            if (a.date !== b.date) return b.date.localeCompare(a.date);
            return a.employee.name.localeCompare(b.employee.name);
        });

        const tbody = document.getElementById('reportTableBody');
        if (rows.length === 0) {
            tbody.innerHTML = `<tr><td colspan="10" class="empty-row"><div class="empty-state"><i class="fas fa-folder-open"></i><p>لا توجد بيانات في الفترة المحددة</p></div></td></tr>`;
            return;
        }

        // الإجماليات
        let totalPresent = 0, totalLate = 0, totalDuration = 0, totalEarly = 0, totalAbsentDates = 0;

        tbody.innerHTML = rows.map((r, i) => {
            const dept = DEPARTMENTS[r.employee.department];
            const job = dept?.jobs.find(j => j.id === r.employee.job);
            const ci = r.checkin ? new Date(r.checkin).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false }) : '--';
            const co = r.checkout ? new Date(r.checkout).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false }) : '--';

            // حساب التأخير والمدة
            let lateInfo = '', durationInfo = '--', earlyInfo = '';
            if (r.checkin) {
                const late = SalaryModule.calculateLate(r.checkin, settings);
                if (late > 0) { lateInfo = `<span class="late-badge">+${late} د</span>`; totalLate += late; }
            }
            if (r.checkout) {
                const early = SalaryModule.calculateEarlyLeave(r.checkout, settings);
                if (early > 0) { earlyInfo = `<span class="early-badge">-${early} د</span>`; totalEarly += early; }
            }
            if (r.checkin && r.checkout) {
                const dur = (new Date(r.checkout) - new Date(r.checkin)) / 60000;
                const h = Math.floor(dur / 60), m = Math.round(dur % 60);
                durationInfo = `${h}س ${m}د`;
                totalDuration += dur;
                totalPresent++;
            }

            let status = '';
            if (r.checkin && r.checkout) status = '<span class="status-badge status-present">حاضر كامل</span>';
            else if (r.checkin || r.checkout) status = '<span class="status-badge status-partial">جزئي</span>';

            return `
                <tr>
                    <td>${i + 1}</td>
                    <td><strong>${r.employee.name}</strong><br><small>${r.employee.number}</small></td>
                    <td><span class="dept-tag ${r.employee.department}">${dept?.nameShort || ''}</span></td>
                    <td>${job?.name || ''}</td>
                    <td>${r.date}</td>
                    <td><strong>${ci}</strong> ${lateInfo}</td>
                    <td><strong>${co}</strong> ${earlyInfo}</td>
                    <td>${durationInfo}</td>
                    <td>${status}</td>
                </tr>
            `;
        }).join('');

        // إجماليات
        const totalsBox = document.getElementById('reportTotals');
        if (totalsBox) {
            const avgHours = totalPresent > 0 ? (totalDuration / totalPresent / 60).toFixed(2) : '0';
            const totalRecords = rows.length;
            const compliance = totalRecords > 0 ? ((totalPresent / totalRecords) * 100).toFixed(1) : '0';
            totalsBox.innerHTML = `
                <div class="totals-grid">
                    <div class="total-item"><i class="fas fa-clipboard-list"></i><strong>${totalRecords}</strong><span>إجمالي السجلات</span></div>
                    <div class="total-item"><i class="fas fa-user-check"></i><strong>${totalPresent}</strong><span>أيام حضور كامل</span></div>
                    <div class="total-item"><i class="fas fa-clock"></i><strong>${totalLate}</strong><span>دقائق تأخير</span></div>
                    <div class="total-item"><i class="fas fa-walking"></i><strong>${totalEarly}</strong><span>دقائق خروج مبكر</span></div>
                    <div class="total-item"><i class="fas fa-stopwatch"></i><strong>${avgHours}</strong><span>متوسط ساعات العمل</span></div>
                    <div class="total-item"><i class="fas fa-percentage"></i><strong>${compliance}%</strong><span>نسبة الالتزام</span></div>
                </div>
            `;
        }

        App.showToast('تم إنشاء التقرير', `تم العثور على ${rows.length} سجل`, 'success');
    },

    // ============================================
    // عرض التقويم الشهري لكل موظف
    // ============================================
    renderCalendar() {
        const monthInput = document.getElementById('calendarMonth')?.value;
        const empId = document.getElementById('calendarEmployee')?.value;
        const container = document.getElementById('calendarContainer');
        if (!container) return;

        // تعبئة الفلاتر
        const empSelect = document.getElementById('calendarEmployee');
        if (empSelect && empSelect.options.length <= 1) {
            const emps = DataManager.getActiveEmployees();
            empSelect.innerHTML = '<option value="">-- اختر الموظف --</option>' +
                emps.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
        }

        if (!monthInput || !empId) {
            container.innerHTML = '<p class="text-center" style="padding:40px;color:#666">اختر الموظف والشهر لعرض التقويم</p>';
            return;
        }

        const [year, month] = monthInput.split('-').map(Number);
        const emp = DataManager.getEmployee(empId);
        const settings = DataManager.getSettings();
        const lastDay = new Date(year, month, 0).getDate();
        const firstDay = new Date(year, month - 1, 1).getDay();
        const attendance = DataManager.getAttendance();
        const holidays = DataManager.getHolidays();
        const leaves = DataManager.getLeaves().filter(l => l.employeeId === empId && l.status === 'approved');
        const today = App.formatDateInput(new Date());
        const launchDate = settings.systemActivated ? settings.systemLaunchDate : null;

        const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        let html = `
            <div class="calendar-header">
                <h3><i class="fas fa-calendar"></i> ${emp.name} — ${new Date(year, month - 1, 1).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })}</h3>
            </div>
            <div class="calendar-legend">
                <span><span class="legend-dot present"></span> حاضر</span>
                <span><span class="legend-dot late"></span> تأخير</span>
                <span><span class="legend-dot absent"></span> غائب</span>
                <span><span class="legend-dot leave"></span> إجازة</span>
                <span><span class="legend-dot holiday"></span> عطلة رسمية</span>
                <span><span class="legend-dot weekend"></span> عطلة أسبوعية</span>
            </div>
            <div class="calendar-grid">
                ${dayNames.map(d => `<div class="calendar-day-name">${d}</div>`).join('')}
        `;
        for (let i = 0; i < firstDay; i++) html += '<div class="calendar-day empty"></div>';

        for (let d = 1; d <= lastDay; d++) {
            const date = new Date(year, month - 1, d);
            const dateStr = App.formatDateInput(date);
            const dow = date.getDay();
            let cellClass = 'calendar-day';
            let cellLabel = '';
            let cellInfo = '';

            if (settings.weekendDays.includes(dow)) { cellClass += ' weekend'; cellLabel = 'عطلة أسبوعية'; }
            else if (holidays.some(h => h.date === dateStr)) { cellClass += ' holiday'; cellLabel = holidays.find(h => h.date === dateStr).name; }
            else if (leaves.some(l => dateStr >= l.fromDate && dateStr <= l.toDate)) { cellClass += ' leave'; cellLabel = 'إجازة'; }
            else if (!launchDate || dateStr < launchDate) { cellClass += ' future'; cellLabel = 'قبل التفعيل'; }
            else if (dateStr > today) { cellClass += ' future'; }
            else {
                const day = SalaryModule.analyzeDay(emp, dateStr, attendance, settings);
                if (day.status === 'present') { cellClass += ' present'; cellLabel = 'حاضر'; }
                else if (day.status === 'late' || day.status === 'late_early') { cellClass += ' late'; cellLabel = `تأخير ${day.lateMinutes}د`; }
                else if (day.status === 'early_leave') { cellClass += ' early'; cellLabel = `مبكر ${day.earlyMinutes}د`; }
                else if (day.status === 'partial') { cellClass += ' partial'; cellLabel = 'جزئي'; }
                else { cellClass += ' absent'; cellLabel = 'غائب'; }
                if (day.checkin) {
                    const t = new Date(day.checkin).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
                    cellInfo = `د: ${t}`;
                }
            }
            if (dateStr === today) cellClass += ' today';

            html += `<div class="${cellClass}" title="${cellLabel}"><div class="day-num">${d}</div><div class="day-status">${cellLabel}</div><div class="day-info">${cellInfo}</div></div>`;
        }
        html += '</div>';
        container.innerHTML = html;
    },

    // ============================================
    // الرسوم البيانية في لوحة التحكم
    // ============================================
    renderDashboardCharts() {
        // 1- خط زمني للحضور آخر 30 يوم
        const ctx1 = document.getElementById('chartAttendance30');
        if (ctx1) {
            const days = [];
            const counts = [];
            for (let i = 29; i >= 0; i--) {
                const d = new Date(); d.setDate(d.getDate() - i);
                const ds = App.formatDateInput(d);
                days.push(d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }));
                counts.push(DataManager.getAttendance().filter(a => a.date === ds && a.type === 'checkin').length);
            }
            this.drawLineChart(ctx1, days, counts, '#135D66');
        }

        // 2- توزيع الموظفين حسب القسم (Pie)
        const ctx2 = document.getElementById('chartDeptPie');
        if (ctx2) {
            const employees = DataManager.getActiveEmployees();
            const data = Object.keys(DEPARTMENTS).map(d => ({
                label: DEPARTMENTS[d].nameShort,
                value: employees.filter(e => e.department === d).length
            })).filter(x => x.value > 0);
            this.drawPieChart(ctx2, data);
        }

        // 3- الأكثر التزاماً (Bar)
        const ctx3 = document.getElementById('chartTopEmployees');
        if (ctx3) {
            const employees = DataManager.getActiveEmployees();
            const today = new Date();
            const stats = employees.map(emp => {
                const result = SalaryModule.calculateMonthlySalary(emp, today.getFullYear(), today.getMonth() + 1);
                return { name: emp.name, value: result.presentDays };
            }).sort((a, b) => b.value - a.value).slice(0, 5);
            this.drawBarChart(ctx3, stats);
        }
    },

    drawLineChart(canvas, labels, data, color) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width = canvas.offsetWidth;
        const h = canvas.height = 250;
        ctx.clearRect(0, 0, w, h);
        const maxVal = Math.max(...data, 1);
        const padding = { top: 20, right: 20, bottom: 40, left: 40 };
        const chartW = w - padding.left - padding.right;
        const chartH = h - padding.top - padding.bottom;

        // Grid
        ctx.strokeStyle = '#E5E7EB'; ctx.lineWidth = 1;
        for (let i = 0; i <= 5; i++) {
            const y = padding.top + (chartH * i / 5);
            ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(w - padding.right, y); ctx.stroke();
            ctx.fillStyle = '#9CA3AF'; ctx.font = '10px Cairo'; ctx.textAlign = 'right';
            ctx.fillText(Math.round(maxVal * (1 - i / 5)), padding.left - 5, y + 3);
        }

        // Line
        ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.beginPath();
        data.forEach((v, i) => {
            const x = padding.left + (chartW * i / (data.length - 1));
            const y = padding.top + chartH - (chartH * v / maxVal);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Fill
        ctx.lineTo(padding.left + chartW, padding.top + chartH);
        ctx.lineTo(padding.left, padding.top + chartH);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, color + '40'); grad.addColorStop(1, color + '00');
        ctx.fillStyle = grad; ctx.fill();

        // Points
        ctx.fillStyle = color;
        data.forEach((v, i) => {
            const x = padding.left + (chartW * i / (data.length - 1));
            const y = padding.top + chartH - (chartH * v / maxVal);
            ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
        });

        // Labels (every 5)
        ctx.fillStyle = '#4B5563'; ctx.font = '10px Cairo'; ctx.textAlign = 'center';
        labels.forEach((l, i) => {
            if (i % 5 === 0 || i === labels.length - 1) {
                const x = padding.left + (chartW * i / (data.length - 1));
                ctx.fillText(l, x, h - 15);
            }
        });
    },

    drawPieChart(canvas, data) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width = canvas.offsetWidth;
        const h = canvas.height = 250;
        ctx.clearRect(0, 0, w, h);
        if (data.length === 0) { ctx.fillStyle = '#9CA3AF'; ctx.textAlign = 'center'; ctx.font = '14px Cairo'; ctx.fillText('لا توجد بيانات', w / 2, h / 2); return; }
        const total = data.reduce((s, d) => s + d.value, 0);
        const colors = ['#135D66', '#77B0AA', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];
        const cx = w / 3, cy = h / 2, r = Math.min(w, h) / 2 - 30;
        let start = -Math.PI / 2;
        data.forEach((d, i) => {
            const angle = (d.value / total) * Math.PI * 2;
            ctx.beginPath(); ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, r, start, start + angle);
            ctx.closePath();
            ctx.fillStyle = colors[i % colors.length]; ctx.fill();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
            start += angle;
        });
        // Legend
        let lx = w * 0.6, ly = 20;
        ctx.font = '12px Cairo'; ctx.textAlign = 'right';
        data.forEach((d, i) => {
            ctx.fillStyle = colors[i % colors.length];
            ctx.fillRect(lx + 100, ly, 14, 14);
            ctx.fillStyle = '#1F2937';
            ctx.fillText(`${d.label}: ${d.value} (${(d.value / total * 100).toFixed(0)}%)`, lx + 90, ly + 12);
            ly += 24;
        });
    },

    drawBarChart(canvas, data) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width = canvas.offsetWidth;
        const h = canvas.height = 250;
        ctx.clearRect(0, 0, w, h);
        if (data.length === 0) { ctx.fillStyle = '#9CA3AF'; ctx.textAlign = 'center'; ctx.font = '14px Cairo'; ctx.fillText('لا توجد بيانات', w / 2, h / 2); return; }
        const maxVal = Math.max(...data.map(d => d.value), 1);
        const padding = { top: 20, right: 20, bottom: 60, left: 100 };
        const chartW = w - padding.left - padding.right;
        const chartH = h - padding.top - padding.bottom;
        const barH = chartH / data.length * 0.7;
        const gap = chartH / data.length * 0.3;

        data.forEach((d, i) => {
            const y = padding.top + (chartH * i / data.length);
            const barW = (d.value / maxVal) * chartW;
            // Bar
            const grad = ctx.createLinearGradient(padding.left, 0, padding.left + barW, 0);
            grad.addColorStop(0, '#135D66'); grad.addColorStop(1, '#77B0AA');
            ctx.fillStyle = grad;
            ctx.fillRect(padding.left, y, barW, barH);
            // Value
            ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Cairo'; ctx.textAlign = 'left';
            ctx.fillText(d.value, padding.left + barW - 25, y + barH / 2 + 4);
            // Name
            ctx.fillStyle = '#1F2937'; ctx.font = '11px Cairo'; ctx.textAlign = 'right';
            ctx.fillText(d.name.substring(0, 15), padding.left - 5, y + barH / 2 + 4);
        });
    },

    // ============================================
    // التصدير CSV
    // ============================================
    exportCSV() {
        const tbody = document.getElementById('reportTableBody');
        const rows = tbody.querySelectorAll('tr');
        if (rows.length === 0 || rows[0].querySelector('.empty-row')) {
            App.showToast('لا توجد بيانات', 'يرجى إنشاء التقرير أولاً', 'warning'); return;
        }
        let csv = '\ufeff';
        csv += '#,اسم الموظف,القسم,الوظيفة,التاريخ,وقت الدخول,وقت الخروج,المدة,الحالة\n';
        rows.forEach(tr => {
            const cells = tr.querySelectorAll('td');
            if (cells.length >= 9) {
                const row = Array.from(cells).slice(0, 9).map(c => `"${c.innerText.replace(/\n/g, ' ').replace(/"/g, '""').trim()}"`).join(',');
                csv += row + '\n';
            }
        });
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `تقرير_الحضور_${App.formatDateInput(new Date())}.csv`;
        link.click();
        App.showToast('تم التصدير', 'تم تصدير التقرير بنجاح', 'success');
    },

    // ============================================
    // التصدير PDF (باستخدام window.print مع CSS مخصص)
    // ============================================
    exportPDF() {
        const tbody = document.getElementById('reportTableBody');
        const rows = tbody.querySelectorAll('tr');
        if (rows.length === 0 || rows[0].querySelector('.empty-row')) {
            App.showToast('لا توجد بيانات', 'يرجى إنشاء التقرير أولاً', 'warning'); return;
        }
        // إضافة class للطباعة
        document.body.classList.add('print-report');
        setTimeout(() => {
            window.print();
            document.body.classList.remove('print-report');
        }, 100);
    }
};
