// The only script of the page: the Copy button.
for (const b of document.querySelectorAll('[data-copy]')) b.addEventListener('click', async () => {
  const say = b.textContent;
  try { await navigator.clipboard.writeText(b.previousElementSibling.textContent); b.textContent = b.dataset.copy; }
  catch { getSelection().selectAllChildren(b.previousElementSibling); }
  setTimeout(() => { b.textContent = say; }, 2000);
});
