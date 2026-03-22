import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function CharitySelector({ session }) {
  const [charities, setCharities] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchCharities = async () => {
      const { data } = await supabase.from('charities').select('*');
      setCharities(data || []);
    };

    const fetchUserProfile = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('selected_charity_id')
        .eq('id', session.user.id)
        .single();
      if (data?.selected_charity_id) setSelectedId(data.selected_charity_id);
    };

    fetchCharities();
    fetchUserProfile();
  }, [session]);

  const handleUpdateCharity = async () => {
    setLoading(true);
    const { error } = await supabase
      .from('profiles')
      .update({ selected_charity_id: selectedId })
      .eq('id', session.user.id);

    if (error) alert(error.message);
    else alert("Charity selection updated!");
    setLoading(false);
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md mb-8">
      <h2 className="text-xl font-bold mb-4">Support a Charity</h2>
      <p className="text-gray-600 mb-4 text-sm">Choose where your subscription contribution goes.</p>
      <div className="flex gap-4">
        <select 
          value={selectedId} 
          onChange={(e) => setSelectedId(e.target.value)}
          className="border p-2 rounded flex-1"
        >
          <option value="">Select a Charity...</option>
          {charities.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button 
          onClick={handleUpdateCharity}
          disabled={loading || !selectedId}
          className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Update'}
        </button>
      </div>
    </div>
  );
}