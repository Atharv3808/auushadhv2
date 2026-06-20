import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api';

const VerifyEmail = () => {
  const { token } = useParams();
  const [status, setStatus] = useState<'pending' | 'success' | 'error'>('pending');
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.post(`/auth/verify-email/${token}/`)
      .then(res => { setStatus('success'); setMessage(res.data.detail); })
      .catch(err => { setStatus('error'); setMessage(err.response?.data?.detail || 'Verification failed.'); });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md text-center">
        <h1 className="text-2xl font-bold mb-4 text-gray-800">Email Verification</h1>
        {status === 'pending' && <p className="text-gray-500">Verifying...</p>}
        {status === 'success' && <p className="text-green-600">{message}</p>}
        {status === 'error' && <p className="text-red-600">{message}</p>}
        <Link to="/login" className="mt-6 inline-block text-blue-600 hover:underline">Go to Login</Link>
      </div>
    </div>
  );
};

export default VerifyEmail;
