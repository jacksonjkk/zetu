import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Send, Mail, Phone, MapPin, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { apiPost } from '@/lib/api';

gsap.registerPlugin(ScrollTrigger);

const Contact = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Container expand animation
      gsap.fromTo(
        containerRef.current,
        { 
          clipPath: 'inset(50% 0 50% 0 round 40px)',
          opacity: 0 
        },
        {
          clipPath: 'inset(0% 0 0% 0 round 40px)',
          opacity: 1,
          duration: 1.2,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 70%',
            toggleActions: 'play none none reverse',
          },
        }
      );

      // Image reveal animation
      gsap.fromTo(
        imageRef.current,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 60%',
            toggleActions: 'play none none reverse',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    const form = e.currentTarget as HTMLFormElement;
    const formData = new FormData(form);

    try {
      await apiPost('/api/contact', {
        name: String(formData.get('name') ?? ''),
        email: String(formData.get('email') ?? ''),
        subject: String(formData.get('subject') ?? ''),
        message: String(formData.get('message') ?? ''),
      });

      setIsSubmitted(true);
      form.reset();

      setTimeout(() => {
        setIsSubmitted(false);
      }, 3000);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to send message');
    } finally {
      setIsSubmitting(false);
    }
  };

  const contactInfo = [
    { icon: Mail, label: 'Email', value: 'hello@zetu.co.ke' },
    { icon: Phone, label: 'Phone', value: '+254 700 123 456' },
    { icon: MapPin, label: 'Location', value: 'Kampala, Uganda' },
  ];

  return (
    <section 
      id="contact" 
      ref={sectionRef}
      className="relative py-20 lg:py-32 bg-zetu-gray overflow-hidden"
    >
      <div className="relative z-10 w-full px-4 sm:px-6 lg:px-8 xl:px-12">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block px-4 py-2 bg-zetu-orange/10 text-zetu-orange text-sm font-medium rounded-full mb-4">
            Get In Touch
          </span>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-zetu-black mb-6">
            Contact Us
          </h2>
          <p className="text-lg text-gray-600">
            Have questions or want to partner with us? We'd love to hear from you.
          </p>
        </div>

        {/* Contact Container */}
        <div 
          ref={containerRef}
          className="max-w-5xl mx-auto bg-white rounded-[40px] overflow-hidden shadow-2xl"
        >
          <div className="grid lg:grid-cols-2">
            {/* Image Side */}
            <div 
              ref={imageRef}
              className="relative h-80 lg:h-auto overflow-hidden"
            >
              <img
                src="/contact-support.jpg"
                alt="Zetu Support Team"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-zetu-black/90 via-zetu-black/65 to-transparent" />
              
              {/* Contact Info Overlay */}
              <div className="absolute bottom-0 left-0 right-0 z-10 p-6 lg:p-8">
                <h3 className="font-display text-2xl font-bold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] mb-4">
                  Let's Connect
                </h3>
                <div className="space-y-3">
                  {contactInfo.map((item, index) => {
                    const Icon = item.icon;
                    return (
                      <div key={index} className="flex items-center space-x-3 rounded-xl bg-black/35 backdrop-blur-sm p-2 text-white">
                        <div className="w-10 h-10 bg-white/25 rounded-full flex items-center justify-center">
                          <Icon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <div className="text-xs text-white/80">{item.label}</div>
                          <div className="text-sm font-semibold text-white">{item.value}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Form Side */}
            <div className="p-6 lg:p-10">
              <h3 className="font-display text-2xl font-bold text-zetu-black mb-2">
                Send us a message
              </h3>
              <p className="text-gray-500 mb-6">
                Fill out the form below and we'll get back to you shortly.
              </p>

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Name Field */}
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Your Name
                  </label>
                  <div className="relative">
                    <Input
                      name="name"
                      type="text"
                      placeholder="John Doe"
                      required
                      onFocus={() => setFocusedField('name')}
                      onBlur={() => setFocusedField(null)}
                      className={`w-full px-4 py-3 rounded-xl border-2 transition-all duration-300 ${
                        focusedField === 'name'
                          ? 'border-zetu-orange shadow-[0_0_0_4px_rgba(239,75,35,0.1)]'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    />
                    {/* Animated border */}
                    <svg 
                      className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-300 ${
                        focusedField === 'name' ? 'opacity-100' : 'opacity-0'
                      }`}
                    >
                      <rect
                        x="1"
                        y="1"
                        width="calc(100% - 2px)"
                        height="calc(100% - 2px)"
                        rx="12"
                        fill="none"
                        stroke="#EF4B23"
                        strokeWidth="2"
                        strokeDasharray="1000"
                        strokeDashoffset={focusedField === 'name' ? 0 : 1000}
                        style={{
                          transition: 'stroke-dashoffset 0.5s ease-out',
                        }}
                      />
                    </svg>
                  </div>
                </div>

                {/* Email Field */}
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email Address
                  </label>
                  <Input
                    name="email"
                    type="email"
                    placeholder="john@example.com"
                    required
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                    className={`w-full px-4 py-3 rounded-xl border-2 transition-all duration-300 ${
                      focusedField === 'email'
                        ? 'border-zetu-orange shadow-[0_0_0_4px_rgba(239,75,35,0.1)]'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  />
                </div>

                {/* Subject Field */}
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Subject
                  </label>
                  <Input
                    name="subject"
                    type="text"
                    placeholder="How can we help?"
                    required
                    onFocus={() => setFocusedField('subject')}
                    onBlur={() => setFocusedField(null)}
                    className={`w-full px-4 py-3 rounded-xl border-2 transition-all duration-300 ${
                      focusedField === 'subject'
                        ? 'border-zetu-orange shadow-[0_0_0_4px_rgba(239,75,35,0.1)]'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  />
                </div>

                {/* Message Field */}
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Message
                  </label>
                  <Textarea
                    name="message"
                    placeholder="Tell us more about your inquiry..."
                    rows={4}
                    required
                    onFocus={() => setFocusedField('message')}
                    onBlur={() => setFocusedField(null)}
                    className={`w-full px-4 py-3 rounded-xl border-2 transition-all duration-300 resize-none ${
                      focusedField === 'message'
                        ? 'border-zetu-orange shadow-[0_0_0_4px_rgba(239,75,35,0.1)]'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  />
                </div>

                {/* Submit Button */}
                {submitError && (
                  <p className="text-sm font-medium text-red-600">{submitError}</p>
                )}

                <Button
                  type="submit"
                  disabled={isSubmitting || isSubmitted}
                  className={`w-full py-6 rounded-xl font-semibold text-lg transition-all duration-500 ${
                    isSubmitted
                      ? 'bg-green-500 hover:bg-green-500'
                      : 'bg-zetu-orange hover:bg-zetu-orange/90'
                  } text-white`}
                >
                  {isSubmitting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : isSubmitted ? (
                    <>
                      <Check className="w-5 h-5 mr-2" />
                      Message Sent!
                    </>
                  ) : (
                    <>
                      Send Message
                      <Send className="w-5 h-5 ml-2" />
                    </>
                  )}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
