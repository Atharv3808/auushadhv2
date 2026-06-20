import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { API_ORIGIN, extractErrorMessage } from '../services/api';
import { useAuthStore } from '../store/authStore';
import type { Clinic, DoctorProfile } from '../types';

const ClinicProfile = () => {
  const { setDoctorProfile } = useAuthStore();
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [clinic, setClinic] = useState<Partial<Clinic>>({});
  const [loading, setLoading] = useState(true);

  const fetchProfile = async () => {
    const res = await api.get('/auth/profile/');
    setProfile(res.data);
    setClinic(res.data.clinic);
    setLoading(false);
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleClinicSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.patch('/auth/clinic/', {
        name: clinic.name,
        address: clinic.address,
        contact_number: clinic.contact_number,
        registration_number: clinic.registration_number,
      });
      setClinic(res.data);
      toast.success('Clinic profile updated');
    } catch (err: any) {
      toast.error(extractErrorMessage(err, 'Failed to update clinic'));
    }
  };

  const handleFileUpload = async (field: 'logo' | 'signature', file: File) => {
    const formData = new FormData();
    formData.append(field, file);
    try {
      if (field === 'logo') {
        const res = await api.patch('/auth/clinic/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
        setClinic(res.data);
      } else {
        const res = await api.patch('/auth/profile/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
        setProfile(res.data);
        setDoctorProfile(res.data);
      }
      toast.success(`${field === 'logo' ? 'Logo' : 'Signature'} uploaded`);
    } catch (err: any) {
      toast.error(extractErrorMessage(err, 'Upload failed (max 2MB, JPG/PNG/WebP only)'));
    }
  };

  if (loading || !profile) return <div className="text-center py-12">Loading...</div>;

  const resolveUrl = (path?: string) => (path ? (path.startsWith('http') ? path : `${API_ORIGIN}${path}`) : null);

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-800">Clinic Profile</h1>

      <form onSubmit={handleClinicSave} className="bg-white p-6 rounded-lg shadow-sm border space-y-4">
        <fieldset disabled={!profile.is_clinic_owner} className="space-y-4 disabled:opacity-60">
          {!profile.is_clinic_owner && (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
              Only the clinic owner can edit these fields.
            </p>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Clinic Name</label>
            <input
              value={clinic.name || ''}
              onChange={(e) => setClinic({ ...clinic, name: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <textarea
              value={clinic.address || ''}
              onChange={(e) => setClinic({ ...clinic, address: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Contact Number</label>
              <input
                value={clinic.contact_number || ''}
                onChange={(e) => setClinic({ ...clinic, contact_number: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Registration Number</label>
              <input
                value={clinic.registration_number || ''}
                onChange={(e) => setClinic({ ...clinic, registration_number: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          {profile.is_clinic_owner && (
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              Save Clinic Details
            </button>
          )}
        </fieldset>
      </form>

      <div className="bg-white p-6 rounded-lg shadow-sm border space-y-4">
        <h2 className="font-semibold text-gray-800">Clinic Logo</h2>
        {resolveUrl(clinic.logo) && <img src={resolveUrl(clinic.logo)!} alt="Clinic logo" className="h-20 object-contain" />}
        {profile.is_clinic_owner && (
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => e.target.files?.[0] && handleFileUpload('logo', e.target.files[0])}
          />
        )}
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border space-y-4">
        <h2 className="font-semibold text-gray-800">My Signature</h2>
        {resolveUrl(profile.signature) && <img src={resolveUrl(profile.signature)!} alt="Signature" className="h-20 object-contain" />}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => e.target.files?.[0] && handleFileUpload('signature', e.target.files[0])}
        />
      </div>
    </div>
  );
};

export default ClinicProfile;
