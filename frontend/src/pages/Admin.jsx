import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Users, Trophy, Heart, BarChart3, Settings, CheckCircle, XCircle, Loader2, ShieldAlert, Gift, ExternalLink, DollarSign } from 'lucide-react';

export default function Admin() {
  const [activeTab, setActiveTab] = useState('analytics');
  const [stats, setStats] = useState({ totalUsers: 0, proUsers: 0, totalPool: 0, charityTotal: 0 });
  const [users, setUsers] = useState([]);
  const [winners, setWinners] = useState([]);
  const [charities, setCharities] = useState([]);
  
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => { checkAdminStatus(); }, []);
  useEffect(() => { if (isAdmin) fetchAdminData(); }, [activeTab, isAdmin]);

  const checkAdminStatus = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return setLoading(false);

      const { data, error } = await supabase.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
      if (error) throw error;
      if (data?.role === 'admin') setIsAdmin(true);
    } catch (err) {
      console.error("Admin check failed:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchAdminData = async () => {
    const { count: userCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
    const { count: proCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('subscription_tier', 'pro');
    
    setStats({
      totalUsers: userCount || 0,
      proUsers: proCount || 0,
      totalPool: proCount ? proCount * 20 : 0, 
      charityTotal: (proCount ? proCount * 20 : 0) * 0.1 
    });

    if (activeTab === 'users') {
      const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      setUsers(data || []);
    } else if (activeTab === 'winners') {
      const { data } = await supabase.from('winners').select('*, profiles(full_name)').order('won_at', { ascending: false });
      setWinners(data || []);
    } else if (activeTab === 'charities') {
      const { data } = await supabase.from('charities').select('*').order('votes', { ascending: false });
      setCharities(data || []);
    }
  };

  const handleVerifyWinner = async (id, status) => {
    if (!window.confirm(`Are you sure you want to mark this as ${status}?`)) return;
    setActionLoading(true);
    try {
      const { error } = await supabase.from('winners').update({ status }).eq('id', id);
      if (error) throw error;
      await fetchAdminData();
    } catch (err) {
      alert("Failed to update status: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDrawWinner = async () => {
    if (!window.confirm("Are you sure you want to draw a new winner?")) return;
    setActionLoading(true);
    try {
      const { data: proUsers, error: proError } = await supabase.from('profiles').select('id').eq('subscription_tier', 'pro');
      if (proError) throw proError;
      if (!proUsers || proUsers.length === 0) return alert("No PRO users found!");

      const winnerId = proUsers[Math.floor(Math.random() * proUsers.length)].id;
      const { error: insertError } = await supabase.from('winners').insert([{
          user_id: winnerId,
          prize_name: `Monthly Draw - ${new Date().toLocaleString('default', { month: 'long' })}`,
          status: 'pending'
      }]);

      if (insertError) throw insertError;
      alert("Winner successfully drawn!");
      setActiveTab('winners'); 
    } catch (err) {
      alert("Failed to draw winner: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // --- NEW CHARITY LOGIC ---
  const handleDistributeCharityFunds = async () => {
    if (!window.confirm("WARNING: This will calculate funds based on current votes, add them to the charities' all-time totals, and RESET ALL VOTES to zero for the new month. Proceed?")) return;
    
    setActionLoading(true);
    try {
      // 10% of a $20 subscription means each vote is worth $2.00
      const VALUE_PER_VOTE = 2.00; 

      // Update each charity one by one
      const updates = charities.map(charity => {
        const moneyEarned = (charity.votes || 0) * VALUE_PER_VOTE;
        const newTotal = parseFloat(charity.total_raised || 0) + moneyEarned;
        
        return supabase.from('charities').update({ 
          votes: 0, 
          total_raised: newTotal 
        }).eq('id', charity.id);
      });

      await Promise.all(updates);
      
      alert("Success! Funds have been locked in and votes are reset for the new month.");
      fetchAdminData();
    } catch (err) {
      alert("Failed to distribute funds: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <div className="min-h-screen flex justify-center items-center bg-gray-50"><Loader2 className="animate-spin text-blue-600" size={40} /></div>;
  if (!isAdmin) return <div className="min-h-screen flex flex-col justify-center items-center bg-gray-50"><ShieldAlert size={60} className="text-red-500 mb-4" /><h1 className="text-3xl font-black text-slate-900">Access Denied</h1></div>;

  return (
    <div className="flex min-h-screen bg-gray-50">
      <div className="w-64 bg-slate-900 text-white p-6 space-y-8 flex flex-col h-screen sticky top-0">
        <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2"><ShieldAlert className="text-blue-500"/> ADMIN</h1>
        <nav className="space-y-2 flex-1">
          <NavItem active={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} icon={<BarChart3 size={20}/>} label="Analytics" />
          <NavItem active={activeTab === 'draws'} onClick={() => setActiveTab('draws')} icon={<Settings size={20}/>} label="Draw Engine" />
          <NavItem active={activeTab === 'users'} onClick={() => setActiveTab('users')} icon={<Users size={20}/>} label="User Management" />
          <NavItem active={activeTab === 'winners'} onClick={() => setActiveTab('winners')} icon={<Trophy size={20}/>} label="Winners" />
          <NavItem active={activeTab === 'charities'} onClick={() => setActiveTab('charities')} icon={<Heart size={20}/>} label="Charity Mgmt" />
        </nav>
      </div>

      <div className="flex-1 p-10 overflow-y-auto">
        
        {/* TAB: ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-8 animate-in fade-in duration-300">
            <h2 className="text-3xl font-black text-slate-900">Platform Overview</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <StatCard label="Total Accounts" value={stats.totalUsers} color="gray" />
              <StatCard label="Active PRO Users" value={stats.proUsers} color="blue" />
              <StatCard label="Est. Prize Pool" value={`$${stats.totalPool}`} color="green" />
              <StatCard label="Charity Pot" value={`$${stats.charityTotal}`} color="orange" />
            </div>
          </div>
        )}

        {/* TAB: DRAW ENGINE */}
        {activeTab === 'draws' && (
          <div className="space-y-8 animate-in fade-in duration-300">
            <h2 className="text-3xl font-black text-slate-900">The Draw Engine</h2>
            <div className="max-w-2xl bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
              <div className="flex items-center gap-4 mb-6 text-blue-600 bg-blue-50 p-4 rounded-xl">
                <Gift size={30} />
                <div>
                  <h3 className="font-bold">Monthly Random Draw</h3>
                  <p className="text-sm text-blue-800 opacity-80">This will randomly select 1 user from the {stats.proUsers} active PRO subscribers.</p>
                </div>
              </div>
              <button onClick={handleDrawWinner} disabled={actionLoading || stats.proUsers === 0} className="w-full bg-slate-900 text-white py-4 rounded-xl font-black text-lg hover:bg-slate-800 transition flex items-center justify-center gap-2 disabled:opacity-50">
                {actionLoading ? <Loader2 className="animate-spin" /> : <Trophy />} {actionLoading ? 'Drawing Winner...' : 'EXECUTE RANDOM DRAW'}
              </button>
            </div>
          </div>
        )}

        {/* TAB: WINNERS MANAGEMENT */}
        {activeTab === 'winners' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <h2 className="text-3xl font-black text-slate-900">Winners & Verification</h2>
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 tracking-wider">
                  <tr>
                    <th className="p-4">Subscriber</th>
                    <th className="p-4">Prize/Date</th>
                    <th className="p-4">Uploaded Proof</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {winners.map(w => (
                    <tr key={w.id} className="hover:bg-slate-50">
                      <td className="p-4 font-bold text-slate-900">{w.profiles?.full_name || 'Unknown User'}</td>
                      <td className="p-4"><div className="font-medium text-slate-700">{w.prize_name}</div><div className="text-xs text-slate-400">{new Date(w.won_at).toLocaleDateString()}</div></td>
                      <td className="p-4">{w.proof_url ? <a href={w.proof_url} target="_blank" rel="noreferrer" className="text-blue-600 flex items-center gap-1 font-bold text-sm hover:underline">View File <ExternalLink size={14} /></a> : <span className="text-slate-400 text-sm italic">Pending upload...</span>}</td>
                      <td className="p-4"><span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${w.status === 'paid' ? 'bg-green-100 text-green-700' : w.status === 'verified' ? 'bg-blue-100 text-blue-700' : w.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>{w.status}</span></td>
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button disabled={actionLoading} onClick={() => handleVerifyWinner(w.id, 'paid')} className="p-2 text-green-600 bg-green-50 hover:bg-green-100 rounded-lg transition" title="Mark as Paid"><CheckCircle size={18}/></button>
                          <button disabled={actionLoading} onClick={() => handleVerifyWinner(w.id, 'rejected')} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition" title="Reject"><XCircle size={18}/></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {winners.length === 0 && <tr><td colSpan="5" className="p-8 text-center text-slate-400 italic">No draws have been executed yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: USER MANAGEMENT */}
        {activeTab === 'users' && (
           <div className="space-y-6 animate-in fade-in duration-300">
             <h2 className="text-3xl font-black text-slate-900">User Directory</h2>
             <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 p-4 font-bold text-slate-500 uppercase text-xs tracking-wider">
                    <tr><th className="p-4">Name</th><th className="p-4">Tier</th><th className="p-4">Joined Date</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {users.map(u => (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="p-4 font-medium text-slate-900">{u.full_name || 'Anonymous'}</td>
                        <td className="p-4"><span className={`px-2 py-1 rounded text-xs font-bold uppercase ${u.subscription_tier === 'pro' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>{u.subscription_tier}</span></td>
                        <td className="p-4 text-slate-500 text-sm">{new Date(u.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
               </table>
             </div>
          </div>
        )}

        {/* --- UPDATED TAB: CHARITIES --- */}
        {activeTab === 'charities' && (
          <div className="space-y-6 animate-in fade-in duration-300">
             <div className="flex justify-between items-end">
               <h2 className="text-3xl font-black text-slate-900">Charity Partners</h2>
               <button 
                  onClick={handleDistributeCharityFunds}
                  disabled={actionLoading}
                  className="bg-orange-100 text-orange-700 hover:bg-orange-200 px-6 py-3 rounded-xl font-black transition flex items-center gap-2"
               >
                 {actionLoading ? <Loader2 className="animate-spin" size={20} /> : <DollarSign size={20} />}
                 Close Month & Distribute Funds
               </button>
             </div>
             
             <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 p-4 font-bold text-slate-500 uppercase text-xs tracking-wider">
                    <tr>
                      <th className="p-4">Charity Name</th>
                      <th className="p-4 text-center">Current Votes (This Month)</th>
                      <th className="p-4 text-right">All-Time Funds Raised</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {charities.map(c => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="p-4 font-bold text-slate-900">{c.name}</td>
                        <td className="p-4 text-center">
                          <span className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full font-black text-sm">
                            {c.votes || 0}
                          </span>
                        </td>
                        <td className="p-4 text-right font-black text-green-600 text-lg">
                          ${(c.total_raised || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
               </table>
             </div>
          </div>
        )}

      </div>
    </div>
  );
}

function NavItem({ active, onClick, icon, label }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${active ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
      {icon} <span className="font-bold">{label}</span>
    </button>
  );
}

function StatCard({ label, value, color }) {
  const colors = { gray: 'border-slate-300 text-slate-600', blue: 'border-blue-500 text-blue-600', green: 'border-green-500 text-green-600', orange: 'border-orange-500 text-orange-600' };
  return (
    <div className={`bg-white p-6 rounded-2xl shadow-sm border-b-4 ${colors[color]}`}>
      <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">{label}</p>
      <p className="text-4xl font-black mt-2 text-slate-900">{value}</p>
    </div>
  );
}