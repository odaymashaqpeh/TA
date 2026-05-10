// ========================================
// وحدة بصمة الوجه - الإصدار 2.0
// 1:N Recognition + Liveness Detection + Multi-shot Registration
// ========================================

const FaceModule = {
    modelsLoaded: false,
    modelsLoading: false,
    MODEL_URL: 'https://justadudewhohacks.github.io/face-api.js/models',

    // كاميرا الحضور
    attendanceStream: null,
    attendanceVideo: null,
    isProcessing: false,
    detectionInterval: null,

    // كاميرا التسجيل
    registerStream: null,
    registerVideo: null,
    currentRegisterEmpId: null,

    // كاميرا البصمة السريعة (نفس نظام التصوير الموحّد)
    quickStream: null,
    quickVideo: null,
    quickDetectionInterval: null,
    quickProcessing: false,

    // المتغيرات
    THRESHOLD: 0.5,           // المسافة الأقل = تطابق أعلى. < 0.5 = نفس الشخص
    SHOTS_TO_CAPTURE: 5,      // عدد اللقطات عند التسجيل
    SHOT_INTERVAL: 1000,      // فاصل اللقطات بالملي ثانية

    // Liveness state
    liveness: {
        active: false,
        blinkCount: 0,
        eyesWereOpen: true,
        completed: false,
        startTime: 0,
        state: 'open',
        baselineEAR: 0,
        closeThreshold: 0.18,
        openThreshold: 0.24,
        lastBlinkAt: 0,
        lastTransitionAt: 0,
        closedAt: 0,
        samples: []
    },

    init() {
        this.attendanceVideo = document.getElementById('video');
        this.registerVideo = document.getElementById('registerVideo');
        this.THRESHOLD = DataManager.getSettings().faceThreshold || 0.5;

        document.getElementById('startCameraBtn')?.addEventListener('click', () => this.startAttendanceCamera());
        document.getElementById('stopCameraBtn')?.addEventListener('click', () => this.stopAttendanceCamera());
        document.getElementById('captureBtn')?.addEventListener('click', () => this.recognizeAndRecord());
        document.getElementById('startRegisterCamBtn')?.addEventListener('click', () => this.startRegisterCamera());
        document.getElementById('captureRegisterBtn')?.addEventListener('click', () => this.captureMultiShot());

        // البصمة السريعة (نفس نظام تصوير بطاقة الموظف الموحّد)
        this.quickVideo = document.getElementById('quickVideo');
        document.getElementById('quickStartCamBtn')?.addEventListener('click', () => this.startQuickCamera());
        document.getElementById('quickStopCamBtn')?.addEventListener('click', () => this.stopQuickCamera());
        document.getElementById('quickCaptureBtn')?.addEventListener('click', () => this.recognizeQuick());
    },

    // ============================================
    // تحميل النماذج
    // ============================================
    async loadModels() {
        if (this.modelsLoaded) return true;
        if (this.modelsLoading) {
            while (this.modelsLoading) await new Promise(r => setTimeout(r, 100));
            return this.modelsLoaded;
        }
        this.modelsLoading = true;
        try {
            this.updateStatus('جاري تحميل نماذج التعرف على الوجوه...', 'processing');
            await Promise.all([
                faceapi.nets.tinyFaceDetector.loadFromUri(this.MODEL_URL),
                faceapi.nets.faceLandmark68Net.loadFromUri(this.MODEL_URL),
                faceapi.nets.faceRecognitionNet.loadFromUri(this.MODEL_URL)
            ]);
            this.modelsLoaded = true;
            this.modelsLoading = false;
            return true;
        } catch (e) {
            console.error('فشل تحميل النماذج:', e);
            this.modelsLoading = false;
            App.showToast('خطأ', 'تعذر تحميل نماذج التعرف على الوجوه. تأكد من الاتصال بالإنترنت.', 'error');
            return false;
        }
    },

    // ============================================
    // تشغيل كاميرا الحضور (مع دعم iOS Safari)
    // ============================================
    async startAttendanceCamera() {
        try {
            this.updateStatus('جاري طلب صلاحية الكاميرا...', 'processing');
            const loaded = await this.loadModels();
            if (!loaded) return;

            // دعم iOS Safari
            this.attendanceVideo.setAttribute('playsinline', 'true');
            this.attendanceVideo.setAttribute('webkit-playsinline', 'true');
            this.attendanceVideo.muted = true;

            // محاولة الحصول على الكاميرا مع fallback
            this.attendanceStream = await this.getCameraStream();

            this.attendanceVideo.srcObject = this.attendanceStream;
            await new Promise(resolve => {
                this.attendanceVideo.onloadedmetadata = resolve;
                setTimeout(resolve, 3000);
            });
            await this.attendanceVideo.play().catch(() => {});

            const overlay = document.getElementById('overlay');
            overlay.width = this.attendanceVideo.videoWidth || 640;
            overlay.height = this.attendanceVideo.videoHeight || 480;

            const statusEl = document.getElementById('cameraStatus');
            statusEl.classList.add('active');
            statusEl.querySelector('span').textContent = 'الكاميرا تعمل';

            document.getElementById('startCameraBtn').disabled = true;
            document.getElementById('stopCameraBtn').disabled = false;
            document.getElementById('captureBtn').disabled = false;

            this.updateStatus('الكاميرا جاهزة - وضّع وجهك أمام الكاميرا واضغط "تسجيل البصمة"', 'success');
            this.startFaceDetection();
        } catch (e) {
            console.error('خطأ في تشغيل الكاميرا:', e);
            this.updateStatus('تعذر تشغيل الكاميرا. تأكد من السماح بالوصول.', 'error');
            App.showToast('خطأ', 'تعذر الوصول للكاميرا: ' + e.message, 'error');
        }
    },

    async getCameraStream(constraints) {
        const cfg = constraints || { video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false };
        try {
            return await navigator.mediaDevices.getUserMedia(cfg);
        } catch (e) {
            // fallback للأجهزة القديمة
            return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
    },

    // ============================================
    // كشف الوجه التلقائي ورسم الإطار
    // ============================================
    startFaceDetection() {
        const overlay = document.getElementById('overlay');
        const ctx = overlay.getContext('2d');
        if (this.detectionInterval) clearInterval(this.detectionInterval);

        this.detectionInterval = setInterval(async () => {
            if (!this.attendanceVideo || this.attendanceVideo.paused || this.attendanceVideo.ended) return;
            try {
                const detection = await faceapi.detectSingleFace(
                    this.attendanceVideo,
                    new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
                ).withFaceLandmarks();

                ctx.clearRect(0, 0, overlay.width, overlay.height);
                if (detection) {
                    const box = detection.detection.box;
                    ctx.strokeStyle = '#10B981';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(box.x, box.y, box.width, box.height);
                    ctx.fillStyle = 'rgba(16,185,129,0.9)';
                    ctx.fillRect(box.x, box.y - 26, 140, 26);
                    ctx.fillStyle = '#fff';
                    ctx.font = 'bold 14px Cairo';
                    ctx.fillText('✓ وجه مكتشف', box.x + 8, box.y - 8);
                }
            } catch (e) { /* تجاهل الأخطاء العابرة */ }
        }, 250);
    },

    stopAttendanceCamera() {
        if (this.detectionInterval) { clearInterval(this.detectionInterval); this.detectionInterval = null; }
        if (this.attendanceStream) {
            this.attendanceStream.getTracks().forEach(t => t.stop());
            this.attendanceStream = null;
        }
        if (this.attendanceVideo) this.attendanceVideo.srcObject = null;
        const overlay = document.getElementById('overlay');
        if (overlay) overlay.getContext('2d').clearRect(0, 0, overlay.width, overlay.height);

        const statusEl = document.getElementById('cameraStatus');
        statusEl.classList.remove('active');
        statusEl.querySelector('span').textContent = 'الكاميرا غير مفعلة';

        document.getElementById('startCameraBtn').disabled = false;
        document.getElementById('stopCameraBtn').disabled = true;
        document.getElementById('captureBtn').disabled = true;
        this.updateStatus('تم إيقاف الكاميرا', 'info');
    },

    // ============================================
    // Liveness Detection (رصد الرمش)
    // ============================================
    calculateEAR(landmarks) {
        // Eye Aspect Ratio - يقيس انفتاح العين
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();
        const ear = (this._eyeRatio(leftEye) + this._eyeRatio(rightEye)) / 2;
        return ear;
    },
    _eyeRatio(eye) {
        const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
        const A = dist(eye[1], eye[5]);
        const B = dist(eye[2], eye[4]);
        const C = dist(eye[0], eye[3]);
        return (A + B) / (2 * C);
    },

    async runLivenessCheck() {
        return new Promise((resolve) => {
            this.liveness = {
                active: true,
                blinkCount: 0,
                eyesWereOpen: true,
                completed: false,
                startTime: Date.now(),
                state: 'calibrating',
                baselineEAR: 0,
                closeThreshold: 0.18,
                openThreshold: 0.24,
                lastBlinkAt: 0,
                lastTransitionAt: Date.now(),
                closedAt: 0,
                samples: []
            };
            const requiredBlinks = 2;
            const calibrationMs = 1500;
            this.updateStatus('👁️ ثبّت نظرك وافتح عينيك للحظة لمعايرة الرمش...', 'processing');

            const interval = setInterval(async () => {
                if (Date.now() - this.liveness.startTime > 15000) {
                    clearInterval(interval);
                    this.liveness.active = false;
                    this.updateStatus('انتهى وقت اختبار الحياة. حاول مجدداً.', 'error');
                    resolve(false);
                    return;
                }
                try {
                    const det = await faceapi.detectSingleFace(
                        this.attendanceVideo,
                        new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
                    ).withFaceLandmarks();
                    if (!det) return;

                    const now = Date.now();
                    const ear = this.calculateEAR(det.landmarks);

                    if (this.liveness.state === 'calibrating') {
                        this.liveness.samples.push(ear);
                        if (now - this.liveness.startTime < calibrationMs) return;

                        const baseline = this.liveness.samples.reduce((sum, value) => sum + value, 0) / Math.max(1, this.liveness.samples.length);
                        this.liveness.baselineEAR = baseline || 0.26;
                        this.liveness.closeThreshold = Math.max(0.14, this.liveness.baselineEAR * 0.72);
                        this.liveness.openThreshold = Math.max(this.liveness.closeThreshold + 0.025, this.liveness.baselineEAR * 0.86);
                        this.liveness.state = 'open';
                        this.liveness.eyesWereOpen = true;
                        this.liveness.lastTransitionAt = now;
                        this.updateStatus(`🔴 اختبار الحياة: ارمش ${requiredBlinks} مرات (${this.liveness.blinkCount}/${requiredBlinks})`, 'processing');
                        return;
                    }

                    const isClosed = ear <= this.liveness.closeThreshold;
                    const isOpen = ear >= this.liveness.openThreshold;

                    if (this.liveness.state === 'open' && isClosed && now - this.liveness.lastTransitionAt > 120) {
                        this.liveness.state = 'closed';
                        this.liveness.eyesWereOpen = false;
                        this.liveness.closedAt = now;
                        this.liveness.lastTransitionAt = now;
                        return;
                    }

                    if (
                        this.liveness.state === 'closed'
                        && isOpen
                        && now - this.liveness.closedAt > 80
                        && now - this.liveness.lastBlinkAt > 450
                    ) {
                        this.liveness.blinkCount++;
                        this.liveness.state = 'open';
                        this.liveness.eyesWereOpen = true;
                        this.liveness.lastBlinkAt = now;
                        this.liveness.lastTransitionAt = now;
                        this.updateStatus(`🔴 اختبار الحياة: ارمش ${requiredBlinks} مرات (${this.liveness.blinkCount}/${requiredBlinks})`, 'processing');

                        if (this.liveness.blinkCount >= requiredBlinks) {
                            clearInterval(interval);
                            this.liveness.active = false;
                            this.liveness.completed = true;
                            this.updateStatus('✅ تم اجتياز اختبار الحياة، جاري التعرف...', 'processing');
                            resolve(true);
                        }
                    }
                } catch (e) { /* تجاهل */ }
            }, 120);
        });
    },

    // ============================================
    // التعرف 1:N + التسجيل التلقائي
    // ============================================
async recognizeAndRecord() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
        // التقاط البصمة مباشرة بدون اختبار رمش
        this.updateStatus('جاري تحليل الوجه...', 'processing');
        const detection = await faceapi
            .detectSingleFace(this.attendanceVideo, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 }))
            .withFaceLandmarks()
            .withFaceDescriptor();

        if (!detection) {
            this.updateStatus('لم يتم اكتشاف وجه واضح. تأكد من الإضاءة الجيدة.', 'error');
            this.isProcessing = false;
            return;
        }

        // المقارنة 1:N مع جميع البصمات المحفوظة
        this.updateStatus('جاري البحث في قاعدة البصمات...', 'processing');
        const allFaces = await DataManager.getAllFaces();
        if (allFaces.length === 0) {
            this.updateStatus('لا توجد بصمات مسجلة في النظام. الرجاء تسجيل بصمات الموظفين أولاً.', 'error');
            App.showToast('لا توجد بصمات', 'لم يتم تسجيل أي بصمة بعد', 'warning');
            this.isProcessing = false;
            return;
        }

        let bestMatch = null;
        let bestDistance = Infinity;
        for (const faceRec of allFaces) {
            const descriptors = faceRec.descriptors.map(d => new Float32Array(d));
            let minDist = Infinity;
            for (const d of descriptors) {
                const dist = faceapi.euclideanDistance(detection.descriptor, d);
                if (dist < minDist) minDist = dist;
            }
            if (minDist < bestDistance) {
                bestDistance = minDist;
                bestMatch = faceRec.employeeId;
            }
        }

        // التحقق من العتبة
        const threshold = DataManager.getSettings().faceThreshold || this.THRESHOLD;
        if (bestDistance > threshold) {
            const conf = Math.max(0, ((1 - bestDistance) * 100)).toFixed(1);
            this.updateStatus(`❌ لم يتم التعرف على الوجه (الثقة: ${conf}%). البصمة غير مطابقة.`, 'error');
            App.showToast('فشل التعرف', `الوجه غير مسجل أو الإضاءة غير كافية. الثقة: ${conf}%`, 'error');
            this.isProcessing = false;
            return;
        }

        const employee = DataManager.getEmployee(bestMatch);
        if (!employee || employee.isActive === false) {
            this.updateStatus('الموظف غير موجود أو معطّل', 'error');
            this.isProcessing = false;
            return;
        }

        const confidence = ((1 - bestDistance) * 100).toFixed(1);

        // تحديد نوع العملية تلقائياً (دخول/خروج)
        const today = App.formatDateInput(new Date());
        const todayRecs = DataManager.getAttendance().filter(a => a.employeeId === bestMatch && a.date === today);
        const hasIn = todayRecs.some(r => r.type === 'checkin');
        const hasOut = todayRecs.some(r => r.type === 'checkout');

        let type;
        const manualType = document.querySelector('input[name="attendanceType"]:checked')?.value;
        if (manualType === 'auto' || !manualType) {
            if (!hasIn) type = 'checkin';
            else if (!hasOut) type = 'checkout';
            else {
                this.updateStatus(`تم تسجيل الدخول والخروج اليوم بالفعل للموظف ${employee.name}`, 'warning');
                App.showToast('مكتمل', 'تم تسجيل الدخول والخروج اليوم', 'warning');
                this.isProcessing = false;
                return;
            }
        } else {
            type = manualType;
            if (type === 'checkin' && hasIn) {
                this.updateStatus('تم تسجيل الدخول مسبقاً اليوم', 'warning');
                this.isProcessing = false; return;
            }
            if (type === 'checkout' && hasOut) {
                this.updateStatus('تم تسجيل الخروج مسبقاً اليوم', 'warning');
                this.isProcessing = false; return;
            }
            if (type === 'checkout' && !hasIn) {
                this.updateStatus('لا يمكن تسجيل الخروج قبل الدخول', 'error');
                this.isProcessing = false; return;
            }
        }

        // حفظ السجل
        const now = new Date();
        const record = {
            employeeId: bestMatch,
            type, date: today,
            timestamp: now.toISOString(),
            confidence: parseFloat(confidence),
            distance: bestDistance,
            method: 'face'
        };
        DataManager.addAttendance(record);
        DataManager.addAudit({
            action: type === 'checkin' ? 'attendance_checkin' : 'attendance_checkout',
            target: employee.name,
            details: `بصمة وجه - ثقة ${confidence}%`
        });

        const time = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
        const typeLabel = type === 'checkin' ? 'الدخول' : 'الخروج';

        // عرض شاشة احتفالية
        this.showSuccessAnimation(employee, typeLabel, time, confidence);
        this.updateStatus(`✅ تم تسجيل ${typeLabel} بنجاح للموظف "${employee.name}" - ${time} (الثقة: ${confidence}%)`, 'success');

        App.loadTodayAttendance?.();
        App.loadDashboard?.();
    } catch (e) {
        console.error('خطأ في التعرف:', e);
        this.updateStatus('خطأ أثناء التعرف على الوجه', 'error');
    }
    this.isProcessing = false;
},
    // ============================================
    // شاشة النجاح الاحتفالية
    // ============================================
    showSuccessAnimation(employee, typeLabel, time, confidence) {
        // تشغيل صوت
        const settings = DataManager.getSettings();
        if (settings.soundEnabled) this.playSuccessSound();

        // عرض الشاشة الكبيرة
        const overlay = document.getElementById('successAnimation');
        if (!overlay) return;
        document.getElementById('saName').textContent = employee.name;
        document.getElementById('saType').textContent = typeLabel;
        document.getElementById('saTime').textContent = time;
        document.getElementById('saConfidence').textContent = confidence + '%';
        overlay.classList.add('active');
        setTimeout(() => overlay.classList.remove('active'), 3500);
    },

    playSuccessSound() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain); gain.connect(ctx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.setValueAtTime(1320, ctx.currentTime + 0.15);
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
            osc.start(); osc.stop(ctx.currentTime + 0.5);
        } catch (e) {}
    },

    updateStatus(text, type = 'info') {
        const el = document.getElementById('statusMessage');
        if (!el) return;
        const icons = { success: 'check-circle', error: 'times-circle', processing: 'spinner fa-spin', info: 'clock', warning: 'exclamation-triangle' };
        el.className = `status-message ${type}`;
        el.innerHTML = `<i class="fas fa-${icons[type] || 'info-circle'}"></i><p>${text}</p>`;
    },

    // ============================================
    // تسجيل بصمة جديدة - Multi-shot
    // ============================================
    async openRegisterModal(empId) {
        this.currentRegisterEmpId = empId;
        const emp = DataManager.getEmployee(empId);
        if (!emp) return;

        document.querySelector('#faceRegisterModal .modal-header h3').innerHTML =
            `<i class="fas fa-user-shield"></i> تسجيل بصمة الوجه: ${emp.name}`;

        const existing = await DataManager.getFace(empId);
        if (existing) {
            this.updateRegisterStatus(`⚠️ يوجد بصمة مسجلة (${existing.length} لقطة) — التسجيل سيستبدلها`, 'warning');
        } else {
            this.updateRegisterStatus('اضغط "تشغيل الكاميرا" للبدء', 'info');
        }

        document.getElementById('startRegisterCamBtn').disabled = false;
        document.getElementById('captureRegisterBtn').disabled = true;
        App.openModal('faceRegisterModal');
    },

    async startRegisterCamera() {
        try {
            this.updateRegisterStatus('جاري طلب صلاحية الكاميرا...', 'processing');
            const loaded = await this.loadModels();
            if (!loaded) { this.updateRegisterStatus('تعذر تحميل النماذج', 'error'); return; }

            this.registerVideo.setAttribute('playsinline', 'true');
            this.registerVideo.setAttribute('webkit-playsinline', 'true');
            this.registerVideo.muted = true;

            this.registerStream = await this.getCameraStream({
                video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false
            });
            this.registerVideo.srcObject = this.registerStream;
            await this.registerVideo.play().catch(() => {});

            document.getElementById('startRegisterCamBtn').disabled = true;
            document.getElementById('captureRegisterBtn').disabled = false;
            this.updateRegisterStatus('وضّع وجهك أمام الكاميرا واضغط "التقاط البصمة" — سيتم التقاط 5 لقطات', 'success');
        } catch (e) {
            console.error(e);
            this.updateRegisterStatus('تعذر تشغيل الكاميرا: ' + e.message, 'error');
        }
    },

    stopRegisterCamera() {
        if (this.registerStream) {
            this.registerStream.getTracks().forEach(t => t.stop());
            this.registerStream = null;
        }
        if (this.registerVideo) this.registerVideo.srcObject = null;
        const startBtn = document.getElementById('startRegisterCamBtn');
        const capBtn = document.getElementById('captureRegisterBtn');
        if (startBtn) startBtn.disabled = false;
        if (capBtn) capBtn.disabled = true;
    },

    async captureMultiShot() {
        if (!this.currentRegisterEmpId) return;
        const captureBtn = document.getElementById('captureRegisterBtn');
        captureBtn.disabled = true;

        const descriptors = [];
        try {
            for (let i = 1; i <= this.SHOTS_TO_CAPTURE; i++) {
                this.updateRegisterStatus(`📸 جاري التقاط اللقطة ${i} من ${this.SHOTS_TO_CAPTURE} - ابقَ أمام الكاميرا`, 'processing');
                await new Promise(r => setTimeout(r, this.SHOT_INTERVAL));

                const det = await faceapi
                    .detectSingleFace(this.registerVideo, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 }))
                    .withFaceLandmarks()
                    .withFaceDescriptor();

                if (!det) {
                    this.updateRegisterStatus(`⚠️ اللقطة ${i}: لم يكتشف وجه — حاول مرة أخرى`, 'warning');
                    captureBtn.disabled = false;
                    return;
                }
                descriptors.push(det.descriptor);
            }

            // حفظ
            await DataManager.saveFace(this.currentRegisterEmpId, descriptors);
            const emp = DataManager.getEmployee(this.currentRegisterEmpId);
            DataManager.addAudit({
                action: 'face_registered', target: emp.name,
                details: `${descriptors.length} لقطات`
            });

            this.updateRegisterStatus(`✅ تم تسجيل ${descriptors.length} لقطات بنجاح للموظف "${emp.name}"`, 'success');
            App.showToast('تم التسجيل', `تم تسجيل بصمة الوجه (${descriptors.length} لقطات)`, 'success');

            setTimeout(() => {
                this.stopRegisterCamera();
                App.closeModal('faceRegisterModal');
                App.loadEmployees?.();
            }, 1800);
        } catch (e) {
            console.error(e);
            this.updateRegisterStatus('خطأ أثناء التسجيل: ' + e.message, 'error');
            captureBtn.disabled = false;
        }
    },

    // ============================================
    // حذف بصمة موظف
    // ============================================
    async deleteFace(empId) {
        const emp = DataManager.getEmployee(empId);
        if (!emp) return;
        App.confirmAction('حذف البصمة', `هل تريد حذف بصمة الوجه للموظف "${emp.name}"؟`, async () => {
            await DataManager.deleteFace(empId);
            DataManager.addAudit({ action: 'face_deleted', target: emp.name, details: 'حذف بصمة الوجه' });
            App.showToast('تم الحذف', 'تم حذف بصمة الوجه', 'success');
            App.loadEmployees?.();
        });
    },

    updateRegisterStatus(text, type = 'info') {
        const el = document.getElementById('registerStatus');
        if (!el) return;
        el.className = `register-status ${type}`;
        el.textContent = text;
    },

    // ==========================================================
    // البصمة السريعة - نفس نظام التصوير الموحّد لبطاقة الموظف
    // ==========================================================
    updateQuickStatus(text, type = 'info') {
        const el = document.getElementById('quickStatus');
        if (!el) return;
        el.className = `register-status ${type}`;
        el.textContent = text;
    },

    async startQuickCamera() {
        try {
            this.updateQuickStatus('جاري طلب صلاحية الكاميرا...', 'processing');
            const loaded = await this.loadModels();
            if (!loaded) { this.updateQuickStatus('تعذر تحميل النماذج', 'error'); return; }

            this.quickVideo = document.getElementById('quickVideo');
            this.quickVideo.setAttribute('playsinline', 'true');
            this.quickVideo.setAttribute('webkit-playsinline', 'true');
            this.quickVideo.muted = true;

            this.quickStream = await this.getCameraStream({
                video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false
            });
            this.quickVideo.srcObject = this.quickStream;
            await new Promise(resolve => {
                this.quickVideo.onloadedmetadata = resolve;
                setTimeout(resolve, 3000);
            });
            await this.quickVideo.play().catch(() => {});

            const overlay = document.getElementById('quickOverlay');
            if (overlay) {
                overlay.width = this.quickVideo.videoWidth || 480;
                overlay.height = this.quickVideo.videoHeight || 480;
            }

            const statusEl = document.getElementById('quickCameraStatus');
            if (statusEl) {
                statusEl.classList.add('active');
                statusEl.querySelector('span').textContent = 'الكاميرا تعمل';
            }

            const startBtn = document.getElementById('quickStartCamBtn');
            const stopBtn = document.getElementById('quickStopCamBtn');
            const capBtn = document.getElementById('quickCaptureBtn');
            if (startBtn) startBtn.disabled = true;
            if (stopBtn) stopBtn.disabled = false;
            if (capBtn) capBtn.disabled = false;

            this.updateQuickStatus('الكاميرا جاهزة - وضّع وجهك واضغط "تسجيل البصمة"', 'success');
            this.startQuickFaceDetection();
        } catch (e) {
            console.error('خطأ في تشغيل الكاميرا:', e);
            this.updateQuickStatus('تعذر تشغيل الكاميرا: ' + e.message, 'error');
            App.showToast('خطأ', 'تعذر الوصول للكاميرا: ' + e.message, 'error');
        }
    },

    startQuickFaceDetection() {
        const overlay = document.getElementById('quickOverlay');
        if (!overlay) return;
        const ctx = overlay.getContext('2d');
        if (this.quickDetectionInterval) clearInterval(this.quickDetectionInterval);

        this.quickDetectionInterval = setInterval(async () => {
            if (!this.quickVideo || this.quickVideo.paused || this.quickVideo.ended) return;
            try {
                const detection = await faceapi.detectSingleFace(
                    this.quickVideo,
                    new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
                ).withFaceLandmarks();

                ctx.clearRect(0, 0, overlay.width, overlay.height);
                if (detection) {
                    const box = detection.detection.box;
                    ctx.strokeStyle = '#10B981';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(box.x, box.y, box.width, box.height);
                    ctx.fillStyle = 'rgba(16,185,129,0.9)';
                    ctx.fillRect(box.x, box.y - 26, 140, 26);
                    ctx.fillStyle = '#fff';
                    ctx.font = 'bold 14px Cairo';
                    ctx.fillText('✓ وجه مكتشف', box.x + 8, box.y - 8);
                }
            } catch (e) { /* تجاهل */ }
        }, 250);
    },

    stopQuickCamera() {
        if (this.quickDetectionInterval) { clearInterval(this.quickDetectionInterval); this.quickDetectionInterval = null; }
        if (this.quickStream) {
            this.quickStream.getTracks().forEach(t => t.stop());
            this.quickStream = null;
        }
        if (this.quickVideo) this.quickVideo.srcObject = null;

        const overlay = document.getElementById('quickOverlay');
        if (overlay) overlay.getContext('2d').clearRect(0, 0, overlay.width, overlay.height);

        const statusEl = document.getElementById('quickCameraStatus');
        if (statusEl) {
            statusEl.classList.remove('active');
            const span = statusEl.querySelector('span');
            if (span) span.textContent = 'الكاميرا غير مفعلة';
        }

        const startBtn = document.getElementById('quickStartCamBtn');
        const stopBtn = document.getElementById('quickStopCamBtn');
        const capBtn = document.getElementById('quickCaptureBtn');
        if (startBtn) startBtn.disabled = false;
        if (stopBtn) stopBtn.disabled = true;
        if (capBtn) capBtn.disabled = true;
        this.updateQuickStatus('تم إيقاف الكاميرا', 'info');
    },

    async recognizeQuick() {
        if (this.quickProcessing) return;
        this.quickProcessing = true;
        try {
            this.updateQuickStatus('جاري تحليل الوجه...', 'processing');

            const detection = await faceapi
                .detectSingleFace(this.quickVideo, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 }))
                .withFaceLandmarks()
                .withFaceDescriptor();

            if (!detection) {
                this.updateQuickStatus('لم يتم اكتشاف وجه واضح. تأكد من الإضاءة الجيدة.', 'error');
                this.quickProcessing = false;
                return;
            }

            this.updateQuickStatus('جاري البحث في قاعدة البصمات...', 'processing');
            const allFaces = await DataManager.getAllFaces();
            if (allFaces.length === 0) {
                this.updateQuickStatus('لا توجد بصمات مسجلة في النظام.', 'error');
                App.showToast('لا توجد بصمات', 'لم يتم تسجيل أي بصمة بعد', 'warning');
                this.quickProcessing = false;
                return;
            }

            let bestMatch = null;
            let bestDistance = Infinity;
            for (const faceRec of allFaces) {
                const descriptors = faceRec.descriptors.map(d => new Float32Array(d));
                let minDist = Infinity;
                for (const d of descriptors) {
                    const dist = faceapi.euclideanDistance(detection.descriptor, d);
                    if (dist < minDist) minDist = dist;
                }
                if (minDist < bestDistance) {
                    bestDistance = minDist;
                    bestMatch = faceRec.employeeId;
                }
            }

            const threshold = DataManager.getSettings().faceThreshold || this.THRESHOLD;
            if (bestDistance > threshold) {
                const conf = Math.max(0, ((1 - bestDistance) * 100)).toFixed(1);
                this.updateQuickStatus(`❌ لم يتم التعرف على الوجه (الثقة: ${conf}%).`, 'error');
                App.showToast('فشل التعرف', `الوجه غير مسجل أو الإضاءة غير كافية. الثقة: ${conf}%`, 'error');
                this.quickProcessing = false;
                return;
            }

            const employee = DataManager.getEmployee(bestMatch);
            if (!employee || employee.isActive === false) {
                this.updateQuickStatus('الموظف غير موجود أو معطّل', 'error');
                this.quickProcessing = false;
                return;
            }

            const confidence = ((1 - bestDistance) * 100).toFixed(1);
            const today = App.formatDateInput(new Date());
            const todayRecs = DataManager.getAttendance().filter(a => a.employeeId === bestMatch && a.date === today);
            const hasIn = todayRecs.some(r => r.type === 'checkin');
            const hasOut = todayRecs.some(r => r.type === 'checkout');

            let type;
            const manualType = document.querySelector('input[name="quickAttType"]:checked')?.value;
            if (manualType === 'auto' || !manualType) {
                if (!hasIn) type = 'checkin';
                else if (!hasOut) type = 'checkout';
                else {
                    this.updateQuickStatus(`تم تسجيل الدخول والخروج اليوم بالفعل للموظف ${employee.name}`, 'warning');
                    App.showToast('مكتمل', 'تم تسجيل الدخول والخروج اليوم', 'warning');
                    this.quickProcessing = false;
                    return;
                }
            } else {
                type = manualType;
                if (type === 'checkin' && hasIn) {
                    this.updateQuickStatus('تم تسجيل الدخول مسبقاً اليوم', 'warning');
                    this.quickProcessing = false; return;
                }
                if (type === 'checkout' && hasOut) {
                    this.updateQuickStatus('تم تسجيل الخروج مسبقاً اليوم', 'warning');
                    this.quickProcessing = false; return;
                }
                if (type === 'checkout' && !hasIn) {
                    this.updateQuickStatus('لا يمكن تسجيل الخروج قبل الدخول', 'error');
                    this.quickProcessing = false; return;
                }
            }

            const now = new Date();
            const record = {
                employeeId: bestMatch,
                type, date: today,
                timestamp: now.toISOString(),
                confidence: parseFloat(confidence),
                distance: bestDistance,
                method: 'face'
            };
            DataManager.addAttendance(record);
            DataManager.addAudit({
                action: type === 'checkin' ? 'attendance_checkin' : 'attendance_checkout',
                target: employee.name,
                details: `بصمة وجه (سريعة) - ثقة ${confidence}%`
            });

            const time = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', hour12: false });
            const typeLabel = type === 'checkin' ? 'الدخول' : 'الخروج';

            this.showSuccessAnimation(employee, typeLabel, time, confidence);
            this.updateQuickStatus(`✅ تم تسجيل ${typeLabel} بنجاح للموظف "${employee.name}" - ${time} (الثقة: ${confidence}%)`, 'success');

            App.loadTodayAttendance?.();
            App.loadDashboard?.();

            // إغلاق المودال تلقائياً بعد ثانيتين
            setTimeout(() => {
                this.stopQuickCamera();
                App.closeModal('quickAttendanceModal');
            }, 2200);
        } catch (e) {
            console.error('خطأ في التعرف:', e);
            this.updateQuickStatus('خطأ أثناء التعرف على الوجه', 'error');
        }
        this.quickProcessing = false;
    }
};

window.FaceModule = FaceModule;
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => FaceModule.init(), 600);
});
