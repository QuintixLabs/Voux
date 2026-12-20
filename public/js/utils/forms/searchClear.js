/*
  public/js/utils/forms/searchClear.js

  The x in a search field. It shows up once something is typed.
*/

function attachSearchClear(input) {
  const button = input?.parentElement.querySelector('button');
  if (!button) return;
  const update = () => button.classList.toggle('hidden', !input.value);
  input.addEventListener('input', update);
  button.addEventListener('click', () => {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });
  // the browser can fill it in again after going back
  update();
}

export { attachSearchClear };
