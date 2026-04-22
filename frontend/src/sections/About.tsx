import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Search, MousePointer, Zap, Smile } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const About = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<SVGPathElement>(null);

  const features = [
    {
      icon: Search,
      title: 'Browse & Discover',
      description: 'Explore a wide variety of local restaurants and services right from your campus.',
      offset: 0,
    },
    {
      icon: MousePointer,
      title: 'Easy Ordering',
      description: 'Place orders with just a few taps. Simple, intuitive, and hassle-free.',
      offset: 40,
    },
    {
      icon: Zap,
      title: 'Fast Delivery',
      description: 'Get your orders delivered to your hostel door in under 30 minutes.',
      offset: 80,
    },
    {
      icon: Smile,
      title: 'Enjoy & Repeat',
      description: 'Enjoy your meal and reorder your favorites with one click.',
      offset: 40,
    },
  ];

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Cards stagger animation
      const cards = cardsRef.current?.querySelectorAll('.feature-card');
      if (cards) {
        gsap.fromTo(
          cards,
          { y: 80, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.8,
            stagger: 0.15,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 70%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      }

      // SVG line drawing animation
      if (lineRef.current) {
        const length = lineRef.current.getTotalLength();
        gsap.set(lineRef.current, {
          strokeDasharray: length,
          strokeDashoffset: length,
        });

        gsap.to(lineRef.current, {
          strokeDashoffset: 0,
          duration: 2,
          ease: 'power2.inOut',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 60%',
            end: 'bottom 40%',
            scrub: 1,
          },
        });
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section 
      id="about" 
      ref={sectionRef}
      className="relative py-20 lg:py-32 bg-white overflow-hidden"
    >
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, #EF4B23 1px, transparent 0)`,
            backgroundSize: '40px 40px'
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 lg:mb-24">
          <span className="inline-block px-4 py-2 bg-zetu-orange/10 text-zetu-orange text-sm font-medium rounded-full mb-4">
            How It Works
          </span>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-zetu-black mb-6">
            About Us
          </h2>
          <p className="text-lg text-gray-600 leading-relaxed">
            We are more than a delivery service — we are a movement connecting people, 
            businesses, and opportunities across East African campuses.
          </p>
        </div>

        {/* Features Grid with SVG Connector */}
        <div className="relative max-w-6xl mx-auto">
          {/* SVG Connector Line */}
          <svg 
            className="absolute top-0 left-0 w-full h-full pointer-events-none hidden lg:block"
            viewBox="0 0 1200 400"
            preserveAspectRatio="none"
          >
            <path
              ref={lineRef}
              d="M 150 100 Q 300 100 400 140 Q 500 180 600 200 Q 700 220 800 180 Q 900 140 1050 140"
              fill="none"
              stroke="#EF4B23"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>

          {/* Feature Cards */}
          <div 
            ref={cardsRef}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8"
          >
            {features.map((feature, index) => {
              const Icon = feature.icon;
              const desktopOffsetClass =
                feature.offset === 80
                  ? 'lg:mt-20'
                  : feature.offset === 40
                    ? 'lg:mt-10'
                    : 'lg:mt-0';

              return (
                <div
                  key={index}
                  className={`feature-card group relative ${desktopOffsetClass}`}
                >
                  <div className="relative bg-white rounded-3xl p-6 lg:p-8 shadow-lg hover:shadow-2xl transition-all duration-500 border border-gray-100 hover:border-zetu-orange/20 hover:-translate-y-2">
                    {/* Icon */}
                    <div className="w-14 h-14 bg-zetu-orange/10 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-zetu-orange group-hover:scale-110 transition-all duration-300">
                      <Icon className="w-7 h-7 text-zetu-orange group-hover:text-white transition-colors" />
                    </div>

                    {/* Step Number */}
                    <div className="absolute top-6 right-6 font-display text-4xl font-bold text-gray-100 group-hover:text-zetu-orange/20 transition-colors">
                      0{index + 1}
                    </div>

                    {/* Content */}
                    <h3 className="font-display text-xl font-semibold text-zetu-black mb-3">
                      {feature.title}
                    </h3>
                    <p className="text-gray-600 text-sm leading-relaxed">
                      {feature.description}
                    </p>

                    {/* Hover Glow */}
                    <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-zetu-orange/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mission Statement */}
        <div className="mt-20 lg:mt-32 text-center">
          <div className="inline-flex flex-col sm:flex-row items-center gap-3 sm:gap-4 bg-zetu-gray rounded-3xl sm:rounded-full px-6 sm:px-8 py-4 max-w-full">
            <span className="text-2xl">🎯</span>
            <span className="text-gray-700 font-medium text-sm sm:text-base">
              Our Mission: <span className="text-zetu-orange">Connecting Campus Communities</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
