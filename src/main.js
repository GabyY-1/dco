document.querySelectorAll(".current-year").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});
