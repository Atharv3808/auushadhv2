import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api';

interface VerifyResult {
  prescription_number: string;
  doctor_name: string;
  clinic_name: string;
  issue_date: string;
  valid_until: string | null;
  is_valid: boolean;
}

const VerifyPrescription = () => {
  const { prescriptionNumber } = useParams();
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api.get(`/prescriptions/verify/${prescriptionNumber}/`)
      .then(res => setResult(res.data))
      .catch(() => setNotFound(true));
  }, [prescriptionNumber]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-md">
        <h1 className="text-xl font-bold text-center mb-6 text-gray-800">Prescription Verification</h1>
        {notFound && <p className="text-red-600 text-center">This prescription could not be verified.</p>}
        {result && (
          <div className="space-y-3">
            <div className={`text-center py-3 rounded-lg font-semibold ${result.is_valid ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
              {result.is_valid ? 'VALID PRESCRIPTION' : 'EXPIRED'}
            </div>
            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Number</span><span className="font-medium">{result.prescription_number}</span></div>
            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Doctor</span><span className="font-medium">{result.doctor_name}</span></div>
            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Clinic</span><span className="font-medium">{result.clinic_name}</span></div>
            <div className="flex justify-between border-b pb-2"><span className="text-gray-500">Issued</span><span className="font-medium">{result.issue_date}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Valid Until</span><span className="font-medium">{result.valid_until || '-'}</span></div>
          </div>
        )}
        {!result && !notFound && <p className="text-center text-gray-500">Checking...</p>}
      </div>
    </div>
  );
};

export default VerifyPrescription;
