import { Link } from 'react-router-dom';

export default function Home() {
   
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] bg-white text-center px-4">
      <h1 className="text-5xl font-bold mb-4">Golf Charity Platform</h1>
      <p className="text-gray-600 mb-8 text-xl">Track scores. Support Charities. Win Prizes.</p>
      
      <Link 
        to="/dashboard" 
        className="bg-blue-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-700 transition"
      >
        Get Started
      </Link>
    </div>
  );
}