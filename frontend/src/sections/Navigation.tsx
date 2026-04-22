import { useState, useEffect } from 'react';
import { Menu, X, ShoppingBag, Search, User, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiGet } from '@/lib/api';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type UserRole = 'landing' | 'student' | 'vendor' | 'rider' | 'admin';
type AccountRole = 'student' | 'vendor' | 'rider' | 'admin';

interface NavigationProps {
  isScrolled: boolean;
  userRole: UserRole;
  hasSession: boolean;
  sessionRole: AccountRole | null;
  onRoleChange: (role: UserRole) => void;
  onLogout: () => void;
  onOpenStudentCart: () => void;
}

const Navigation = ({
  isScrolled,
  userRole,
  hasSession,
  sessionRole,
  onRoleChange,
  onLogout,
  onOpenStudentCart,
}: NavigationProps) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [logoAnimated, setLogoAnimated] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    setLogoAnimated(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadCartCount = async () => {
      if (userRole !== 'landing' || !hasSession || sessionRole !== 'student') {
        setCartCount(0);
        return;
      }

      try {
        const res = await apiGet<{ items: Array<{ quantity: number }> }>('/api/cart');
        if (cancelled) return;

        const total = (res.items ?? []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        setCartCount(total);
      } catch {
        if (!cancelled) {
          setCartCount(0);
        }
      }
    };

    loadCartCount();

    return () => {
      cancelled = true;
    };
  }, [userRole, hasSession, sessionRole]);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setIsMobileMenuOpen(false);
  };

  const handleLandingNavClick = (sectionId: string) => {
    // Favourites/Profile are student portal actions on landing.
    if (sectionId === 'favourites' || sectionId === 'profile') {
      if (hasSession && sessionRole) {
        onRoleChange(sessionRole);
      } else {
        onRoleChange('student');
      }
      setIsMobileMenuOpen(false);
      return;
    }

    scrollToSection(sectionId);
  };

  const navLinks = [
    { label: 'Home', id: 'hero' },
    { label: 'Favourites', id: 'favourites' },
    { label: 'Profile', id: 'profile' },
    { label: 'About Us', id: 'about' },
    { label: 'Vendors', id: 'vendors' },
    { label: 'Contact', id: 'contact' },
  ];

  if (userRole !== 'landing') {
    return (
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? 'glass border-b border-gray-200' : 'bg-transparent'
      }`}>
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
          <div className="flex items-center justify-between h-16 lg:h-20 gap-3">
            {/* Logo */}
            <button 
              onClick={() => onRoleChange('landing')}
              className="flex items-center space-x-2"
            >
              <span className="font-display text-2xl lg:text-3xl font-bold text-zetu-orange">
                ZETU
              </span>
            </button>

            {/* Role Indicator */}
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <span className="hidden sm:inline text-sm font-medium capitalize text-gray-600 truncate max-w-[9rem] md:max-w-none">
                {userRole} Portal
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRoleChange('landing')}
                className="border-zetu-orange text-zetu-orange hover:bg-zetu-orange hover:text-white px-3 sm:px-4 whitespace-nowrap"
              >
                Back to Home
              </Button>
            </div>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
      isScrolled 
        ? 'glass border-b border-gray-200/50 shadow-sm' 
        : 'bg-transparent'
    }`}>
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
        <div className="flex items-center justify-between h-16 lg:h-20">
          {/* Logo */}
          <button 
            onClick={() => scrollToSection('hero')}
            className="flex items-center space-x-1 overflow-hidden"
          >
            {'ZETU'.split('').map((letter, index) => (
              <span
                key={index}
                className={`font-display text-2xl lg:text-3xl font-bold text-zetu-orange inline-block transition-transform duration-700 ${
                  logoAnimated 
                    ? 'translate-y-0 opacity-100' 
                    : 'translate-y-full opacity-0'
                }`}
              >
                {letter}
              </span>
            ))}
          </button>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center space-x-8">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => handleLandingNavClick(link.id)}
                className="relative text-sm font-medium text-gray-700 hover:text-zetu-orange transition-colors duration-300 group"
              >
                {link.label}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-zetu-orange transition-all duration-300 group-hover:w-full" />
              </button>
            ))}
          </div>

          {/* Desktop Actions */}
          <div className="hidden lg:flex items-center space-x-4">
            <button aria-label="Search" className="p-2 text-gray-600 hover:text-zetu-orange transition-colors">
              <Search className="w-5 h-5" />
            </button>
            
            <button
              aria-label="View cart"
              className="p-2 text-gray-600 hover:text-zetu-orange transition-colors relative"
              onClick={onOpenStudentCart}
            >
              <ShoppingBag className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-zetu-orange text-white text-xs rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            </button>

            {hasSession && sessionRole ? (
              <>
                <Button
                  className="bg-zetu-orange hover:bg-zetu-orange/90 text-white font-medium"
                  onClick={() => onRoleChange(sessionRole)}
                >
                  <User className="w-4 h-4 mr-2" />
                  My Dashboard
                </Button>
                <Button
                  variant="outline"
                  className="border-red-300 text-red-600 hover:bg-red-50"
                  onClick={onLogout}
                >
                  Logout
                </Button>
              </>
            ) : (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      className="bg-zetu-orange hover:bg-zetu-orange/90 text-white font-medium"
                    >
                      <User className="w-4 h-4 mr-2" />
                      Sign In
                      <ChevronDown className="w-4 h-4 ml-2" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => onRoleChange('student')}>
                      <User className="w-4 h-4 mr-2" />
                      Student Login
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onRoleChange('vendor')}>
                      <ShoppingBag className="w-4 h-4 mr-2" />
                      Vendor Portal
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onRoleChange('rider')}>
                      <User className="w-4 h-4 mr-2" />
                      Rider App
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onRoleChange('admin')}>
                      <User className="w-4 h-4 mr-2" />
                      Admin Dashboard
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button 
                  variant="outline"
                  className="border-zetu-orange text-zetu-orange hover:bg-zetu-orange hover:text-white"
                  onClick={() => onRoleChange('rider')}
                >
                  Become a Rider
                </Button>
              </>
            )}
          </div>

          <div className="lg:hidden flex items-center gap-2">
            <button
              aria-label="View cart"
              className="p-2 text-gray-600 relative"
              onClick={onOpenStudentCart}
            >
              <ShoppingBag className="w-6 h-6" />
              <span className="absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] px-1 bg-zetu-orange text-white text-[10px] rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            </button>

            {/* Mobile Menu Button */}
            <button
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="p-2 text-gray-600"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-full left-0 right-0 glass border-b border-gray-200 animate-slide-up max-h-[calc(100dvh-4rem)] overflow-y-auto">
            <div className="px-4 py-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] space-y-4">
              {navLinks.map((link) => (
                <button
                  key={link.id}
                  onClick={() => handleLandingNavClick(link.id)}
                  className="block w-full text-left text-lg font-medium text-gray-700 hover:text-zetu-orange transition-colors py-2"
                >
                  {link.label}
                </button>
              ))}
              <div className="pt-4 border-t border-gray-200 space-y-3">
                {hasSession && sessionRole ? (
                  <>
                    <Button
                      className="w-full bg-zetu-orange hover:bg-zetu-orange/90 text-white"
                      onClick={() => {
                        onRoleChange(sessionRole);
                        setIsMobileMenuOpen(false);
                      }}
                    >
                      <User className="w-4 h-4 mr-2" />
                      My Dashboard
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full border-red-300 text-red-600 hover:bg-red-50"
                      onClick={() => {
                        onLogout();
                        setIsMobileMenuOpen(false);
                      }}
                    >
                      Logout
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      className="w-full bg-zetu-orange hover:bg-zetu-orange/90 text-white"
                      onClick={() => onRoleChange('student')}
                    >
                      <User className="w-4 h-4 mr-2" />
                      Student Login
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full border-zetu-orange text-zetu-orange hover:bg-zetu-orange hover:text-white"
                      onClick={() => onRoleChange('vendor')}
                    >
                      <ShoppingBag className="w-4 h-4 mr-2" />
                      Vendor Portal
                    </Button>
                    <Button 
                      variant="outline"
                      className="w-full border-zetu-orange text-zetu-orange hover:bg-zetu-orange hover:text-white"
                      onClick={() => onRoleChange('rider')}
                    >
                      Become a Rider
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full border-zetu-orange text-zetu-orange hover:bg-zetu-orange hover:text-white"
                      onClick={() => onRoleChange('admin')}
                    >
                      Admin Dashboard
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navigation;
