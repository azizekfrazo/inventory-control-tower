export function initSidebarLock() {
  const sidebar = document.querySelector('.sidebar');
  const lockBtn = document.getElementById('sidebarLockBtn');
  if (!sidebar || !lockBtn) return;

  let isLocked = localStorage.getItem('sidebarLocked') === 'true';

  function applyLockState() {
    if (isLocked) {
      sidebar.classList.add('locked-open');
      lockBtn.classList.add('locked');
      lockBtn.querySelector('.lock-icon-unlocked').style.display = 'none';
      lockBtn.querySelector('.lock-icon-locked').style.display = 'block';
      lockBtn.title = 'Unlock sidebar';
    } else {
      sidebar.classList.remove('locked-open');
      lockBtn.classList.remove('locked');
      lockBtn.querySelector('.lock-icon-unlocked').style.display = 'block';
      lockBtn.querySelector('.lock-icon-locked').style.display = 'none';
      lockBtn.title = 'Lock sidebar open';
    }
  }

  lockBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    isLocked = !isLocked;
    localStorage.setItem('sidebarLocked', isLocked);
    applyLockState();
  });

  sidebar.addEventListener('mouseleave', () => {
    if (isLocked) sidebar.classList.add('locked-open');
  });

  applyLockState();
}
