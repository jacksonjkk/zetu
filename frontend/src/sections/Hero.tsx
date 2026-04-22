import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ArrowRight, Play, Zap, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';

type UserRole = 'landing' | 'student' | 'vendor' | 'rider' | 'admin';

interface HeroProps {
  onRoleSelect: (role: UserRole) => void;
}

const Hero = ({ onRoleSelect }: HeroProps) => {
  const heroRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const subheadRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const particlesRef = useRef<HTMLDivElement>(null);
  const [isCompactClip, setIsCompactClip] = useState(false);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Headline animation
      gsap.fromTo(
        headlineRef.current,
        { y: 100, opacity: 0, skewY: 10 },
        { y: 0, opacity: 1, skewY: 0, duration: 1.2, ease: 'power3.out', delay: 0.2 }
      );

      // Subhead animation
      gsap.fromTo(
        subheadRef.current,
        { y: 50, opacity: 0 },
        { y: 0, opacity: 1, duration: 1, ease: 'power3.out', delay: 0.5 }
      );

      // CTA animation
      gsap.fromTo(
        ctaRef.current,
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', delay: 0.8 }
      );

      // Image animation
      gsap.fromTo(
        imageRef.current,
        { x: 100, opacity: 0, scale: 0.8 },
        { x: 0, opacity: 1, scale: 1, duration: 1.4, ease: 'power3.out', delay: 0 }
      );

      // Particles fade in
      gsap.fromTo(
        particlesRef.current,
        { opacity: 0 },
        { opacity: 0.6, duration: 2, ease: 'power2.out', delay: 0.5 }
      );
    }, heroRef);

    return () => ctx.revert();
  }, []);

  // Mouse parallax effect for image
  useEffect(() => {
    const updateClip = () => setIsCompactClip(window.innerWidth < 1024);
    updateClip();
    window.addEventListener('resize', updateClip);

    if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 1024) {
      return () => window.removeEventListener('resize', updateClip);
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (!imageRef.current) return;
      const { clientX, clientY } = e;
      const { innerWidth, innerHeight } = window;
      const x = (clientX - innerWidth / 2) / innerWidth * -20;
      const y = (clientY - innerHeight / 2) / innerHeight * -20;
      
      gsap.to(imageRef.current, {
        x,
        y,
        duration: 0.5,
        ease: 'power2.out'
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', updateClip);
    };
  }, []);

  return (
    <section 
      id="hero" 
      ref={heroRef}
      className="relative min-h-screen bg-zetu-black overflow-hidden grain-overlay"
    >
      {/* Particle Background */}
      <div 
        ref={particlesRef}
        className="absolute inset-0 opacity-0"
      >
        {[...Array(30)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-white rounded-full"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              opacity: Math.random() * 0.5 + 0.2,
              animation: `float ${3 + Math.random() * 4}s ease-in-out infinite`,
              animationDelay: `${Math.random() * 2}s`
            }}
          />
        ))}
      </div>

      {/* Diagonal Split Background */}
      <div 
        className="absolute inset-0 bg-gradient-to-br from-zetu-black via-zetu-black to-zetu-orange/20"
        style={{
          clipPath: isCompactClip ? 'polygon(0 0, 100% 0, 80% 100%, 0 100%)' : 'polygon(0 0, 60% 0, 45% 100%, 0 100%)'
        }}
      />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 pt-24 lg:pt-32">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center min-h-[calc(100vh-8rem)] pb-12 lg:pb-0">
          {/* Left Content */}
          <div className="space-y-6 lg:space-y-8">
            <div className="space-y-2">
              <span className="inline-block px-4 py-2 bg-zetu-orange/20 text-zetu-orange text-sm font-medium rounded-full">
                Campus Delivery Reimagined
              </span>
            </div>

            <h1 
              ref={headlineRef}
              className="font-display text-3xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold text-white leading-tight"
            >
              DELIVERED
              <br />
              <span className="text-zetu-orange">TO YOUR DOOR.</span>
            </h1>

            <p 
              ref={subheadRef}
              className="text-base sm:text-lg lg:text-xl text-gray-300 max-w-xl leading-relaxed"
            >
              From campus cravings to daily essentials — Zetu connects you to the best 
              local vendors, delivered fast. The African way.
            </p>

            <div ref={ctaRef} className="flex flex-col sm:flex-row gap-4">
              <Button 
                size="lg"
                className="w-full sm:w-auto bg-zetu-orange hover:bg-zetu-orange/90 text-white font-semibold px-7 sm:px-8 py-6 text-base sm:text-lg group animate-pulse-glow rounded-full"
                onClick={() => onRoleSelect('student')}
              >
                Order Now
                <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
              
              <Button 
                size="lg"
                variant="outline"
                className="w-full sm:w-auto bg-white text-zetu-black border-white hover:bg-gray-100 hover:text-zetu-black font-semibold px-7 sm:px-8 py-6 text-base sm:text-lg rounded-full"
                onClick={() => onRoleSelect('vendor')}
              >
                <Play className="w-5 h-5 mr-2" />
                Join as Vendor
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 sm:gap-6 pt-8 border-t border-white/10">
              {[
                { value: '50+', label: 'Local Vendors' },
                { value: '10K+', label: 'Happy Students' },
                { value: '30min', label: 'Avg Delivery' },
              ].map((stat, index) => (
                <div key={index} className="text-center sm:text-left">
                  <div className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-zetu-orange">
                    {stat.value}
                  </div>
                  <div className="text-xs sm:text-sm text-gray-400">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Content - Hero Image */}
          <div 
            ref={imageRef}
            className="relative flex items-center justify-center lg:justify-end"
          >
            {/* Blob Shape Background */}
            <div 
              className="absolute w-[80%] h-[80%] bg-gradient-to-br from-zetu-orange/30 to-zetu-orange/10 rounded-full blur-3xl"
              style={{
                animation: 'float 6s ease-in-out infinite'
              }}
            />
            
            {/* Hero Image */}
            <div className="relative z-10">
              <img
                src="/hero-rider.png"
                alt="Zetu Delivery Rider"
                className="w-full max-w-xs sm:max-w-md lg:max-w-lg xl:max-w-xl h-auto object-contain drop-shadow-2xl"
              />
              
              {/* Floating Badge */}
              <div className="hidden sm:block absolute -bottom-4 -left-4 bg-white rounded-2xl p-4 shadow-xl animate-float">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-zetu-orange/10 rounded-full flex items-center justify-center">
                    <Zap className="w-6 h-6 text-zetu-orange" />
                  </div>
                  <div>
                    <div className="font-semibold text-zetu-black">Fast Delivery</div>
                    <div className="text-sm text-gray-500">Under 30 minutes</div>
                  </div>
                </div>
              </div>

              {/* Second Floating Badge */}
              <div 
                className="hidden md:block absolute top-10 -right-4 bg-white rounded-2xl p-4 shadow-xl"
                style={{ animation: 'float 4s ease-in-out infinite 1s' }}
              >
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <Star className="w-6 h-6 text-yellow-500 fill-yellow-400" />
                  </div>
                  <div>
                    <div className="font-semibold text-zetu-black">4.9 Rating</div>
                    <div className="text-sm text-gray-500">From 2,000+ reviews</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Gradient */}
      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-white to-transparent" />
    </section>
  );
};

export default Hero;
