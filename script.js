// Année du pied de page
document.getElementById('annee').textContent = new Date().getFullYear();

// Met en avant la catégorie affichée
const liens = document.querySelectorAll('nav a');
const observateur = new IntersectionObserver(entrees => {
  entrees.filter(e => e.isIntersecting).forEach(e => {
    liens.forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + e.target.id));
  });
}, { rootMargin: '-40% 0px -55% 0px' });
document.querySelectorAll('main section').forEach(s => observateur.observe(s));
