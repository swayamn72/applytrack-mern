// Client-side checks mirror the server's rules so users get instant feedback.
// The server still validates everything; this is only for UX.

const isValidUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

export function validateApplication(values) {
  const errors = {};
  if (!values.company.trim()) errors.company = 'Company is required';
  else if (values.company.length > 100) errors.company = 'Company must be at most 100 characters';
  if (!values.role.trim()) errors.role = 'Role is required';
  else if (values.role.length > 100) errors.role = 'Role must be at most 100 characters';
  if (values.jobUrl && !isValidUrl(values.jobUrl.trim())) errors.jobUrl = 'Enter a full URL, e.g. https://…';
  if (values.notes.length > 2000) errors.notes = 'Notes must be at most 2000 characters';
  if (values.appliedDate && values.followUpDate && values.followUpDate < values.appliedDate) {
    errors.followUpDate = 'Follow-up should be after the applied date';
  }
  return errors;
}

export function validateAuth(values, { isRegister }) {
  const errors = {};
  if (isRegister && !values.name.trim()) errors.name = 'Name is required';
  if (!/^\S+@\S+\.\S+$/.test(values.email)) errors.email = 'Enter a valid email';
  if (isRegister ? values.password.length < 8 : !values.password) {
    errors.password = isRegister ? 'Password must be at least 8 characters' : 'Password is required';
  }
  return errors;
}
