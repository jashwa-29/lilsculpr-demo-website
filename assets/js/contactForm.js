(function ($) {
  "use strict";

  $(document).ready(function() {
    const invalidCls = 'is-invalid';

    // Initialize EmailJS
    if (typeof emailjs !== 'undefined') {
      emailjs.init("URBQj-2FY8XO7TEQg");
    } else {
      console.error('EmailJS not loaded');
    }

    function validateForm($form) {
      let valid = true;
      const $formMessages = $form.find('.form-messages').length ? $form.find('.form-messages') : $('.form-messages');
      $formMessages.text('').removeClass('error success');

      // Find required inputs present in this form
      const $fields = $form.find('[name="name"], [name="parent_name"], [name="email"], [name="number"], [name="age"], [name="child_age"], [name="message"]');

      $fields.each(function () {
        const field = $(this);
        if (field.prop('required') || field.attr('name') === 'message') {
          if (!field.val() || !field.val().trim()) {
            field.addClass(invalidCls);
            valid = false;
          } else {
            field.removeClass(invalidCls);
          }
        }
      });

      if (!valid) {
        $formMessages.addClass('error').text("⚠️ Please fill in all required fields.");
        return false;
      }

      // Email validation
      const $email = $form.find('[name="email"]');
      if ($email.length) {
        const emailVal = $email.val().trim();
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(emailVal)) {
          $email.addClass(invalidCls);
          $formMessages.addClass('error').text("⚠️ Please enter a valid email address.");
          return false;
        }
      }

      // Phone validation (Indian format)
      const $phone = $form.find('[name="number"]');
      if ($phone.length) {
        const phoneVal = $phone.val().trim().replace(/\s+/g, '');
        const phonePattern = /^[6-9]\d{9}$/;
        if (!phonePattern.test(phoneVal)) {
          $phone.addClass(invalidCls);
          $formMessages.addClass('error').text("⚠️ Please enter a valid 10-digit Indian phone number starting with 6-9.");
          return false;
        }
      }

      return true;
    }

    function sendContactForm($form) {
      if (!validateForm($form)) {
        return;
      }

      const $formMessages = $form.find('.form-messages').length ? $form.find('.form-messages') : $('.form-messages');
      const $button = $form.find('button[type="submit"]');
      const originalButtonHtml = $button.html();

      $formMessages.removeClass('error success').text('⏳ Sending your message...');
      $button.prop('disabled', true).text('Sending...');

      // Extract form values safely
      const nameVal = $form.find('[name="name"]').length ? $form.find('[name="name"]').val().trim() : ($form.find('[name="parent_name"]').length ? $form.find('[name="parent_name"]').val().trim() : '');
      const emailVal = $form.find('[name="email"]').length ? $form.find('[name="email"]').val().trim() : '';
      const phoneVal = $form.find('[name="number"]').length ? $form.find('[name="number"]').val().trim().replace(/\s+/g, '') : '';
      const ageVal = $form.find('[name="age"]').length ? $form.find('[name="age"]').val().trim() : ($form.find('[name="child_age"]').length ? $form.find('[name="child_age"]').val().trim() : '');
      const classTypeVal = $form.find('[name="class_type"]').length ? $form.find('[name="class_type"]').val() : ($form.find('[name="batch"]').length ? $form.find('[name="batch"]').val() : 'General Enquiry');
      const messageVal = $form.find('[name="message"]').length ? $form.find('[name="message"]').val().trim() : '';

      const templateParams = {
        name: nameVal,
        email: emailVal,
        number: phoneVal,
        age: ageVal,
        class_type: classTypeVal,
        message: messageVal
      };

      emailjs.send("service_gyorn2l", "template_nuqzlp6", templateParams)
        .then((response) => {
          $formMessages.addClass('success').text("✅ Your message has been sent successfully! We'll get back to you soon.");
          $form[0].reset();
          $form.find('.' + invalidCls).removeClass(invalidCls);

          setTimeout(() => {
            $button.prop('disabled', false).html(originalButtonHtml);
          }, 3000);
        })
        .catch((error) => {
          console.error('EmailJS Error:', error);
          $formMessages.addClass('error').text("❌ Failed to send message. Please try again later or contact us directly.");
          $button.prop('disabled', false).html(originalButtonHtml);
        });
    }

    // Real-time validation clear on typing
    $(document).on('input change', '.ajax-contact input, .ajax-contact textarea, .ajax-contact select', function() {
      const field = $(this);
      if (field.val() && field.val().trim()) {
        field.removeClass(invalidCls);
      }
    });

    // Delegate submit event to dynamically target any .ajax-contact form
    $(document).on('submit', '.ajax-contact', function(e) {
      e.preventDefault();
      sendContactForm($(this));
    });
  });

})(jQuery);