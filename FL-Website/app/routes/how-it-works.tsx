import { Navigate } from 'react-router';

// Preserve old links while the journey lives on the homepage.
export default function HowItWorksRedirect() {
  return <Navigate to="/#discover" replace />;
}
