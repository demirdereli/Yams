// Small helpers for the pages, written with the plain DOM API.

// 1. Ask before dangerous actions: <form data-confirm="Delete this?">
document.querySelectorAll('form[data-confirm]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    if (!window.confirm(form.dataset.confirm)) event.preventDefault();
  });
});

// 2. Limit a group of checkboxes: <div data-max-checked="5"> ... <span data-checked-count>
document.querySelectorAll('[data-max-checked]').forEach((group) => {
  const maxChecked = Number(group.dataset.maxChecked);
  const checkboxes = [...group.querySelectorAll('input[type="checkbox"]')];
  const counter = group.querySelector('[data-checked-count]');

  function refresh() {
    const checkedCount = checkboxes.filter((checkbox) => checkbox.checked).length;
    if (counter) counter.textContent = `${checkedCount} of ${maxChecked} selected`;
    checkboxes.forEach((checkbox) => {
      checkbox.disabled = !checkbox.checked && checkedCount >= maxChecked;
    });
  }
  checkboxes.forEach((checkbox) => checkbox.addEventListener('change', refresh));
  refresh();
});

// 3. Show the browser validation messages in Bootstrap style.
document.querySelectorAll('form[novalidate]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    if (!form.checkValidity()) {
      event.preventDefault();
      form.classList.add('was-validated');
      form.querySelector(':invalid')?.focus();
    }
  });
});

// 4. Check that the two password fields are the same while typing.
document.querySelectorAll('input[name="passwordConfirm"]').forEach((confirmInput) => {
  const passwordInput = confirmInput.form.querySelector('input[name="password"]');
  const check = () => confirmInput.setCustomValidity(
    confirmInput.value === passwordInput.value ? '' : 'The two passwords are not the same.');
  passwordInput.addEventListener('input', check);
  confirmInput.addEventListener('input', check);
});
