import { useEffect, useState } from 'react';
import {
  BellRing,
  Camera,
  Download,
  FileText,
  Lock,
  Save,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { ApiError, getStorageUrl, profileApi, publicApi } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { Category, NotificationPreference } from '@/types';
import { getInitials } from '@/utils/format';

export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);

  // Profile form state
  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
  const [savingProfile, setSavingProfile] = useState(false);

  // Avatar & Resume uploads
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Notification preferences
  const [prefs, setPrefs] = useState<NotificationPreference>({
    email_enabled: true,
    system_enabled: true,
    telegram_enabled: false,
    telegram_chat_id: '',
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name ?? '');
      setPhone(user.phone ?? '');
      setBio(user.bio ?? '');
      setInterests(Array.isArray(user.interests) ? user.interests : []);
    }
  }, [user]);

  useEffect(() => {
    publicApi
      .getCategories()
      .then(setCategories)
      .catch(() => undefined);

    profileApi
      .getNotificationPreferences()
      .then((res) =>
        setPrefs({
          email_enabled: Boolean(res.email_enabled),
          system_enabled: Boolean(res.system_enabled),
          telegram_enabled: Boolean(res.telegram_enabled),
          telegram_chat_id: res.telegram_chat_id ?? '',
        })
      )
      .catch(() => undefined);
  }, []);

  const toggleInterest = (slug: string) => {
    setInterests((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await profileApi.updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        bio: bio.trim() || null,
        interests,
      });
      updateUser(updated);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setAvatarPreview(objectUrl);
    setUploadingAvatar(true);

    try {
      const updated = await profileApi.uploadAvatar(file);
      updateUser(updated);
      toast.success('Profile photo updated.');
    } catch (err) {
      setAvatarPreview(null);
      toast.error(err instanceof ApiError ? err.message : 'Failed to upload avatar.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleResumeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    try {
      const updated = await profileApi.uploadResume(file);
      updateUser(updated);
      toast.success('Resume uploaded successfully.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to upload resume.');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await profileApi.changePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const updated = await profileApi.updateNotificationPreferences({
        email_enabled: prefs.email_enabled,
        system_enabled: prefs.system_enabled,
        telegram_enabled: prefs.telegram_enabled,
        telegram_chat_id: prefs.telegram_chat_id?.trim() || null,
      });
      setPrefs({
        email_enabled: Boolean(updated.email_enabled),
        system_enabled: Boolean(updated.system_enabled),
        telegram_enabled: Boolean(updated.telegram_enabled),
        telegram_chat_id: updated.telegram_chat_id ?? '',
      });
      toast.success('Notification preferences saved.');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const currentAvatarUrl =
    avatarPreview ?? getStorageUrl(user?.profile_photo_url ?? user?.profile_photo);
  const currentResumeUrl = getStorageUrl(user?.resume_url ?? user?.resume);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
        Profile & Preferences
      </h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Manage your personal information, interest tags for recommendations, resume, and notification channels.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {/* Left Column: Avatar & Resume */}
        <div className="space-y-6">
          {/* Avatar Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto relative h-24 w-24">
              {currentAvatarUrl ? (
                <img
                  src={currentAvatarUrl}
                  alt={user?.full_name ?? 'Profile photo'}
                  className="h-24 w-24 rounded-full border-2 border-blue-500/30 object-cover"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-blue-700 text-2xl font-bold text-white dark:bg-blue-600">
                  {getInitials(user?.full_name)}
                </div>
              )}
              <label
                htmlFor="avatar-upload"
                className="absolute right-0 bottom-0 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2 sm:h-8 sm:w-8 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                title="Upload profile photo"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">Upload profile photo</span>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="sr-only"
                />
              </label>
            </div>
            <h2 className="font-display mt-4 text-lg font-bold text-slate-900 dark:text-white">
              {user?.full_name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
            <p className="mt-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
              {user?.role?.name ?? 'User'}
            </p>
            {uploadingAvatar ? (
              <p className="mt-2 text-xs text-slate-500">Uploading photo…</p>
            ) : null}
          </section>

          {/* Resume Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Resume / CV
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Accepted formats: PDF, DOC, DOCX (max 5MB).
            </p>

            {currentResumeUrl ? (
              <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
                <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                  {user?.resume?.split('/').pop() || 'Uploaded Resume'}
                </span>
                <a
                  href={currentResumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
              </div>
            ) : (
              <p className="mt-3 text-xs italic text-slate-400">No resume uploaded yet.</p>
            )}

            <label
              htmlFor="resume-upload"
              className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-500 hover:text-blue-700 focus-within:ring-2 focus-within:ring-blue-600 focus-within:ring-offset-2 dark:border-slate-700 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-400"
            >
              <Upload className="h-4 w-4" />
              {uploadingResume ? 'Uploading…' : 'Upload New Resume'}
              <input
                id="resume-upload"
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleResumeChange}
                className="sr-only"
              />
            </label>
          </section>
        </div>

        {/* Right Column: Forms */}
        <div className="space-y-6 lg:col-span-2">
          {/* Edit Profile & Interests */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <UserIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Personal Information & Interests
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-phone"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Phone Number
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="profile-bio"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Bio / Career Goal
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell us about your university, skills, or career interests…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
              />
            </div>

            <div className="mt-5">
              <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Interest Categories (used for personalized recommendations)
              </span>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const selected = interests.includes(cat.slug);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleInterest(cat.slug)}
                      aria-pressed={selected}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-blue-700 bg-blue-700 text-white shadow-xs dark:border-blue-500 dark:bg-blue-600'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Save className="h-4 w-4" />
                {savingProfile ? 'Saving…' : 'Save Profile'}
              </button>
            </div>
          </form>

          {/* Notification Preferences */}
          <form
            onSubmit={handleSavePrefs}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <BellRing className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              Notification Preferences
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Choose how you receive deadline alerts and opportunity digests.
            </p>

            <div className="mt-5 space-y-3">
              <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <div>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                    In-App System Notifications
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Show deadline reminders and application updates in the CCOP bell menu.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.system_enabled}
                  onChange={(e) => setPrefs((p) => ({ ...p, system_enabled: e.target.checked }))}
                  className="h-4 w-4 accent-blue-700 dark:accent-blue-500"
                />
              </label>

              <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <div>
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                    Email Notifications
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Receive email digests and urgent 7-day closing alerts.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.email_enabled}
                  onChange={(e) => setPrefs((p) => ({ ...p, email_enabled: e.target.checked }))}
                  className="h-4 w-4 accent-blue-700 dark:accent-blue-500"
                />
              </label>

              <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <label className="flex items-center justify-between gap-4">
                  <div>
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                      Telegram Alerts
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Get instant notifications sent to your Telegram account.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.telegram_enabled}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, telegram_enabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-blue-700 dark:accent-blue-500"
                  />
                </label>

                {prefs.telegram_enabled ? (
                  <div className="mt-3">
                    <label
                      htmlFor="telegram-chat-id"
                      className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Telegram Chat ID
                    </label>
                    <input
                      id="telegram-chat-id"
                      type="text"
                      value={prefs.telegram_chat_id ?? ''}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, telegram_chat_id: e.target.value }))
                      }
                      placeholder="e.g. 123456789"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                    />
                  </div>
                ) : null}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={savingPrefs}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {savingPrefs ? 'Saving…' : 'Save Preferences'}
              </button>
            </div>
          </form>

          {/* Change Password */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
              <Lock className="h-5 w-5 text-slate-500" />
              Change Password
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="current-password"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Current Password
                </label>
                <input
                  id="current-password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  New Password
                </label>
                <input
                  id="new-password"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Confirm New Password
                </label>
                <input
                  id="confirm-new-password"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-500/25 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-500"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="rounded-xl border border-slate-200 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                {savingPassword ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
