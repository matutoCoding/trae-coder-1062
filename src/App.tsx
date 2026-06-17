import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Appointments from "@/pages/Appointments";
import Stations from "@/pages/Stations";
import Calling from "@/pages/Calling";
import Packages from "@/pages/Packages";

export default function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/stations" element={<Stations />} />
          <Route path="/calling" element={<Calling />} />
          <Route path="/packages" element={<Packages />} />
        </Routes>
      </Layout>
    </Router>
  );
}
