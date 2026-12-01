(function($) {
    "use strict";
   const BACKEND_BASE = (window.LS_CONFIG && window.LS_CONFIG.API_BASE) || 'https://backend.lilsculpr.com/api';
   const BACKEND_API = `${BACKEND_BASE}/enrollment`;
    
    // UI elements
    const form = '#admissionForm';
    let formMessages = $('.form-messages');

    /* ── DATA LAYER ── */
    let MAX_PER_SLOT = 8;
    const MAX_PHOTO_SIZE = 2 * 1024 * 1024; // 2MB — must match backend multer limit
    // Raw batch documents from DB, keyed by type
    let BATCHES_BY_TYPE = { offline: [], online: [] };

    function slotKey(type, dayId, time) {
        return `${type}|${dayId}|${time}`;
    }

    /* ── STATE ── */
    let currentType = "offline";
    let selectedSlot = null;

    // ==================== FLEXI-BATCH ====================
    const FLEXI_DAYS = [
        { day: 'Monday' },
        { day: 'Tuesday' },
        { day: 'Wednesday' },
        { day: 'Thursday' },
        { day: 'Friday' },
        { day: 'Saturday' },
        { day: 'Sunday' }
    ];
    const FLEXI_TIMES = [
        { value: '11:00 AM', label: '11:00 AM – 12:00 PM', start: '11:00 AM', end: '12:00 PM' },
        { value: '12:00 PM', label: '12:00 PM – 1:00 PM', start: '12:00 PM', end: '1:00 PM' },
        // 1:00 PM - 2:00 PM is lunch break (excluded)
        { value: '2:00 PM', label: '2:00 PM – 3:00 PM', start: '2:00 PM', end: '3:00 PM' },
        { value: '3:00 PM', label: '3:00 PM – 4:00 PM', start: '3:00 PM', end: '4:00 PM' },
        { value: '4:00 PM', label: '4:00 PM – 5:00 PM', start: '4:00 PM', end: '5:00 PM' },
        { value: '5:00 PM', label: '5:00 PM – 6:00 PM', start: '5:00 PM', end: '6:00 PM' },
        { value: '6:00 PM', label: '6:00 PM – 7:00 PM', start: '6:00 PM', end: '7:00 PM' }
    ];
    let flexiSelectedDays = [];
    let flexiSelectedTime = '';

    function initFlexiOptions() {
        const daysEl = $('#flexiDaysContainer');
        if (daysEl.length && !daysEl.children().length) {
            FLEXI_DAYS.forEach(d => {
                daysEl.append(`
                    <div class="flexi-option flexi-day" data-day="${d.day}" onclick="toggleFlexiDay(this)">
                        <input type="checkbox" value="${d.day}">
                        <span class="opt-icon">📅</span><span>${d.day}</span>
                    </div>
                `);
            });
        }
        const timesEl = $('#flexiTimesContainer');
        if (timesEl.length && !timesEl.children().length) {
            FLEXI_TIMES.forEach(t => {
                timesEl.append(`
                    <div class="flexi-option flexi-time" data-time="${t.value}" onclick="selectFlexiTime(this)">
                        <input type="radio" name="flexiTime" value="${t.value}">
                        <span class="opt-icon">⏰</span><span>${t.label}</span>
                    </div>
                `);
            });
        }
    }

    window.toggleFlexiDay = function(el) {
        const $el = $(el);
        const day = $el.data('day');
        const idx = flexiSelectedDays.indexOf(day);

        if (idx >= 0) {
            flexiSelectedDays.splice(idx, 1);
            $el.removeClass('selected');
        } else {
            if (flexiSelectedDays.length >= 2) {
                showToast('You can select a maximum of 2 flexi days.', 'error');
                return;
            }
            flexiSelectedDays.push(day);
            $el.addClass('selected');
        }
        updateFlexiSummary();
    };

    window.selectFlexiTime = function(el) {
        flexiSelectedTime = $(el).data('time');
        $('.flexi-option[data-time]').removeClass('selected');
        $(el).addClass('selected');
        updateFlexiSummary();
    };

    function getFlexiTimeSlot() {
        return FLEXI_TIMES.find(t => t.value === flexiSelectedTime) || null;
    }

    function updateFlexiSummary() {
        const summary = $('#flexiSummary');
        if (!summary.length) return;
        if (flexiSelectedDays.length >= 2 && flexiSelectedTime) {
            const daysText = flexiSelectedDays.join(' & ');
            const slot = getFlexiTimeSlot();
            $('#flexiSummaryText').text(`${daysText} · ${slot ? slot.label : flexiSelectedTime}`);
            summary.show();
            $('#e-flexi').css('display', 'none');
        } else {
            summary.hide();
        }
    }

    function getFlexiSchedule() {
        const slot = getFlexiTimeSlot();
        const timeLabel = slot ? slot.label : flexiSelectedTime;
        const timeStart = slot ? slot.start : flexiSelectedTime;
        const timeEnd = slot ? slot.end : flexiSelectedTime;
        return flexiSelectedDays.map(day => ({
            day,
            time: timeLabel,
            timeStart,
            timeEnd
        }));
    }

    function isFlexiMode() {
        return $('#batchType').val() === 'flexi';
    }

    function computeChildAge() {
        const dobVal = $('#childDob').val();
        if (!dobVal) return '';
        const dob = new Date(dobVal);
        const today = new Date();
        if (isNaN(dob.getTime()) || dob > today) return '';
        let age = today.getFullYear() - dob.getFullYear();
        const m = today.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
        return `${age} years`;
    }

    function getFlexiClassType() {
        const val = $('#flexiClassType').val();
        if (val) return val;
        return $('#selectedType').val() || 'offline';
    }

    window.switchBatchType = function(type) {
        $('#batchType').val(type);
        $('.batch-mode-tab').removeClass('active');

        if (type === 'flexi') {
            $('#bmFlexi').addClass('active');
            $('#regularBatchBlock').hide();
            $('#flexiBatchBlock').show();
            initFlexiOptions();
            updateFlexiSummary();
        } else {
            $('#bmRegular').addClass('active');
            $('#flexiBatchBlock').hide();
            $('#regularBatchBlock').show();
        }
    };

    // ==================== API FUNCTIONS ====================
    async function fetchBatchesFromDB() {
        try {
            console.log('🔄 Fetching batches from database...');
            const response = await axios.get(`${BACKEND_BASE}/batches`);
            
            if (response.data.success && response.data.batches) {
                const allBatches = response.data.batches;
                // Group by type
                BATCHES_BY_TYPE.offline = allBatches.filter(b => b.type === 'offline' && b.status === 'active');
                BATCHES_BY_TYPE.online  = allBatches.filter(b => b.type === 'online'  && b.status === 'active');
                console.log(`✅ Loaded ${allBatches.length} batches from database`);
            }
        } catch (error) {
            console.error('❌ Failed to fetch batches:', error);
        }
    }

    async function createOrderOnBackend(classType, kitOptIn, batchId) {
        try {
            console.log(`📦 Creating order for batch: ${batchId}...`);
            const response = await axios.post(`${BACKEND_API}/create-order`, {
                classType: classType,
                kitOptIn: kitOptIn,
                batchId: batchId // ← Send batchId to backend for validation
            });
            if (response.data.success) {
                console.log('✅ Order created successfully:', response.data.order.id);
                return { order: response.data.order, amount: response.data.amount, key_id: response.data.key_id };
            } else {
                throw new Error(response.data.error || 'Failed to create order');
            }
        } catch (error) {
            console.error('❌ Order creation error:', error);
            const errorMessage = error.response?.data?.error || error.message || 'Failed to create payment order';
            throw new Error(errorMessage);
        }
    }

    async function submitEnrollment(formData) {
        try {
            console.log(`📝 Submitting enrollment...`);
            // we use axios.post with FormData since it contains a file.
            // Do NOT set Content-Type manually — axios/browser appends the boundary,
            // which multer needs to parse the uploaded photo.
            const response = await axios.post(`${BACKEND_API}/submit`, formData);
            if (response.data.success) {
                console.log('✅ Enrollment submitted successfully');
                return response.data;
            } else {
                throw new Error(response.data.error || 'Failed to submit enrollment');
            }
        } catch (error) {
            console.error('❌ Enrollment submission error:', error);
            const errorMessage = error.response?.data?.error || error.message || 'Failed to submit enrollment';
            throw new Error(errorMessage);
        }
    }

    // ═══ PAYMENT STATUS POLLING ═══════════════════════════
    // The Razorpay webhook is the single source of truth for payment state.
    // After checkout succeeds we poll a lightweight public endpoint until the
    // backend confirms (paymentStatus === 'Completed') or rejects the payment
    // (paymentStatus === 'Failed'). Never optimistically mark it paid here.
    async function pollPaymentStatus(studentId, timeoutMs = 90000, intervalMs = 2000) {
        const startedAt = Date.now();
        while (Date.now() - startedAt < timeoutMs) {
            try {
                const res = await axios.get(`${BACKEND_API}/payment-status/${studentId}`);
                if (res.data && res.data.success && res.data.student) {
                    const status = res.data.student.paymentStatus;
                    console.log('🔄 Payment status:', status);
                    if (status === 'Completed') return { status: 'Completed', student: res.data.student };
                    if (status === 'Failed') return { status: 'Failed', student: res.data.student };
                }
            } catch (err) {
                console.warn('⚠️ Payment status poll failed, retrying...', err.message);
            }
            await new Promise(resolve => setTimeout(resolve, intervalMs));
        }
        return { status: 'Pending', student: null };
    }

    // ==================== UI FUNCTIONS ====================
    // Compute available seats for a batch document
    function seatsLeft(batch) {
        const enrolled = batch.enrolledStudents ? batch.enrolledStudents.length : 0;
        return Math.max(0, (batch.capacity || MAX_PER_SLOT) - enrolled);
    }

    // Day label map
    const DAY_LABELS = {
        monfri:  '📅 Monday & Friday',
        tuethu:  '📅 Tuesday & Thursday',
        satsu:   '📅 Saturday & Sunday'
    };

    async function buildAllSlots() {
        await fetchBatchesFromDB();

        ['offline', 'online'].forEach(type => {
            const container = $(`#slots-${type}`);
            if (!container.length) return;
            container.empty();

            const batches = BATCHES_BY_TYPE[type];
            if (!batches.length) {
                container.html('<p style="color:var(--muted);font-size:0.85rem;">No available slots at the moment. Please check back soon.</p>');
                return;
            }

            // Group batches by dayId
            const grouped = {};
            batches.forEach(batch => {
                if (!grouped[batch.dayId]) grouped[batch.dayId] = [];
                grouped[batch.dayId].push(batch);
            });

            // Render each day group
            ['monfri', 'tuethu', 'satsu'].forEach(dayId => {
                const dayBatches = grouped[dayId];
                if (!dayBatches || !dayBatches.length) return;

                const grp = $('<div class="batch-group"></div>');
                grp.append(`<h4>${DAY_LABELS[dayId] || dayId}</h4><div class="batch-slots" id="bs-${type}-${dayId}"></div>`);
                container.append(grp);

                const wrap = grp.find('.batch-slots');

                dayBatches.forEach(batch => {
                    const left = seatsLeft(batch);
                    const full = left === 0;

                    const btn = $('<div></div>').addClass(`slot-btn ${full ? 'full' : ''}`)
                        .attr({
                            'data-type':   type,
                            'data-day':    batch.dayId,
                            'data-time':   batch.time,
                            'data-batchid': batch._id
                        })
                        .html(full
                            ? `<span class="time">⏰ ${batch.time}</span><span class="seats seats-full">Full</span>`
                            : `<span class="time">⏰ ${batch.time}</span>`);

                    if (!full) {
                        btn.on('click', function() {
                            $('.slot-btn').removeClass('selected');
                            $(this).addClass('selected');
                            selectedSlot = {
                                type,
                                dayId: batch.dayId,
                                time:  batch.time,
                                batchId: batch._id,
                                key:   slotKey(type, batch.dayId, batch.time)
                            };
                        });
                    }
                    wrap.append(btn);
                });
            });
        });
    }

    // Export some functions to global scope as they are called from HTML inline onclick
    window.switchType = function(type, el) {
        currentType = type;
        $('#selectedType').val(type);
        $('.type-tab').removeClass('active');
        $(el).addClass('active');
        $('.batch-panel').removeClass('visible');
        $(`#panel-${type}`).addClass('visible');
    };

    window.previewPhoto = function(input) {
        const file = input.files[0];
        if (!file) return;
        if (file.size > MAX_PHOTO_SIZE) {
            input.value = '';
            $('#photoPreview').attr('src', '').hide();
            alert(`Photo is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 2 MB.`);
            return;
        }
        const r = new FileReader();
        r.onload = e => {
            $('#photoPreview').attr('src', e.target.result).show();
        };
        r.readAsDataURL(file);
    };

    // ==================== FORM SUBMISSION ====================
    function validateForm() {
        let valid = true;
        
        function req(id, errId) {
            const el = $(`#${id}`);
            if (!el.length) return true;
            const ok = el.val().trim() !== '';
            el.css('border-color', ok ? '' : '#ef4444');
            $(`#${errId}`).css('display', ok ? 'none' : 'block');
            return ok;
        }

        valid = req('childName', 'e-childName') && valid;
        valid = req('childDob', 'e-childDob') && valid;
        valid = req('childClass', 'e-childClass') && valid;
        valid = req('schoolName', 'e-schoolName') && valid;
        valid = req('parentName', 'e-parentName') && valid;
        valid = req('contact1', 'e-contact1') && valid;
        valid = req('contact2', 'e-contact2') && valid;

        const photoFile = $('#photoInput')[0]?.files[0];
        if (!photoFile) {
            alert("Please upload a child photograph.");
            valid = false;
        } else if (photoFile.size > MAX_PHOTO_SIZE) {
            alert(`Photo is too large (${(photoFile.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 2 MB.`);
            $('#photoInput').val('');
            $('#photoPreview').attr('src', '').hide();
            valid = false;
        }

        if (isFlexiMode()) {
            if (flexiSelectedDays.length < 2 || !flexiSelectedTime) {
                $('#e-flexi').css('display', 'block');
                valid = false;
            } else {
                $('#e-flexi').css('display', 'none');
            }
        } else {
            if (!selectedSlot) {
                $('#e-batch').css('display', 'block');
                valid = false;
            } else {
                $('#e-batch').css('display', 'none');
            }
        }

        const d1 = $('#decl1').is(':checked');
        const d2 = $('#decl2').is(':checked');
        if (!d1 || !d2) {
            $('#e-decl').css('display', 'block');
            valid = false;
        } else {
            $('#e-decl').css('display', 'none');
        }

        return valid;
    }

    $(document).on('submit', form, async function (element) {
        element.preventDefault();
        console.log('🚀 Enrollment form submission started');

        if (!validateForm()) {
            return false;
        }

        const submitBtn = $('.submit-btn');
        submitBtn.prop('disabled', true).text('Processing Payment...');

        try {
            const kitOptIn = $('#kitOptIn').is(':checked');
            const flexiMode = isFlexiMode();

            // 1. Create Order — passing batchId so backend validates capacity (only for regular)
            const orderType = flexiMode ? getFlexiClassType() : selectedSlot.type;
            const orderBatchId = flexiMode ? null : selectedSlot.batchId;
            const { order, amount, key_id } = await createOrderOnBackend(orderType, kitOptIn, orderBatchId);
            
            // 2. Initialize Payment — key is provided by backend, never hardcoded in frontend
            const options = {
                key: key_id,
                amount: order.amount,
                currency: "INR",
                name: "Lil Sculpr Academy",
                description: "First Month Fee" + (kitOptIn ? " + Enrollment Kit" : ""),
                image: "https://www.lilsculpr.com/assets/img/logo.webp",
                order_id: order.id,
                handler: async function (response) {
                    submitBtn.text('Finalizing Enrollment...');
                    
                    try {
                        const formData = new FormData();
                        formData.append("razorpayOrderId", response.razorpay_order_id);
                        formData.append("razorpayPaymentId", response.razorpay_payment_id);
                        formData.append("razorpaySignature", response.razorpay_signature);
                        formData.append("childName", $('#childName').val().trim());
                        formData.append("childAge", computeChildAge());
                        formData.append("dateOfBirth", $('#childDob').val());
                        formData.append("childClass", $('#childClass').val());
                        formData.append("schoolName", $('#schoolName').val().trim());
                        formData.append("parentName", $('#parentName').val().trim());
                        formData.append("contact1", $('#contact1').val().trim());
                        formData.append("contact2", $('#contact2').val().trim());
                        formData.append("email", $('#email').val().trim());
                        formData.append("classType", flexiMode ? getFlexiClassType() : selectedSlot.type);
                        formData.append("kitOptIn", kitOptIn);
                        formData.append("amountPaid", amount);
                        formData.append("photo", $('#photoInput')[0].files[0]);

                        if (flexiMode) {
                            const schedule = getFlexiSchedule();
                            formData.append("batchType", "flexi");
                            formData.append("flexiSchedule", JSON.stringify(schedule));
                            formData.append("flexiNotes", $('#flexiNotes').val().trim());
                            formData.append("dayId", schedule[0].day);
                            formData.append("time", schedule[0].time);
                            formData.append("slotKey", "flexi|" + schedule.map(s => s.day).join('+'));
                            formData.append("batchId", "");
                        } else {
                            formData.append("batchType", "regular");
                            formData.append("dayId", selectedSlot.dayId);
                            formData.append("time", selectedSlot.time);
                            formData.append("slotKey", selectedSlot.key);
                            formData.append("batchId", selectedSlot.batchId || '');
                        }

                        const result = await submitEnrollment(formData);
                        const enrollmentId = result.student.enrollmentId;
                        const studentId = result.student._id || result.student.id;

                        // The webhook confirms the payment — poll until it does.
                        submitBtn.text('Confirming Payment...');
                        const confirmed = await pollPaymentStatus(studentId);

                        if (confirmed.status === 'Completed') {
                            window.location.href = `success.html?enrollmentId=${enrollmentId}&paymentId=${response.razorpay_payment_id}`;
                        } else if (confirmed.status === 'Failed') {
                            window.location.href = `failed.html?reason=${encodeURIComponent('Payment failed or was declined')}`;
                        } else {
                            // Timed out — the webhook may still land later. Send the
                            // parent to the success page with a "pending" flag so the
                            // page can explain that confirmation is still in progress.
                            console.warn('⏳ Payment confirmation timed out — still pending.');
                            window.location.href = `success.html?enrollmentId=${enrollmentId}&paymentId=${response.razorpay_payment_id}&pending=1`;
                        }
                    } catch (submitError) {
                        alert('Enrollment failed: ' + submitError.message);
                        submitBtn.prop('disabled', false).text('🎨 Submit Admission Form');
                    }
                },
                prefill: {
                    name: $('#parentName').val().trim(),
                    email: $('#email').val().trim(),
                    contact: $('#contact1').val().trim()
                },
                theme: { color: "#f97316" },
                modal: {
                    ondismiss: function() {
                        submitBtn.prop('disabled', false).text('🎨 Retry Payment');
                        console.log('Razorpay payment modal closed by user.');
                    }
                }
            };

            // Wrap in setTimeout to detach from the form submit event context!
            setTimeout(() => {
                const rzp = new Razorpay(options);
                rzp.on('payment.failed', function(response) {
                    window.location.href = `failed.html?reason=${encodeURIComponent(response.error.description || 'Payment Failed')}`;
                });
                rzp.open();
            }, 100);
            
        } catch (error) {
            console.error('❌ Error:', error);
            alert('An error occurred while processing. Please try again.');
            submitBtn.prop('disabled', false).text('🎨 Submit Admission Form');
        }
    });

    // Clear errors on input
    $(document).on('input', 'input, select', function() {
        $(this).css('border-color', '');
    });

    // ==================== INITIALIZATION ====================
    function initialize() {
        console.log('🎨 Initializing Enrollment Form...');
        console.log('🔗 Backend API:', BACKEND_API);

        // Check if axios is loaded
        if (typeof axios === 'undefined') {
            console.log('📦 Loading Axios...');
            $('head').append('<script src="https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js"></script>');
            setTimeout(initialize, 1000);
            return;
        }

        // Check if Razorpay is loaded
        if (typeof Razorpay === 'undefined') {
            console.log('📦 Loading Razorpay SDK...');
            $('head').append('<script src="https://checkout.razorpay.com/v1/checkout.js"></script>');
            setTimeout(initialize, 1000);
            return;
        }

        if ($('#slots-offline').length) {
            buildAllSlots();
        }

        // Render flexi-batch options so they're ready when the user switches modes
        initFlexiOptions();
        
        console.log('✅ Enrollment form initialized successfully');
    }

    $(document).ready(function() {
        console.log('📄 Document ready, starting initialization...');
        initialize();
    });

})(jQuery);
