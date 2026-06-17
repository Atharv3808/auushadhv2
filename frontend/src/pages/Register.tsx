import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../services/api';

type Step = 'personal' | 'credentials' | 'clinic';

const STEPS: { id: Step; label: string }[] = [
  { id: 'personal',    label: 'Personal & License' },
  { id: 'credentials', label: 'Account'             },
  { id: 'clinic',      label: 'Clinic Details'      },
];

const StepIndicator = ({ steps, current }: { steps: { id: Step; label: string }[]; current: Step }) => {
  const idx = steps.findIndex(s => s.id === current);
  return (
    <div className="flex items-center gap-2 mb-8">
      {steps.map((s, i) => {
        const done = i < idx;
        const active = s.id === current;
        return (
          <div key={s.id} className="flex items-center gap-2 flex-1">
            <div className="flex items-center gap-2 flex-1">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 transition-all"
                style={{
                  background: done ? 'var(--success)' : active ? 'var(--primary)' : '#F3F4F6',
                  color: done || active ? '#fff' : 'var(--text-tertiary)',
                }}
              >
                {done ? '✓' : i + 1}
              </div>
              <span
                className="text-[12px] font-semibold hidden sm:block whitespace-nowrap"
                style={{ color: active ? 'var(--primary)' : done ? 'var(--success)' : 'var(--text-tertiary)' }}
              >
                {s.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className="flex-1 h-0.5 mx-1 rounded-full"
                style={{ background: done ? 'var(--success)' : '#E5E7EB' }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

const Field = ({
  label, name, type = 'text', value, onChange, required = true, placeholder = '', span = false,
}: {
  label: string; name: string; type?: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  required?: boolean; placeholder?: string; span?: boolean;
}) => (
  <div className={span ? 'md:col-span-2' : ''}>
    <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
      {label}{required && <span style={{ color: 'var(--danger)' }}> *</span>}
    </label>
    {type === 'textarea' ? (
      <textarea
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        className="input-field"
        rows={2}
      />
    ) : (
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        className="input-field"
        minLength={type === 'password' ? 8 : undefined}
      />
    )}
  </div>
);

const Register = () => {
  const [step, setStep] = useState<Step>('personal');
  const [formData, setFormData] = useState({
    username: '', email: '', password: '',
    phone: '', license_number: '', qualifications: '', mci_number: '', specialization: '',
    clinic_name: '', clinic_address: '', clinic_contact_number: '', clinic_registration_number: '',
  });
  const [success, setSuccess] = useState('');
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const next = () => {
    if (step === 'personal')    setStep('credentials');
    else if (step === 'credentials') setStep('clinic');
  };
  const back = () => {
    if (step === 'clinic')      setStep('credentials');
    else if (step === 'credentials') setStep('personal');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 'clinic') { next(); return; }
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/register/', formData);
      setSuccess('Registration submitted! An admin will review your account shortly.');
      setTimeout(() => navigate('/login'), 4000);
    } catch (err) {
      const axErr = err as { response?: { data?: Record<string, unknown> } };
      const errors = axErr.response?.data;
      let msg = 'Registration failed. ';
      Object.entries(errors || {}).forEach(([field, msgs]) => {
        const m = Array.isArray(msgs) ? msgs[0] : msgs;
        msg += `${field}: ${m} `;
      });
      setError(msg.trim());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 py-8"
      style={{ background: 'linear-gradient(135deg,#F8FAFC 0%,#EFF6FF 100%)' }}
    >
      <motion.div
        className="w-full max-w-2xl"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .4, ease: [.22,1,.36,1] }}
      >
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center"
                 style={{ background: 'linear-gradient(135deg,#2563EB,#7C3AED)' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
                <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>
              </svg>
            </div>
            <span className="font-bold text-xl" style={{ color: 'var(--text-primary)' }}>Auoshadh</span>
          </div>
          <h1 className="font-bold text-2xl" style={{ color: 'var(--text-primary)' }}>Create your account</h1>
          <p className="text-[14px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Register as a doctor · Subject to admin approval
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl p-8" style={{ border: '1px solid var(--border)', boxShadow: '0 8px 40px rgba(0,0,0,.07)' }}>
          <StepIndicator steps={STEPS} current={step} />

          <AnimatePresence>
            {success && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl mb-5 text-[13.5px]"
                style={{ background: 'var(--success-light)', color: '#065F46', border: '1px solid rgba(16,185,129,.25)' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                {success}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden mb-5"
              >
                <div className="px-4 py-3 rounded-xl text-[13px]"
                     style={{ background: 'var(--danger-light)', color: '#991B1B' }}>
                  {error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit}>
            <AnimatePresence mode="wait">
              {step === 'personal' && (
                <motion.div
                  key="personal"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: .22 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  <Field label="Full Name / Username" name="username"          value={formData.username}       onChange={change} placeholder="Dr. Sharma" />
                  <Field label="Phone Number"          name="phone"             value={formData.phone}          onChange={change} placeholder="+91 98765 43210" />
                  <Field label="License Number"        name="license_number"    value={formData.license_number} onChange={change} placeholder="MH-12345" />
                  <Field label="MCI Registration No."  name="mci_number"        value={formData.mci_number}     onChange={change} placeholder="123456" />
                  <Field label="Specialization"        name="specialization"    value={formData.specialization} onChange={change} placeholder="General Physician" />
                  <Field label="Qualifications"        name="qualifications"    value={formData.qualifications} onChange={change} placeholder="MBBS, MD" type="textarea" span />
                </motion.div>
              )}

              {step === 'credentials' && (
                <motion.div
                  key="credentials"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: .22 }}
                  className="space-y-4 max-w-md mx-auto"
                >
                  <Field label="Email Address" name="email"    value={formData.email}    onChange={change} type="email"    placeholder="doctor@clinic.com" />
                  <Field label="Password"      name="password" value={formData.password} onChange={change} type="password" placeholder="Min. 8 characters" />
                  <div className="p-4 rounded-xl text-[13px]" style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', color: '#0369A1' }}>
                    <p className="font-semibold mb-1">Password requirements</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[12px]">
                      <li>At least 8 characters</li>
                      <li>Avoid common words</li>
                    </ul>
                  </div>
                </motion.div>
              )}

              {step === 'clinic' && (
                <motion.div
                  key="clinic"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: .22 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4"
                >
                  <Field label="Clinic Name"             name="clinic_name"                value={formData.clinic_name}                onChange={change} placeholder="City Health Clinic" />
                  <Field label="Clinic Contact Number"   name="clinic_contact_number"       value={formData.clinic_contact_number}       onChange={change} placeholder="+91 22 1234 5678" />
                  <Field label="Clinic Registration No." name="clinic_registration_number"  value={formData.clinic_registration_number}  onChange={change} required={false} placeholder="Optional" />
                  <Field label="Clinic Address"          name="clinic_address"              value={formData.clinic_address}              onChange={change} type="textarea" span />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Actions */}
            <div className="flex items-center justify-between mt-8 pt-6" style={{ borderTop: '1px solid var(--border)' }}>
              <div>
                {step !== 'personal' && (
                  <button type="button" onClick={back} className="btn btn-secondary">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
                    Back
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[12px]" style={{ color: 'var(--text-tertiary)' }}>
                  Step {STEPS.findIndex(s => s.id === step) + 1} of {STEPS.length}
                </span>
                <button
                  type="submit"
                  disabled={loading || !!success}
                  className="btn btn-primary"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin-slow" width="15" height="15" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity=".25"/>
                        <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
                      </svg>
                      Registering…
                    </>
                  ) : step === 'clinic' ? 'Create Account' : (
                    <>
                      Continue
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>

        <p className="mt-5 text-center text-[13px]" style={{ color: 'var(--text-secondary)' }}>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold" style={{ color: 'var(--primary)' }}>Sign in</Link>
        </p>
      </motion.div>
    </div>
  );
};

export default Register;
