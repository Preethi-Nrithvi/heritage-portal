import { BrowserRouter, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import About from "./pages/About";
import AddSite from "./pages/AddSite";
import Admin from "./pages/Admin";
import AdminQueue from "./pages/AdminQueue";
import Contact from "./pages/Contact";
import Feedback from "./pages/Feedback";
import Home from "./pages/Home";
import Login from "./pages/Login";
import MapPage from "./pages/MapPage";
import MySubmissions from "./pages/MySubmissions";
import NotFound from "./pages/NotFound";
import Phrasebook from "./pages/Phrasebook";
import Quiz from "./pages/Quiz";
import Register from "./pages/Register";
import SiteDetail from "./pages/SiteDetail";
import Sites from "./pages/Sites";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-vh-100 d-flex flex-column">
          <Navbar />
          <div className="flex-grow-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/sites" element={<Sites />} />
              <Route path="/map" element={<MapPage />} />
              <Route
                path="/sites/new"
                element={
                  <ProtectedRoute>
                    <AddSite />
                  </ProtectedRoute>
                }
              />
              <Route path="/sites/:id" element={<SiteDetail />} />
              <Route
                path="/my-submissions"
                element={
                  <ProtectedRoute>
                    <MySubmissions />
                  </ProtectedRoute>
                }
              />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <Admin />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/queue"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminQueue />
                  </ProtectedRoute>
                }
              />
              <Route path="/feedback" element={<Feedback />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/phrasebook" element={<Phrasebook />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
