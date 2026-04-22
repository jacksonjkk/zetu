import { useState, useEffect, useRef, useCallback } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ChevronLeft, ChevronRight } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const HowItWorks = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const autoplayRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const slides = [
    {
      image: '/slide-browse.jpg',
      title: 'Browse & Discover',
      subtitle: 'Explore',
      description: 'Discover the best local restaurants, cafes, and services around your campus. Filter by cuisine, ratings, and delivery time.',
    },
    {
      image: '/slide-ordering.jpg',
      title: 'Easy Ordering',
      subtitle: 'Order',
      description: 'Add items to your cart, customize your order, and checkout in seconds. Multiple payment options including M-Pesa.',
    },
    {
      image: '/slide-delivery.jpg',
      title: 'Fast Delivery',
      subtitle: 'Deliver',
      description: 'Track your order in real-time as our riders navigate through campus to bring your order to your doorstep.',
    },
    {
      image: '/slide-enjoy.jpg',
      title: 'Enjoy & Repeat',
      subtitle: 'Enjoy',
      description: 'Savor your meal and reorder your favorites with just one tap. Rate your experience to help others.',
    },
  ];

  const goToSlide = useCallback((index: number) => {
    if (isAnimating || index === currentSlide) return;
    
    setIsAnimating(true);

    const image = sliderRef.current?.querySelector('.slide-image');

    if (!image) {
      setCurrentSlide(index);
      setIsAnimating(false);
      return;
    }

    gsap.timeline({
      onComplete: () => {
        setIsAnimating(false);
      },
    })
      .to(image, {
        opacity: 0.15,
        scale: 0.98,
        duration: 0.2,
        ease: 'power2.out',
        onComplete: () => {
          setCurrentSlide(index);
        },
      })
      .to(image, {
        opacity: 1,
        scale: 1,
        duration: 0.3,
        ease: 'power2.inOut',
      });
  }, [currentSlide, isAnimating]);

  const nextSlide = useCallback(() => {
    goToSlide((currentSlide + 1) % slides.length);
  }, [currentSlide, goToSlide, slides.length]);

  const prevSlide = useCallback(() => {
    goToSlide((currentSlide - 1 + slides.length) % slides.length);
  }, [currentSlide, goToSlide, slides.length]);

  // Autoplay
  useEffect(() => {
    autoplayRef.current = setInterval(nextSlide, 5000);
    return () => {
      if (autoplayRef.current) clearInterval(autoplayRef.current);
    };
  }, [nextSlide]);

  // Progress bar animation
  useEffect(() => {
    if (progressRef.current) {
      gsap.fromTo(
        progressRef.current,
        { scaleX: 0 },
        { scaleX: 1, duration: 5, ease: 'linear' }
      );
    }
  }, [currentSlide]);

  // Scroll trigger for section
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        sectionRef.current,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.8,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            toggleActions: 'play none none reverse',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section 
      ref={sectionRef}
      className="relative py-20 lg:py-32 bg-zetu-black overflow-hidden"
    >
      {/* Background Text */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
        <span className="font-display text-[20vw] font-bold text-white/[0.03] whitespace-nowrap">
          {slides[currentSlide].subtitle}
        </span>
      </div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
        {/* Section Header */}
        <div className="text-center mb-12 lg:mb-16">
          <span className="inline-block px-4 py-2 bg-zetu-orange/20 text-zetu-orange text-sm font-medium rounded-full mb-4">
            The Process
          </span>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white">
            How It Works
          </h2>
        </div>

        {/* Slider Container */}
        <div className="relative max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-16 items-center">
            {/* Image Side */}
            <div 
              ref={sliderRef}
              className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-black"
            >
              <img
                src={slides[currentSlide].image}
                alt={slides[currentSlide].title}
                className="slide-image absolute inset-0 w-full h-full object-contain"
              />

              {/* Overlay Gradient */}
              <div className="absolute inset-0 bg-gradient-to-t from-zetu-black/50 to-transparent" />

              {/* Slide Counter */}
              <div className="absolute bottom-6 left-6 flex items-center space-x-2">
                <span className="font-display text-3xl font-bold text-white">
                  0{currentSlide + 1}
                </span>
                <span className="text-white/50">/</span>
                <span className="text-white/50">0{slides.length}</span>
              </div>
            </div>

            {/* Content Side */}
            <div className="space-y-6">
              <div className="space-y-2">
                <span className="text-zetu-orange font-medium text-sm uppercase tracking-wider">
                  Step 0{currentSlide + 1}
                </span>
                <h3 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white">
                  {slides[currentSlide].title}
                </h3>
              </div>
              
              <p className="text-gray-300 text-base sm:text-lg leading-relaxed">
                {slides[currentSlide].description}
              </p>

              {/* Navigation */}
              <div className="flex items-center space-x-3 sm:space-x-4 pt-2 sm:pt-4">
                <button
                  onClick={prevSlide}
                  disabled={isAnimating}
                  aria-label="Previous slide"
                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-zetu-black transition-all disabled:opacity-50"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={nextSlide}
                  disabled={isAnimating}
                  aria-label="Next slide"
                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-zetu-black transition-all disabled:opacity-50"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              {/* Dots */}
              <div className="flex space-x-2">
                {slides.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => goToSlide(index)}
                    aria-label={`Go to step ${index + 1}`}
                    className={`w-2 h-2 rounded-full transition-all ${
                      index === currentSlide 
                        ? 'w-8 bg-zetu-orange' 
                        : 'bg-white/30 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-8 h-1 bg-white/10 rounded-full overflow-hidden">
            <div 
              ref={progressRef}
              className="h-full bg-zetu-orange origin-left"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
