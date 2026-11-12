import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  Sparkles, 
  ArrowLeft, 
  Mail, 
  User, 
  ArrowRight, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  Languages, 
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const registerFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  preferredLanguage: z.enum(['English', 'Kannada']),
});

type RegisterFormData = z.infer<typeof registerFormSchema>;

export const RegisterPage: React.FC = () => {
  const { register: registerStudent } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      preferredLanguage: language === 'kn' ? 'Kannada' : 'English',
    },
  });

  const selectedLang = watch('preferredLanguage');

  const onSubmit = async (data: RegisterFormData) => {
    setIsSubmitting(true);
    setServerError(null);
    try {
      await registerStudent(data);
      // On success, redirect to onboarding
      navigate('/onboarding', { replace: true });
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { data?: { error?: { message?: string } } } };
        setServerError(axiosErr.response?.data?.error?.message || 'Registration failed. Please try again.');
      } else if (err instanceof Error) {
        setServerError(err.message);
      } else {
        setServerError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 sm:p-10 border border-surface-border shadow-soft-xl space-y-6">
        
        {/* Top Back to Home */}
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primaryPurple transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{language === 'kn' ? 'ಮುಖಪುಟ' : 'Back to Home'}</span>
          </Link>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-lavender text-primaryPurple border border-brand-200">
            Free Beta
          </span>
        </div>

        {/* Heading */}
        <div className="space-y-1.5">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-deepPurple to-primaryPurple flex items-center justify-center text-white mb-3 shadow-soft">
            <Sparkles className="w-5 h-5 text-brand-200" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-darkText tracking-tight">
            {language === 'kn' ? 'ಉಚಿತ ಖಾತೆ ರಚಿಸಿ' : 'Create Free Student Account'}
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            {language === 'kn'
              ? 'ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳಿಗೆ ಎಐ ಆಧಾರಿತ ಅಧ್ಯಯನ ಆರಂಭಿಸಿ. ಯಾವುದೇ ಶುಲ್ಕವಿಲ್ಲ.'
              : 'Join Indian aspirants preparing for SSC, Railway, Police & State exams.'}
          </p>
        </div>

        {/* Server Error Alert */}
        {serverError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold block mb-0.5">Registration Error</strong>
              <span>{serverError}</span>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          
          {/* Full Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು' : 'Full Name'}
            </label>
            <div className="relative">
              <input
                type="text"
                {...register('name')}
                placeholder={language === 'kn' ? 'ಉದಾ: ರಮೇಶ್ ಕುಮಾರ್' : 'e.g. Ramesh Kumar'}
                className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-xs text-darkText focus:outline-none transition-colors ${
                  errors.name
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-surface-border focus:border-primaryPurple focus:ring-1 focus:ring-primaryPurple'
                }`}
                disabled={isSubmitting}
              />
              <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            </div>
            {errors.name && (
              <span className="text-[11px] text-rose-600 font-medium mt-1 block">
                {errors.name.message}
              </span>
            )}
          </div>

          {/* Email Address */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'kn' ? 'ಇಮೇಲ್ ವಿಳಾಸ' : 'Email Address'}
            </label>
            <div className="relative">
              <input
                type="email"
                {...register('email')}
                placeholder="student@example.com"
                className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-xs text-darkText focus:outline-none transition-colors ${
                  errors.email
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-surface-border focus:border-primaryPurple focus:ring-1 focus:ring-primaryPurple'
                }`}
                disabled={isSubmitting}
              />
              <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            </div>
            {errors.email && (
              <span className="text-[11px] text-rose-600 font-medium mt-1 block">
                {errors.email.message}
              </span>
            )}
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್' : 'Password'}
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                placeholder="••••••••"
                className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-xs text-darkText focus:outline-none transition-colors ${
                  errors.password
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-surface-border focus:border-primaryPurple focus:ring-1 focus:ring-primaryPurple'
                }`}
                disabled={isSubmitting}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 focus:outline-none"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && (
              <span className="text-[11px] text-rose-600 font-medium mt-1 block">
                {errors.password.message}
              </span>
            )}
          </div>

          {/* Preferred Language selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {language === 'kn' ? 'ಪ್ರಾಥಮಿಕ ಅಧ್ಯಯನ ಭಾಷೆ' : 'Preferred Study Language'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setValue('preferredLanguage', 'English')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                  selectedLang === 'English'
                    ? 'bg-lavender text-primaryPurple border-primaryPurple shadow-soft-sm'
                    : 'bg-white text-slate-600 border-surface-border hover:bg-slate-50'
                }`}
              >
                <Languages className="w-3.5 h-3.5" />
                <span>English</span>
                {selectedLang === 'English' && <CheckCircle2 className="w-3.5 h-3.5 ml-1" />}
              </button>
              <button
                type="button"
                onClick={() => setValue('preferredLanguage', 'Kannada')}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                  selectedLang === 'Kannada'
                    ? 'bg-lavender text-primaryPurple border-primaryPurple shadow-soft-sm'
                    : 'bg-white text-slate-600 border-surface-border hover:bg-slate-50'
                }`}
              >
                <Languages className="w-3.5 h-3.5" />
                <span>ಕನ್ನಡ (Kannada)</span>
                {selectedLang === 'Kannada' && <CheckCircle2 className="w-3.5 h-3.5 ml-1" />}
              </button>
            </div>
          </div>

          {/* Trust note */}
          <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Secure password hashing & HttpOnly cookie protection.</span>
          </div>

          {/* Submit button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft hover:shadow-soft-lg transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting ? (
              <span>Creating your account...</span>
            ) : (
              <>
                <span>{language === 'kn' ? 'ಖಾತೆ ರಚಿಸಿ & ಮುಂದುವರಿಯಿರಿ' : 'Create Free Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Bottom Switch Link */}
        <div className="pt-2 text-center text-xs text-slate-500 border-t border-slate-100">
          <span>{language === 'kn' ? 'ಈಗಾಗಲೇ ಖಾತೆ ಹೊಂದಿದ್ದೀರಾ?' : 'Already registered?'}</span>{' '}
          <Link to="/login" className="font-bold text-primaryPurple hover:underline">
            {language === 'kn' ? 'ಲಾಗಿನ್ ಮಾಡಿ' : 'Sign in here'}
          </Link>
        </div>

      </div>
    </div>
  );
};
