import { Suspense } from 'react';
import LoginForm from './LoginForm';

export const metadata = { title: 'Login - HUB MD.IA' };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
