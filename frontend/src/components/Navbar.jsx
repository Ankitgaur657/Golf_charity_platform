import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function Navbar({ session }) {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const checkRole = async () => {
      if (session?.user) {
        const { data } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', session.user.id)
          .single();
        
        if (data?.role === 'admin') {
          setIsAdmin(true);
        } else {
          setIsAdmin(false);
        }
      }
    };
    checkRole();
  }, [session]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setIsAdmin(false);
    navigate('/');
  };

  return (
    <nav className="flex justify-between items-center p-4 bg-white shadow-sm border-b">
      <Link to="/" className="text-xl font-bold text-blue-600 tracking-tight">
        GOLF<span className="text-slate-800">CHARITY</span>
      </Link>
      
      <div className="flex gap-6 items-center">
        <Link to="/" className="text-gray-600 hover:text-blue-600 font-medium">Home</Link>
        
        {session ? (
          <>
            <Link to="/dashboard" className="text-gray-600 hover:text-blue-600 font-medium">Dashboard</Link>
            
            {/* THIS IS THE ADMIN LINK THAT WAS MISSING */}
            {isAdmin && (
              <Link 
                to="/admin" 
                className="bg-slate-800 text-white px-3 py-1 rounded text-sm font-bold hover:bg-slate-700"
              >
                Admin Panel
              </Link>
            )}

            <button 
              onClick={handleSignOut}
              className="text-red-500 hover:text-red-700 font-medium text-sm"
            >
              Sign Out
            </button>
          </>
        ) : (
          <Link to="/dashboard" className="bg-blue-600 text-white px-4 py-1 rounded-lg">
            Login
          </Link>
        )}
      </div>
    </nav>
  );
}