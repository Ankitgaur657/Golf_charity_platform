import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';

const ProtectedRoute = ({ session, children, adminOnly = false }) => {
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);

  useEffect(() => {
    const getRole = async () => {
      if (session) {
        const { data } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', session.user.id)
          .single();
        setRole(data?.role);
      }
      setLoading(false);
    };
    getRole();
  }, [session]);

  if (!session) return <Navigate to="/" replace />;
  
  if (loading) return <div className="p-8 text-center">Verifying Permissions...</div>;

  if (adminOnly && role !== 'admin') {
    alert("Access Denied: Admin Rights Required");
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default ProtectedRoute;