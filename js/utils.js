// js/utils.js

export function showMessage(elementId, text, isError = true) {
  const el = document.getElementById(elementId);
  if (!el) return;
  
  el.textContent = text;
  el.style.color = isError ? 'red' : 'green';
  el.style.display = text ? 'block' : 'none';
}

export function clearForm(formId) {
  const form = document.getElementById(formId);
  if (form) form.reset();
}
