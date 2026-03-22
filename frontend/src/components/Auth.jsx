import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert(error.message);
    setLoading(false);
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) alert('Check your email for the confirmation link!');
    if (error) alert(error.message);
    setLoading(false);
  };

  return (
    <div className="flex flex-col items-center justify-center p-10">
      <h2 className="text-2xl font-bold mb-4">Golf Charity Platform</h2>
      <form className="flex flex-col gap-3 w-80">
        <input 
          type="email" 
          placeholder="Email" 
          className="border p-2 rounded"
          onChange={(e) => setEmail(e.target.value)} 
        />
        <input 
          type="password" 
          placeholder="Password" 
          className="border p-2 rounded"
          onChange={(e) => setPassword(e.target.value)} 
        />
        <button onClick={handleLogin} disabled={loading} className="bg-blue-600 text-white p-2 rounded">
          {loading ? 'Loading...' : 'Login'}
        </button>
        <button onClick={handleSignUp} disabled={loading} className="text-blue-600 border border-blue-600 p-2 rounded">
          Sign Up
        </button>
      </form>
    </div>
  );
}