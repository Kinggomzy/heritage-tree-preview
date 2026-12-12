import { connection } from 'next/server';
import { RegistrationForm } from '@/components/RegistrationForm';
import { getRegistrationState } from '@/lib/auth/registration';

export default async function RegisterPage() {
  await connection();
  return <RegistrationForm registrationState={await getRegistrationState()} />;
}
