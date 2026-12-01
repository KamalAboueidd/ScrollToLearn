import React, { useState } from 'react';

const BASE = '/system-dash-scrolly-dashboard';

export default function LoginView({ setupRequired = false, requiresToken = false }) {
  const [isSetup] = useState(setupRequired);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = isSetup ? '/api/auth/setup' : '/api/auth/login';
      const payload = isSetup
        ? { email, username, displayName, password, setupToken }
        : { identifier, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed');
        setLoading(false);
        return;
      }
      window.location.href = BASE;
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#090909] text-white flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-[#111111] border border-[#1F1F1F] rounded-md p-7 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-[0.14em] text-[#888888]">Scroll to Learn</p>
          <h1 className="text-xl font-semibold text-white">
            {isSetup ? 'Initial Owner Setup' : 'Dashboard Sign In'}
          </h1>
          <p className="text-xs text-[#888888]">
            {isSetup
              ? 'Create the administrator account for your publishing workspace.'
              : 'Authenticate to manage articles, topics, media, and comments.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSetup ? (
            <>
              <div>
                <label className="block text-xs text-[#888888] mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@example.com"
                  className="w-full px-3 py-2 text-sm bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#888888] mb-1.5">Username</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="kamal"
                  className="w-full px-3 py-2 text-sm bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#888888] mb-1.5">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Kamal"
                  className="w-full px-3 py-2 text-sm bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
                />
              </div>
              {requiresToken && (
                <div>
                  <label className="block text-xs text-[#888888] mb-1.5">Setup Token</label>
                  <input
                    type="password"
                    required
                    value={setupToken}
                    onChange={(e) => setSetupToken(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
                  />
                </div>
              )}
            </>
          ) : (
            <div>
              <label className="block text-xs text-[#888888] mb-1.5">Email or Username</label>
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Email or username"
                className="w-full px-3 py-2 text-sm bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-[#888888] mb-1.5">Password</label>
            <input
              type="password"
              required
              minLength={isSetup ? 10 : 1}
              autoComplete={isSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSetup ? 'Minimum 10 characters' : '••••••••'}
              className="w-full px-3 py-2 text-sm bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-medium bg-white text-[#090909] rounded hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Please wait...' : isSetup ? 'Create Owner Account' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
