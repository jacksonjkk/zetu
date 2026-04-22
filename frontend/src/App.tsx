import { useState, useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './App.css';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { apiGet, apiPost, clearSessionToken, getSessionToken, setSessionToken } from './lib/api';
import { toast } from 'sonner';

// Sections
import Navigation from './sections/Navigation';
import Hero from './sections/Hero';
import About from './sections/About';
import HowItWorks from './sections/HowItWorks';
import Vendors from './sections/Vendors';
import Contact from './sections/Contact';
import Footer from './sections/Footer';

// Role Interfaces
import StudentInterface from './sections/StudentInterface';
import VendorInterface from './sections/VendorInterface';
import RiderInterface from './sections/RiderInterface';
import AdminDashboard from './sections/AdminDashboard';

gsap.registerPlugin(ScrollTrigger);

type UserRole = 'landing' | 'student' | 'vendor' | 'rider' | 'admin';
type AccountRole = 'student' | 'vendor' | 'rider' | 'admin';

const PHONE_REGEX = /^\+?[0-9()\-\s]{7,30}$/;
const RIDER_VEHICLE_OPTIONS = ['Motorcycle', 'Bicycle', 'Car', 'Van', 'Scooter'] as const;

function App() {
  const [userRole, setUserRole] = useState<UserRole>('landing');
  const [isScrolled, setIsScrolled] = useState(false);
  const [sessionRole, setSessionRole] = useState<AccountRole | null>(null);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [openStudentCartOnLoad, setOpenStudentCartOnLoad] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    // Refresh ScrollTrigger when role changes
    ScrollTrigger.refresh();
  }, [userRole]);

  useEffect(() => {
    const bootstrap = async () => {
      const token = getSessionToken();
      if (!token) {
        setIsSessionReady(true);
        return;
      }

      try {
        const res = await apiGet<{ user: { role: AccountRole } }>('/api/auth/session');
        setSessionRole(res.user.role);
        setUserRole(res.user.role);
      } catch {
        clearSessionToken();
        setSessionRole(null);
      } finally {
        setIsSessionReady(true);
      }
    };

    bootstrap();
  }, []);

  const hasSession = Boolean(getSessionToken()) && sessionRole !== null;

  const handleLogout = () => {
    clearSessionToken();
    setSessionRole(null);
    setUserRole('landing');
    toast.success('Logged out successfully.');
  };

  const handleRoleChange = (nextRole: UserRole) => {
    if (hasSession && nextRole !== 'landing' && sessionRole && nextRole !== sessionRole) {
      toast.error(`Access denied. Your account role is ${sessionRole}.`);
      setUserRole(sessionRole);
      return;
    }

    setUserRole(nextRole);
  };

  const handleOpenStudentCart = () => {
    if (hasSession && sessionRole === 'student') {
      setOpenStudentCartOnLoad(true);
      setUserRole('student');
      return;
    }

    setUserRole('student');
  };

  useEffect(() => {
    if (hasSession && sessionRole && userRole !== 'landing' && userRole !== sessionRole) {
      setUserRole(sessionRole);
    }
  }, [hasSession, sessionRole, userRole]);

  const handleLogin = async () => {
    setIsAuthLoading(true);
    try {
      const res = await apiPost<{
        accessToken: string;
        user: { role: AccountRole };
      }>('/api/auth/login', {
        email,
        password,
      });

      setSessionToken(res.accessToken);
      setSessionRole(res.user.role);
      setUserRole(res.user.role);

      if (userRole !== 'landing' && userRole !== res.user.role) {
        toast.info(`Signed in as ${res.user.role}. Switched dashboard to match your account role.`);
      } else {
        toast.success('Signed in successfully.');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sign in failed');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!profileName) {
      const label = userRole === 'vendor' ? 'business name' : userRole === 'rider' ? 'display name' : 'full name';
      toast.error(`Please enter your ${label}`);
      return;
    }

    const trimmedPhone = phone.trim();
    if (!trimmedPhone) {
      toast.error('Please enter your phone number');
      return;
    }

    if (!PHONE_REGEX.test(trimmedPhone)) {
      toast.error('Enter a valid phone number (digits, spaces, +, (), - allowed).');
      return;
    }

    const role: AccountRole = userRole === 'landing' ? 'student' : userRole;
    const trimmedName = profileName.trim();

    const registerPayload: {
      email: string;
      password: string;
      role: AccountRole;
      phone: string;
      fullName?: string;
      businessName?: string;
      displayName?: string;
      address?: string;
      vehicleType?: string;
    } = {
      email,
      password,
      role,
      phone: trimmedPhone,
    };

    if (role === 'vendor') {
      registerPayload.businessName = trimmedName;
      registerPayload.fullName = trimmedName;
      if (businessAddress.trim()) {
        registerPayload.address = businessAddress.trim();
      }
    } else if (role === 'rider') {
      registerPayload.displayName = trimmedName;
      registerPayload.fullName = trimmedName;
      if (vehicleType.trim()) {
        registerPayload.vehicleType = vehicleType.trim();
      }
    } else {
      registerPayload.fullName = trimmedName;
    }

    setIsAuthLoading(true);
    try {
      const res = await apiPost<{
        accessToken: string;
        user: { role: AccountRole };
      }>('/api/auth/register', registerPayload);

      setSessionToken(res.accessToken);
      setSessionRole(res.user.role);
      setUserRole(res.user.role);

      if (userRole !== 'landing' && userRole !== res.user.role) {
        toast.info(`Signed in as ${res.user.role}. Switched dashboard to match your account role.`);
      } else {
        toast.success('Account created successfully.');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Registration failed');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const renderAuthRequired = () => (
    <div className="min-h-screen flex items-center justify-center px-4 py-28 bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{isSignUp ? 'Create an account' : 'Sign in to continue'}</CardTitle>
          <p className="text-sm text-gray-500">
            {isSignUp ? `Register as a ${userRole} to get started.` : 'Use your Supabase account credentials for a role-enabled session.'}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center rounded-full border border-zetu-orange/30 bg-zetu-orange/10 px-3 py-1 text-xs font-medium text-zetu-orange capitalize">
              Selected portal: {userRole === 'landing' ? 'student' : userRole}
            </span>
            {sessionRole && (
              <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 capitalize">
                Account role: {sessionRole}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isSignUp && (
            <Input
              type="text"
              placeholder={userRole === 'vendor' ? 'Business Name' : userRole === 'rider' ? 'Display Name' : 'Full Name'}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
            />
          )}
          <Input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {isSignUp && (
            <Input
              type="tel"
              placeholder="Phone Number"
              value={phone}
              inputMode="tel"
              autoComplete="tel"
              pattern="^\\+?[0-9()\\-\\s]{7,30}$"
              onChange={(e) => setPhone(e.target.value)}
            />
          )}
          {isSignUp && userRole === 'vendor' && (
            <Input
              type="text"
              placeholder="Business Address (optional)"
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
            />
          )}
          {isSignUp && userRole === 'rider' && (
            <Select
              value={vehicleType}
              onValueChange={setVehicleType}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Vehicle Type (optional)" />
              </SelectTrigger>
              <SelectContent>
                {RIDER_VEHICLE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex flex-col gap-3">
            <Button 
              onClick={isSignUp ? handleRegister : handleLogin} 
              disabled={isAuthLoading || !email || !password || (isSignUp && (!profileName.trim() || !phone.trim()))} 
              className="bg-zetu-orange w-full"
            >
              {isAuthLoading ? (isSignUp ? 'Creating account...' : 'Signing in...') : (isSignUp ? 'Sign up' : 'Sign in')}
            </Button>
            <div className="text-center text-sm text-gray-600 mt-2">
              <span className="cursor-pointer hover:underline" onClick={() => setIsSignUp(!isSignUp)}>
                {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
              </span>
            </div>
            <Button variant="outline" onClick={() => { setUserRole('landing'); setIsSignUp(false); }} className="w-full mt-2">Back to Home</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderContent = () => {
    if (!isSessionReady) {
      return <div className="min-h-screen flex items-center justify-center text-gray-500">Loading session...</div>;
    }

    if (userRole !== 'landing' && !hasSession) {
      return renderAuthRequired();
    }

    if (hasSession && sessionRole && userRole !== 'landing' && userRole !== sessionRole) {
      return (
        <div className="min-h-screen flex items-center justify-center px-4 py-28 bg-gray-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Access denied</CardTitle>
              <p className="text-sm text-gray-500">
                This account is signed in as {sessionRole}. Switch to your assigned dashboard.
              </p>
            </CardHeader>
            <CardContent>
              <Button className="bg-zetu-orange w-full" onClick={() => setUserRole(sessionRole)}>
                Go to {sessionRole} dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    switch (userRole) {
      case 'student':
        return (
          <StudentInterface
            onBack={handleLogout}
            openCartOnLoad={openStudentCartOnLoad}
            onCartOpened={() => setOpenStudentCartOnLoad(false)}
          />
        );
      case 'vendor':
        return <VendorInterface onBack={handleLogout} />;
      case 'rider':
        return <RiderInterface onBack={handleLogout} />;
      case 'admin':
        return <AdminDashboard onBack={handleLogout} />;
      default:
        return (
          <>
            <Hero onRoleSelect={handleRoleChange} />
            <About />
            <HowItWorks />
            <Vendors />
            <Contact />
            <Footer />
          </>
        );
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Navigation 
        isScrolled={isScrolled} 
        userRole={userRole} 
        hasSession={hasSession}
        sessionRole={sessionRole}
        onRoleChange={handleRoleChange} 
        onLogout={handleLogout}
        onOpenStudentCart={handleOpenStudentCart}
      />
      <main>
        {renderContent()}
      </main>
    </div>
  );
}

export default App;
