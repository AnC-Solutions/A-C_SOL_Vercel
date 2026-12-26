(() => {
  const eye = '<path d="M2 12Q6 5 12 5t10 7q-4 7-10 7T2 12Z"/><circle cx="12" cy="12" r="3"/>';
  const crossedEye = '<path d="M3 3l18 18M9 5.5Q10.5 5 12 5q6.5 0 10 7-1 2-3.1 4.1M6 6.5Q3.5 8.4 2 12q4 7 10 7 3 0 5-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2"/>';

  document.querySelectorAll('input[type="password"]').forEach((input, index) => {
    const label = input.closest('label');
    if (!label) return;
    const field = document.createElement('div');
    const control = document.createElement('div');
    const toggle = document.createElement('button');
    const hint = label.querySelector('small');
    field.className = 'password-field';
    control.className = 'password-control';
    input.id ||= 'password-field-' + index;
    label.htmlFor = input.id;
    input.spellcheck = false;
    input.autocapitalize = 'none';
    toggle.type = 'button';
    toggle.className = 'password-toggle';
    toggle.setAttribute('aria-controls', input.id);

    // Keep the button outside the label so each control has its own focus target.
    label.before(field);
    field.append(label, control);
    control.append(input, toggle);
    if (hint) {
      hint.id ||= input.id + '-hint';
      input.setAttribute('aria-describedby', hint.id);
      field.append(hint);
    }

    const name = label.textContent.trim().toLowerCase();
    function setVisible(visible) {
      input.type = visible ? 'text' : 'password';
      const action = (visible ? 'Hide ' : 'Show ') + name;
      toggle.title = action;
      toggle.setAttribute('aria-label', action);
      toggle.classList.toggle('is-visible', visible);
      toggle.innerHTML = '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        (visible ? crossedEye : eye) + '</svg>';
    }
    const hide = () => setVisible(false);
    hide();
    toggle.addEventListener('mousedown', event => {
      if (document.activeElement === input) event.preventDefault();
    });
    toggle.addEventListener('click', () => {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      setVisible(input.type === 'password');
      input.setSelectionRange(start, end);
    });
    input.form?.addEventListener('reset', hide);
    input.form?.addEventListener('submit', hide, true);
    window.addEventListener('pagehide', hide);
    if (input.form?.id === 'employeeForm') {
      // The admin reuses this form when switching between employees.
      new MutationObserver(hide).observe(input.form, { attributeFilter: ['data-edit-id'] });
    }
  });
})();
