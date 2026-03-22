import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase } from './lib/supabaseClient';
import Navbar from './components/Navbar';
import Auth from './components/Auth';
import Dashboard from './pages/Dashboard';
import Admin from './pages/Admin';
import Home from './pages/Home';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  const [session, setSession] = useState(null);

  useEffect(() => {
    // Check current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    // Listen for changes (login/logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);
  console.log("Current Session:", session);
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Navbar session={session} />
       <Routes>
  <Route path="/" element={<Home />} />
  
  {/* If no session, any attempt to go to /dashboard shows Auth */}
  <Route 
    path="/dashboard" 
    element={
      session ? <Dashboard session={session} /> : <Auth />
    } 
  />

  {/* Explicit route for Login just in case */}
  <Route path="/login" element={<Auth />} />

  <Route 
    path="/admin" 
    element={
      <ProtectedRoute session={session} adminOnly={true} userRole="admin">
        <Admin />
      </ProtectedRoute>
    } 
  />
</Routes>
      </div>
    </Router>
  );
}

export default App;