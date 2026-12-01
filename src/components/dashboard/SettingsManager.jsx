import React, { useState } from 'react';

export default function SettingsManager({ admin, settings }) {
  const [displayName, setDisplayName] = useState(admin?.displayName || '');
  const [bio, setBio] = useState(admin?.bio || '');
  const [siteName, setSiteName] = useState(settings?.site_name || 'Scroll to Learn');
  const [siteTagline, setSiteTagline] = useState(settings?.site_tagline || '');
  const [siteDescription, setSiteDescription] = useState(settings?.site_description || '');
  const [aboutIntro, setAboutIntro] = useState(settings?.about_intro || '');
  const [profileStatus, setProfileStatus] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileStatus('');
    try {
      const res = await fetch('/api/dashboard/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          bio,
          siteName,
          siteTagline,
          siteDescription,
          aboutIntro,
        }),
      });
      const data = await res.json();
      setProfileStatus(res.ok ? 'Settings saved.' : data.error || 'Failed to save.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordStatus('');
    try {
      const res = await fetch('/api/dashboard/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setPasswordStatus('Password updated successfully.');
        setCurrentPassword('');
        setNewPassword('');
      } else {
        setPasswordStatus(data.error || 'Failed to update password.');
      }
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <form
        onSubmit={saveProfile}
        className="lg:col-span-7 bg-[#111111] border border-[#1F1F1F] rounded-md p-6 space-y-4"
      >
        <h2 className="text-sm font-semibold text-white">Profile & Publication Settings</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#888888] mb-1.5">Author Display Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#888888] mb-1.5">Publication Name</label>
            <input
              type="text"
              required
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">Author Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white resize-y"
          />
        </div>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">Site Tagline</label>
          <input
            type="text"
            value={siteTagline}
            onChange={(e) => setSiteTagline(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
          />
        </div>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">Site Meta Description</label>
          <textarea
            rows={2}
            value={siteDescription}
            onChange={(e) => setSiteDescription(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white resize-y"
          />
        </div>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">About Page Introduction</label>
          <textarea
            rows={4}
            value={aboutIntro}
            onChange={(e) => setAboutIntro(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white resize-y"
          />
        </div>

        {profileStatus && <p className="text-xs text-white">{profileStatus}</p>}

        <button
          type="submit"
          disabled={savingProfile}
          className="px-4 py-2 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 cursor-pointer disabled:opacity-50"
        >
          {savingProfile ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      <form
        onSubmit={changePassword}
        className="lg:col-span-5 bg-[#111111] border border-[#1F1F1F] rounded-md p-6 space-y-4"
      >
        <h2 className="text-sm font-semibold text-white">Security & Credentials</h2>
        <p className="text-xs text-[#888888]">
          Signed in as <span className="text-white">{admin?.email}</span>
        </p>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">Current Password</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
          />
        </div>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">New Password (min 10 chars)</label>
          <input
            type="password"
            required
            minLength={10}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
          />
        </div>

        {passwordStatus && <p className="text-xs text-white">{passwordStatus}</p>}

        <button
          type="submit"
          disabled={savingPassword}
          className="px-4 py-2 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 cursor-pointer disabled:opacity-50"
        >
          {savingPassword ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
