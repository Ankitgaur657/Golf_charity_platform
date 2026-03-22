import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import CharitySelector from '../components/CharitySelector';
import { Trophy, PlusCircle, History, CloudUpload, CreditCard, Loader2, Medal, Crown } from 'lucide-react';

export default function Dashboard({ session }) {
  const [score, setScore] = useState('');
  const [scores, setScores] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]); // NEW: State for top players
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [winStatus, setWinStatus] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    if (session) {
      const query = new URLSearchParams(window.location.search);
      if (query.get('status') === 'success') {
        console.log("Payment successful logic triggered.");
      }
      
      refreshData();
    }
  }, [session]);

  const refreshData = async () => {
    setProfileLoading(true);
    await Promise.all([
      fetchProfile(),
      fetchScores(),
      fetchLeaderboard(), // NEW: Fetch the leaderboard on load
      checkWinStatus()
    ]);
    setProfileLoading(false);
  };

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('subscription_tier')
        .eq('id', session.user.id)
        .maybeSingle();

      if (error) throw error;
      if (data?.subscription_tier === 'pro') {
        setIsSubscribed(true);
      } else {
        setIsSubscribed(false);
      }
    } catch (err) {
      console.error("Profile fetch error:", err.message);
    }
  };

  const fetchScores = async () => {
    const { data, error } = await supabase
      .from('golf_scores')
      .select('*')
      .eq('user_id', session.user.id)
      .order('recorded_at', { ascending: false })
      .limit(5);
    
    if (!error) setScores(data || []);
  };

  // NEW: Fetch Top 10 Scores globally and join with the profiles table to get names
  const fetchLeaderboard = async () => {
    const { data, error } = await supabase
      .from('golf_scores')
      .select(`
        id,
        score_value,
        recorded_at,
        profiles ( full_name )
      `)
      .order('score_value', { ascending: false })
      .limit(10);
    
    if (!error) setLeaderboard(data || []);
  };

  const checkWinStatus = async () => {
    try {
      const { data, error } = await supabase
        .from('winners')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('status', 'pending');

      if (error) throw error;
      
      if (data && data.length > 0) {
        setWinStatus(data[0]);
      } else {
        setWinStatus(null);
      }
    } catch (err) {
      console.warn("Silent check for winners:", err.message);
    }
  };

  const handleSubscribe = async () => {
    if (!session?.user?.id) return alert("User session not found!");

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { 
          user_id: session.user.id, 
          email: session.user.email || "" 
        },
      });

      if (error) throw error;
      if (data?.url) window.location.href = data.url;
      
    } catch (err) {
      console.error("Stripe Checkout Error:", err);
      alert("Failed to start checkout. Verify your Edge Function is deployed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitScore = async (e) => {
    e.preventDefault();
    if (!isSubscribed) return alert("Please subscribe to PRO to post scores!");
    
    const scoreVal = parseInt(score);
    if (isNaN(scoreVal) || scoreVal < 1 || scoreVal > 45) {
      return alert("Please enter a valid score between 1 and 45.");
    }

    setLoading(true);
    const { error } = await supabase
      .from('golf_scores')
      .insert([{ 
        user_id: session.user.id, 
        score_value: scoreVal 
      }]);

    if (!error) { 
      setScore(''); 
      await fetchScores(); 
      await fetchLeaderboard(); // Refresh leaderboard so they see their new rank!
      alert("Score submitted!");
    } else {
      alert("Error: " + error.message);
    }
    setLoading(false);
  };

  const handleUploadProof = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${session.user.id}-${Math.random()}.${fileExt}`;
      const filePath = `winner-proofs/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('proofs')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('proofs')
        .getPublicUrl(filePath);

      const { error: dbError } = await supabase
        .from('winners')
        .update({ 
          proof_url: publicUrl,
          status: 'verified' 
        })
        .eq('id', winStatus.id);

      if (dbError) throw dbError;

      alert("Proof uploaded successfully! We will review it shortly.");
      setWinStatus(null); 
      
    } catch (err) {
      console.error("Upload error:", err.message);
      alert("Failed to upload proof. Check your storage bucket permissions.");
    } finally {
      setUploading(false);
    }
  };

  if (profileLoading && !isSubscribed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="animate-spin text-blue-600" size={40} />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8 min-h-screen bg-gray-50">
      <header className="flex justify-between items-center">
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">MEMBER PORTAL</h1>
        <div className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${isSubscribed ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
          {isSubscribed ? 'PRO SUBSCRIBER' : 'FREE ACCOUNT'}
        </div>
      </header>

      {/* SUBSCRIPTION PROMPT */}
      {!isSubscribed && (
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-8 rounded-3xl shadow-xl flex flex-col md:flex-row items-center justify-between">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold">Unlock Competitive Play</h2>
            <p className="opacity-90">Upgrade to PRO to submit scores, view leaderboards, and enter prize draws.</p>
          </div>
          <button 
            onClick={handleSubscribe}
            disabled={loading}
            className="mt-6 md:mt-0 bg-white text-blue-600 px-10 py-4 rounded-xl font-black hover:bg-blue-50 transition-all flex items-center gap-2 shadow-lg active:scale-95"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <CreditCard size={20} />}
            {loading ? 'Processing...' : 'Upgrade to PRO'}
          </button>
        </div>
      )}

      {/* WINNER ALERT */}
      {winStatus && (
        <div className="bg-yellow-400 p-6 rounded-2xl shadow-lg flex flex-col md:flex-row justify-between items-center border-b-4 border-yellow-600">
            <div className="flex items-center gap-3">
                <div className="bg-yellow-500 p-2 rounded-full">
                  <Trophy size={24} className="text-white" />
                </div>
                <h3 className="font-bold text-lg text-slate-900">You're a Winner! Upload proof for your {winStatus.prize_name || 'prize'}.</h3>
            </div>
            
            <div className="mt-4 md:mt-0 flex flex-col items-end">
              <input 
                type="file" 
                accept="image/*,application/pdf"
                onChange={handleUploadProof} 
                disabled={uploading}
                className="text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800 disabled:opacity-50 cursor-pointer" 
              />
              {uploading && (
                <span className="text-xs font-bold mt-2 text-slate-800 flex items-center gap-1">
                  <Loader2 size={12} className="animate-spin"/> Uploading...
                </span>
              )}
            </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: Activity & Leaderboard */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Submit Score */}
          <section className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-slate-800">
              <PlusCircle className="text-blue-600"/> Submit Round Score
            </h2>
            <form onSubmit={handleSubmitScore} className="flex gap-4">
              <input 
                type="number" 
                value={score} 
                onChange={(e) => setScore(e.target.value)} 
                className="flex-1 p-4 border-2 border-slate-100 rounded-xl focus:border-blue-500 focus:ring-4 focus:ring-blue-50/50 outline-none transition-all" 
                placeholder="Stableford Score (1-45)" 
                disabled={!isSubscribed}
              />
              <button 
                type="submit"
                disabled={loading || !isSubscribed}
                className="bg-slate-900 text-white px-8 rounded-xl font-bold hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? '...' : 'Submit'}
              </button>
            </form>
            {!isSubscribed && <p className="text-xs text-slate-400 mt-3 italic">Only PRO members can record scores for the monthly draw.</p>}
          </section>

          {/* User's Recent Activity */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-50 flex items-center gap-2">
              <History className="text-slate-400" /> 
              <h2 className="font-bold text-slate-800">Your Recent Activity</h2>
            </div>
            {scores.length > 0 ? (
              <table className="w-full">
                <tbody className="divide-y divide-slate-50">
                  {scores.map(s => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 text-slate-500 font-medium">{new Date(s.recorded_at).toLocaleDateString()}</td>
                      <td className="p-4 text-right font-black text-blue-600 text-xl">{s.score_value} pts</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-10 text-center text-slate-400 italic">No scores recorded yet.</div>
            )}
          </section>

          {/* NEW: Global Leaderboard */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="text-yellow-500" /> 
                <h2 className="font-bold text-slate-800">Global Top 10</h2>
              </div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">All-Time High</span>
            </div>
            
            {leaderboard.length > 0 ? (
              <table className="w-full">
                <tbody className="divide-y divide-slate-50">
                  {leaderboard.map((entry, index) => (
                    <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 w-12 text-center">
                        {index === 0 && <Medal className="text-yellow-400 mx-auto" size={24} />}
                        {index === 1 && <Medal className="text-slate-300 mx-auto" size={24} />}
                        {index === 2 && <Medal className="text-amber-600 mx-auto" size={24} />}
                        {index > 2 && <span className="text-slate-400 font-black">{index + 1}</span>}
                      </td>
                      <td className="p-4">
                        <p className="font-bold text-slate-800">
                          {entry.profiles?.full_name || 'Anonymous Golfer'}
                        </p>
                        <p className="text-xs text-slate-400">
                          {new Date(entry.recorded_at).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="p-4 text-right font-black text-slate-900 text-xl">
                        {entry.score_value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-10 text-center text-slate-400 italic">The leaderboard is waiting for its first champion.</div>
            )}
          </section>

        </div>
        
        {/* RIGHT COLUMN: Charities */}
        <div className="space-y-6">
          <CharitySelector session={session} />
        </div>
      </div>
    </div>
  );
}