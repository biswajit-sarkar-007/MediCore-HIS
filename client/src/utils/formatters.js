export function formatIstDateTime(iso) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function formatIstDate(iso) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
  }).format(new Date(iso));
}

export function calculateAge(dob) {
  if (!dob) return '—';
  const birth = new Date(dob);
  const diff = Date.now() - birth.getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

export function formatBloodGroup(bg) {
  if (!bg || bg === 'UNKNOWN') return 'Unknown';
  return bg.replace('_POS', '+').replace('_NEG', '-');
}

export function getDefaultRouteForRole(role) {
  switch (role) {
    case 'ADMIN':
      return '/dashboard';
    case 'DOCTOR':
      return '/appointments';
    case 'RECEPTIONIST':
      return '/appointments';
    case 'LAB_TECH':
      return '/laboratory';
    default:
      return '/login';
  }
}
