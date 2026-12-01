(function() {
  'use strict';
const API_BASE = ((window.LS_CONFIG && window.LS_CONFIG.API_BASE) || 'https://backend.lilsculpr.com/api') + '/special-course';
  const WORKSHOP_NAME = 'Strawberry Cottage Workshop';
  const WORKSHOP_PRICE = 399;
  const WORKSHOP_DATE = '2026-08-08';

  const form = document.getElementById('workshopForm');
  const submitBtn = document.getElementById('submitBtn');
  const paymentStatus = document.getElementById('payment-status');
  const paymentLoading = document.getElementById('paymentLoading');
  const successModal = document.getElementById('paymentSuccessModal');
  const failureModal = document.getElementById('paymentFailureModal');
  const successWorkshop = document.getElementById('successWorkshop');
  const failureMessage = document.getElementById('failureMessage');

  const slotIndicator = document.getElementById('slotIndicator');
  const slotCount = document.getElementById('slotCount');
  const slotCapacity = document.getElementById('slotCapacity');
  const slotFill = document.getElementById('slotFill');
  const slotStatusText = document.getElementById('slotStatusText');

  async function checkSlotAvailability() {
    try {
      const params = new URLSearchParams({
        carnivalName: WORKSHOP_NAME,
        batch: 'Strawberry Cottage Workshop 🍓 ⏰ 2:00 PM - 4:00 PM',
        date: WORKSHOP_DATE
      });
      const response = await axios.get(`${API_BASE}/check-slots?${params}`);
      const data = response.data;
      if (data.success) {
        const avail = data.data.availableSlots;
        const cap = data.data.capacity;
        
        console.log(`${avail} / ${cap} slots remaining`);

        if (avail === 0) {
          console.log('❌ Workshop is full!');
          submitBtn.disabled = true;
          submitBtn.title = 'No slots available';
        } else if (avail <= 5) {
          console.log('⚠️ Only ' + avail + ' slot' + (avail > 1 ? 's' : '') + ' remaining!');
        } else {
          console.log('✅ Slots available — register now!');
        }
      }
    } catch (err) {
      console.error('Slot check failed:', err);
    }
  }

  function showStatus(message, type = 'info') {
    paymentStatus.className = 'payment-status ' + type;
    paymentStatus.textContent = message;
    paymentStatus.style.display = 'block';
    setTimeout(() => {
      paymentStatus.style.display = 'none';
    }, 8000);
  }

  function setLoading(loading) {
    if (loading) {
      submitBtn.classList.add('btn-loading');
      submitBtn.disabled = true;
      paymentLoading.classList.add('active');
    } else {
      submitBtn.classList.remove('btn-loading');
      submitBtn.disabled = false;
      paymentLoading.classList.remove('active');
    }
  }

  function showSuccessModal() {
    if (!successModal) return;
    if (successWorkshop) successWorkshop.textContent = WORKSHOP_NAME;
    successModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function hideSuccessModal() {
    if (!successModal) return;
    successModal.classList.remove('active');
    document.body.style.overflow = '';
  }

  function showFailureModal(message) {
    if (!failureModal) return;
    if (failureMessage) failureMessage.textContent = message;
    failureModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function hideFailureModal() {
    if (!failureModal) return;
    failureModal.classList.remove('active');
    document.body.style.overflow = '';
  }

  document.addEventListener('click', function(e) {
    if (e.target === successModal) hideSuccessModal();
    if (e.target === failureModal) hideFailureModal();
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      hideSuccessModal();
      hideFailureModal();
    }
  });

  function getFormData() {
    return {
      parentName: document.getElementById('parentName').value.trim(),
      email: document.getElementById('email').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      childName: document.getElementById('childName').value.trim(),
      childAge: document.getElementById('childAge').value.trim(),
      selectedDate: WORKSHOP_DATE,
      selectedBatch: document.getElementById('selectedBatch').value,
      carnivalName: WORKSHOP_NAME,
      materialType: document.getElementById('materialTypeHidden').value === 'true'
    };
  }

  function validateForm(data) {
    const errors = [];

    if (!data.parentName || data.parentName.length < 2) {
      errors.push('Please enter a valid parent name');
    }

    if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      errors.push('Please enter a valid email address');
    }

    if (!data.phone || !/^\d{10}$/.test(data.phone.replace(/\D/g, ''))) {
      errors.push('Please enter a valid 10-digit phone number');
    }

    if (!data.childName || data.childName.length < 2) {
      errors.push('Please enter a valid child name');
    }

    const age = parseInt(data.childAge);
    if (!data.childAge || isNaN(age) || age < 5 || age > 14) {
      errors.push('Child age must be between 5 and 14 years');
    }

    if (!document.getElementById('paymentConfirm').checked) {
      errors.push('Please confirm the payment terms');
    }

    return errors;
  }

  async function registerWorkshop(data) {
    try {
      const response = await axios.post(`${API_BASE}/register`, data);
      return response.data;
    } catch (error) {
      if (error.response) {
        throw error.response.data;
      }
      throw { message: 'Network error. Please check your connection.' };
    }
  }

  async function createPaymentOrder(registrationId) {
    try {
      const response = await axios.post(`${API_BASE}/create-order`, {
        registrationId: registrationId
      });
      return response.data;
    } catch (error) {
      if (error.response) {
        throw error.response.data;
      }
      throw { message: 'Failed to create payment order.' };
    }
  }

  async function verifyPayment(paymentData) {
    try {
      const response = await axios.post(`${API_BASE}/verify-payment`, paymentData);
      return response.data;
    } catch (error) {
      if (error.response) {
        throw error.response.data;
      }
      throw { message: 'Payment verification failed.' };
    }
  }

  function openRazorpay(orderData, registrationId) {
    return new Promise((resolve, reject) => {
      const options = {
        key: orderData.data.key_id,
        amount: orderData.data.amount * 100,
        currency: orderData.data.currency,
        name: 'Lil Sculpr Clay Academy',
        description: 'Strawberry Cottage Workshop',
        image: 'https://www.lilsculpr.com/assets/img/logo.webp',
        order_id: orderData.data.orderId,
        prefill: {
          name: document.getElementById('parentName').value,
          email: document.getElementById('email').value,
          contact: document.getElementById('phone').value
        },
        theme: {
          color: '#9C29B2'
        },
        handler: function(response) {
          resolve({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
            registrationId: registrationId
          });
        },
        modal: {
          ondismiss: function() {
            reject({ message: 'Payment was cancelled by user.' });
          }
        }
      };

      const rzp = new Razorpay(options);
      rzp.open();
    });
  }

  form.addEventListener('submit', async function(e) {
    e.preventDefault();

    const formData = getFormData();
    const errors = validateForm(formData);

    if (errors.length > 0) {
      showStatus('❌ ' + errors.join(' • '), 'error');
      return;
    }

    setLoading(true);
    showStatus('⏳ Registering for workshop...', 'info');

    try {
      const registerResult = await registerWorkshop(formData);
      if (!registerResult.success) throw { message: registerResult.message || 'Registration failed' };

      const registrationId = registerResult.data.registrationId;
      showStatus('✅ Registration created! Creating payment order...', 'info');

      const orderResult = await createPaymentOrder(registrationId);
      if (!orderResult.success) throw { message: orderResult.message || 'Failed to create payment order' };

      showStatus('💳 Opening payment gateway...', 'info');
      const paymentResponse = await openRazorpay(orderResult, registrationId);

      showStatus('✅ Payment received. Confirming with bank...', 'info');
      await verifyPayment({
        razorpay_payment_id: paymentResponse.razorpay_payment_id,
        razorpay_order_id: paymentResponse.razorpay_order_id,
        razorpay_signature: paymentResponse.razorpay_signature,
        registrationId: registrationId,
      });

      // ⚠️ Poll until the Razorpay webhook confirms the payment
      const final = await pollRegistrationStatus(registrationId);

      if (final.status === 'registered' && final.payment_status === 'paid') {
        setLoading(false);
        showSuccessModal();
        form.reset();
        document.getElementById('paymentConfirm').checked = false;
        checkSlotAvailability();
      } else if (final.status === 'timeout') {
        setLoading(false);
        showFailureModal('Payment received. Confirmation is taking longer than expected. Please check your email in a few minutes or contact support.');
      } else {
        setLoading(false);
        showFailureModal(final.message || 'Payment could not be confirmed.');
      }
    } catch (error) {
      console.error('Workshop registration error:', error);
      setLoading(false);
      showFailureModal(error.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  });

  // ── Poll the registration until the webhook confirms the payment ──
  async function pollRegistrationStatus(registrationId, timeoutMs) {
    const t = timeoutMs || 90000; // 90 seconds
    const start = Date.now();
    while (Date.now() - start < t) {
      try {
        const r = await axios.get(API_BASE + '/' + registrationId);
        const d = r.data && r.data.data;
        if (d) {
          if (d.status === 'registered' && d.payment_status === 'paid') return d;
          if (d.status === 'cancelled' || d.payment_status === 'failed') return d;
        }
      } catch (e) { /* transient */ }
      await new Promise(function(res) { setTimeout(res, 2000); });
    }
    return { status: 'timeout' };
  }

  document.getElementById('successModalBtn').addEventListener('click', hideSuccessModal);
  document.getElementById('failureModalBtn').addEventListener('click', hideFailureModal);

  document.getElementById('phone').addEventListener('input', function() {
    this.value = this.value.replace(/\D/g, '').slice(0, 10);
  });

  window.addEventListener('beforeunload', function() {
    if (paymentLoading.classList.contains('active')) {
      setLoading(false);
    }
  });

  console.log('✅ Strawberry Cottage Workshop registration form initialized');
  checkSlotAvailability();
})();
