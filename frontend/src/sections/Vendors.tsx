import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Clock, MapPin, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { apiGet } from '@/lib/api';

gsap.registerPlugin(ScrollTrigger);

const Vendors = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [vendors, setVendors] = useState<Array<{
    id: string;
    name: string;
    image: string;
    cuisine: string;
    description: string;
    address: string;
    menuCount: number;
    totalOrders: number;
  }>>([]);
  const [isLoadingVendors, setIsLoadingVendors] = useState(false);
  const [vendorsError, setVendorsError] = useState<string | null>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Section entrance animation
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

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setIsLoadingVendors(true);
      setVendorsError(null);

      try {
        const res = await apiGet<{
          vendors: Array<{
            id: string;
            name: string;
            image: string;
            cuisine: string;
            description: string;
            address: string;
            menuCount: number;
            totalOrders: number;
          }>;
        }>('/api/vendor/public/list');

        if (!cancelled) {
          setVendors(Array.isArray(res.vendors) ? res.vendors : []);
          setActiveIndex(0);
        }
      } catch (error) {
        if (!cancelled) {
          setVendorsError(error instanceof Error ? error.message : 'Failed to load vendors');
          setVendors([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingVendors(false);
        }
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleCardClick = (index: number) => {
    setActiveIndex(index);
  };

  const getCardStyle = (index: number) => {
    const diff = index - activeIndex;
    const absIndex = Math.abs(diff);
    
    if (absIndex > 2) {
      return {
        transform: `translateX(${diff * 120}%) rotateY(${diff * 45}deg) scale(0.6)`,
        opacity: 0,
        zIndex: 0,
      };
    }

    return {
      transform: `translateX(${diff * 85}%) rotateY(${diff * -25}deg) scale(${1 - absIndex * 0.15})`,
      opacity: 1 - absIndex * 0.3,
      zIndex: 10 - absIndex,
    };
  };

  return (
    <section 
      id="vendors" 
      ref={sectionRef}
      className="relative py-20 lg:py-32 bg-white overflow-hidden"
    >
      {/* Background Watermark */}
      <div className="absolute inset-0 flex items-center overflow-hidden pointer-events-none">
        <div 
          className="whitespace-nowrap font-display text-[15vw] font-bold text-gray-100 animate-marquee"
          style={{
            animation: 'marquee 30s linear infinite',
          }}
        >
          ZETU ZETU ZETU ZETU ZETU ZETU
        </div>
      </div>

      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block px-4 py-2 bg-zetu-orange/10 text-zetu-orange text-sm font-medium rounded-full mb-4">
            Our Partners
          </span>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-zetu-black mb-6">
            Our Vendors
          </h2>
          <p className="text-lg text-gray-600">
            From your favorite restaurants to essential services — discover the best 
            local vendors around your campus.
          </p>
        </div>

        {isLoadingVendors && (
          <div className="mb-8 rounded-2xl border border-gray-200 bg-white/80 p-4 text-sm text-gray-600">
            Loading vendors...
          </div>
        )}
        {vendorsError && (
          <div className="mb-8 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {vendorsError}
          </div>
        )}
        {!isLoadingVendors && !vendorsError && vendors.length === 0 && (
          <div className="mb-8 rounded-2xl border border-dashed border-gray-300 bg-white/80 p-6 text-sm text-gray-600 text-center">
            No vendors are available yet.
          </div>
        )}

        {/* Mobile Vendor List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 lg:hidden">
          {vendors.slice(0, 4).map((vendor) => (
            <div key={vendor.id} className="bg-white rounded-3xl overflow-hidden shadow-lg border border-gray-100">
              <div className="relative h-44 overflow-hidden">
                <img
                  src={vendor.image}
                  alt={vendor.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm rounded-full px-3 py-1">
                  <span className="text-xs font-medium text-zetu-black">{vendor.cuisine}</span>
                </div>
              </div>

              <div className="p-4">
                <h3 className="font-display text-lg font-semibold text-zetu-black mb-1">{vendor.name}</h3>
                <p className="text-sm text-gray-500 mb-3">{vendor.description}</p>

                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center space-x-1 text-gray-600">
                    <span className="font-medium">{vendor.totalOrders}</span>
                    <span className="text-gray-400">orders</span>
                  </div>
                  <span className="flex items-center text-gray-500" title="Menu items">
                    <Clock className="w-4 h-4 mr-1" />
                    {vendor.menuCount} items
                  </span>
                </div>

                <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <span className="flex items-center text-sm text-gray-500">
                    <MapPin className="w-4 h-4 mr-1" />
                    {vendor.address}
                  </span>
                  <Button size="sm" className="bg-zetu-orange hover:bg-zetu-orange/90 text-white min-w-[88px]" aria-label={`Order from ${vendor.name}`}>
                    Order
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 3D Carousel */}
        <div 
          ref={carouselRef}
          className="relative hidden lg:block h-[550px] perspective-1000"
        >
          <div className="absolute inset-0 flex items-center justify-center">
            {vendors.map((vendor, index) => (
              <div
                key={vendor.id}
                onClick={() => handleCardClick(index)}
                className="absolute w-[300px] lg:w-[350px] cursor-pointer transition-all duration-500 ease-out"
                style={{
                  ...getCardStyle(index),
                  transformStyle: 'preserve-3d',
                }}
              >
                <div className="bg-white rounded-3xl overflow-hidden shadow-xl hover:shadow-2xl transition-shadow">
                  {/* Image */}
                  <div className="relative h-48 lg:h-56 overflow-hidden">
                    <img
                      src={vendor.image}
                      alt={vendor.name}
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
                    />
                    <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm rounded-full px-3 py-1">
                      <span className="text-xs font-medium text-zetu-black">
                        {vendor.cuisine}
                      </span>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-5">
                    <h3 className="font-display text-xl font-semibold text-zetu-black mb-2">
                      {vendor.name}
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">
                      {vendor.description}
                    </p>

                    {/* Stats */}
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center space-x-1 text-gray-600">
                        <span className="font-medium">{vendor.totalOrders}</span>
                        <span className="text-gray-400">orders</span>
                      </div>
                      <div className="flex items-center space-x-3 text-gray-500">
                        <span className="flex items-center" title="Menu items">
                          <Clock className="w-4 h-4 mr-1" />
                          {vendor.menuCount} items
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                      <span className="flex items-center text-sm text-gray-500">
                        <MapPin className="w-4 h-4 mr-1" />
                        {vendor.address}
                      </span>
                      <Button 
                        size="sm" 
                        className="bg-zetu-orange hover:bg-zetu-orange/90 text-white"
                      >
                        Order
                        <ArrowRight className="w-4 h-4 ml-1" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Navigation Dots */}
        <div className="hidden lg:flex justify-center space-x-2 mt-8">
          {vendors.map((_, index) => (
            <button
              key={index}
              onClick={() => handleCardClick(index)}
              aria-label={`Show vendor ${index + 1}`}
              className={`w-2 h-2 rounded-full transition-all ${
                index === activeIndex 
                  ? 'w-8 bg-zetu-orange' 
                  : 'bg-gray-300 hover:bg-gray-400'
              }`}
            />
          ))}
        </div>

        {/* View All Button */}
        <div className="text-center mt-12">
          <Button 
            size="lg"
            variant="outline"
            className="border-zetu-orange text-zetu-orange hover:bg-zetu-orange hover:text-white"
          >
            View All Vendors
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </div>
    </section>
  );
};

export default Vendors;
