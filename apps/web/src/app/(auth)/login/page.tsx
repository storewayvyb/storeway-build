import { redirect } from 'next/navigation';

const VENDOR_HOME = (process.env.NEXT_PUBLIC_VENDOR_HOME ?? '/vendor').replace(/\/+$/, '');

export default function LoginPage() {
  redirect(`${VENDOR_HOME}/login`);
}
