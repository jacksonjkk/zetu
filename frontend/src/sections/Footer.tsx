import { Facebook, Twitter, Instagram, Linkedin, ArrowUp, Heart } from 'lucide-react';

const Footer = () => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const footerLinks = {
    company: [
      { label: 'About Us', href: '#about' },
      { label: 'Careers', href: '#' },
      { label: 'Press', href: '#' },
      { label: 'Blog', href: '#' },
    ],
    support: [
      { label: 'Help Center', href: '#' },
      { label: 'Safety', href: '#' },
      { label: 'Terms of Service', href: '#' },
      { label: 'Privacy Policy', href: '#' },
    ],
    partners: [
      { label: 'Become a Vendor', href: '#' },
      { label: 'Become a Rider', href: '#' },
      { label: 'Partner Portal', href: '#' },
      { label: 'API Documentation', href: '#' },
    ],
  };

  const socialLinks = [
    { icon: Facebook, href: '#', label: 'Facebook' },
    { icon: Twitter, href: '#', label: 'Twitter' },
    { icon: Instagram, href: '#', label: 'Instagram' },
    { icon: Linkedin, href: '#', label: 'LinkedIn' },
  ];

  return (
    <footer className="relative bg-zetu-black text-white overflow-hidden">
      {/* Large ZETU Watermark */}
      <div className="absolute bottom-0 left-0 right-0 overflow-hidden pointer-events-none">
        <span className="font-display text-[30vw] font-bold text-white/[0.02] whitespace-nowrap block translate-y-1/3">
          ZETU
        </span>
      </div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-16 lg:py-24">
        <div className="max-w-7xl mx-auto">
          {/* Main Footer Content */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6 lg:gap-12 mb-16">
            {/* Brand Column */}
            <div className="col-span-2 md:col-span-4 lg:col-span-1">
              <div className="mb-6">
                <span className="font-display text-3xl font-bold text-zetu-orange">
                  ZETU
                </span>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed mb-6 max-w-xs">
                Delivered to your door. Connecting campus communities with the best 
                local vendors across Uganda.
              </p>
              
              {/* Social Links */}
              <div className="flex space-x-3">
                {socialLinks.map((social, index) => {
                  const Icon = social.icon;
                  return (
                    <a
                      key={index}
                      href={social.href}
                      aria-label={social.label}
                      className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-zetu-orange transition-all duration-300 hover:rotate-[360deg]"
                    >
                      <Icon className="w-5 h-5" />
                    </a>
                  );
                })}
              </div>
            </div>

            {/* Company Links */}
            <div>
              <h4 className="font-display font-semibold text-lg mb-4">Company</h4>
              <ul className="space-y-3">
                {footerLinks.company.map((link, index) => (
                  <li key={index}>
                    <a
                      href={link.href}
                      className="text-gray-400 hover:text-zetu-orange transition-all duration-300 hover:translate-x-2 inline-block text-sm"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Support Links */}
            <div>
              <h4 className="font-display font-semibold text-lg mb-4">Support</h4>
              <ul className="space-y-3">
                {footerLinks.support.map((link, index) => (
                  <li key={index}>
                    <a
                      href={link.href}
                      className="text-gray-400 hover:text-zetu-orange transition-all duration-300 hover:translate-x-2 inline-block text-sm"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Partners Links */}
            <div>
              <h4 className="font-display font-semibold text-lg mb-4">Partners</h4>
              <ul className="space-y-3">
                {footerLinks.partners.map((link, index) => (
                  <li key={index}>
                    <a
                      href={link.href}
                      className="text-gray-400 hover:text-zetu-orange transition-all duration-300 hover:translate-x-2 inline-block text-sm"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Newsletter */}
          <div className="border-t border-white/10 pt-8 mb-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <h4 className="font-display font-semibold text-lg mb-1">
                  Stay in the loop
                </h4>
                <p className="text-gray-400 text-sm">
                  Subscribe to get updates on new vendors and exclusive offers.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row w-full md:w-auto gap-2 sm:gap-0">
                <input
                  type="email"
                  placeholder="Enter your email"
                  className="flex-1 md:w-64 px-4 py-3 bg-white/10 rounded-xl sm:rounded-l-xl sm:rounded-r-none text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-zetu-orange text-sm"
                />
                <button className="px-6 py-3 bg-zetu-orange hover:bg-zetu-orange/90 rounded-xl sm:rounded-l-none sm:rounded-r-xl font-medium transition-colors text-sm">
                  Subscribe
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-white/10 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-gray-400 text-sm flex items-center">
              (c) 2025 Zetu. Made with 
              <Heart className="w-4 h-4 mx-1 text-zetu-orange fill-zetu-orange" /> 
              in Kampala, Uganda
            </p>
            
            <div className="flex items-center space-x-2 text-gray-500 text-sm">
              <span>Available in:</span>
              <span className="text-white">Uganda</span>
            </div>

            {/* Back to Top */}
            <button
              onClick={scrollToTop}
              className="w-10 h-10 bg-zetu-orange rounded-full flex items-center justify-center hover:bg-zetu-orange/80 transition-colors"
              aria-label="Back to top"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
