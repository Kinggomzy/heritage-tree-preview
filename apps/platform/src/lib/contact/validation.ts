export type ContactValues = { name: string; email: string; subject: string; message: string };
export type ContactErrors = Partial<Record<keyof ContactValues, string>>;
export function validateContact(values: ContactValues): ContactErrors {
  const errors: ContactErrors = {};
  if (!values.name.trim() || values.name.length > 120)
    errors.name = 'Enter your name using up to 120 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email) || values.email.length > 254)
    errors.email = 'Enter a valid email address.';
  if (!values.subject.trim() || values.subject.length > 180)
    errors.subject = 'Enter a subject using up to 180 characters.';
  if (values.message.trim().length < 10 || values.message.length > 5000)
    errors.message = 'Write a message between 10 and 5,000 characters.';
  return errors;
}
