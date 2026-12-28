import { useAuth } from '@/hooks/use-auth';
import { LandingPage } from '@/pages/landing';
import { StudentHome } from '@/pages/student/student-home';

export function HomePage() {
  const { user, isPending } = useAuth();
  return user ? <StudentHome user={user} /> : <LandingPage signedOut={!isPending} />;
}
